import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'
import type {
  VisionEdge,
  VisionNode,
  VisionNodeData,
  VisionViewport,
} from '../../types/domain'
import { VisionNodeCard } from './VisionNodeCard'

interface VisionCanvasProps {
  nodes: VisionNode[]
  edges: VisionEdge[]
  viewport: VisionViewport
  drawMode: boolean
  connectSourceId: string | null
  selectedIds: string[]
  onSelectIds: (ids: string[]) => void
  onViewportChange: (vp: VisionViewport) => void
  onUpdateNode: (id: string, patch: Partial<VisionNode>) => void
  onUpdateNodesBatch: (updates: Array<{ id: string; patch: Partial<VisionNode> }>) => void
  onUpdateData: (id: string, dataPatch: Partial<VisionNodeData>) => void
  onDeleteNode: (node: VisionNode) => void
  onAchieveNode: (node: VisionNode) => void
  onSelectForConnect: (nodeId: string) => void
  onDeleteEdge: (edgeId: string) => void
  onCreateDrawing: (
    bounds: { x: number; y: number; width: number; height: number },
    points: Array<{ x: number; y: number }>,
  ) => void
  onDropMediaFiles: (files: FileList, canvasX: number, canvasY: number) => void
}

type InteractionState =
  | { kind: 'idle' }
  | {
      kind: 'pan'
      startX: number
      startY: number
      origVpX: number
      origVpY: number
    }
  | {
      kind: 'move'
      startClientX: number
      startClientY: number
      initialPositions: Array<{ id: string; x: number; y: number }>
    }
  | {
      kind: 'resize'
      nodeId: string
      startClientX: number
      startClientY: number
      origW: number
      origH: number
    }
  | {
      kind: 'marquee'
      startX: number
      startY: number
      curX: number
      curY: number
    }
  | {
      kind: 'draw'
      points: Array<{ x: number; y: number }>
    }

export function VisionCanvas({
  nodes,
  edges,
  viewport,
  drawMode,
  connectSourceId,
  selectedIds,
  onSelectIds,
  onViewportChange,
  onUpdateNode,
  onUpdateNodesBatch,
  onUpdateData,
  onDeleteNode,
  onAchieveNode,
  onSelectForConnect,
  onDeleteEdge,
  onCreateDrawing,
  onDropMediaFiles,
}: VisionCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [interaction, setInteraction] = useState<InteractionState>({
    kind: 'idle',
  })
  const [spacePressed, setSpacePressed] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        setSpacePressed(true)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [])

  const clientToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return { x: 0, y: 0 }
      return {
        x: (clientX - rect.left - viewport.x) / viewport.zoom,
        y: (clientY - rect.top - viewport.y) / viewport.zoom,
      }
    },
    [viewport],
  )

  function handleWheel(e: ReactWheelEvent<HTMLDivElement>) {
    e.preventDefault()
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return

    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const zoomFactor = e.deltaY < 0 ? 1.08 : 0.92
      const nextZoom = Math.min(2.5, Math.max(0.25, viewport.zoom * zoomFactor))
      const mouseX = e.clientX - rect.left
      const mouseY = e.clientY - rect.top
      const scaleChange = nextZoom / viewport.zoom
      const nextX = mouseX - (mouseX - viewport.x) * scaleChange
      const nextY = mouseY - (mouseY - viewport.y) * scaleChange
      onViewportChange({ x: nextX, y: nextY, zoom: nextZoom })
    }
  }

  function handleCanvasPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.button === 1 || spacePressed) {
      e.preventDefault()
      setInteraction({
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origVpX: viewport.x,
        origVpY: viewport.y,
      })
      return
    }

    if (drawMode && e.button === 0) {
      const pt = clientToCanvas(e.clientX, e.clientY)
      setInteraction({ kind: 'draw', points: [pt] })
      return
    }

    if (e.button === 0) {
      if (e.shiftKey) {
        const pt = clientToCanvas(e.clientX, e.clientY)
        setInteraction({
          kind: 'marquee',
          startX: pt.x,
          startY: pt.y,
          curX: pt.x,
          curY: pt.y,
        })
      } else {
        onSelectIds([])
        setInteraction({
          kind: 'pan',
          startX: e.clientX,
          startY: e.clientY,
          origVpX: viewport.x,
          origVpY: viewport.y,
        })
      }
    }
  }

  function handleNodePointerDownMove(
    e: ReactPointerEvent<HTMLDivElement>,
    node: VisionNode,
  ) {
    const target = e.target as HTMLElement
    if (target.closest('[data-no-drag="true"]')) {
      return
    }
    if (spacePressed || drawMode) return

    e.stopPropagation()

    let nextSelected = selectedIds
    if (e.shiftKey) {
      nextSelected = selectedIds.includes(node.id)
        ? selectedIds.filter((id) => id !== node.id)
        : [...selectedIds, node.id]
      onSelectIds(nextSelected)
    } else if (!selectedIds.includes(node.id)) {
      nextSelected = [node.id]
      onSelectIds(nextSelected)
    }

    if (node.locked) return

    const movingIds = new Set(nextSelected)
    const initialPositions = nodes
      .filter((n) => movingIds.has(n.id) && !n.locked)
      .map((n) => ({ id: n.id, x: n.x, y: n.y }))

    setInteraction({
      kind: 'move',
      startClientX: e.clientX,
      startClientY: e.clientY,
      initialPositions,
    })
  }

  function handleNodePointerDownResize(
    e: ReactPointerEvent<HTMLButtonElement>,
    node: VisionNode,
  ) {
    e.stopPropagation()
    if (node.locked) return
    setInteraction({
      kind: 'resize',
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origW: node.width,
      origH: node.height,
    })
  }

  function handlePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (interaction.kind === 'idle') return

    if (interaction.kind === 'pan') {
      const dx = e.clientX - interaction.startX
      const dy = e.clientY - interaction.startY
      onViewportChange({
        ...viewport,
        x: interaction.origVpX + dx,
        y: interaction.origVpY + dy,
      })
      return
    }

    if (interaction.kind === 'move') {
      const dx = (e.clientX - interaction.startClientX) / viewport.zoom
      const dy = (e.clientY - interaction.startClientY) / viewport.zoom
      onUpdateNodesBatch(
        interaction.initialPositions.map((pos) => ({
          id: pos.id,
          patch: { x: Math.round(pos.x + dx), y: Math.round(pos.y + dy) },
        })),
      )
      return
    }

    if (interaction.kind === 'resize') {
      const dx = (e.clientX - interaction.startClientX) / viewport.zoom
      const dy = (e.clientY - interaction.startClientY) / viewport.zoom
      onUpdateNode(interaction.nodeId, {
        width: Math.max(140, Math.round(interaction.origW + dx)),
        height: Math.max(88, Math.round(interaction.origH + dy)),
      })
      return
    }

    if (interaction.kind === 'marquee') {
      const pt = clientToCanvas(e.clientX, e.clientY)
      setInteraction({ ...interaction, curX: pt.x, curY: pt.y })
      return
    }

    if (interaction.kind === 'draw') {
      const pt = clientToCanvas(e.clientX, e.clientY)
      setInteraction({
        kind: 'draw',
        points: [...interaction.points, pt],
      })
    }
  }

  function handlePointerUp() {
    if (interaction.kind === 'marquee') {
      const minX = Math.min(interaction.startX, interaction.curX)
      const maxX = Math.max(interaction.startX, interaction.curX)
      const minY = Math.min(interaction.startY, interaction.curY)
      const maxY = Math.max(interaction.startY, interaction.curY)
      const hits = nodes
        .filter(
          (n) =>
            n.x + n.width >= minX &&
            n.x <= maxX &&
            n.y + n.height >= minY &&
            n.y <= maxY,
        )
        .map((n) => n.id)
      onSelectIds(hits)
    } else if (interaction.kind === 'draw' && interaction.points.length >= 2) {
      const xs = interaction.points.map((p) => p.x)
      const ys = interaction.points.map((p) => p.y)
      const minX = Math.min(...xs) - 8
      const minY = Math.min(...ys) - 8
      const maxX = Math.max(...xs) + 8
      const maxY = Math.max(...ys) + 8
      const width = Math.max(40, Math.round(maxX - minX))
      const height = Math.max(40, Math.round(maxY - minY))
      const localPoints = interaction.points.map((p) => ({
        x: Math.round(p.x - minX),
        y: Math.round(p.y - minY),
      }))
      onCreateDrawing(
        { x: Math.round(minX), y: Math.round(minY), width, height },
        localPoints,
      )
    }
    setInteraction({ kind: 'idle' })
  }

  function handleDrop(e: ReactDragEvent<HTMLDivElement>) {
    e.preventDefault()
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return
    const pt = clientToCanvas(e.clientX, e.clientY)
    onDropMediaFiles(e.dataTransfer.files, pt.x, pt.y)
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]))

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className={[
        'relative w-full h-full overflow-hidden select-none touch-none bg-[#F6F7F9] dark:bg-[#111113]',
        drawMode
          ? 'cursor-crosshair'
          : spacePressed
            ? 'cursor-grab'
            : 'cursor-default',
      ].join(' ')}
      style={{
        backgroundImage: [
          'radial-gradient(ellipse at 50% 35%, transparent 45%, rgba(28, 28, 28, 0.035) 100%)',
          'radial-gradient(circle, rgba(87, 87, 84, 0.24) 1px, transparent 1px)',
        ].join(', '),
        backgroundSize: `100% 100%, ${Math.round(24 * viewport.zoom)}px ${Math.round(24 * viewport.zoom)}px`,
        backgroundPosition: `0 0, ${viewport.x}px ${viewport.y}px`,
      }}
    >
      {/* Transformed Canvas Layer */}
      <div
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0 w-0 h-0"
      >
        {/* SVG Edges Layer */}
        <svg className="absolute top-0 left-0 overflow-visible pointer-events-none">
          <defs>
            <marker
              id="vision-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="3"
              orient="auto"
            >
              <path
                d="M0,0 L0,6 L6,3 z"
                fill="currentColor"
                className="text-[#575754]"
              />
            </marker>
          </defs>
          {edges.map((edge) => {
            const from = nodeMap.get(edge.fromNodeId)
            const to = nodeMap.get(edge.toNodeId)
            if (!from || !to) return null
            const x1 = from.x + from.width / 2
            const y1 = from.y + from.height / 2
            const x2 = to.x + to.width / 2
            const y2 = to.y + to.height / 2
            const cx = (x1 + x2) / 2
            const d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`
            return (
              <g
                key={edge.id}
                className="pointer-events-auto cursor-pointer group/edge"
              >
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  onClick={(e) => {
                    e.stopPropagation()
                    onDeleteEdge(edge.id)
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={0.65}
                  strokeWidth={1.75}
                  strokeDasharray={edge.style === 'dashed' ? '6 4' : undefined}
                  markerEnd="url(#vision-arrow)"
                  className="text-[#575754] transition-colors group-hover/edge:text-[#BE123C]"
                />
              </g>
            )
          })}

          {/* Active Freehand Drawing Preview */}
          {interaction.kind === 'draw' && interaction.points.length >= 2 && (
            <path
              d={interaction.points
                .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                .join(' ')}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-[#1C1C1C]"
            />
          )}

          {/* Marquee Selection Box */}
          {interaction.kind === 'marquee' && (
            <rect
              x={Math.min(interaction.startX, interaction.curX)}
              y={Math.min(interaction.startY, interaction.curY)}
              width={Math.abs(interaction.curX - interaction.startX)}
              height={Math.abs(interaction.curY - interaction.startY)}
              fill="rgba(29, 78, 216, 0.08)"
              stroke="#1D4ED8"
              strokeWidth={1}
              strokeDasharray="4 3"
            />
          )}
        </svg>

        {/* Nodes */}
        {nodes.map((node) => (
          <VisionNodeCard
            key={node.id}
            node={node}
            selected={selectedIds.includes(node.id)}
            isConnectingSource={connectSourceId === node.id}
            isConnectingMode={Boolean(connectSourceId)}
            onPointerDownMove={handleNodePointerDownMove}
            onPointerDownResize={handleNodePointerDownResize}
            onSelectForConnect={onSelectForConnect}
            onUpdateNode={onUpdateNode}
            onUpdateData={onUpdateData}
            onDeleteNode={onDeleteNode}
            onAchieveNode={onAchieveNode}
          />
        ))}
      </div>
    </div>
  )
}
