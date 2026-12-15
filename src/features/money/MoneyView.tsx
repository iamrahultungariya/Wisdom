import { format, parseISO } from 'date-fns'
import { animate, m, useMotionValue, useReducedMotion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  EditIcon,
  IpoIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
} from '../../components/icons/Icons'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ConfirmDeleteDialog } from '../../components/ui/ConfirmDeleteDialog'
import { DatePicker } from '../../components/ui/DatePicker'
import { Dialog } from '../../components/ui/Dialog'
import { RowActionMenu } from '../../components/ui/RowActionMenu'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import {
  getSyncStatus,
  subscribeSyncStatus,
  syncWithSupabase,
  type SyncStatus,
} from '../../db/sync'
import { formatPaise, parseRupeesToPaise } from '../../lib/money'
import { moneyEntrySchema } from '../../lib/schemas'
import { useAppStore } from '../../store/useAppStore'
import type {
  AccountKind,
  MoneyTransaction,
  TransactionType,
} from '../../types/domain'
import { CategoryIcon } from './CategoryIcon'
import {
  BUILT_IN_MONEY_CATEGORIES,
  CATEGORY_ICONS,
  resolveCategoryIcon,
  type CategoryIconId,
} from './categoryIcons'
import { LedgerBackup } from './LedgerBackup'
import { useLedger } from './useLedger'
import { useMoneyCategories } from './useMoneyCategories'

const ACCOUNT_FILTERS: Array<{ id: AccountKind | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'bank', label: 'Bank' },
  { id: 'cash', label: 'Cash' },
]

const ACCOUNT_OPTIONS: Array<{ value: AccountKind; label: string }> = [
  { value: 'bank', label: 'Bank' },
  { value: 'cash', label: 'Cash' },
]

const CATEGORY_PRESETS = ['General', 'IPO', 'Salary', 'Food', 'Travel', 'Bills'] as const

function isIpoCategory(category: string): boolean {
  return /\bipo\b/i.test(category)
}

const inputClass =
  'w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100'

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatShortDate(isoDate: string): string {
  try {
    return format(parseISO(isoDate), 'dd MMM')
  } catch {
    return isoDate
  }
}

function balanceColorClass(paise: number): string {
  if (paise > 0) return 'text-[#15803D]'
  if (paise < 0) return 'text-[#BE123C]'
  return 'text-[#1C1C1C]'
}

function AnimatedPaise({
  paise,
  compact = false,
  sign,
  prefix = '',
}: {
  paise: number
  compact?: boolean
  sign?: TransactionType
  prefix?: string
}) {
  const prefersReducedMotion = useReducedMotion()
  const mv = useMotionValue(prefersReducedMotion ? paise : 0)
  const [displayPaise, setDisplayPaise] = useState(
    prefersReducedMotion ? paise : 0,
  )

  useEffect(() => {
    if (prefersReducedMotion) {
      mv.set(paise)
      return
    }
    const controls = animate(mv, paise, {
      duration: 0.45,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        setDisplayPaise(Math.round(latest))
      },
    })
    return () => controls.stop()
  }, [paise, mv, prefersReducedMotion])

  const shownPaise = prefersReducedMotion ? paise : displayPaise

  return (
    <>
      {prefix}
      {formatPaise(shownPaise, { compact, sign })}
    </>
  )
}

function MoneySyncPill() {
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => getSyncStatus())

  useEffect(() => {
    return subscribeSyncStatus(setSyncStatus)
  }, [])

  const isSyncing = syncStatus.state === 'syncing'
  const canSync =
    syncStatus.state !== 'local_only' && syncStatus.state !== 'signed_out'

  const dotClass =
    syncStatus.state === 'synced'
      ? 'bg-[#15803D]'
      : syncStatus.state === 'syncing'
        ? 'bg-[#1D4ED8] animate-pulse'
        : syncStatus.state === 'offline'
          ? 'bg-[#B45309]'
          : syncStatus.state === 'error'
            ? 'bg-[#BE123C]'
            : 'bg-[#575754]'

  const label =
    syncStatus.state === 'synced'
      ? 'Synced'
      : syncStatus.state === 'syncing'
        ? 'Syncing...'
        : syncStatus.state === 'offline'
          ? 'Offline'
          : syncStatus.state === 'error'
            ? 'Sync error'
            : syncStatus.state === 'signed_out'
              ? 'Sign in to sync'
              : 'Local only'

  async function handleSyncNow() {
    if (!canSync || isSyncing) return
    const res = await syncWithSupabase()
    if (res.state === 'synced') {
      toast.success('Money ledger synced')
    } else if (res.state === 'error') {
      toast.error(res.message)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleSyncNow()}
      disabled={!canSync || isSyncing}
      title={
        syncStatus.state === 'error'
          ? syncStatus.message
          : canSync
            ? 'Tap to sync across devices'
            : label
      }
      className={[
        'h-8 inline-flex items-center gap-1.5 px-2.5 text-xs font-medium rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C] transition-colors',
        canSync && !isSyncing
          ? 'hover:bg-[#ECEBE4] cursor-pointer'
          : 'opacity-80 cursor-default',
      ].join(' ')}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`} />
      <span>{label}</span>
      {canSync && (
        <RefreshIcon
          size={12}
          className={`text-[#575754] ${isSyncing ? 'animate-spin' : ''}`}
        />
      )}
    </button>
  )
}

export function MoneyView() {
  const accountFilter = useAppStore((s) => s.accountFilter)
  const setAccountFilter = useAppStore((s) => s.setAccountFilter)
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const setSelectedDate = useAppStore((s) => s.setSelectedDate)
  const { customMoneyCategories } = useMoneyCategories()
  const prefersReducedMotion = useReducedMotion()

  const [entryModalOpen, setEntryModalOpen] = useState(false)
  const [editingTx, setEditingTx] = useState<MoneyTransaction | null>(null)
  const [deletingTx, setDeletingTx] = useState<MoneyTransaction | null>(null)

  const {
    status,
    errorMessage,
    retry,
    allItems,
    rows,
    netBalanceInPaise,
    bankBalanceInPaise,
    cashBalanceInPaise,
    filteredCreditInPaise,
    filteredDebitInPaise,
    deleteTransaction,
    importTransactions,
  } = useLedger(accountFilter)

  function openAddModal() {
    setEditingTx(null)
    setEntryModalOpen(true)
  }

  function openEditModal(tx: MoneyTransaction) {
    setEditingTx(tx)
    setEntryModalOpen(true)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.03em] leading-[1.1] text-[#1C1C1C]">
            Money Ledger
          </h1>
          <p className="mt-1.5 text-sm text-[#575754]">
            Manual cashbook across Bank &amp; Cash · integer paise precision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <MoneySyncPill />
          <LedgerBackup items={allItems} onImport={importTransactions} />
        </div>
      </div>

      {/* Hairline Balance Summary Strip */}
      <m.section
        aria-label="Account balances"
        initial={prefersReducedMotion ? false : 'hidden'}
        animate="visible"
        variants={{
          hidden: {},
          visible: {
            transition: {
              staggerChildren: 0.055,
            },
          },
        }}
        className="grid grid-cols-1 sm:grid-cols-3 rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] divide-y sm:divide-y-0 sm:divide-x divide-[#DADDD8] overflow-hidden surface-specular"
      >
        <m.div
          variants={{
            hidden: { opacity: 0, y: 8 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.22 } },
          }}
          className="p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#575754]">
              Net Balance
            </span>
            <Badge tone="neutral">All Accounts</Badge>
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tracking-[-0.03em] tabular-nums ${balanceColorClass(netBalanceInPaise)}`}
          >
            <AnimatedPaise paise={netBalanceInPaise} />
          </p>
          <div className="mt-2 flex items-center gap-3 text-xs tabular-nums">
            <span className="text-[#15803D]">
              <AnimatedPaise paise={filteredCreditInPaise} compact prefix="+" />
            </span>
            <span className="text-[#DADDD8]">·</span>
            <span className="text-[#BE123C]">
              <AnimatedPaise paise={filteredDebitInPaise} compact prefix="-" />
            </span>
          </div>
        </m.div>

        <m.div
          variants={{
            hidden: { opacity: 0, y: 8 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.22 } },
          }}
          className="p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#575754]">Bank</span>
            <Badge tone="accent">Account</Badge>
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tracking-[-0.03em] tabular-nums ${balanceColorClass(bankBalanceInPaise)}`}
          >
            <AnimatedPaise paise={bankBalanceInPaise} />
          </p>
          <p className="mt-2 text-xs text-[#575754]">Primary bank ledger</p>
        </m.div>

        <m.div
          variants={{
            hidden: { opacity: 0, y: 8 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.22 } },
          }}
          className="p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#575754]">Cash</span>
            <Badge tone="warning">Wallet</Badge>
          </div>
          <p
            className={`mt-2 text-2xl font-semibold tracking-[-0.03em] tabular-nums ${balanceColorClass(cashBalanceInPaise)}`}
          >
            <AnimatedPaise paise={cashBalanceInPaise} />
          </p>
          <p className="mt-2 text-xs text-[#575754]">Physical cash in hand</p>
        </m.div>
      </m.section>

      {/* Filter & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter by account"
          className="inline-flex items-center gap-1 p-1 rounded-[8px] bg-[#EEF0F2] border border-[#DADDD8]"
        >
          {ACCOUNT_FILTERS.map((filter) => {
            const active = accountFilter === filter.id
            return (
              <button
                key={filter.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setAccountFilter(filter.id)}
                className={[
                  'px-3 py-1.5 text-xs font-medium rounded-[6px] transition-colors duration-100 cursor-pointer border',
                  active
                    ? 'bg-[#FAFAFF] text-[#1C1C1C] border-[#DADDD8] surface-specular'
                    : 'text-[#575754] border-transparent hover:text-[#1C1C1C]',
                ].join(' ')}
              >
                {filter.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[#575754] tabular-nums">
            {rows.length} {rows.length === 1 ? 'entry' : 'entries'}
          </span>
          <Button variant="primary" size="sm" onClick={openAddModal}>
            <PlusIcon size={14} />
            <span>Add Money</span>
          </Button>
        </div>
      </div>

      {/* 4-State Cashbook List */}
      {status === 'loading' && (
        <div
          aria-busy="true"
          aria-label="Loading ledger entries"
          className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] overflow-hidden"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="px-4 py-3.5 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="h-8 w-8 rounded-[6px] bg-[#ECEBE4] shrink-0" />
                <div className="space-y-1.5 flex-1 max-w-xs">
                  <div className="h-3.5 w-3/4 rounded bg-[#ECEBE4]" />
                  <div className="h-2.5 w-1/2 rounded bg-[#EEF0F2]" />
                </div>
              </div>
              <div className="h-4 w-20 rounded bg-[#ECEBE4]" />
            </div>
          ))}
        </div>
      )}

      {status === 'error' && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#BE123C]/25 bg-[#BE123C]/5 p-6 text-center"
        >
          <p className="text-sm font-medium text-[#1C1C1C]">
            Unable to read local ledger
          </p>
          <p className="mt-1 text-xs text-[#575754]">
            {errorMessage ?? 'IndexedDB access failed.'}
          </p>
          <div className="mt-4">
            <Button variant="secondary" size="sm" onClick={retry}>
              Retry
            </Button>
          </div>
        </div>
      )}

      {status === 'ready' && rows.length === 0 && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#EEF0F2] p-8 sm:p-10 text-center surface-specular">
          <p className="text-sm font-medium text-[#1C1C1C]">
            {allItems.length === 0
              ? 'No transactions recorded yet'
              : `No ${accountFilter} transactions yet`}
          </p>
          <p className="mt-1.5 text-xs text-[#575754] max-w-sm mx-auto leading-[1.6]">
            {allItems.length === 0
              ? 'Keep your ledger distraction-free. Click Add Money to record a credit or debit.'
              : 'Switch back to All accounts or record a new entry for this account.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-2">
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <PlusIcon size={14} />
              <span>Add Money</span>
            </Button>
            {allItems.length > 0 && accountFilter !== 'all' && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setAccountFilter('all')}
              >
                Show all accounts
              </Button>
            )}
          </div>
        </div>
      )}

      {status === 'ready' && rows.length > 0 && (
        <div className="rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] divide-y divide-[#DADDD8] surface-specular">
          {rows.map((tx, idx) => {
            const isCredit = tx.type === 'credit'
            const catIcon = resolveCategoryIcon(
              tx.category,
              customMoneyCategories,
            )
            const isIpo = isIpoCategory(tx.category)
            return (
              <m.div
                key={tx.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: prefersReducedMotion
                    ? 0
                    : Math.min(idx * 0.025, 0.25),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#EEF0F2]/60 transition-colors duration-100 first:rounded-t-[12px] last:rounded-b-[12px]"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={[
                      'h-8 w-8 rounded-[6px] border flex items-center justify-center shrink-0',
                      isIpo
                        ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]/25'
                        : isCredit
                          ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/25'
                          : 'bg-[#BE123C]/10 text-[#BE123C] border-[#BE123C]/25',
                    ].join(' ')}
                  >
                    <CategoryIcon icon={catIcon} size={15} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#1C1C1C] truncate">
                      {tx.note}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#575754]">
                      <span className="tabular-nums">
                        {formatShortDate(tx.date)}
                      </span>
                      <span className="text-[#DADDD8]">·</span>
                      <span className="uppercase tracking-wide text-[11px] font-medium">
                        {tx.account}
                      </span>
                      <span className="text-[#DADDD8]">·</span>
                      <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                        <CategoryIcon icon={catIcon} size={12} />
                        <span className="truncate">{tx.category}</span>
                      </span>
                      {tx.linkedPlanId && (
                        <>
                          <span className="text-[#DADDD8]">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedDate(tx.date)
                              setActiveModule('calendar')
                            }}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[4px] bg-[#1D4ED8]/10 text-[#1D4ED8] hover:bg-[#1D4ED8]/15 text-[11px] font-medium transition-colors cursor-pointer"
                            title="Open linked calendar plan"
                          >
                            <CalendarIcon size={10} />
                            <span>Plan</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <div className="text-right tabular-nums mr-1">
                    <p
                      className={[
                        'text-sm font-semibold',
                        isCredit ? 'text-[#15803D]' : 'text-[#BE123C]',
                      ].join(' ')}
                    >
                      {formatPaise(tx.amountInPaise, { sign: tx.type })}
                    </p>
                    <p
                      className={`text-[11px] font-medium ${balanceColorClass(tx.runningBalanceInPaise)}`}
                    >
                      Bal {formatPaise(tx.runningBalanceInPaise, { compact: true })}
                    </p>
                  </div>

                  <div className="sm:hidden">
                    <RowActionMenu
                      ariaLabel={`Actions for ${tx.note}`}
                      items={[
                        {
                          label: 'Edit',
                          icon: <EditIcon size={14} />,
                          onClick: () => openEditModal(tx),
                        },
                        {
                          label: 'Delete',
                          icon: <TrashIcon size={14} />,
                          tone: 'danger',
                          onClick: () => setDeletingTx(tx),
                        },
                      ]}
                    />
                  </div>

                  <div className="hidden sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(tx)}
                      aria-label={`Edit ${tx.note}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors duration-100 cursor-pointer"
                    >
                      <EditIcon size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingTx(tx)}
                      aria-label={`Delete ${tx.note}`}
                      className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#BE123C] hover:bg-[#BE123C]/10 transition-colors duration-100 cursor-pointer"
                    >
                      <TrashIcon size={15} />
                    </button>
                  </div>
                </div>
              </m.div>
            )
          })}
        </div>
      )}

      {/* Mobile Floating Quick-Add */}
      <button
        type="button"
        onClick={openAddModal}
        aria-label="Add money entry"
        className="sm:hidden fixed bottom-20 right-4 z-20 h-12 px-4 inline-flex items-center gap-1.5 rounded-full bg-[#1C1C1C] text-[#FAFAFF] text-xs font-medium shadow-[0_8px_24px_rgba(28,28,28,0.22)] active:scale-95 transition-transform cursor-pointer"
      >
        <PlusIcon size={15} />
        <span>Add Money</span>
      </button>

      {/* Page-Specific Add / Edit Dialog */}
      <Dialog
        open={entryModalOpen}
        onOpenChange={(next) => {
          setEntryModalOpen(next)
          if (!next) setEditingTx(null)
        }}
        title={editingTx ? 'Edit Transaction' : 'Add Money Entry'}
        description={
          editingTx
            ? 'Update amount, account, or details.'
            : 'Record a manual credit or debit.'
        }
      >
        {entryModalOpen && (
          <MoneyEntryForm
            key={editingTx?.id ?? 'new'}
            initialTx={editingTx}
            defaultAccount={accountFilter === 'cash' ? 'cash' : 'bank'}
            onClose={() => {
              setEntryModalOpen(false)
              setEditingTx(null)
            }}
          />
        )}
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteDialog
        open={deletingTx !== null}
        onOpenChange={(next) => {
          if (!next) setDeletingTx(null)
        }}
        title="Delete Transaction?"
        itemLabel={
          deletingTx
            ? `${deletingTx.note} (${formatPaise(deletingTx.amountInPaise, { sign: deletingTx.type })})`
            : ''
        }
        onConfirm={async () => {
          if (deletingTx) {
            await deleteTransaction(deletingTx)
          }
        }}
      />
    </div>
  )
}

function MoneyEntryForm({
  initialTx,
  defaultAccount,
  onClose,
}: {
  initialTx: MoneyTransaction | null
  defaultAccount: AccountKind
  onClose: () => void
}) {
  const [type, setType] = useState<TransactionType>(
    initialTx?.type ?? 'debit',
  )
  const [amount, setAmount] = useState(
    initialTx ? String(initialTx.amountInPaise / 100) : '',
  )
  const [account, setAccount] = useState<AccountKind>(
    initialTx?.account ?? defaultAccount,
  )
  const [note, setNote] = useState(initialTx?.note ?? '')
  const [category, setCategory] = useState(initialTx?.category ?? 'General')
  const [date, setDate] = useState(initialTx?.date ?? getTodayIso())
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const {
    customMoneyCategories,
    addCustomMoneyCategory,
    deleteCustomMoneyCategory,
  } = useMoneyCategories()

  const [creatingCustom, setCreatingCustom] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customIcon, setCustomIcon] = useState<CategoryIconId>('tag')
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false)
  const categoryMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!categoryMenuOpen) return
    function handleOutside(e: MouseEvent) {
      if (
        categoryMenuRef.current &&
        !categoryMenuRef.current.contains(e.target as Node)
      ) {
        setCategoryMenuOpen(false)
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setCategoryMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [categoryMenuOpen])

  const selectedCategoryIcon = resolveCategoryIcon(
    category,
    customMoneyCategories,
  )

  const allCategories = useMemo(
    () => [...BUILT_IN_MONEY_CATEGORIES, ...customMoneyCategories],
    [customMoneyCategories],
  )

  async function handleCreateCustomCategory() {
    const trimmed = customName.trim()
    if (!trimmed) {
      setError('Enter a name for the custom category.')
      return
    }
    if (trimmed.length > 40) {
      setError('Category name must be 40 characters or less.')
      return
    }
    setError(null)
    const created = await addCustomMoneyCategory(trimmed, customIcon)
    setCategory(created.name)
    setCustomName('')
    setCustomIcon('tag')
    setCreatingCustom(false)
    toast.success(`Category "${created.name}" added`)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    const paise = parseRupeesToPaise(amount)
    if (paise === null) {
      setError('Enter a valid positive amount in rupees (e.g. 250 or 1250.50).')
      return
    }

    const parsed = moneyEntrySchema.safeParse({
      type,
      amountInPaise: paise,
      account,
      note,
      category: category.trim() || 'General',
      date,
    })

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid transaction details.')
      return
    }

    setSubmitting(true)
    try {
      if (initialTx) {
        await db.transactions.update(initialTx.id, parsed.data)
        toast.success(`Updated "${parsed.data.note}"`)
      } else {
        const id = crypto.randomUUID()
        await db.transactions.add({
          id,
          ...parsed.data,
          createdAt: Date.now(),
        })
        toast.success(
          `${parsed.data.type === 'credit' ? 'Credit' : 'Debit'} ${formatPaise(parsed.data.amountInPaise)} recorded`,
          {
            description: `${parsed.data.note} · ${parsed.data.account.toUpperCase()}`,
            action: {
              label: 'Undo',
              onClick: () => {
                void db.transactions.delete(id)
              },
            },
          },
        )
      }
      onClose()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setType('credit')}
          className={[
            'h-10 px-3 rounded-[6px] border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors duration-100 cursor-pointer',
            type === 'credit'
              ? 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/35'
              : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]',
          ].join(' ')}
        >
          <ArrowDownLeftIcon size={14} />
          <span>+ Credit (In)</span>
        </button>
        <button
          type="button"
          onClick={() => setType('debit')}
          className={[
            'h-10 px-3 rounded-[6px] border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors duration-100 cursor-pointer',
            type === 'debit'
              ? 'bg-[#BE123C]/10 text-[#BE123C] border-[#BE123C]/35'
              : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]',
          ].join(' ')}
        >
          <ArrowUpRightIcon size={14} />
          <span>- Debit (Out)</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="money-amount"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Amount (₹)<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <input
            id="money-amount"
            type="text"
            inputMode="decimal"
            autoFocus
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>
        <div>
          <label
            htmlFor="money-account"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Account<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <Select
            id="money-account"
            value={account}
            onChange={setAccount}
            options={ACCOUNT_OPTIONS}
            ariaLabel="Account"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="money-note"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Note<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <input
            id="money-note"
            type="text"
            placeholder="Client invoice, groceries, coffee..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={inputClass}
          />
          <div className="mt-1.5 flex flex-wrap gap-1">
            {CATEGORY_PRESETS.map((preset) => {
              const active = category.trim().toLowerCase() === preset.toLowerCase()
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCategory(preset)}
                  className={[
                    'inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] text-[11px] font-medium border transition-colors cursor-pointer',
                    active
                      ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                      : 'bg-[#EEF0F2] text-[#575754] border-[#DADDD8] hover:text-[#1C1C1C]',
                  ].join(' ')}
                >
                  {preset === 'IPO' && <IpoIcon size={11} />}
                  <span>{preset}</span>
                </button>
              )
            })}
          </div>
        </div>
        <div>
          <label
            htmlFor="money-date"
            className="block text-xs font-medium text-[#575754] mb-1.5"
          >
            Date<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </label>
          <DatePicker
            id="money-date"
            value={date}
            onChange={setDate}
            ariaLabel="Transaction date"
            align="right"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="block text-xs font-medium text-[#575754]">
            Category<span aria-hidden="true" className="text-[#BE123C] ml-0.5">*</span>
          </span>
          {creatingCustom && (
            <button
              type="button"
              onClick={() => setCreatingCustom(false)}
              className="text-[11px] font-medium text-[#575754] hover:text-[#1C1C1C] cursor-pointer"
            >
              Back to list
            </button>
          )}
        </div>

        {creatingCustom ? (
          <div className="p-3 rounded-[8px] border border-[#DADDD8] bg-[#EEF0F2] space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-[6px] border border-[#DADDD8] bg-[#FAFAFF] flex items-center justify-center text-[#1C1C1C] shrink-0">
                <CategoryIcon icon={customIcon} size={16} />
              </div>
              <input
                type="text"
                placeholder="New category name (e.g. Pet Care)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                maxLength={40}
                className={inputClass}
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleCreateCustomCategory}
              >
                Add
              </Button>
            </div>

            <div>
              <p className="text-[11px] text-[#575754] mb-1.5">
                Choose an icon ({CATEGORY_ICONS.length} available)
              </p>
              <div className="grid grid-cols-9 gap-1.5 max-h-36 overflow-y-auto p-1 rounded-[6px] bg-[#FAFAFF] border border-[#DADDD8]">
                {CATEGORY_ICONS.map((item) => {
                  const selected = customIcon === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={item.label}
                      aria-label={item.label}
                      aria-pressed={selected}
                      onClick={() => setCustomIcon(item.id)}
                      className={[
                        'h-8 w-full rounded-[5px] flex items-center justify-center transition-colors duration-100 cursor-pointer border',
                        selected
                          ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                          : 'bg-transparent text-[#575754] border-transparent hover:bg-[#EEF0F2] hover:text-[#1C1C1C]',
                      ].join(' ')}
                    >
                      {item.render(15)}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div ref={categoryMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={categoryMenuOpen}
              onClick={() => setCategoryMenuOpen((v) => !v)}
              className="w-full h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] hover:bg-[#ECEBE4] focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span className="text-[#575754] shrink-0">
                  <CategoryIcon icon={selectedCategoryIcon} size={15} />
                </span>
                <span className="truncate font-medium">
                  {category || 'General'}
                </span>
              </span>
              <ChevronDownIcon
                size={14}
                className={`text-[#575754] shrink-0 transition-transform duration-150 ${
                  categoryMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {categoryMenuOpen && (
              <div
                role="listbox"
                aria-label="Select category"
                className="absolute left-0 right-0 bottom-full mb-1.5 z-50 rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] shadow-[0_12px_32px_rgba(28,28,28,0.16)] surface-specular overflow-hidden"
              >
                <div className="max-h-52 overflow-y-auto p-1 space-y-0.5">
                  {allCategories.map((cat) => {
                    const active =
                      category.trim().toLowerCase() ===
                      cat.name.trim().toLowerCase()
                    return (
                      <div
                        key={cat.id}
                        className="flex items-center gap-1"
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setCategory(cat.name)
                            setCategoryMenuOpen(false)
                          }}
                          className={[
                            'flex-1 h-8 px-2.5 rounded-[6px] text-xs font-medium flex items-center justify-between gap-2 transition-colors duration-100 cursor-pointer text-left',
                            active
                              ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                              : 'text-[#1C1C1C] hover:bg-[#EEF0F2]',
                          ].join(' ')}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <CategoryIcon icon={cat.icon} size={14} />
                            <span className="truncate">{cat.name}</span>
                          </span>
                          {active && <CheckIcon size={13} />}
                        </button>
                        {!cat.builtIn && (
                          <button
                            type="button"
                            aria-label={`Remove custom category ${cat.name}`}
                            onClick={() => {
                              void deleteCustomMoneyCategory(cat.id)
                              if (active) setCategory('General')
                            }}
                            className="h-8 w-8 rounded-[6px] inline-flex items-center justify-center text-[#575754] hover:text-[#BE123C] hover:bg-[#BE123C]/10 transition-colors cursor-pointer shrink-0"
                          >
                            <CloseIcon size={12} />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="border-t border-[#DADDD8] p-1 bg-[#EEF0F2]/60">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryMenuOpen(false)
                      setCreatingCustom(true)
                    }}
                    className="w-full h-8 px-2.5 rounded-[6px] text-xs font-medium text-[#1D4ED8] hover:bg-[#ECEBE4] flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <PlusIcon size={13} />
                    <span>Custom category</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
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
          {submitting ? 'Saving...' : initialTx ? 'Save Changes' : 'Save Entry'}
        </Button>
      </div>
    </form>
  )
}
