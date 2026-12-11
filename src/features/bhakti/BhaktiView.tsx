import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  BhaktiIcon,
  CheckIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { Dialog } from '../../components/ui/Dialog'
import { db } from '../../db/dexie'
import { bhaktiNotebookSchema } from '../../lib/schemas'
import type { BhaktiNotebook } from '../../types/domain'

const BHAKTI_ROW_FONTS: ReadonlyArray<{
  label: string
  family: string
  sizeClass: string
}> = [
  {
    label: 'Geist',
    family: '"Geist", ui-sans-serif, system-ui, sans-serif',
    sizeClass: 'text-[15px]',
  },
  {
    label: 'Lora',
    family: '"Lora", Georgia, serif',
    sizeClass: 'text-[16px]',
  },
  {
    label: 'Caveat',
    family: '"Caveat", cursive',
    sizeClass: 'text-[21px]',
  },
  {
    label: 'Kalam',
    family: '"Kalam", cursive',
    sizeClass: 'text-[17px]',
  },
  {
    label: 'Mono',
    family: '"JetBrains Mono", ui-monospace, monospace',
    sizeClass: 'text-[14px]',
  },
]

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function BhaktiView() {
  const notebooks = useLiveQuery(() => db.bhaktiNotebooks.toArray(), [])

  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(
    null,
  )
  const [createOpen, setCreateOpen] = useState(false)
  const [deletingNotebook, setDeletingNotebook] =
    useState<BhaktiNotebook | null>(null)
  const [rows, setRows] = useState<string[]>([])
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  const activeNotebook = useMemo(() => {
    if (!notebooks || notebooks.length === 0) return null
    return (
      notebooks.find((n) => n.notebookId === selectedNotebookId) ?? notebooks[0]
    )
  }, [notebooks, selectedNotebookId])

  useEffect(() => {
    if (!activeNotebook) {
      setRows([])
      return
    }
    setRows(Array.from({ length: activeNotebook.target }, () => ''))
  }, [activeNotebook?.notebookId, activeNotebook?.target])

  const validation = useMemo(() => {
    if (!activeNotebook) {
      return { validCount: 0, mismatchCount: 0, allValid: false, rowStates: [] }
    }
    const expected = normalizeName(activeNotebook.godName)
    let validCount = 0
    let mismatchCount = 0

    const rowStates = rows.map((raw) => {
      const trimmed = raw.trim()
      if (!trimmed) return 'empty' as const
      if (normalizeName(trimmed) === expected) {
        validCount += 1
        return 'valid' as const
      }
      mismatchCount += 1
      return 'mismatch' as const
    })

    return {
      validCount,
      mismatchCount,
      allValid:
        activeNotebook.target > 0 &&
        validCount === activeNotebook.target &&
        mismatchCount === 0,
      rowStates,
    }
  }, [activeNotebook, rows])

  function handleRowChange(index: number, value: string) {
    setRows((prev) => {
      const next = [...prev]
      next[index] = value
      return next
    })
  }

  function handleResetPage() {
    if (!activeNotebook) return
    setRows(Array.from({ length: activeNotebook.target }, () => ''))
    inputRefs.current[0]?.focus()
  }

  async function confirmDelete(notebook: BhaktiNotebook) {
    await db.bhaktiNotebooks.delete(notebook.notebookId)
    if (selectedNotebookId === notebook.notebookId) {
      setSelectedNotebookId(null)
    }
    toast(`Removed "${notebook.godName}" notebook`)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
            Bhakti
          </h1>
          <p className="mt-1.5 text-sm text-[#575754]">
            Naam jap writing notebook — every line verified against your chosen
            name.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setCreateOpen(true)}
        >
          <PlusIcon size={14} />
          <span>New Notebook</span>
        </Button>
      </div>

      {/* Notebook Switcher */}
      {notebooks && notebooks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {notebooks.map((nb) => {
            const isSelected = activeNotebook?.notebookId === nb.notebookId
            return (
              <div
                key={nb.notebookId}
                className={[
                  'inline-flex items-center rounded-[8px] border transition-colors duration-100',
                  isSelected
                    ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                    : 'bg-[#EEF0F2] text-[#1C1C1C] border-[#DADDD8] hover:bg-[#ECEBE4]',
                ].join(' ')}
              >
                <button
                  type="button"
                  onClick={() => setSelectedNotebookId(nb.notebookId)}
                  className="px-3 py-1.5 text-xs font-medium flex items-center gap-2 cursor-pointer"
                >
                  <span>{nb.godName}</span>
                  <span
                    className={[
                      'tabular-nums text-[11px]',
                      isSelected ? 'text-[#FAFAFF]/75' : 'text-[#575754]',
                    ].join(' ')}
                  >
                    {nb.target}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${nb.godName} notebook`}
                  onClick={() => setDeletingNotebook(nb)}
                  className={[
                    'pr-2.5 pl-1 py-1.5 cursor-pointer transition-colors',
                    isSelected
                      ? 'text-[#FAFAFF]/70 hover:text-[#FAFAFF]'
                      : 'text-[#575754] hover:text-[#BE123C]',
                  ].join(' ')}
                >
                  <TrashIcon size={12} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Empty State */}
      {notebooks && notebooks.length === 0 && (
        <section className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-10 text-center surface-specular">
          <div className="mx-auto h-9 w-9 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8] flex items-center justify-center text-[#575754]">
            <BhaktiIcon size={18} />
          </div>
          <p className="mt-3 text-sm font-medium text-[#1C1C1C]">
            No Bhakti notebook yet
          </p>
          <p className="mt-1 text-xs text-[#575754] max-w-sm mx-auto">
            Create a notebook with a God name and daily target. Each ruled line
            rotates through 5 distinct fonts and checks that every entry matches.
          </p>
          <div className="mt-4">
            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
            >
              <PlusIcon size={14} />
              <span>Create First Notebook</span>
            </Button>
          </div>
        </section>
      )}

      {/* Ruled Notebook Page */}
      {activeNotebook && (
        <section
          aria-label={`${activeNotebook.godName} writing notebook`}
          className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] surface-specular overflow-hidden"
        >
          {/* Notebook Top Margin Header */}
          <div className="px-4 py-3.5 bg-[#EEF0F2] border-b border-[#DADDD8] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-7 w-7 rounded-[6px] bg-[#FAFAFF] border border-[#DADDD8] flex items-center justify-center text-[#1C1C1C] shrink-0">
                <BhaktiIcon size={14} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-[#1C1C1C] truncate">
                    {activeNotebook.godName}
                  </h2>
                  <Badge
                    tone={validation.allValid ? 'credit' : 'neutral'}
                    className="tabular-nums"
                  >
                    {validation.validCount} / {activeNotebook.target}
                  </Badge>
                </div>
                <p className="text-[11px] text-[#575754]">
                  Write &ldquo;{activeNotebook.godName}&rdquo; on each line ·
                  5-font rotation
                </p>
              </div>
            </div>

            <Button variant="secondary" size="sm" onClick={handleResetPage}>
              <RefreshIcon size={13} />
              <span>Reset Page</span>
            </Button>
          </div>

          {/* Completion Banner */}
          {validation.allValid && (
            <div
              role="status"
              className="px-4 py-2.5 bg-[#15803D]/8 border-b border-[#15803D]/20 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-[#15803D]">
                <CheckIcon size={14} />
                <span>
                  Target complete — {activeNotebook.target}/
                  {activeNotebook.target} verified for &ldquo;
                  {activeNotebook.godName}&rdquo;.
                </span>
              </div>
              <button
                type="button"
                onClick={handleResetPage}
                className="text-xs font-medium text-[#15803D] hover:underline cursor-pointer shrink-0"
              >
                Start fresh page
              </button>
            </div>
          )}

          {/* Mismatch Warning Strip */}
          {validation.mismatchCount > 0 && (
            <div
              role="alert"
              className="px-4 py-2 bg-[#BE123C]/6 border-b border-[#BE123C]/20 text-xs font-medium text-[#BE123C]"
            >
              {validation.mismatchCount}{' '}
              {validation.mismatchCount === 1 ? 'line does' : 'lines do'} not
              match &ldquo;{activeNotebook.godName}&rdquo;.
            </div>
          )}

          {/* Ruled Rows */}
          <div className="divide-y divide-[#DADDD8]">
            {rows.map((value, index) => {
              const fontSpec = BHAKTI_ROW_FONTS[index % BHAKTI_ROW_FONTS.length]
              const rowState = validation.rowStates[index] ?? 'empty'
              const rowNumber = String(index + 1).padStart(2, '0')

              return (
                <div
                  key={`${activeNotebook.notebookId}-${index}`}
                  className={[
                    'flex items-center transition-colors duration-100',
                    rowState === 'mismatch'
                      ? 'bg-[#BE123C]/5'
                      : rowState === 'valid'
                        ? 'bg-[#15803D]/[0.03]'
                        : 'hover:bg-[#EEF0F2]/35',
                  ].join(' ')}
                >
                  {/* Vertical Notebook Margin Rule */}
                  <div className="w-12 shrink-0 py-3 pr-2.5 text-right border-r border-[#BE123C]/25 dark:border-[#FB7185]/25 select-none">
                    <span className="text-[11px] font-medium text-[#575754] tabular-nums">
                      {rowNumber}
                    </span>
                  </div>

                  {/* Writing Line */}
                  <input
                    ref={(el) => {
                      inputRefs.current[index] = el
                    }}
                    type="text"
                    aria-label={`Row ${index + 1} (${fontSpec.label} font)`}
                    placeholder={activeNotebook.godName}
                    value={value}
                    onChange={(e) => handleRowChange(index, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        inputRefs.current[index + 1]?.focus()
                      }
                    }}
                    style={{ fontFamily: fontSpec.family }}
                    className={[
                      'flex-1 min-w-0 px-4 py-2.5 bg-transparent focus:outline-none placeholder:text-[#575754]/35',
                      fontSpec.sizeClass,
                      rowState === 'mismatch'
                        ? 'text-[#BE123C]'
                        : 'text-[#1C1C1C]',
                    ].join(' ')}
                  />

                  {/* Right Status */}
                  <div className="pr-4 pl-2 flex items-center gap-2 shrink-0">
                    <span className="hidden sm:inline text-[10px] font-medium text-[#575754]/60">
                      {fontSpec.label}
                    </span>
                    {rowState === 'valid' && (
                      <span
                        title="Matches"
                        className="h-5 w-5 rounded-full bg-[#15803D]/12 text-[#15803D] flex items-center justify-center"
                      >
                        <CheckIcon size={12} />
                      </span>
                    )}
                    {rowState === 'mismatch' && (
                      <span className="text-[11px] font-medium text-[#BE123C]">
                        Mismatch
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Create Notebook Dialog */}
      <Dialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        title="New Bhakti Notebook"
        description="Set the God name and daily writing target."
      >
        {createOpen && (
          <CreateBhaktiNotebookForm
            onCreated={(nb) => {
              setSelectedNotebookId(nb.notebookId)
              setCreateOpen(false)
            }}
            onClose={() => setCreateOpen(false)}
          />
        )}
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDeleteDialog
        open={deletingNotebook !== null}
        onOpenChange={(next) => {
          if (!next) setDeletingNotebook(null)
        }}
        title="Delete notebook?"
        itemLabel={deletingNotebook?.godName ?? ''}
        description="This removes the notebook configuration from this device."
        onConfirm={() => {
          if (deletingNotebook) return confirmDelete(deletingNotebook)
        }}
      />
    </div>
  )
}

function CreateBhaktiNotebookForm({
  onCreated,
  onClose,
}: {
  onCreated: (notebook: BhaktiNotebook) => void
  onClose: () => void
}) {
  const [godName, setGodName] = useState('')
  const [target, setTarget] = useState('11')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const parsed = bhaktiNotebookSchema.safeParse({
      godName,
      target: Number(target),
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid notebook details.')
      return
    }

    setSubmitting(true)
    try {
      const notebook: BhaktiNotebook = {
        notebookId: crypto.randomUUID(),
        godName: parsed.data.godName,
        target: parsed.data.target,
      }
      await db.bhaktiNotebooks.add(notebook)
      toast.success(`Created "${notebook.godName}" notebook`)
      onCreated(notebook)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="bhakti-god-name"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          God Name<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
        </label>
        <input
          id="bhakti-god-name"
          type="text"
          autoFocus
          placeholder="Radha, Ram, Om Namah Shivaya..."
          value={godName}
          onChange={(e) => setGodName(e.target.value)}
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="bhakti-target"
          className="block text-xs font-medium text-[#575754] mb-1.5"
        >
          Daily Target<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
        </label>
        <input
          id="bhakti-target"
          type="number"
          min={1}
          max={1008}
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          className={`${inputClass} tabular-nums`}
        />
        <p className="mt-1 text-[11px] text-[#575754]">
          Only notebook ID, God name, and target are stored.
        </p>
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-[#BE123C] bg-[#BE123C]/8 border border-[#BE123C]/20 rounded-[6px] px-3 py-2"
        >
          {error}
        </p>
      )}

      <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#DADDD8]">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={submitting}>
          {submitting ? 'Creating...' : 'Create Notebook'}
        </Button>
      </div>
    </form>
  )
}
