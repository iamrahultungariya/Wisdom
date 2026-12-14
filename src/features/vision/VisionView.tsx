import * as RadixDialog from '@radix-ui/react-dialog'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import { toast } from 'sonner'
import { ChevronDownIcon, PlusIcon } from '../../components/icons/Icons'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import {
  isAudioRecordingSupported,
  startAudioRecording,
  type AudioRecorderSession,
} from '../../lib/audioRecorder'
import { saveMediaBlob } from '../../lib/mediaStorage'
import type {
  VisionBoard,
  VisionEdge,
  VisionNode,
  VisionNodeData,
  VisionNodeType,
  VisionTimelineStage,
  VisionViewport,
} from '../../types/domain'
import { VisionCanvas } from './VisionCanvas'
import {
  BOARD_CATEGORY_PRESETS,
  ensureDefaultVisionBoard,
  getDefaultDimensions,
  TIMELINE_STAGES,
} from './visionDefaults'

type VisionSubView = 'canvas' | 'timeline' | 'achievements'
type ViewZoomAction = '25' | '50' | '75' | '100' | 'fullscreen'

interface HistorySnapshot {
  nodes: VisionNode[]
  edges: VisionEdge[]
}

const TIMELINE_STAGE_OPTIONS = TIMELINE_STAGES.filter(
  (s) => s.id !== 'achieved',
).map((s) => ({ value: s.id, label: s.label }))

const BOARD_CATEGORY_OPTIONS = [
  ...BOARD_CATEGORY_PRESETS.map((p) => ({ value: p.label, label: p.label })),
  { value: 'Custom', label: 'Custom' },
]

export function VisionView() {
  const boards = useLiveQuery(
    () => db.visionBoards.orderBy('createdAt').toArray(),
    [],
    [],
  )
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null)
  const [subView, setSubView] = useState<VisionSubView>('canvas')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [drawMode, setDrawMode] = useState(false)
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [addMenuOpen, setAddMenuOpen] = useState(false)
  const [newBoardOpen, setNewBoardOpen] = useState(false)
  const [newBoardTitle, setNewBoardTitle] = useState('')
  const [newBoardCategory, setNewBoardCategory] = useState<string>(
    BOARD_CATEGORY_PRESETS[0].label,
  )
  const [recording, setRecording] = useState(false)
  const [savedLabel, setSavedLabel] = useState<'Saved' | 'Saving...'>('Saved')

  const addMenuRef = useRef<HTMLDivElement>(null)
  const recorderRef = useRef<AudioRecorderSession | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)
  const undoStackRef = useRef<HistorySnapshot[]>([])
  const redoStackRef = useRef<HistorySnapshot[]>([])
  const saveTimerRef = useRef<number | null>(null)

  useEffect(() => {
    void ensureDefaultVisionBoard().then((b) => {
      setActiveBoardId((prev) => prev ?? b.id)
    })
  }, [])

  useEffect(() => {
    if (!addMenuOpen) return
    const onDown = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAddMenuOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [addMenuOpen])

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === activeBoardId) ?? boards[0] ?? null,
    [boards, activeBoardId],
  )

  const allNodes = useLiveQuery(
    () =>
      activeBoard
        ? db.visionNodes.where('boardId').equals(activeBoard.id).toArray()
        : Promise.resolve([] as VisionNode[]),
    [activeBoard?.id],
    [],
  )

  const allAchievements = useLiveQuery(
    () => db.visionNodes.where('timelineStage').equals('achieved').toArray(),
    [],
    [],
  )

  const activeCanvasNodes = useMemo(
    () =>
      allNodes.filter((n) => !n.archivedAt && n.timelineStage !== 'achieved'),
    [allNodes],
  )

  const edges = useLiveQuery(
    () =>
      activeBoard
        ? db.visionEdges.where('boardId').equals(activeBoard.id).toArray()
        : Promise.resolve([] as VisionEdge[]),
    [activeBoard?.id],
    [],
  )

  const markSavingPulse = useCallback(() => {
    setSavedLabel('Saving...')
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      setSavedLabel('Saved')
    }, 350)
  }, [])

  const pushHistory = useCallback(() => {
    undoStackRef.current.push({
      nodes: structuredClone(activeCanvasNodes),
      edges: structuredClone(edges),
    })
    if (undoStackRef.current.length > 35) {
      undoStackRef.current.shift()
    }
    redoStackRef.current = []
  }, [activeCanvasNodes, edges])

  const handleUndo = useCallback(async () => {
    if (!activeBoard || undoStackRef.current.length === 0) return
    const prev = undoStackRef.current.pop()!
    redoStackRef.current.push({
      nodes: structuredClone(activeCanvasNodes),
      edges: structuredClone(edges),
    })
    await db.transaction('rw', db.visionNodes, db.visionEdges, async () => {
      await db.visionNodes
        .where('boardId')
        .equals(activeBoard.id)
        .filter((n) => n.timelineStage !== 'achieved' && !n.archivedAt)
        .delete()
      await db.visionEdges.where('boardId').equals(activeBoard.id).delete()
      if (prev.nodes.length > 0) await db.visionNodes.bulkPut(prev.nodes)
      if (prev.edges.length > 0) await db.visionEdges.bulkPut(prev.edges)
    })
    markSavingPulse()
  }, [activeBoard, activeCanvasNodes, edges, markSavingPulse])

  const handleRedo = useCallback(async () => {
    if (!activeBoard || redoStackRef.current.length === 0) return
    const next = redoStackRef.current.pop()!
    undoStackRef.current.push({
      nodes: structuredClone(activeCanvasNodes),
      edges: structuredClone(edges),
    })
    await db.transaction('rw', db.visionNodes, db.visionEdges, async () => {
      await db.visionNodes
        .where('boardId')
        .equals(activeBoard.id)
        .filter((n) => n.timelineStage !== 'achieved' && !n.archivedAt)
        .delete()
      await db.visionEdges.where('boardId').equals(activeBoard.id).delete()
      if (next.nodes.length > 0) await db.visionNodes.bulkPut(next.nodes)
      if (next.edges.length > 0) await db.visionEdges.bulkPut(next.edges)
    })
    markSavingPulse()
  }, [activeBoard, activeCanvasNodes, edges, markSavingPulse])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          void handleRedo()
        } else {
          void handleUndo()
        }
      } else if (e.key === 'Escape') {
        setDrawMode(false)
        setConnectSourceId(null)
        setSelectedIds([])
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleUndo, handleRedo])

  const addNode = useCallback(
    async (
      type: VisionNodeType,
      data: VisionNodeData = {},
      overridePos?: { x: number; y: number; width?: number; height?: number },
    ) => {
      if (!activeBoard) return
      pushHistory()
      const dims = getDefaultDimensions(type)
      const now = Date.now()
      const maxZ = activeCanvasNodes.reduce((m, n) => Math.max(m, n.zIndex), 0)
      const vp = activeBoard.viewport
      const centerX =
        overridePos?.x ??
        Math.round((-vp.x + 260) / vp.zoom + (activeCanvasNodes.length % 5) * 24)
      const centerY =
        overridePos?.y ??
        Math.round((-vp.y + 140) / vp.zoom + (activeCanvasNodes.length % 5) * 24)

      const node: VisionNode = {
        id: `vnode-${crypto.randomUUID()}`,
        boardId: activeBoard.id,
        type,
        x: centerX,
        y: centerY,
        width: overridePos?.width ?? dims.width,
        height: overridePos?.height ?? dims.height,
        zIndex: type === 'frame' ? 0 : maxZ + 1,
        locked: false,
        timelineStage: 'working_on',
        linkedHabitIds: [],
        data,
        createdAt: now,
        updatedAt: now,
      }
      await db.visionNodes.put(node)
      setSelectedIds([node.id])
      markSavingPulse()
    },
    [activeBoard, activeCanvasNodes, markSavingPulse, pushHistory],
  )

  useEffect(() => {
    const onPaste = async (e: ClipboardEvent) => {
      if (subView !== 'canvas' || !activeBoard) return
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (!file) continue
          const media = await saveMediaBlob(file, file.name || 'pasted-image.png')
          await addNode('image', { assetId: media.id, fileName: media.fileName })
          toast.success('Image pasted to canvas')
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [activeBoard, addNode, subView])

  async function handleFileUpload(
    files: FileList | null,
    kind: 'image' | 'audio',
    canvasX?: number,
    canvasY?: number,
  ) {
    if (!files || files.length === 0) return
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const isImg = file.type.startsWith('image/')
      const isAud = file.type.startsWith('audio/')
      if (kind === 'image' && !isImg && !isAud) continue
      const media = await saveMediaBlob(file, file.name)
      await addNode(
        isAud ? 'audio' : 'image',
        {
          assetId: media.id,
          fileName: file.name,
          title: file.name.replace(/\.[^.]+$/, ''),
        },
        canvasX !== undefined && canvasY !== undefined
          ? { x: Math.round(canvasX + i * 24), y: Math.round(canvasY + i * 24) }
          : undefined,
      )
    }
  }

  async function handleToggleVoiceRecord() {
    if (recording && recorderRef.current) {
      try {
        const result = await recorderRef.current.stop()
        recorderRef.current = null
        setRecording(false)
        const media = await saveMediaBlob(
          result.blob,
          `voice-note-${new Date().toISOString().slice(0, 10)}.webm`,
          result.durationMs,
        )
        await addNode('voicenote', {
          assetId: media.id,
          title: 'Voice Note',
          durationMs: result.durationMs,
        })
        toast.success('Voice note added to canvas')
      } catch {
        setRecording(false)
      }
      return
    }

    if (!isAudioRecordingSupported()) {
      toast.error('Microphone recording is not supported in this browser')
      return
    }
    try {
      const session = await startAudioRecording()
      recorderRef.current = session
      setRecording(true)
    } catch {
      toast.error('Microphone permission denied')
    }
  }

  async function handleViewportChange(vp: VisionViewport) {
    if (!activeBoard) return
    await db.visionBoards.update(activeBoard.id, {
      viewport: vp,
      updatedAt: Date.now(),
    })
  }

  async function handleUpdateNode(id: string, patch: Partial<VisionNode>) {
    await db.visionNodes.update(id, { ...patch, updatedAt: Date.now() })
    markSavingPulse()
  }

  async function handleUpdateNodesBatch(
    updates: Array<{ id: string; patch: Partial<VisionNode> }>,
  ) {
    const now = Date.now()
    await db.transaction('rw', db.visionNodes, async () => {
      for (const u of updates) {
        await db.visionNodes.update(u.id, { ...u.patch, updatedAt: now })
      }
    })
    markSavingPulse()
  }

  async function handleUpdateData(id: string, dataPatch: Partial<VisionNodeData>) {
    const existing = await db.visionNodes.get(id)
    if (!existing) return
    await db.visionNodes.update(id, {
      data: { ...existing.data, ...dataPatch },
      updatedAt: Date.now(),
    })
    markSavingPulse()
  }

  async function handleDeleteNode(node: VisionNode) {
    pushHistory()
    await db.visionNodes.update(node.id, {
      archivedAt: Date.now(),
      updatedAt: Date.now(),
    })
    toast('Vision element removed', {
      action: {
        label: 'Undo',
        onClick: () => {
          void db.visionNodes.update(node.id, {
            archivedAt: undefined,
            updatedAt: Date.now(),
          })
        },
      },
    })
  }

  async function handleAchieveNode(node: VisionNode) {
    await db.visionNodes.update(node.id, {
      timelineStage: 'achieved',
      achievedAt: Date.now(),
      updatedAt: Date.now(),
    })
    toast.success('Moved to My Achievements')
  }

  async function handleSelectForConnect(nodeId: string) {
    if (!activeBoard) return
    if (!connectSourceId) {
      setConnectSourceId(nodeId)
      toast.info('Click another element to connect')
      return
    }
    if (connectSourceId === nodeId) {
      setConnectSourceId(null)
      return
    }
    pushHistory()
    const edge: VisionEdge = {
      id: `vedge-${crypto.randomUUID()}`,
      boardId: activeBoard.id,
      fromNodeId: connectSourceId,
      toNodeId: nodeId,
      style: 'solid',
      createdAt: Date.now(),
    }
    await db.visionEdges.put(edge)
    setConnectSourceId(null)
    markSavingPulse()
  }

  async function handleCreateBoard() {
    const title = newBoardTitle.trim() || newBoardCategory
    const preset =
      BOARD_CATEGORY_PRESETS.find((p) => p.label === newBoardCategory) ??
      BOARD_CATEGORY_PRESETS[0]
    const now = Date.now()
    const board: VisionBoard = {
      id: `board-${crypto.randomUUID()}`,
      title,
      category: newBoardCategory,
      coverColor: preset.color,
      viewport: { x: 80, y: 60, zoom: 1 },
      createdAt: now,
      updatedAt: now,
    }
    await db.visionBoards.put(board)
    setActiveBoardId(board.id)
    setNewBoardTitle('')
    setNewBoardOpen(false)
    toast.success(`Board "${title}" created`)
  }

  const boardOptions = useMemo(
    () => boards.map((b) => ({ value: b.id, label: b.title })),
    [boards],
  )

  const subViewOptions = useMemo(
    () => [
      { value: 'canvas' as const, label: 'Canvas' },
      { value: 'timeline' as const, label: 'Timeline' },
      {
        value: 'achievements' as const,
        label: `Achievements (${allAchievements.length})`,
      },
    ],
    [allAchievements.length],
  )

  const currentZoomPct = activeBoard
    ? Math.round(activeBoard.viewport.zoom * 100)
    : 100

  const zoomViewValue: ViewZoomAction = isFullscreen
    ? 'fullscreen'
    : (['25', '50', '75', '100'].find((v) => Number(v) === currentZoomPct) as
        | ViewZoomAction
        | undefined) ?? '100'

  const zoomViewOptions = useMemo(
    () => [
      { value: '25' as const, label: '25%' },
      { value: '50' as const, label: '50%' },
      { value: '75' as const, label: '75%' },
      { value: '100' as const, label: '100%' },
      {
        value: 'fullscreen' as const,
        label: isFullscreen ? 'Exit Fullscreen' : 'Fullscreen',
      },
    ],
    [isFullscreen],
  )

  function handleZoomViewChange(val: ViewZoomAction) {
    if (val === 'fullscreen') {
      setIsFullscreen((v) => !v)
      return
    }
    if (!activeBoard) return
    const zoom = Number(val) / 100
    void handleViewportChange({
      ...activeBoard.viewport,
      zoom,
    })
  }

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#FAFAFF] flex flex-col p-3 sm:p-4'
          : 'flex flex-col gap-4'
      }
    >
      {/* Unified Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-lg font-semibold tracking-[-0.02em] text-[#1C1C1C]">
            Vision Studio
          </h1>

          {boardOptions.length > 0 && (
            <Select
              ariaLabel="Select vision board"
              size="sm"
              searchable={false}
              value={activeBoard?.id ?? boardOptions[0].value}
              onChange={(val) => setActiveBoardId(val)}
              options={boardOptions}
              className="w-[150px]"
            />
          )}

          <button
            type="button"
            onClick={() => setNewBoardOpen(true)}
            className="h-8 px-2.5 text-xs font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer transition-colors"
          >
            + Board
          </button>

          <span className="text-[11px] text-[#575754]">{savedLabel}</span>
        </div>

        {/* Right Controls: Sub-view dropdown + Add Element dropdown + Zoom/Fullscreen dropdown */}
        <div className="flex items-center gap-2 flex-wrap">
          <Select<VisionSubView>
            ariaLabel="Vision view mode"
            size="sm"
            searchable={false}
            align="right"
            value={subView}
            onChange={setSubView}
            options={subViewOptions}
            className="w-[148px]"
          />

          {subView === 'canvas' && activeBoard && (
            <>
              {/* Add Element Dropdown */}
              <div ref={addMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAddMenuOpen((v) => !v)}
                  aria-expanded={addMenuOpen}
                  className="h-8 inline-flex items-center gap-1.5 px-3 text-xs font-medium rounded-[6px] bg-[#1C1C1C] text-[#FAFAFF] hover:opacity-90 cursor-pointer transition-opacity"
                >
                  <PlusIcon size={13} />
                  <span>Add Element</span>
                  <ChevronDownIcon
                    size={13}
                    className={`transition-transform duration-100 ${
                      addMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {addMenuOpen && (
                  <div className="absolute right-0 z-50 mt-1.5 w-48 rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] p-1.5 shadow-[0_10px_28px_rgba(28,28,28,0.12)] surface-specular space-y-0.5">
                    {[
                      {
                        label: 'Sticky Note',
                        action: () =>
                          void addNode('sticky', {
                            title: '',
                            text: '',
                            color: 'cream',
                          }),
                      },
                      {
                        label: 'Rich Text',
                        action: () =>
                          void addNode('richtext', { title: '', text: '' }),
                      },
                      {
                        label: 'Goal Card',
                        action: () =>
                          void addNode('goal', {
                            title: '',
                            milestones: [],
                            progress: 0,
                          }),
                      },
                      {
                        label: 'Image',
                        action: () => imageInputRef.current?.click(),
                      },
                      {
                        label: 'MP3 / Audio',
                        action: () => audioInputRef.current?.click(),
                      },
                      {
                        label: recording ? 'Stop Voice Note' : 'Voice Note',
                        action: () => void handleToggleVoiceRecord(),
                      },
                      {
                        label: 'Frame',
                        action: () =>
                          void addNode('frame', { title: 'Area of Life' }),
                      },
                      {
                        label: 'Link',
                        action: () =>
                          void addNode('link', { title: '', url: '' }),
                      },
                      {
                        label: drawMode ? 'Stop Drawing' : 'Freehand Draw',
                        action: () => {
                          setDrawMode((v) => !v)
                          setConnectSourceId(null)
                        },
                      },
                    ].map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          item.action()
                          setAddMenuOpen(false)
                        }}
                        className="w-full text-left px-2.5 py-1.5 text-xs font-medium rounded-[6px] text-[#1C1C1C] hover:bg-[#EEF0F2] cursor-pointer transition-colors"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleUndo()}
                className="h-8 px-2.5 text-xs font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer"
                title="Undo (Ctrl+Z)"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => void handleRedo()}
                className="h-8 px-2.5 text-xs font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer"
                title="Redo (Ctrl+Shift+Z)"
              >
                Redo
              </button>

              {/* Combined Zoom + Fullscreen Dropdown */}
              <Select<ViewZoomAction>
                ariaLabel="Canvas zoom and fullscreen"
                size="sm"
                searchable={false}
                align="right"
                value={zoomViewValue}
                onChange={handleZoomViewChange}
                options={zoomViewOptions}
                className="w-[116px]"
              />
            </>
          )}
        </div>
      </div>

      {/* Active Mode Status Pills (only visible when recording / drawing / connecting) */}
      {(recording || drawMode || connectSourceId) && subView === 'canvas' && (
        <div className="flex flex-wrap items-center gap-2">
          {recording && (
            <button
              type="button"
              onClick={() => void handleToggleVoiceRecord()}
              className="h-7 px-3 text-xs font-medium rounded-full bg-[#BE123C] text-[#FAFAFF] animate-pulse cursor-pointer"
            >
              Recording Voice Note — Click to Stop
            </button>
          )}
          {drawMode && (
            <button
              type="button"
              onClick={() => setDrawMode(false)}
              className="h-7 px-3 text-xs font-medium rounded-full bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer"
            >
              Drawing Mode Active — Click to Finish
            </button>
          )}
          {connectSourceId && (
            <button
              type="button"
              onClick={() => setConnectSourceId(null)}
              className="h-7 px-3 text-xs font-medium rounded-full bg-[#E4EEF7] text-[#1D4ED8] border border-[#C7DAEC] cursor-pointer"
            >
              Click target element to connect (Click here to cancel)
            </button>
          )}
        </div>
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          void handleFileUpload(e.target.files, 'image')
          e.target.value = ''
        }}
      />
      <input
        ref={audioInputRef}
        type="file"
        accept="audio/*"
        multiple
        className="hidden"
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          void handleFileUpload(e.target.files, 'audio')
          e.target.value = ''
        }}
      />

      {/* Canvas View */}
      {subView === 'canvas' && activeBoard && (
        <div
          className={[
            'w-full rounded-[14px] border border-[#DADDD8] overflow-hidden relative shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_4px_24px_rgba(28,28,28,0.04)]',
            isFullscreen ? 'flex-1' : 'h-[650px]',
          ].join(' ')}
        >
          <VisionCanvas
            nodes={activeCanvasNodes}
            edges={edges}
            viewport={activeBoard.viewport}
            drawMode={drawMode}
            connectSourceId={connectSourceId}
            selectedIds={selectedIds}
            onSelectIds={setSelectedIds}
            onViewportChange={(vp) => void handleViewportChange(vp)}
            onUpdateNode={(id, patch) => void handleUpdateNode(id, patch)}
            onUpdateNodesBatch={(updates) =>
              void handleUpdateNodesBatch(updates)
            }
            onUpdateData={(id, patch) => void handleUpdateData(id, patch)}
            onDeleteNode={(n) => void handleDeleteNode(n)}
            onAchieveNode={(n) => void handleAchieveNode(n)}
            onSelectForConnect={(id) => void handleSelectForConnect(id)}
            onDeleteEdge={(edgeId) => {
              pushHistory()
              void db.visionEdges.delete(edgeId)
              toast('Connection removed')
            }}
            onCreateDrawing={(bounds, points) => {
              void addNode(
                'drawing',
                {
                  strokes: [{ points, color: '#1C1C1C', strokeWidth: 2.5 }],
                },
                bounds,
              )
            }}
            onDropMediaFiles={(files, x, y) =>
              void handleFileUpload(files, 'image', x, y)
            }
          />
          <div className="pointer-events-none absolute bottom-3 left-3 text-[11px] font-medium text-[#575754] bg-[#FAFAFF]/85 backdrop-blur-md px-3 py-1.5 rounded-[8px] border border-[#DADDD8] shadow-sm">
            Drag to pan · Scroll to zoom · Shift+Drag to select · Ctrl+V to paste image
          </div>
          <div className="absolute bottom-3 right-3 flex items-center gap-1.5 bg-[#FAFAFF]/85 backdrop-blur-md px-2 py-1 rounded-[8px] border border-[#DADDD8] shadow-sm text-[11px] font-medium text-[#1C1C1C]">
            <span className="tabular-nums px-1.5 text-[#575754]">
              {currentZoomPct}%
            </span>
            <button
              type="button"
              onClick={() =>
                void handleViewportChange({ x: 80, y: 60, zoom: 1 })
              }
              className="px-2 py-0.5 rounded-[5px] bg-[#EEF0F2] hover:bg-[#ECEBE4] text-[#1C1C1C] cursor-pointer transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      )}

      {/* Timeline View */}
      {subView === 'timeline' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {TIMELINE_STAGES.filter((s) => s.id !== 'achieved').map((stage) => {
            const items = activeCanvasNodes.filter(
              (n) =>
                n.timelineStage === stage.id &&
                n.type !== 'frame' &&
                n.type !== 'drawing',
            )
            return (
              <div
                key={stage.id}
                className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2]/50 p-3.5 flex flex-col gap-3 min-h-[260px]"
              >
                <div>
                  <h2 className="text-xs font-semibold text-[#1C1C1C]">
                    {stage.label}
                  </h2>
                  <p className="text-[11px] text-[#575754]">{stage.hint}</p>
                </div>

                {items.length === 0 ? (
                  <p className="text-[11px] text-[#575754] py-8 text-center">
                    No visions here yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-[10px] bg-[#FAFAFF] border border-[#DADDD8] surface-specular space-y-2.5"
                      >
                        <p className="text-xs font-medium text-[#1C1C1C] leading-snug">
                          {item.data.title ||
                            item.data.text?.slice(0, 60) ||
                            item.type}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <Select<VisionTimelineStage>
                            ariaLabel="Change timeline stage"
                            size="sm"
                            searchable={false}
                            value={item.timelineStage}
                            onChange={(val) =>
                              void handleUpdateNode(item.id, {
                                timelineStage: val,
                              })
                            }
                            options={TIMELINE_STAGE_OPTIONS}
                            className="w-[126px]"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAchieveNode(item)}
                            className="h-8 text-[11px] font-medium px-2.5 rounded-[6px] bg-[#E4F0E6] hover:bg-[#D5E9D9] text-[#15803D] cursor-pointer transition-colors"
                          >
                            Achieved
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* My Achievements Archive */}
      {subView === 'achievements' && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-5 space-y-4 surface-specular">
          <div>
            <h2 className="text-sm font-semibold text-[#1C1C1C]">
              My Achievements
            </h2>
            <p className="text-xs text-[#575754] mt-0.5">
              Achieved visions are preserved here so you can see how far you have come.
            </p>
          </div>
          {allAchievements.length === 0 ? (
            <p className="text-xs text-[#575754] py-10 text-center">
              When you complete a vision or goal card, mark it Achieved to archive it here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allAchievements.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-[10px] border border-[#DADDD8] bg-[#EEF0F2]/40 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#15803D] font-semibold">
                      Achieved{' '}
                      {item.achievedAt
                        ? new Date(item.achievedAt).toLocaleDateString()
                        : ''}
                    </span>
                    <h3 className="text-xs font-semibold text-[#1C1C1C] mt-1">
                      {item.data.title || item.data.text || 'Vision'}
                    </h3>
                    {item.data.text && item.data.title && (
                      <p className="text-[11px] text-[#575754] mt-1 line-clamp-3">
                        {item.data.text}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void handleUpdateNode(item.id, {
                        timelineStage: 'working_on',
                        achievedAt: undefined,
                      })
                    }
                    className="self-start text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] underline cursor-pointer"
                  >
                    Restore to active board
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New Board Dialog */}
      <RadixDialog.Root open={newBoardOpen} onOpenChange={setNewBoardOpen}>
        <RadixDialog.Portal>
          <RadixDialog.Overlay className="fixed inset-0 z-50 bg-[#1C1C1C]/30 backdrop-blur-[1px]" />
          <RadixDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-[14px] border border-[#DADDD8] bg-[#FAFAFF] p-5 shadow-lg space-y-4">
            <RadixDialog.Title className="text-sm font-semibold text-[#1C1C1C]">
              Create Vision Board
            </RadixDialog.Title>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#575754]">
                  Category
                </label>
                <Select
                  ariaLabel="Board category"
                  size="sm"
                  searchable={false}
                  value={newBoardCategory}
                  onChange={setNewBoardCategory}
                  options={BOARD_CATEGORY_OPTIONS}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#575754]">
                  Board Title
                </label>
                <input
                  type="text"
                  value={newBoardTitle}
                  onChange={(e) => setNewBoardTitle(e.target.value)}
                  placeholder={newBoardCategory}
                  className="w-full h-9 px-2.5 text-xs rounded-[7px] bg-[#FAFAFF] border border-[#DADDD8] text-[#1C1C1C] outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewBoardOpen(false)}
                className="h-8 px-3 text-xs rounded-[6px] bg-[#EEF0F2] text-[#1C1C1C] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleCreateBoard()}
                className="h-8 px-3 text-xs font-medium rounded-[6px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer"
              >
                Create Board
              </button>
            </div>
          </RadixDialog.Content>
        </RadixDialog.Portal>
      </RadixDialog.Root>
    </div>
  )
}
