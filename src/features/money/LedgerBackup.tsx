import { useRef, type ChangeEvent } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { DownloadIcon } from '../../components/icons/Icons'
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

  function handleExportJson() {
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
        toast.error('Invalid JSON structure. Expected an array or { transactions: [...] }.')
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
      <Button
        variant="secondary"
        size="sm"
        onClick={handleExportCsv}
        disabled={items.length === 0}
      >
        <DownloadIcon size={14} />
        <span>CSV</span>
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={handleExportJson}
        disabled={items.length === 0}
      >
        <DownloadIcon size={14} />
        <span>JSON</span>
      </Button>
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
