import { addDays, format, formatDistanceToNow } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { toast } from 'sonner'
import { db } from '../../db/dexie'
import type { ManifestEntry } from '../../types/domain'

export function FutureLettersPanel() {
  const letters = useLiveQuery(
    () =>
      db.manifestEntries
        .where('method')
        .equals('future_self')
        .filter((e) => !e.archivedAt && Boolean(e.unlockAt))
        .reverse()
        .toArray(),
    [],
    [],
  )

  const [body, setBody] = useState('')
  const [presetDays, setPresetDays] = useState<30 | 90 | 365>(30)

  async function handleSealLetter() {
    const trimmed = body.trim()
    if (!trimmed) {
      toast.error('Write something to your future self first')
      return
    }
    const now = Date.now()
    const unlockDate = addDays(new Date(), presetDays)
    const entry: ManifestEntry = {
      id: `letter-${crypto.randomUUID()}`,
      date: format(new Date(), 'yyyy-MM-dd'),
      mode: 'free',
      method: 'future_self',
      prompts: [],
      body: trimmed,
      wordCount: trimmed.split(/\s+/).filter(Boolean).length,
      unlockAt: unlockDate.getTime(),
      isLockedLetter: true,
      createdAt: now,
      updatedAt: now,
    }
    await db.manifestEntries.put(entry)
    setBody('')
    toast.success(`Letter sealed until ${format(unlockDate, 'MMM d, yyyy')}`)
  }

  return (
    <div className="space-y-4">
      <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-4 sm:p-5 space-y-3.5 surface-specular">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#1C1C1C]">
              Future Self Letters
            </h2>
            <p className="text-xs text-[#575754] mt-0.5">
              Write a time-capsule letter today and unlock it on a future date.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8]">
            {([30, 90, 365] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setPresetDays(days)}
                className={[
                  'h-7 px-2.5 text-xs font-medium rounded-[5px] cursor-pointer transition-colors',
                  presetDays === days
                    ? 'bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] shadow-xs'
                    : 'text-[#575754] border border-transparent hover:text-[#1C1C1C]',
                ].join(' ')}
              >
                {days === 365 ? '1 Year' : `${days} Days`}
              </button>
            ))}
          </div>
        </div>

        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={5}
          placeholder="Dear Future Me..."
          className="w-full p-3.5 text-[13px] leading-relaxed rounded-[9px] bg-[#EEF0F2]/60 border border-[#DADDD8] text-[#1C1C1C] placeholder:text-[#575754]/60 focus:bg-[#FAFAFF] focus:border-[#1C1C1C]/45 outline-none resize-y transition-colors"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] font-medium text-[#575754]">
            Unlocks on {format(addDays(new Date(), presetDays), 'MMMM d, yyyy')}
          </span>
          <button
            type="button"
            onClick={() => void handleSealLetter()}
            className="h-8 px-4 text-xs font-medium rounded-[7px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer hover:opacity-90 transition"
          >
            Seal Letter
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {letters.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#DADDD8] bg-[#EEF0F2]/40 p-8 text-center text-xs text-[#575754]">
            No sealed letters yet. Write one above to send a note ahead in time.
          </div>
        ) : (
          letters.map((letter) => {
            const unlockAt = letter.unlockAt ?? 0
            const isUnlocked = Date.now() >= unlockAt
            return (
              <div
                key={letter.id}
                className={[
                  'rounded-[12px] border border-[#DADDD8] border-l-[3px] bg-[#FAFAFF] p-4 space-y-2 surface-specular',
                  isUnlocked ? 'border-l-[#15803D]' : 'border-l-[#D97706]',
                ].join(' ')}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[#575754] tabular-nums">
                    Written {format(letter.createdAt, 'MMM d, yyyy')}
                  </span>
                  <span
                    className={[
                      'text-[10px] font-semibold px-2 py-0.5 rounded-[5px] border',
                      isUnlocked
                        ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/25'
                        : 'bg-[#FEF3C7] text-[#B45309] border-[#D97706]/40',
                    ].join(' ')}
                  >
                    {isUnlocked
                      ? 'Unlocked'
                      : `Sealed · Unlocks ${formatDistanceToNow(unlockAt, { addSuffix: true })}`}
                  </span>
                </div>
                {isUnlocked ? (
                  <p className="text-[13px] leading-relaxed text-[#1C1C1C] whitespace-pre-wrap">
                    {letter.body}
                  </p>
                ) : (
                  <p className="text-xs italic text-[#575754]">
                    Sealed until {format(unlockAt, 'MMMM d, yyyy')}. Stay
                    patient and keep building.
                  </p>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
