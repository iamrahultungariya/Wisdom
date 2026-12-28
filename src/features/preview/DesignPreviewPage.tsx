import { m } from 'framer-motion'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  DownloadIcon,
  MoneyIcon,
  PlusIcon,
  PostsIcon,
  ScheduleIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Dialog } from '../../components/ui/Dialog'
import { isSupabaseConfigured } from '../../lib/supabase'

type PreviewEntryKind = 'money' | 'post' | 'watch_later'

function formatPaise(
  paise: number,
  options?: { sign?: 'credit' | 'debit'; compact?: boolean },
): string {
  const prefix =
    options?.sign === 'credit' ? '+' : options?.sign === 'debit' ? '-' : ''
  return (
    prefix +
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: options?.compact ? 0 : 2,
    }).format(Math.abs(paise) / 100)
  )
}

const SAMPLE_TRANSACTIONS = [
  {
    id: '1',
    type: 'credit' as const,
    amountInPaise: 4500000,
    account: 'bank' as const,
    note: 'Client milestone — UI Architecture',
    category: 'Freelance',
    date: '03 Dec',
  },
  {
    id: '2',
    type: 'debit' as const,
    amountInPaise: 34000,
    account: 'bank' as const,
    note: 'UPI · Specialty coffee & workspace',
    category: 'Food',
    date: '03 Dec',
  },
  {
    id: '3',
    type: 'debit' as const,
    amountInPaise: 120000,
    account: 'cash' as const,
    note: 'Cash · Groceries & local market',
    category: 'Home',
    date: '02 Dec',
  },
]

const ENTRY_TABS: Array<{ id: PreviewEntryKind; label: string }> = [
  { id: 'post', label: 'Post' },
  { id: 'watch_later', label: 'Watch Later' },
]

export function DesignPreviewPage() {
  const [entryOpen, setEntryOpen] = useState(false)
  const [entryTab, setEntryTab] = useState<PreviewEntryKind>('post')
  const [txType, setTxType] = useState<'credit' | 'debit'>('debit')
  const [account, setAccount] = useState<'bank' | 'cash'>('bank')
  const supabaseReady = isSupabaseConfigured()

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault()
        setEntryOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="min-h-screen bg-[#FAFAFF] text-[#1C1C1C]">
      {/* 1px Bottom-Bordered Topbar */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#DADDD8] bg-[#FAFAFF]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-mono text-xs font-semibold tracking-wider text-[#1C1C1C] uppercase">
              Wisdom
            </span>
            <span className="text-[#DADDD8]">/</span>
            <Badge tone="accent" dot>
              Design System Preview
            </Badge>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge tone={supabaseReady ? 'credit' : 'neutral'} dot>
              {supabaseReady ? 'Supabase Sync Ready' : 'Local-First Mode'}
            </Badge>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEntryOpen(true)}
            >
              <PlusIcon size={15} />
              <span>Entry</span>
              <kbd className="ml-1 hidden sm:inline-block rounded-[4px] bg-[#FAFAFF]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#FAFAFF]">
                Ctrl+E
              </kbd>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-12">
        {/* Intro */}
        <section className="space-y-2 border-b border-[#DADDD8] pb-8">
          <h1 className="text-3xl font-semibold tracking-[-0.035em] leading-[1.08] text-[#1C1C1C]">
            Component & Palette Preview
          </h1>
          <p className="max-w-[65ch] text-sm leading-[1.6] text-[#575754]">
            Built with Geist typography and the soft ghost-white palette (
            <code className="rounded-[4px] bg-[#EEF0F2] border border-[#DADDD8] px-1.5 py-0.5 font-mono text-xs text-[#1C1C1C]">
              #FAFAFF
            </code>{' '}
            canvas, never pure white). Press{' '}
            <code className="rounded-[4px] bg-[#EEF0F2] border border-[#DADDD8] px-1.5 py-0.5 font-mono text-xs text-[#1C1C1C]">
              Ctrl + E
            </code>{' '}
            anywhere to inspect the Quick Entry modal.
          </p>
        </section>

        {/* 1. Coolors Palette Swatches */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#575754]">
              01 · Coolors Palette & Luminance Stepping
            </h2>
            <span className="font-mono text-xs text-[#575754]">
              8pt Grid · 1px Hairline
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
            <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-4 surface-specular">
              <div className="text-xs font-mono text-[#575754]">Canvas</div>
              <div className="mt-1 font-mono text-sm font-medium text-[#1C1C1C]">
                #FAFAFF
              </div>
              <p className="mt-2 text-xs text-[#575754]">Soft Ghost White base.</p>
            </div>

            <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-4 surface-specular">
              <div className="text-xs font-mono text-[#575754]">Surface</div>
              <div className="mt-1 font-mono text-sm font-medium text-[#1C1C1C]">
                #EEF0F2
              </div>
              <p className="mt-2 text-xs text-[#575754]">Primary cards & panels.</p>
            </div>

            <div className="rounded-[12px] border border-[#DADDD8] bg-[#ECEBE4] p-4 surface-specular">
              <div className="text-xs font-mono text-[#575754]">Elevated</div>
              <div className="mt-1 font-mono text-sm font-medium text-[#1C1C1C]">
                #ECEBE4
              </div>
              <p className="mt-2 text-xs text-[#575754]">Hover & active warmth.</p>
            </div>

            <div className="rounded-[12px] border border-[#DADDD8] bg-[#DADDD8] p-4">
              <div className="text-xs font-mono text-[#1C1C1C]">Hairline</div>
              <div className="mt-1 font-mono text-sm font-medium text-[#1C1C1C]">
                #DADDD8
              </div>
              <p className="mt-2 text-xs text-[#1C1C1C]/75">Borders & dividers.</p>
            </div>

            <div className="rounded-[12px] border border-[#1C1C1C] bg-[#1C1C1C] p-4 text-[#FAFAFF]">
              <div className="text-xs font-mono text-[#DADDD8]">Primary Ink</div>
              <div className="mt-1 font-mono text-sm font-medium">#1C1C1C</div>
              <p className="mt-2 text-xs text-[#DADDD8]">
                Text & primary actions.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Buttons, Padded Chips & Custom SVG Icons */}
        <section className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#575754]">
            02 · Controls, Padded Chips & Custom 1.5px SVG Icons
          </h2>

          <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] surface-specular divide-y divide-[#DADDD8]">
            {/* Buttons row */}
            <div className="flex flex-wrap items-center gap-3 p-5">
              <Button variant="primary">
                <PlusIcon size={16} />
                Primary Action
              </Button>
              <Button variant="secondary">
                <DownloadIcon size={16} />
                Export JSON
              </Button>
              <Button variant="ghost">
                <CalendarIcon size={16} />
                Ghost Action
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() =>
                  toast('Sample entry removed', {
                    action: {
                      label: 'Undo',
                      onClick: () => toast.success('Restored'),
                    },
                  })
                }
              >
                <TrashIcon size={15} />
                Test Undo Toast
              </Button>
            </div>

            {/* Padded Chips / Badges row */}
            <div className="flex flex-wrap items-center gap-2.5 p-5 bg-[#FAFAFF]">
              <Badge tone="credit" dot>
                Credit (+)
              </Badge>
              <Badge tone="debit" dot>
                Debit (-)
              </Badge>
              <Badge tone="accent" dot>
                Scheduled
              </Badge>
              <Badge tone="warning" dot>
                Draft
              </Badge>
              <Badge tone="neutral">Bank / UPI</Badge>
              <Badge tone="neutral">Cash</Badge>
            </div>

            {/* Custom Icons row */}
            <div className="flex flex-wrap items-center gap-6 p-5 text-[#1C1C1C]">
              <div className="flex items-center gap-2 text-xs font-medium">
                <ScheduleIcon size={18} />
                <span>Schedule</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium">
                <CalendarIcon size={18} />
                <span>Calendar</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium">
                <PostsIcon size={18} />
                <span>Posts</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium">
                <MoneyIcon size={18} />
                <span>Money</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#15803D]">
                <ArrowDownLeftIcon size={18} />
                <span>Inflow</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#BE123C]">
                <ArrowUpRightIcon size={18} />
                <span>Outflow</span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Money Ledger Preview (Bank/UPI + Cash Split) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#575754]">
              03 · Money Ledger Preview (Bank / UPI + Cash)
            </h2>
            <span className="font-mono text-xs text-[#575754]">
              Geist · tabular-nums
            </span>
          </div>

          <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] surface-specular overflow-hidden">
            {/* Balance Header Grid */}
            <div className="grid grid-cols-1 divide-y divide-[#DADDD8] sm:grid-cols-3 sm:divide-x sm:divide-y-0 border-b border-[#DADDD8]">
              <div className="p-5 sm:p-6 bg-[#FAFAFF]">
                <div className="text-xs font-mono text-[#575754]">
                  Total Net Balance
                </div>
                <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#1C1C1C] tabular-nums">
                  {formatPaise(4346000)}
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#575754]">
                    Bank / UPI
                  </span>
                  <Badge tone="neutral">Linked</Badge>
                </div>
                <div className="mt-2 font-mono text-xl font-medium text-[#1C1C1C] tabular-nums">
                  {formatPaise(4466000)}
                </div>
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#575754]">
                    Cash in Hand
                  </span>
                  <Badge tone="neutral">Physical</Badge>
                </div>
                <div className="mt-2 font-mono text-xl font-medium text-[#BE123C] tabular-nums">
                  {formatPaise(-120000)}
                </div>
              </div>
            </div>

            {/* Transaction Rows */}
            <div className="divide-y divide-[#DADDD8] bg-[#FAFAFF]">
              {SAMPLE_TRANSACTIONS.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6 hover:bg-[#ECEBE4]/60 transition-colors duration-150"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={
                        tx.type === 'credit'
                          ? 'text-[#15803D] shrink-0'
                          : 'text-[#BE123C] shrink-0'
                      }
                    >
                      {tx.type === 'credit' ? (
                        <ArrowDownLeftIcon size={16} />
                      ) : (
                        <ArrowUpRightIcon size={16} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1C1C1C] truncate">
                        {tx.note}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-[#575754]">
                        <span className="font-mono tabular-nums">{tx.date}</span>
                        <span>·</span>
                        <span>{tx.account === 'bank' ? 'Bank / UPI' : 'Cash'}</span>
                        <span>·</span>
                        <span>{tx.category}</span>
                      </div>
                    </div>
                  </div>

                  <div
                    className={[
                      'font-mono text-sm font-semibold tabular-nums shrink-0',
                      tx.type === 'credit' ? 'text-[#15803D]' : 'text-[#BE123C]',
                    ].join(' ')}
                  >
                    {formatPaise(tx.amountInPaise, { sign: tx.type })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Schedule, Calendar Plan & Post Cards */}
        <section className="space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-wider text-[#575754]">
            04 · Schedule, Future Plan & Post Cards
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Schedule Card */}
            <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-5 surface-specular flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-xs text-[#575754] tabular-nums">
                    09:30 · 90m
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-[#1C1C1C] truncate">
                    Deep Work — Core API Refactor
                  </h3>
                </div>
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D] shrink-0">
                  <CheckIcon size={14} />
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#575754]">
                <span>Daily Schedule</span>
                <Badge tone="credit">Done</Badge>
              </div>
            </div>

            {/* Calendar Future Plan Card */}
            <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-5 surface-specular flex flex-col justify-between gap-4">
              <div className="min-w-0">
                <div className="font-mono text-xs text-[#575754] tabular-nums">
                  12 Dec 2026
                </div>
                <h3 className="mt-1 text-sm font-semibold text-[#1C1C1C] truncate">
                  Retainer Payout Expected
                </h3>
              </div>
              <div className="flex items-center justify-between text-xs">
                <Badge tone="accent" dot>
                  Future Plan
                </Badge>
                <span className="font-mono font-semibold text-[#15803D] tabular-nums">
                  +{formatPaise(2500000, { compact: true })}
                </span>
              </div>
            </div>

            {/* Post Card */}
            <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-5 surface-specular flex flex-col justify-between gap-4">
              <div className="min-w-0">
                <div className="font-mono text-xs text-[#575754]">
                  X / Twitter · 15 Dec
                </div>
                <h3 className="mt-1 text-sm font-semibold text-[#1C1C1C] truncate">
                  Why manual cashbooks beat budget apps
                </h3>
              </div>
              <div className="flex items-center justify-between text-xs">
                <Badge tone="warning" dot>
                  Scheduled
                </Badge>
                <span className="font-mono text-[#575754]">Calendar Linked</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Interactive Ctrl + E Quick Entry Modal Preview */}
      <Dialog
        open={entryOpen}
        onOpenChange={setEntryOpen}
        title="Quick Entry"
        description="Context-aware capture. Zero inline clutter on workspace pages."
      >
        <div className="space-y-5">
          {/* Purposeful layoutId Tab Switcher */}
          <div className="grid grid-cols-4 gap-1 rounded-[8px] border border-[#DADDD8] bg-[#EEF0F2] p-1">
            {ENTRY_TABS.map((tab) => {
              const active = entryTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEntryTab(tab.id)}
                  className={[
                    'relative h-8 rounded-[6px] text-xs font-medium transition-colors duration-150 cursor-pointer',
                    active ? 'text-[#FAFAFF]' : 'text-[#575754] hover:text-[#1C1C1C]',
                  ].join(' ')}
                >
                  {active && (
                    <m.span
                      layoutId="preview-entry-tab"
                      transition={{
                        type: 'spring',
                        stiffness: 550,
                        damping: 40,
                        mass: 0.7,
                      }}
                      className="absolute inset-0 rounded-[6px] bg-[#1C1C1C]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              )
            })}
          </div>

          {entryTab === 'money' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTxType('credit')}
                  className={[
                    'h-10 rounded-[6px] border font-mono text-xs font-medium transition-colors duration-150 cursor-pointer',
                    txType === 'credit'
                      ? 'border-[#15803D]/35 bg-[#15803D]/10 text-[#15803D]'
                      : 'border-[#DADDD8] bg-[#EEF0F2] text-[#575754]',
                  ].join(' ')}
                >
                  + Money In (Credit)
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('debit')}
                  className={[
                    'h-10 rounded-[6px] border font-mono text-xs font-medium transition-colors duration-150 cursor-pointer',
                    txType === 'debit'
                      ? 'border-[#BE123C]/35 bg-[#BE123C]/10 text-[#BE123C]'
                      : 'border-[#DADDD8] bg-[#EEF0F2] text-[#575754]',
                  ].join(' ')}
                >
                  - Money Out (Debit)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAccount('bank')}
                  className={[
                    'h-9 rounded-[6px] border text-xs font-medium transition-colors duration-150 cursor-pointer',
                    account === 'bank'
                      ? 'border-[#1C1C1C] bg-[#ECEBE4] text-[#1C1C1C]'
                      : 'border-[#DADDD8] bg-[#EEF0F2] text-[#575754]',
                  ].join(' ')}
                >
                  Bank / UPI
                </button>
                <button
                  type="button"
                  onClick={() => setAccount('cash')}
                  className={[
                    'h-9 rounded-[6px] border text-xs font-medium transition-colors duration-150 cursor-pointer',
                    account === 'cash'
                      ? 'border-[#1C1C1C] bg-[#ECEBE4] text-[#1C1C1C]'
                      : 'border-[#DADDD8] bg-[#EEF0F2] text-[#575754]',
                  ].join(' ')}
                >
                  Cash
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-mono text-[#575754]">
                  Amount (INR)
                </label>
                <input
                  type="number"
                  placeholder="0.00"
                  className="h-11 w-full rounded-[6px] border border-[#DADDD8] bg-[#FAFAFF] px-3 font-mono text-sm text-[#1C1C1C] tabular-nums placeholder:text-[#575754]/50 focus:border-[#1C1C1C] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-mono text-[#575754]">
                  Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. Client invoice or dinner"
                  className="h-11 w-full rounded-[6px] border border-[#DADDD8] bg-[#FAFAFF] px-3 text-sm text-[#1C1C1C] placeholder:text-[#575754]/50 focus:border-[#1C1C1C] focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-[8px] border border-[#DADDD8] bg-[#EEF0F2] p-4 text-xs text-[#575754]">
              Preview mode:{' '}
              <span className="text-[#1C1C1C] font-semibold">
                {entryTab.toUpperCase()}
              </span>{' '}
              quick-capture fields will live here once you approve the design.
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DADDD8]">
            <Button variant="ghost" size="sm" onClick={() => setEntryOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setEntryOpen(false)
                toast.success('Preview entry captured')
              }}
            >
              Save Entry
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
