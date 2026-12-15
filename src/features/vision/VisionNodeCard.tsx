import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import { ChevronDownIcon } from '../../components/icons/Icons'
import { DatePicker } from '../../components/ui/DatePicker'
import { Select } from '../../components/ui/Select'
import { formatDurationMs, useMediaUrl } from '../../lib/mediaStorage'
import type {
  VisionGoalMilestone,
  VisionNode,
  VisionNodeData,
  VisionTimelineStage,
} from '../../types/domain'
import { STICKY_COLORS, TIMELINE_STAGES } from './visionDefaults'

interface VisionNodeCardProps {
  node: VisionNode
  selected: boolean
  isConnectingSource: boolean
  isConnectingMode: boolean
  onPointerDownMove: (e: ReactPointerEvent<HTMLDivElement>, node: VisionNode) => void
  onPointerDownResize: (e: ReactPointerEvent<HTMLButtonElement>, node: VisionNode) => void
  onSelectForConnect: (nodeId: string) => void
  onUpdateNode: (id: string, patch: Partial<VisionNode>) => void
  onUpdateData: (id: string, dataPatch: Partial<VisionNodeData>) => void
  onDeleteNode: (node: VisionNode) => void
  onAchieveNode: (node: VisionNode) => void
}

const STAGE_OPTIONS = TIMELINE_STAGES.filter((s) => s.id !== 'achieved').map(
  (s) => ({ value: s.id, label: s.label }),
)

function MediaImageContent({
  assetId,
  crop,
  title,
}: {
  assetId?: string
  crop?: { x: number; y: number; w: number; h: number }
  title?: string
}) {
  const url = useMediaUrl(assetId)
  if (!url) {
    return (
      <div className="w-full h-full flex items-center justify-center text-[11px] text-[#575754] bg-[#EEF0F2]">
        Loading image...
      </div>
    )
  }

  const objectPosition = crop
    ? `${Math.round(crop.x * 100)}% ${Math.round(crop.y * 100)}%`
    : '50% 50%'

  return (
    <img
      src={url}
      alt={title || 'Vision image'}
      draggable={false}
      style={{ objectPosition }}
      className="w-full h-full object-cover select-none pointer-events-none"
    />
  )
}

function MediaAudioContent({
  assetId,
  title,
  fileName,
  durationMs,
  isVoiceNote,
}: {
  assetId?: string
  title?: string
  fileName?: string
  durationMs?: number
  isVoiceNote: boolean
}) {
  const url = useMediaUrl(assetId)
  return (
    <div
      data-no-drag="true"
      className="flex flex-col justify-between h-full p-3.5 gap-2"
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="h-2 w-2 rounded-full bg-[#1C1C1C] shrink-0" />
          <span className="text-xs font-semibold text-[#1C1C1C] truncate">
            {title || fileName || (isVoiceNote ? 'Voice Note' : 'Audio Track')}
          </span>
        </div>
        {durationMs ? (
          <span className="text-[11px] tabular-nums text-[#575754] shrink-0">
            {formatDurationMs(durationMs)}
          </span>
        ) : null}
      </div>
      {url ? (
        <audio controls src={url} preload="metadata" className="w-full h-8" />
      ) : (
        <span className="text-[11px] text-[#575754]">Loading audio...</span>
      )}
    </div>
  )
}

export function VisionNodeCard({
  node,
  selected,
  isConnectingSource,
  isConnectingMode,
  onPointerDownMove,
  onPointerDownResize,
  onSelectForConnect,
  onUpdateNode,
  onUpdateData,
  onDeleteNode,
  onAchieveNode,
}: VisionNodeCardProps) {
  const [newMilestone, setNewMilestone] = useState('')
  const [cropPresetOpen, setCropPresetOpen] = useState(false)
  const [milestonesExpanded, setMilestonesExpanded] = useState(false)

  const stickyPalette =
    STICKY_COLORS.find((c) => c.id === node.data.color) ?? STICKY_COLORS[0]

  const isFrame = node.type === 'frame'

  function handleAddMilestone() {
    const trimmed = newMilestone.trim()
    if (!trimmed) return
    const nextMilestones: VisionGoalMilestone[] = [
      ...(node.data.milestones ?? []),
      { id: `ms-${crypto.randomUUID().slice(0, 8)}`, title: trimmed, done: false },
    ]
    const doneCount = nextMilestones.filter((m) => m.done).length
    const progress = Math.round((doneCount / nextMilestones.length) * 100)
    onUpdateData(node.id, { milestones: nextMilestones, progress })
    setNewMilestone('')
  }

  function handleToggleMilestone(msId: string) {
    const nextMilestones = (node.data.milestones ?? []).map((m) =>
      m.id === msId ? { ...m, done: !m.done } : m,
    )
    const doneCount = nextMilestones.filter((m) => m.done).length
    const progress =
      nextMilestones.length > 0
        ? Math.round((doneCount / nextMilestones.length) * 100)
        : 0
    onUpdateData(node.id, { milestones: nextMilestones, progress })
  }

  const stickyColorClass =
    node.type === 'sticky'
      ? stickyPalette.id === 'sage'
        ? 'bg-[#E4F0E6] border-[#C9DFCD] text-[#1C1C1C] dark:bg-[#1C2A21] dark:border-[#2D4636]'
        : stickyPalette.id === 'sky'
          ? 'bg-[#E4EEF7] border-[#C7DAEC] text-[#1C1C1C] dark:bg-[#1C2633] dark:border-[#2C3D52]'
          : stickyPalette.id === 'blush'
            ? 'bg-[#F6E5E8] border-[#E4C9CE] text-[#1C1C1C] dark:bg-[#2D1F24] dark:border-[#4A3139]'
            : stickyPalette.id === 'lavender'
              ? 'bg-[#ECE7F6] border-[#D5CBEB] text-[#1C1C1C] dark:bg-[#252031] dark:border-[#3C3352]'
              : 'bg-[#F7F3D7] border-[#E5DEC0] text-[#1C1C1C] dark:bg-[#2A261B] dark:border-[#443E2B]'
      : ''

  const baseSurfaceClass =
    node.type === 'sticky'
      ? `shadow-[0_4px_16px_rgba(28,28,28,0.06)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)] ${stickyColorClass}`
      : isFrame
        ? 'bg-[#EEF0F2]/30 backdrop-blur-[2px] border-dashed border-[#DADDD8] rounded-[16px]'
        : 'bg-[#FAFAFF] border-[#DADDD8] surface-specular'

  const stageLabel =
    STAGE_OPTIONS.find((s) => s.value === node.timelineStage)?.label ??
    'Working On'

  return (
    <div
      onPointerDown={(e) => {
        if (isConnectingMode) {
          e.stopPropagation()
          onSelectForConnect(node.id)
          return
        }
        onPointerDownMove(e, node)
      }}
      style={{
        transform: `translate3d(${node.x}px, ${node.y}px, 0)`,
        width: node.width,
        ...(node.type === 'goal'
          ? { minHeight: node.height, height: 'auto' }
          : { height: node.height }),
        zIndex: isFrame ? 0 : selected ? node.zIndex + 50 : node.zIndex,
      }}
      className={[
        'absolute top-0 left-0 rounded-[12px] border transition-shadow duration-100 flex flex-col group',
        baseSurfaceClass,
        selected
          ? 'ring-2 ring-[#1C1C1C] ring-offset-2 ring-offset-[#FAFAFF] dark:ring-offset-[#111113]'
          : '',
        isConnectingSource ? 'ring-2 ring-[#1D4ED8]' : '',
        node.locked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing',
      ].join(' ')}
    >
      {/* Floating action bar with invisible pb-3 hover bridge so cursor never loses hover */}
      <div
        data-no-drag="true"
        onPointerDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className={[
          'absolute -top-12 left-0 pb-3 z-30 transition-opacity duration-150',
          selected
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto',
        ].join(' ')}
      >
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[10px] bg-[#FAFAFF] border border-[#DADDD8] shadow-[0_8px_24px_rgba(28,28,28,0.12)] surface-specular whitespace-nowrap">
          <div className="w-[126px]">
            <Select<VisionTimelineStage>
              ariaLabel="Vision timeline stage"
              size="sm"
              searchable={false}
              value={
                node.timelineStage === 'achieved'
                  ? 'working_on'
                  : node.timelineStage
              }
              onChange={(val) =>
                onUpdateNode(node.id, { timelineStage: val })
              }
              options={STAGE_OPTIONS}
            />
          </div>

          {node.type === 'sticky' && (
            <div className="flex items-center gap-1 px-1.5 border-l border-[#DADDD8]">
              {STICKY_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={`Color: ${c.id}`}
                  onClick={() => onUpdateData(node.id, { color: c.id })}
                  style={{ backgroundColor: c.bg }}
                  className={[
                    'w-4 h-4 rounded-full border border-[#1C1C1C]/20 cursor-pointer transition-transform hover:scale-110',
                    node.data.color === c.id
                      ? 'ring-2 ring-[#1C1C1C] ring-offset-1'
                      : '',
                  ].join(' ')}
                />
              ))}
            </div>
          )}

          {node.type === 'image' && (
            <button
              type="button"
              onClick={() => setCropPresetOpen((v) => !v)}
              className="px-2.5 h-7 text-[11px] font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] text-[#1C1C1C] cursor-pointer transition-colors"
            >
              Crop
            </button>
          )}

          <button
            type="button"
            onClick={() => onSelectForConnect(node.id)}
            title="Connect to another element"
            className="px-2.5 h-7 text-[11px] font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] text-[#1C1C1C] cursor-pointer transition-colors"
          >
            Connect
          </button>

          <button
            type="button"
            onClick={() => onUpdateNode(node.id, { locked: !node.locked })}
            title={node.locked ? 'Unlock position' : 'Lock position'}
            className={[
              'px-2.5 h-7 text-[11px] font-medium rounded-[6px] cursor-pointer transition-colors',
              node.locked
                ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                : 'bg-[#EEF0F2] hover:bg-[#ECEBE4] text-[#1C1C1C]',
            ].join(' ')}
          >
            {node.locked ? 'Locked' : 'Lock'}
          </button>

          {node.type !== 'frame' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onAchieveNode(node)
              }}
              title="Move to My Achievements"
              className="px-2.5 h-7 text-[11px] font-medium rounded-[6px] bg-[#E4F0E6] hover:bg-[#D5E9D9] dark:bg-[#15803D]/20 dark:hover:bg-[#15803D]/30 text-[#15803D] cursor-pointer transition-colors"
            >
              Achieve
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onDeleteNode(node)
            }}
            title="Remove element"
            className="px-2.5 h-7 text-[11px] font-medium rounded-[6px] bg-[#F6E5E8] hover:bg-[#EED5DA] dark:bg-[#BE123C]/20 dark:hover:bg-[#BE123C]/30 text-[#BE123C] cursor-pointer transition-colors"
          >
            Delete
          </button>
        </div>
      </div>

      {/* Node Body */}
      {node.type === 'sticky' && (
        <div className="flex flex-col h-full p-3.5 gap-2">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#DADDD8]">
            <input
              data-no-drag="true"
              type="text"
              value={node.data.title ?? ''}
              placeholder="Vision or thought..."
              onChange={(e) => onUpdateData(node.id, { title: e.target.value })}
              className="flex-1 min-w-0 bg-transparent text-[13px] font-semibold tracking-[-0.01em] text-[#1C1C1C] placeholder:text-[#575754]/60 outline-none"
            />
            <span className="h-2 w-2 rounded-full bg-[#575754]/40 shrink-0" />
          </div>
          <textarea
            data-no-drag="true"
            value={node.data.text ?? ''}
            placeholder="Write an affirmation, dream, or reminder..."
            onChange={(e) => onUpdateData(node.id, { text: e.target.value })}
            className="flex-1 w-full resize-none bg-transparent text-xs leading-[1.6] text-[#1C1C1C] placeholder:text-[#575754]/60 outline-none"
          />
          <div className="flex items-center justify-between pt-1 text-[10px] font-medium text-[#575754]">
            <span>{stageLabel}</span>
            {node.locked && <span>Locked</span>}
          </div>
        </div>
      )}

      {node.type === 'richtext' && (
        <div className="flex flex-col h-full p-3.5 gap-2">
          <input
            data-no-drag="true"
            type="text"
            value={node.data.title ?? ''}
            placeholder="Plan title"
            onChange={(e) => onUpdateData(node.id, { title: e.target.value })}
            className="w-full bg-transparent text-sm font-semibold tracking-[-0.015em] text-[#1C1C1C] border-b border-[#DADDD8] pb-1.5 outline-none"
          />
          <textarea
            data-no-drag="true"
            value={node.data.text ?? ''}
            placeholder="Detailed goals, steps, and personal notes..."
            onChange={(e) => onUpdateData(node.id, { text: e.target.value })}
            className="flex-1 w-full resize-none bg-transparent text-xs leading-[1.6] text-[#1C1C1C] outline-none"
          />
        </div>
      )}

      {node.type === 'image' && (
        <div className="relative w-full h-full rounded-[11px] overflow-hidden">
          <MediaImageContent
            assetId={node.data.assetId}
            crop={node.data.crop}
            title={node.data.title}
          />
          {cropPresetOpen && (
            <div
              data-no-drag="true"
              className="absolute bottom-2.5 left-2.5 right-2.5 p-2 rounded-[8px] bg-[#FAFAFF]/95 border border-[#DADDD8] shadow-sm flex items-center justify-between gap-2 text-[11px]"
            >
              <span className="text-[#575754] font-medium">Focus:</span>
              <div className="flex items-center gap-1">
                {[
                  { label: 'Center', x: 0.5, y: 0.5 },
                  { label: 'Top', x: 0.5, y: 0.15 },
                  { label: 'Bottom', x: 0.5, y: 0.85 },
                ].map((pos) => (
                  <button
                    key={pos.label}
                    type="button"
                    onClick={() =>
                      onUpdateData(node.id, {
                        crop: { x: pos.x, y: pos.y, w: 1, h: 1 },
                      })
                    }
                    className="px-2 py-1 rounded-[5px] bg-[#EEF0F2] hover:bg-[#ECEBE4] text-[#1C1C1C] font-medium cursor-pointer"
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {(node.type === 'audio' || node.type === 'voicenote') && (
        <MediaAudioContent
          assetId={node.data.assetId}
          title={node.data.title}
          fileName={node.data.fileName}
          durationMs={node.data.durationMs}
          isVoiceNote={node.type === 'voicenote'}
        />
      )}

      {node.type === 'goal' && (() => {
        const milestones = node.data.milestones ?? []
        const hasMoreMilestones = milestones.length > 2
        const visibleMilestones = milestonesExpanded
          ? milestones
          : milestones.slice(0, 2)

        return (
          <div className="flex flex-col p-3.5 gap-2.5">
            <div
              data-no-drag="true"
              onPointerDown={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-2"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-[5px] bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                Goal
              </span>
              <DatePicker
                ariaLabel="Goal target date"
                size="sm"
                optional
                align="right"
                placeholder="Target date"
                value={node.data.targetDate ?? ''}
                onChange={(iso) => onUpdateData(node.id, { targetDate: iso })}
                className="w-[140px]"
              />
            </div>

            <input
              data-no-drag="true"
              onPointerDown={(e) => e.stopPropagation()}
              type="text"
              value={node.data.title ?? ''}
              placeholder="Your goal..."
              onChange={(e) => onUpdateData(node.id, { title: e.target.value })}
              className="w-full bg-transparent text-[13px] font-semibold tracking-[-0.01em] text-[#1C1C1C] outline-none select-text cursor-text"
            />

            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-[#EEF0F2] overflow-hidden">
                <div
                  className="h-full bg-[#1C1C1C] transition-all duration-200"
                  style={{ width: `${node.data.progress ?? 0}%` }}
                />
              </div>
              <span className="text-[10px] font-medium tabular-nums text-[#575754]">
                {node.data.progress ?? 0}%
              </span>
            </div>

            {milestones.length > 0 && (
              <div
                data-no-drag="true"
                onPointerDown={(e) => e.stopPropagation()}
                className="space-y-1.5"
              >
                {visibleMilestones.map((ms) => (
                  <label
                    key={ms.id}
                    className="flex items-center gap-2 text-xs text-[#1C1C1C] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={ms.done}
                      onChange={() => handleToggleMilestone(ms.id)}
                      className="rounded border-[#DADDD8] accent-[#1C1C1C] shrink-0"
                    />
                    <span
                      className={`select-text cursor-text ${
                        ms.done ? 'line-through text-[#575754]' : ''
                      }`}
                    >
                      {ms.title}
                    </span>
                  </label>
                ))}

                {hasMoreMilestones && (
                  <button
                    type="button"
                    onClick={() => setMilestonesExpanded((v) => !v)}
                    className="inline-flex items-center gap-1 pt-0.5 text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <ChevronDownIcon
                      size={12}
                      className={`transition-transform duration-150 ${
                        milestonesExpanded ? 'rotate-180' : ''
                      }`}
                    />
                    {milestonesExpanded
                      ? 'Show less'
                      : `${milestones.length - 2} more`}
                  </button>
                )}
              </div>
            )}

            <div
              data-no-drag="true"
              onPointerDown={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5 pt-1.5 border-t border-[#DADDD8]"
            >
              <input
                type="text"
                value={newMilestone}
                onChange={(e) => setNewMilestone(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddMilestone()
                  }
                }}
                placeholder="Add milestone..."
                className="flex-1 min-w-0 text-xs bg-transparent text-[#1C1C1C] outline-none select-text cursor-text"
              />
              <button
                type="button"
                onClick={handleAddMilestone}
                className="text-[11px] font-medium px-2.5 py-1 rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] text-[#1C1C1C] border border-[#DADDD8] cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>
        )
      })()}

      {node.type === 'frame' && (
        <div className="px-3.5 py-2.5 border-b border-dashed border-[#DADDD8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="h-2 w-2 rounded-sm bg-[#575754]/50 shrink-0" />
            <input
              data-no-drag="true"
              type="text"
              value={node.data.title ?? ''}
              placeholder="Area of Life (e.g. Career)"
              onChange={(e) => onUpdateData(node.id, { title: e.target.value })}
              className="w-full bg-transparent text-[11px] font-semibold uppercase tracking-wider text-[#575754] outline-none"
            />
          </div>
        </div>
      )}

      {node.type === 'link' && (() => {
        const rawUrl = (node.data.url ?? '').trim()
        const isValidUrl = /^https?:\/\//i.test(rawUrl)
        let hostname = ''
        if (isValidUrl) {
          try {
            hostname = new URL(rawUrl).hostname.replace(/^www\./, '')
          } catch {
            hostname = ''
          }
        }
        return (
          <div
            data-no-drag="true"
            className="flex flex-col h-full p-3.5 justify-between gap-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {hostname ? (
                  <img
                    src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=32`}
                    alt=""
                    className="w-4 h-4 rounded-[4px] shrink-0 bg-[#EEF0F2]"
                  />
                ) : (
                  <span className="w-4 h-4 rounded-[4px] bg-[#EEF0F2] border border-[#DADDD8] shrink-0 inline-flex items-center justify-center text-[9px] font-bold text-[#575754]">
                    ↗
                  </span>
                )}
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#575754] truncate">
                  {hostname || 'Resource Link'}
                </span>
              </div>
              {isValidUrl && (
                <a
                  href={rawUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="shrink-0 h-6 px-2 inline-flex items-center gap-1 rounded-[5px] bg-[#1C1C1C] text-[#FAFAFF] text-[10px] font-medium hover:opacity-90 transition-opacity"
                >
                  Open ↗
                </a>
              )}
            </div>

            <input
              type="text"
              value={node.data.title ?? ''}
              placeholder="Resource title..."
              onChange={(e) => onUpdateData(node.id, { title: e.target.value })}
              className="text-[13px] font-semibold tracking-[-0.01em] text-[#1C1C1C] placeholder:text-[#575754]/55 bg-transparent outline-none"
            />

            <input
              type="url"
              value={node.data.url ?? ''}
              placeholder="Paste https:// link..."
              onChange={(e) => onUpdateData(node.id, { url: e.target.value })}
              className="text-[11px] text-[#1D4ED8] bg-[#EEF0F2]/80 focus:bg-[#FAFAFF] px-2.5 py-1.5 rounded-[7px] border border-[#DADDD8] focus:border-[#1C1C1C] outline-none transition-colors"
            />
          </div>
        )
      })()}

      {node.type === 'drawing' && (
        <svg
          viewBox={`0 0 ${Math.max(1, node.width)} ${Math.max(1, node.height)}`}
          className="w-full h-full overflow-visible pointer-events-none"
        >
          {(node.data.strokes ?? []).map((stroke, i) => {
            if (stroke.points.length < 2) return null
            const d = stroke.points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
              .join(' ')
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke={
                  !stroke.color || stroke.color === '#1C1C1C'
                    ? 'currentColor'
                    : stroke.color
                }
                strokeWidth={stroke.strokeWidth || 2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-[#1C1C1C]"
              />
            )
          })}
        </svg>
      )}

      {/* Resize handle */}
      {!node.locked && (
        <button
          type="button"
          data-no-drag="true"
          aria-label="Resize element"
          onPointerDown={(e) => onPointerDownResize(e, node)}
          className={[
            'absolute bottom-1.5 right-1.5 w-4 h-4 rounded-sm cursor-nwse-resize flex items-end justify-end p-0.5 text-[#575754] transition-opacity',
            selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          ].join(' ')}
        >
          <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-[#575754]" />
        </button>
      )}
    </div>
  )
}
