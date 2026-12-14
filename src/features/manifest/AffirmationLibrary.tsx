import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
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
  const [category, setCategory] = useState('Mindset')
  const [recordingForId, setRecordingForId] = useState<string | null>(null)
  const recorderRef = useRef<AudioRecorderSession | null>(null)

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
        <h2 className="text-sm font-semibold text-[#1C1C1C]">
          Personal Affirmation Library
        </h2>
        <p className="text-xs text-[#575754]">
          Create grounded affirmations in your own words and optionally record them in your own voice.
        </p>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleAdd()
            }}
            placeholder="e.g., I show up consistently, even on low-energy days."
            className="flex-1 h-9 px-3 text-xs rounded-[7px] bg-[#EEF0F2] border border-[#DADDD8] text-[#1C1C1C] outline-none"
          />
          <Select
            ariaLabel="Affirmation category"
            size="sm"
            searchable={false}
            value={category}
            onChange={setCategory}
            options={[
              { value: 'Mindset', label: 'Mindset' },
              { value: 'Career', label: 'Career' },
              { value: 'Health', label: 'Health' },
              { value: 'Self-Trust', label: 'Self-Trust' },
            ]}
            className="w-[136px]"
          />
          <button
            type="button"
            onClick={() => void handleAdd()}
            className="h-9 px-3.5 text-xs font-medium rounded-[7px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer shrink-0"
          >
            Add Affirmation
          </button>
        </div>
      </div>

      {affirmations.length === 0 ? (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2]/40 p-8 text-center text-xs text-[#575754]">
          No affirmations yet. Add your first personal affirmation above.
        </div>
      ) : (
        <div className="space-y-2">
          {affirmations.map((item) => (
            <div
              key={item.id}
              className="rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] p-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                    {item.category}
                  </span>
                </div>
                <p className="text-xs font-medium text-[#1C1C1C]">
                  {item.text}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {item.audioAssetId && (
                  <AffirmationAudioPlayer assetId={item.audioAssetId} />
                )}
                <button
                  type="button"
                  onClick={() => void handleToggleVoice(item)}
                  className={[
                    'h-7 px-2.5 text-[11px] font-medium rounded-[6px] border cursor-pointer',
                    recordingForId === item.id
                      ? 'bg-[#BE123C] text-[#FAFAFF] border-[#BE123C] animate-pulse'
                      : 'bg-[#EEF0F2] text-[#1C1C1C] border-[#DADDD8]',
                  ].join(' ')}
                >
                  {recordingForId === item.id
                    ? 'Stop Rec'
                    : item.audioAssetId
                      ? 'Re-record'
                      : 'Record Voice'}
                </button>
                {onInsertIntoEntry && (
                  <button
                    type="button"
                    onClick={() => onInsertIntoEntry(item.text)}
                    className="h-7 px-2.5 text-[11px] font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] text-[#1C1C1C] border border-[#DADDD8] cursor-pointer"
                  >
                    Use Today
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleDelete(item)}
                  className="h-7 px-2 text-[11px] text-[#BE123C] hover:underline cursor-pointer"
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
