import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import {
  isAudioRecordingSupported,
  startAudioRecording,
  type AudioRecorderSession,
} from '../../lib/audioRecorder'
import { saveMediaBlob, useMediaUrl } from '../../lib/mediaStorage'
import type { AffirmationItem } from '../../types/domain'

const CATEGORIES = ['Mindset', 'Career', 'Health', 'Self-Trust'] as const

function AffirmationAudioPlayer({ assetId }: { assetId: string }) {
  const url = useMediaUrl(assetId)
  if (!url) return null
  return <audio controls src={url} preload="metadata" className="h-7 w-44" />
}

export function AffirmationLibrary({
  onInsertIntoEntry,
}: {
  onInsertIntoEntry?: (text: string) => void
}) {
  const affirmations = useLiveQuery(
    () => db.affirmations.orderBy('createdAt').reverse().toArray(),
    [],
    [],
  )
  const [text, setText] = useState('')
  const [category, setCategory] = useState<string>('Mindset')
  const [filterCat, setFilterCat] = useState<string>('all')
  const [recordingForId, setRecordingForId] = useState<string | null>(null)
  const recorderRef = useRef<AudioRecorderSession | null>(null)

  const filtered = useMemo(() => {
    const list =
      filterCat === 'all'
        ? affirmations
        : filterCat === 'favorites'
          ? affirmations.filter((a) => a.isFavorite)
          : affirmations.filter((a) => a.category === filterCat)
    return [...list].sort(
      (a, b) => Number(b.isFavorite) - Number(a.isFavorite),
    )
  }, [affirmations, filterCat])

  async function handleAdd() {
    const trimmed = text.trim()
    if (!trimmed) return
    const now = Date.now()
    const item: AffirmationItem = {
      id: `aff-${crypto.randomUUID()}`,
      text: trimmed,
      category: category.trim() || 'Mindset',
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    }
    await db.affirmations.put(item)
    setText('')
    toast.success('Affirmation saved')
  }

  async function handleToggleFavorite(item: AffirmationItem) {
    await db.affirmations.update(item.id, {
      isFavorite: !item.isFavorite,
      updatedAt: Date.now(),
    })
  }

  async function handleToggleVoice(item: AffirmationItem) {
    if (recordingForId === item.id && recorderRef.current) {
      try {
        const res = await recorderRef.current.stop()
        recorderRef.current = null
        setRecordingForId(null)
        const media = await saveMediaBlob(
          res.blob,
          `affirmation-${item.id}.webm`,
          res.durationMs,
        )
        await db.affirmations.update(item.id, {
          audioAssetId: media.id,
          updatedAt: Date.now(),
        })
        toast.success('Affirmation audio saved')
      } catch {
        setRecordingForId(null)
      }
      return
    }

    if (!isAudioRecordingSupported()) {
      toast.error('Microphone recording is not supported here')
      return
    }
    try {
      const session = await startAudioRecording()
      recorderRef.current = session
      setRecordingForId(item.id)
    } catch {
      toast.error('Microphone permission denied')
    }
  }

  async function handleDelete(item: AffirmationItem) {
    await db.affirmations.delete(item.id)
    toast('Affirmation removed', {
      action: {
        label: 'Undo',
        onClick: () => void db.affirmations.put(item),
      },
    })
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-4 space-y-3 surface-specular">
        <div>
          <h2 className="text-sm font-semibold text-[#1C1C1C]">
            Personal Affirmation Library
          </h2>
          <p className="text-xs text-[#575754] mt-0.5">
            Write grounded affirmations in your own words and optionally record
            them in your own voice.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleAdd()
            }}
            placeholder="e.g., I show up consistently, even on low-energy days."
            className="flex-1 h-9 px-3 text-xs rounded-[7px] bg-[#EEF0F2] border border-[#DADDD8] text-[#1C1C1C] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] outline-none transition-colors"
          />
          <Select
            ariaLabel="Affirmation category"
            size="sm"
            searchable={false}
            value={category}
            onChange={setCategory}
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
            className="w-full sm:w-[136px]"
          />
          <button
            type="button"
            onClick={() => void handleAdd()}
            className="h-9 px-4 text-xs font-medium rounded-[7px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer hover:opacity-90 transition shrink-0"
          >
            Add
          </button>
        </div>
      </div>

      {/* Category Filters */}
      {affirmations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `All (${affirmations.length})` },
            {
              id: 'favorites',
              label: `Favorites (${affirmations.filter((a) => a.isFavorite).length})`,
            },
            ...CATEGORIES.map((c) => ({ id: c, label: c })),
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterCat(f.id)}
              className={[
                'h-7 px-2.5 rounded-[6px] border text-[11px] font-medium transition-colors cursor-pointer',
                filterCat === f.id
                  ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                  : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]',
              ].join(' ')}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[#DADDD8] bg-[#EEF0F2]/40 p-8 text-center text-xs text-[#575754]">
          {affirmations.length === 0
            ? 'No affirmations yet. Add your first personal affirmation above.'
            : 'No affirmations in this category yet.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 surface-specular"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-[5px] bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                    {item.category}
                  </span>
                  {item.isFavorite && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[5px] bg-[#FEF3C7] text-[#B45309] border border-[#D97706]/40">
                      ★ Pinned
                    </span>
                  )}
                </div>
                <p className="text-[13px] font-medium leading-snug text-[#1C1C1C]">
                  {item.text}
                </p>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                {item.audioAssetId && (
                  <AffirmationAudioPlayer assetId={item.audioAssetId} />
                )}
                <button
                  type="button"
                  onClick={() => void handleToggleFavorite(item)}
                  aria-label={
                    item.isFavorite ? 'Remove favorite' : 'Pin favorite'
                  }
                  className={[
                    'h-7 px-2 text-[11px] font-medium rounded-[6px] border cursor-pointer transition-colors',
                    item.isFavorite
                      ? 'bg-[#FEF3C7] text-[#B45309] border-[#D97706]/45'
                      : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]',
                  ].join(' ')}
                >
                  {item.isFavorite ? '★' : '☆'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleVoice(item)}
                  className={[
                    'h-7 px-2.5 text-[11px] font-medium rounded-[6px] border cursor-pointer transition-colors',
                    recordingForId === item.id
                      ? 'bg-[#BE123C] text-[#FAFAFF] border-[#BE123C] animate-pulse'
                      : 'bg-[#EEF0F2] text-[#1C1C1C] border-[#DADDD8] hover:bg-[#ECEBE4]',
                  ].join(' ')}
                >
                  {recordingForId === item.id
                    ? 'Stop Rec'
                    : item.audioAssetId
                      ? 'Re-record'
                      : 'Record'}
                </button>
                {onInsertIntoEntry && (
                  <button
                    type="button"
                    onClick={() => onInsertIntoEntry(item.text)}
                    className="h-7 px-2.5 text-[11px] font-medium rounded-[6px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer hover:opacity-90 transition"
                  >
                    Use Today
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(item)}
                  className="h-7 px-2 text-[11px] font-medium text-[#BE123C] hover:bg-[#BE123C]/10 rounded-[6px] cursor-pointer transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
