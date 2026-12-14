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

const TAB_OPTIONS: ReadonlyArray<{ value: ManifestTab; label: string }> = [
  { value: 'write', label: 'Write' },
  { value: 'journey', label: 'Personal Journey' },
  { value: 'affirmations', label: 'Affirmations' },
  { value: 'letters', label: 'Future Letters' },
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
  const [linkedVisionNodeId, setLinkedVisionNodeId] = useState<string>('')
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null)
  const [saveState, setSaveState] = useState<'Saved' | 'Saving...'>('Saved')
  const saveTimerRef = useRef<number | null>(null)

  const activeVisions = useLiveQuery(
    () =>
      db.visionNodes
        .filter(
          (n) =>
            !n.archivedAt &&
            n.timelineStage !== 'achieved' &&
            n.type !== 'frame' &&
            n.type !== 'drawing',
        )
        .toArray(),
    [],
    [],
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
          setLinkedVisionNodeId(found.linkedVisionNodeId ?? '')
        } else {
          setActiveEntryId(null)
          setPrompts(buildPromptsForMethod(method))
          setBody('')
          setLinkedVisionNodeId('')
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

  const visionOptions = useMemo(
    () => [
      { value: '', label: 'Link to Vision (optional)' },
      ...activeVisions.map((v) => ({
        value: v.id,
        label: v.data.title || v.data.text?.slice(0, 34) || v.type,
      })),
    ],
    [activeVisions],
  )

  function scheduleSave(
    nextPrompts: ManifestPromptAnswer[],
    nextBody: string,
    nextLinkedVisionId: string,
  ) {
    setSaveState('Saving...')
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current)
    saveTimerRef.current = window.setTimeout(() => {
      void persistEntry(nextPrompts, nextBody, nextLinkedVisionId)
    }, 350)
  }

  async function persistEntry(
    nextPrompts: ManifestPromptAnswer[],
    nextBody: string,
    nextLinkedVisionId: string,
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
      linkedVisionNodeId: nextLinkedVisionId || undefined,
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
        linkedVisionNodeId: nextLinkedVisionId || undefined,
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
    scheduleSave(next, body, linkedVisionNodeId)
  }

  function handleBodyChange(nextBody: string) {
    setBody(nextBody)
    scheduleSave(prompts, nextBody, linkedVisionNodeId)
  }

  function handleInsertAffirmation(text: string) {
    const nextBody = body.trim() ? `${body.trim()}\n${text}` : text
    setBody(nextBody)
    setTab('write')
    scheduleSave(prompts, nextBody, linkedVisionNodeId)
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
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[#575754]">
                  {todayMeta.label}
                </span>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
                  Private Journal
                </span>
              </div>
              <h1 className="text-2xl sm:text-[26px] font-semibold tracking-[-0.035em] leading-[1.15] text-[#1C1C1C]">
                A new day, a new intention.
              </h1>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Select<ManifestTab>
                ariaLabel="Manifest section"
                size="sm"
                searchable={false}
                align="right"
                value={tab}
                onChange={setTab}
                options={TAB_OPTIONS}
                className="w-[162px]"
              />

              <button
                type="button"
                onClick={openPinSetup}
                className="h-8 px-2.5 text-xs font-medium rounded-[6px] bg-[#EEF0F2] hover:bg-[#ECEBE4] border border-[#DADDD8] text-[#1C1C1C] cursor-pointer transition-colors"
              >
                {hasPin ? 'PIN Settings' : 'Set PIN'}
              </button>
              {hasPin && (
                <button
                  type="button"
                  onClick={lockNow}
                  className="h-8 px-2.5 text-xs font-medium rounded-[6px] bg-[#1C1C1C] text-[#FAFAFF] cursor-pointer"
                >
                  Lock
                </button>
              )}
            </div>
          </div>

          {tab === 'write' && (
            <div className="space-y-5">
              {/* Control Strip — All Custom Dropdowns */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[12px] bg-[#EEF0F2]/70 border border-[#DADDD8]">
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

                {activeVisions.length > 0 && (
                  <Select
                    ariaLabel="Link to vision"
                    size="sm"
                    searchable
                    searchPlaceholder="Search visions..."
                    align="right"
                    value={linkedVisionNodeId}
                    onChange={(val) => {
                      setLinkedVisionNodeId(val)
                      scheduleSave(prompts, body, val)
                    }}
                    options={visionOptions}
                    className="w-[210px]"
                  />
                )}
              </div>

              {currentMethodMeta && (
                <div className="flex items-center gap-2 px-1 text-xs text-[#575754]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#1C1C1C]" />
                  <span>
                    <strong className="font-semibold text-[#1C1C1C]">
                      {currentMethodMeta.label}
                    </strong>{' '}
                    — {currentMethodMeta.purpose}
                  </span>
                </div>
              )}

              {/* Guided Prompts */}
              {prompts.length > 0 && (
                <div className="space-y-3">
                  {prompts.map((p, index) => (
                    <div
                      key={p.id}
                      className="rounded-[14px] border border-[#DADDD8] bg-[#FAFAFF] p-4 sm:p-5 space-y-2.5 surface-specular transition-colors focus-within:border-[#1C1C1C]/40"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded bg-[#EEF0F2] text-[#575754] border border-[#DADDD8]">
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
                        className="w-full resize-y bg-transparent text-[13px] leading-[1.65] text-[#1C1C1C] placeholder:text-[#575754]/55 outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Free / Additional Writing Canvas */}
              <div className="rounded-[14px] border border-[#DADDD8] bg-[#FAFAFF] p-4 sm:p-5 space-y-3 surface-specular transition-colors focus-within:border-[#1C1C1C]/40">
                {prompts.length > 0 && (
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#575754]">
                    Additional thoughts / free writing
                  </label>
                )}
                <textarea
                  value={body}
                  onChange={(e) => handleBodyChange(e.target.value)}
                  rows={prompts.length === 0 ? 12 : 4}
                  placeholder="Write without restrictions..."
                  className="w-full resize-y bg-transparent text-[13px] leading-[1.7] text-[#1C1C1C] placeholder:text-[#575754]/55 outline-none"
                />
                <div className="flex items-center justify-between pt-3 border-t border-[#DADDD8] text-[11px] text-[#575754]">
                  <span className="tabular-nums font-medium">
                    {wordCount} {wordCount === 1 ? 'word' : 'words'} written ·
                    Private journal
                  </span>
                  <span className="font-medium">{saveState}</span>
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
