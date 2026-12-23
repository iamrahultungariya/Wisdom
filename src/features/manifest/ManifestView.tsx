import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import type {
  ManifestEntry,
  ManifestMethod,
  ManifestMode,
  ManifestPromptAnswer,
} from '../../types/domain'
import { AffirmationLibrary } from './AffirmationLibrary'
import { FutureLettersPanel } from './FutureLettersPanel'
import { ManifestHistory } from './ManifestHistory'
import { ManifestLockGate } from './ManifestLockGate'
import {
  buildPromptsForMethod,
  countEntryWords,
  getDefaultMethodForMode,
  MANIFEST_METHODS,
} from './manifestPresets'

type ManifestTab = 'write' | 'journey' | 'affirmations' | 'letters'

const TAB_ITEMS: ReadonlyArray<{ id: ManifestTab; label: string }> = [
  { id: 'write', label: 'Write' },
  { id: 'journey', label: 'Journey' },
  { id: 'affirmations', label: 'Affirmations' },
  { id: 'letters', label: 'Future Letters' },
]

const MODE_OPTIONS: ReadonlyArray<{ value: ManifestMode; label: string }> = [
  { value: 'morning', label: 'Morning' },
  { value: 'night', label: 'Night' },
  { value: 'free', label: 'Free writing' },
]

const METHOD_OPTIONS: ReadonlyArray<{ value: ManifestMethod; label: string }> =
  MANIFEST_METHODS.map((m) => ({ value: m.id, label: m.label }))

export function ManifestView() {
  const [todayMeta] = useState(() => {
    const now = new Date()
    return {
      iso: format(now, 'yyyy-MM-dd'),
      label: format(now, 'EEEE, d MMMM'),
    }
  })

  const [tab, setTab] = useState<ManifestTab>('write')
  const [mode, setMode] = useState<ManifestMode>('morning')
  const [method, setMethod] = useState<ManifestMethod>('intention')
  const [prompts, setPrompts] = useState<ManifestPromptAnswer[]>(() =>
    buildPromptsForMethod('intention'),
  )
  const [body, setBody] = useState('')
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'Saved' | 'Saving...'>('Saved')
  const saveTimerRef = useRef<number | null>(null)

  const recentEntriesCount = useLiveQuery(
    () =>
      db.manifestEntries
        .filter((e) => !e.archivedAt && !e.isLockedLetter)
        .count(),
    [],
    0,
  )

  useEffect(() => {
    let cancelled = false
    void db.manifestEntries
      .where('date')
      .equals(todayMeta.iso)
      .filter((e) => !e.archivedAt && !e.isLockedLetter && e.method === method)
      .first()
      .then((found) => {
        if (cancelled) return
        if (found) {
          setActiveEntryId(found.id)
          setPrompts(
            found.prompts.length > 0
              ? found.prompts
              : buildPromptsForMethod(method),
          )
          setBody(found.body)
        } else {
          setActiveEntryId(null)
          setPrompts(buildPromptsForMethod(method))
          setBody('')
        }
      })
    return () => {
      cancelled = true
    }
  }, [method, todayMeta.iso])

  const wordCount = useMemo(
    () => countEntryWords(prompts, body),
    [prompts, body],
  )

  function scheduleSave(
    nextPrompts: ManifestPromptAnswer[],
    nextBody: string,
  ) {
    setSaveState('Saving...')
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      void persistEntry(nextPrompts, nextBody)
    }, 350)
  }

  async function persistEntry(
    nextPrompts: ManifestPromptAnswer[],
    nextBody: string,
  ) {
    const words = countEntryWords(nextPrompts, nextBody)
    if (words === 0 && !activeEntryId) {
      setSaveState('Saved')
      return
    }
    const now = Date.now()
    const id = activeEntryId ?? `manifest-${crypto.randomUUID()}`
    const entry: ManifestEntry = {
      id,
      date: todayMeta.iso,
      mode,
      method,
      prompts: nextPrompts,
      body: nextBody,
      wordCount: words,
      createdAt: now,
      updatedAt: now,
    }
    if (activeEntryId) {
      await db.manifestEntries.update(activeEntryId, {
        mode,
        method,
        prompts: nextPrompts,
        body: nextBody,
        wordCount: words,
        updatedAt: now,
      })
    } else {
      await db.manifestEntries.put(entry)
      setActiveEntryId(id)
    }
    setSaveState('Saved')
  }

  function handleModeChange(nextMode: ManifestMode) {
    setMode(nextMode)
    setMethod(getDefaultMethodForMode(nextMode))
  }

  function handlePromptChange(promptId: string, answer: string) {
    const next = prompts.map((p) =>
      p.id === promptId ? { ...p, answer } : p,
    )
    setPrompts(next)
    scheduleSave(next, body)
  }

  function handleBodyChange(nextBody: string) {
    setBody(nextBody)
    scheduleSave(prompts, nextBody)
  }

  function handleInsertAffirmation(text: string) {
    const nextBody = body.trim() ? `${body.trim()}\n${text}` : text
    setBody(nextBody)
    setTab('write')
    scheduleSave(prompts, nextBody)
    toast.success('Affirmation added to today’s entry')
  }

  const currentMethodMeta = MANIFEST_METHODS.find((m) => m.id === method)

  return (
    <ManifestLockGate>
      {({ hasPin, lockNow, openPinSetup }) => (
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Editorial Header */}
          <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#DADDD8]">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#575754]">
                  {todayMeta.label}
                </span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                  Private Journal
                </span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#EEF0F2] text-[#575754] border border-[#DADDD8] tabular-nums">
                  {recentEntriesCount}{' '}
                  {recentEntriesCount === 1 ? 'entry' : 'entries'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-[26px] font-semibold tracking-[-0.035em] leading-[1.15] text-[#1C1C1C]">
                A new day, a new intention.
              </h1>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openPinSetup}
                className="h-8 px-3 text-xs font-medium rounded-[7px] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer transition-colors"
              >
                {hasPin ? 'PIN On' : 'Set PIN'}
              </button>
              {hasPin && (
                <button
                  type="button"
                  onClick={lockNow}
                  className="h-8 px-3 text-xs font-medium rounded-[7px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer hover:opacity-90 transition"
                >
                  Lock
                </button>
              )}
            </div>
          </div>

          {/* Segmented Tab Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Manifest sections"
              className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-[#EEF0F2] border border-[#DADDD8]"
            >
              {TAB_ITEMS.map((item) => {
                const isActive = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setTab(item.id)}
                    className={[
                      'h-8 px-3 text-xs font-medium rounded-[7px] transition-colors cursor-pointer whitespace-nowrap',
                      isActive
                        ? 'bg-[#FAFAFF] text-[#1C1C1C] border border-[#DADDD8] shadow-xs'
                        : 'text-[#575754] border border-transparent hover:text-[#1C1C1C]',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>

            {tab === 'write' && (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#DADDD8] bg-[#EEF0F2] px-3 py-1 text-[11px] font-medium text-[#575754] tabular-nums">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    saveState === 'Saved'
                      ? 'bg-[#15803D]'
                      : 'bg-[#B45309] animate-pulse'
                  }`}
                />
                <span>{saveState}</span>
                <span>·</span>
                <span>
                  {wordCount} {wordCount === 1 ? 'word' : 'words'}
                </span>
              </div>
            )}
          </div>

          {tab === 'write' && (
            <div className="space-y-4">
              {/* Control Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-[12px] bg-[#EEF0F2]/80 border border-[#DADDD8] surface-specular">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Select<ManifestMode>
                    ariaLabel="Journal mode"
                    size="sm"
                    searchable={false}
                    value={mode}
                    onChange={handleModeChange}
                    options={MODE_OPTIONS}
                    className="w-[140px]"
                  />

                  <Select<ManifestMethod>
                    ariaLabel="Writing method"
                    size="sm"
                    searchable={false}
                    value={method}
                    onChange={setMethod}
                    options={METHOD_OPTIONS}
                    className="w-[172px]"
                  />
                </div>

                {currentMethodMeta && (
                  <p className="text-xs text-[#575754] max-w-md">
                    <strong className="font-semibold text-[#1C1C1C]">
                      {currentMethodMeta.label}:
                    </strong>{' '}
                    {currentMethodMeta.purpose}
                  </p>
                )}
              </div>

              {/* Guided Prompts */}
              {prompts.length > 0 && (
                <div className="space-y-3">
                  {prompts.map((p, index) => (
                    <div
                      key={p.id}
                      className="rounded-[12px] border border-[#DADDD8] border-l-[3px] border-l-[#1C1C1C]/70 bg-[#FAFAFF] p-4 sm:p-5 space-y-2.5 surface-specular transition-colors focus-within:border-[#1C1C1C]/45 focus-within:border-l-[#1C1C1C]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-[5px] bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                          0{index + 1}
                        </span>
                        <label className="text-[13px] font-semibold tracking-[-0.01em] text-[#1C1C1C]">
                          {p.question}
                        </label>
                      </div>
                      <textarea
                        value={p.answer}
                        onChange={(e) =>
                          handlePromptChange(p.id, e.target.value)
                        }
                        rows={2}
                        placeholder="Write honestly and clearly..."
                        className="w-full resize-y bg-transparent text-[13.5px] leading-[1.65] text-[#1C1C1C] placeholder:text-[#575754]/55 outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Free / Additional Writing Canvas */}
              <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-4 sm:p-5 space-y-3 surface-specular transition-colors focus-within:border-[#1C1C1C]/45">
                {prompts.length > 0 && (
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#575754]">
                    Additional thoughts / free writing
                  </label>
                )}
                <textarea
                  value={body}
                  onChange={(e) => handleBodyChange(e.target.value)}
                  rows={prompts.length === 0 ? 12 : 4}
                  placeholder="Write without restrictions..."
                  className="w-full resize-y bg-transparent text-[13.5px] leading-[1.7] text-[#1C1C1C] placeholder:text-[#575754]/55 outline-none"
                />
                <div className="flex items-center justify-between pt-3 border-t border-[#DADDD8] text-[11px] text-[#575754]">
                  <span className="tabular-nums font-medium">
                    {wordCount} {wordCount === 1 ? 'word' : 'words'} written ·
                    Private &amp; auto-saved locally
                  </span>
                  <span className="font-medium text-[#1C1C1C]">{saveState}</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'journey' && <ManifestHistory />}
          {tab === 'affirmations' && (
            <AffirmationLibrary onInsertIntoEntry={handleInsertAffirmation} />
          )}
          {tab === 'letters' && <FutureLettersPanel />}
        </div>
      )}
    </ManifestLockGate>
  )
}
