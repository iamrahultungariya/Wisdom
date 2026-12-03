import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { ChevronDownIcon, DownloadIcon } from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import { moneyEntrySchema } from '../../lib/schemas'
import type { MoneyTransaction } from '../../types/domain'

interface LedgerBackupProps {
  items: MoneyTransaction[]
  onImport: (items: MoneyTransaction[]) => Promise<void>
}

const storedTransactionSchema = moneyEntrySchema.extend({
  id: z.string().min(1),
  createdAt: z.number().int().positive(),
  linkedPlanId: z.string().optional(),
})

function escapeCsvCell(value: string | number): string {
  const str = String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10)
}

export function LedgerBackup({ items, onImport }: LedgerBackupProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return

    function handlePointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  function handleExportJson() {
    setMenuOpen(false)
    if (items.length === 0) {
      toast('Nothing to export yet.')
      return
    }
    const payload = JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        transactions: items,
      },
      null,
      2,
    )
    triggerDownload(
      `wisdom-ledger-${getDateStamp()}.json`,
      payload,
      'application/json',
    )
    toast.success(`Exported ${items.length} ledger entries (JSON)`)
  }

  function handleExportCsv() {
    setMenuOpen(false)
    if (items.length === 0) {
      toast('Nothing to export yet.')
      return
    }
    const header = [
      'id',
      'date',
      'type',
      'account',
      'amount_inr',
      'amount_paise',
      'category',
      'note',
      'created_at',
    ].join(',')

    const lines = items.map((tx) =>
      [
        escapeCsvCell(tx.id),
        escapeCsvCell(tx.date),
        escapeCsvCell(tx.type),
        escapeCsvCell(tx.account),
        escapeCsvCell((tx.amountInPaise / 100).toFixed(2)),
        escapeCsvCell(tx.amountInPaise),
        escapeCsvCell(tx.category),
        escapeCsvCell(tx.note),
        escapeCsvCell(tx.createdAt),
      ].join(','),
    )

    triggerDownload(
      `wisdom-ledger-${getDateStamp()}.csv`,
      [header, ...lines].join('\n'),
      'text/csv;charset=utf-8',
    )
    toast.success(`Exported ${items.length} ledger entries (CSV)`)
  }

  async function handleImportFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    try {
      const text = await file.text()
      const raw: unknown = JSON.parse(text)
      const list = Array.isArray(raw)
        ? raw
        : typeof raw === 'object' &&
            raw !== null &&
            'transactions' in raw &&
            Array.isArray((raw as { transactions: unknown }).transactions)
          ? (raw as { transactions: unknown[] }).transactions
          : null

      if (!list) {
        toast.error(
          'Invalid JSON structure. Expected an array or { transactions: [...] }.',
        )
        return
      }

      const valid: MoneyTransaction[] = []
      let skipped = 0

      for (const entry of list) {
        const parsed = storedTransactionSchema.safeParse(entry)
        if (parsed.success) {
          valid.push(parsed.data)
        } else {
          skipped += 1
        }
      }

      if (valid.length === 0) {
        toast.error('No valid ledger entries found in the selected file.')
        return
      }

      await onImport(valid)
      toast.success(
        `Imported ${valid.length} ${valid.length === 1 ? 'entry' : 'entries'}`,
        skipped > 0
          ? { description: `${skipped} invalid rows skipped.` }
          : undefined,
      )
    } catch {
      toast.error('Could not parse JSON backup file.')
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFile}
        className="hidden"
        aria-label="Import ledger JSON"
      />

      <div ref={menuRef} className="relative">
        <Button
          variant="secondary"
          size="sm"
          disabled={items.length === 0}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <DownloadIcon size={14} />
          <span>Download</span>
          <ChevronDownIcon
            size={13}
            className={`text-[#575754] transition-transform duration-100 ${
              menuOpen ? 'rotate-180' : ''
            }`}
          />
        </Button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Download ledger format"
            className="absolute right-0 z-50 mt-1.5 w-44 rounded-[8px] border border-[#DADDD8] bg-[#FAFAFF] p-1 shadow-[0_8px_24px_rgba(28,28,28,0.1)] surface-specular"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleExportCsv}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium text-[#1C1C1C] rounded-[6px] hover:bg-[#EEF0F2] transition-colors duration-100 cursor-pointer"
            >
              <span>Export CSV</span>
              <span className="text-[11px] text-[#575754]">.csv</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={handleExportJson}
              className="w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium text-[#1C1C1C] rounded-[6px] hover:bg-[#EEF0F2] transition-colors duration-100 cursor-pointer"
            >
              <span>Export JSON</span>
              <span className="text-[11px] text-[#575754]">.json</span>
            </button>
          </div>
        )}
      </div>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => fileInputRef.current?.click()}
      >
        Import
      </Button>
    </div>
  )
}
