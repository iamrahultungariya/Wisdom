import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  startOfMonth,
} from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../../db/dexie'
import { MANIFEST_METHODS } from './manifestPresets'

export function ManifestHistory() {
  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(new Date()))
  const [selectedDay, setSelectedDay] = useState<string | null>(null)

  const entries = useLiveQuery(
    () =>
      db.manifestEntries
        .orderBy('createdAt')
        .reverse()
        .filter((e) => !e.archivedAt && !e.isLockedLetter)
        .toArray(),
    [],
    [],
  )

  const achievedVisions = useLiveQuery(
    () =>
      db.visionNodes
        .where('timelineStage')
        .equals('achieved')
        .toArray(),
    [],
    [],
  )

  const entryDates = useMemo(() => {
    const set = new Set<string>()
    for (const e of entries) set.add(e.date)
    return set
  }, [entries])

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfMonth(monthCursor),
        end: endOfMonth(monthCursor),
      }),
    [monthCursor],
  )

  const leadingBlanks = getDay(startOfMonth(monthCursor))

  const visibleEntries = useMemo(
    () =>
      selectedDay
        ? entries.filter((e) => e.date === selectedDay)
        : entries,
    [entries, selectedDay],
  )

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Calendar */}
      <div className="lg:col-span-5 rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-4 space-y-3 h-fit surface-specular">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-[#1C1C1C]">
            {format(monthCursor, 'MMMM yyyy')}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setMonthCursor(
                  (d) => new Date(d.getFullYear(), d.getMonth() - 1, 1),
                )
              }
              className="h-7 px-2 text-xs rounded bg-[#EEF0F2] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() =>
                setMonthCursor(
                  (d) => new Date(d.getFullYear(), d.getMonth() + 1, 1),
                )
              }
              className="h-7 px-2 text-xs rounded bg-[#EEF0F2] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-[#575754]">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} className="h-8" />
          ))}
          {days.map((day) => {
            const iso = format(day, 'yyyy-MM-dd')
            const hasEntry = entryDates.has(iso)
            const isSelected = selectedDay === iso
            return (
              <button
                key={iso}
                type="button"
                onClick={() =>
                  setSelectedDay((prev) => (prev === iso ? null : iso))
                }
                className={[
                  'h-8 rounded-[6px] text-xs tabular-nums flex flex-col items-center justify-center border cursor-pointer transition-colors',
                  isSelected
                    ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                    : hasEntry
                      ? 'bg-[#E4F0E6] text-[#15803D] border-[#C9DFCD] font-semibold'
                      : 'bg-[#EEF0F2]/50 text-[#1C1C1C] border-transparent hover:border-[#DADDD8]',
                ].join(' ')}
              >
                {format(day, 'd')}
              </button>
            )
          })}
        </div>

        {selectedDay && (
          <button
            type="button"
            onClick={() => setSelectedDay(null)}
            className="text-[11px] text-[#575754] hover:text-[#1C1C1C] underline cursor-pointer"
          >
            Show all entries
          </button>
        )}
      </div>

      {/* Timeline */}
      <div className="lg:col-span-7 space-y-3">
        {achievedVisions.length > 0 && (
          <div className="rounded-[10px] border border-[#C9DFCD] bg-[#E4F0E6]/40 p-3 flex items-center justify-between">
            <span className="text-xs font-medium text-[#15803D]">
              {achievedVisions.length} vision
              {achievedVisions.length === 1 ? '' : 's'} achieved on your journey
            </span>
          </div>
        )}

        {visibleEntries.length === 0 ? (
          <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2]/40 p-8 text-center text-xs text-[#575754]">
            No journal entries for this selection yet.
          </div>
        ) : (
          visibleEntries.map((entry) => {
            const methodLabel =
              MANIFEST_METHODS.find((m) => m.id === entry.method)?.label ??
              entry.method
            return (
              <div
                key={entry.id}
                className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-4 space-y-2.5 surface-specular"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#1C1C1C] tabular-nums">
                      {entry.date}
                    </span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                      {methodLabel}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#575754] tabular-nums">
                    {entry.wordCount} words
                  </span>
                </div>

                {entry.prompts
                  .filter((p) => p.answer.trim())
                  .map((p) => (
                    <div key={p.id} className="space-y-0.5">
                      <p className="text-[11px] font-medium text-[#575754]">
                        {p.question}
                      </p>
                      <p className="text-xs text-[#1C1C1C] whitespace-pre-wrap">
                        {p.answer}
                      </p>
                    </div>
                  ))}

                {entry.body.trim() && (
                  <p className="text-xs leading-relaxed text-[#1C1C1C] whitespace-pre-wrap">
                    {entry.body}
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
