import type { User } from '@supabase/supabase-js'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import {
  BhaktiIcon,
  BookmarkIcon,
  MoneyIcon,
  RefreshIcon,
} from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
import { formatPaise } from '../../lib/money'
import { useAppStore } from '../../store/useAppStore'
import {
  QUOTE_CATEGORIES,
  WISDOM_QUOTES,
  type QuoteCategory,
} from './quotesData'

interface HomeViewProps {
  user?: User | null
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good Morning'
  if (hour < 17) return 'Good Afternoon'
  return 'Good Evening'
}

export function HomeView({ user }: HomeViewProps) {
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const [todayDisplay] = useState(() => format(new Date(), 'EEEE, d MMMM yyyy'))
  const [monthPrefix] = useState(() => format(new Date(), 'yyyy-MM'))
  const [greeting] = useState(() => getGreeting(new Date().getHours()))

  const firstName =
    typeof user?.user_metadata?.full_name === 'string' &&
    user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim().split(' ')[0]
      : (user?.email?.split('@')[0] ?? '')

  const [quoteCategory, setQuoteCategory] = useState<'all' | QuoteCategory>('all')
  const [quoteIndex, setQuoteIndex] = useState(() =>
    Math.floor(Math.random() * WISDOM_QUOTES.length),
  )
  const [isRefreshing, setIsRefreshing] = useState(false)

  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [])
  const watchLaterCount = useLiveQuery(
    () => db.watchLaterItems.filter((i) => !i.watched).count(),
    [],
    0,
  )
  const bhaktiCount = useLiveQuery(
    () => db.bhaktiNotebooks.count(),
    [],
    0,
  )

  const filteredQuotes = useMemo(
    () =>
      quoteCategory === 'all'
        ? WISDOM_QUOTES
        : WISDOM_QUOTES.filter((q) => q.category === quoteCategory),
    [quoteCategory],
  )

  const currentQuote =
    filteredQuotes[quoteIndex % Math.max(filteredQuotes.length, 1)] ??
    WISDOM_QUOTES[0]

  const handleRefreshQuote = () => {
    setIsRefreshing(true)
    window.setTimeout(() => setIsRefreshing(false), 380)
    if (filteredQuotes.length <= 1) return
    const currentIdxInFiltered = quoteIndex % filteredQuotes.length
    let nextIdx = Math.floor(Math.random() * filteredQuotes.length)
    if (nextIdx === currentIdxInFiltered) {
      nextIdx = (currentIdxInFiltered + 1) % filteredQuotes.length
    }
    setQuoteIndex(nextIdx)
  }

  const handleSelectCategory = (cat: 'all' | QuoteCategory) => {
    setQuoteCategory(cat)
    setQuoteIndex(0)
  }

  const moneySnapshot = useMemo(() => {
    let incomePaise = 0
    let expensePaise = 0
    for (const tx of transactions) {
      if (!tx.date.startsWith(monthPrefix)) continue
      if (tx.type === 'credit') incomePaise += tx.amountInPaise
      else if (tx.type === 'debit') expensePaise += tx.amountInPaise
    }
    const recent = [...transactions]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .slice(0, 3)
    return {
      incomePaise,
      expensePaise,
      netPaise: incomePaise - expensePaise,
      recent,
    }
  }, [transactions, monthPrefix])

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#575754]">
            {todayDisplay}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#1C1C1C]">
            {greeting}
            {firstName ? `, ${firstName}` : ''}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setActiveModule('bhakti')}
          >
            <BhaktiIcon size={14} />
            Bhakti
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setActiveModule('money')}
          >
            + Log Money
          </Button>
        </div>
      </div>

      {/* Quote + Hinglish Meaning Card */}
      <section className="surface-specular relative rounded-2xl border border-[#DADDD8] bg-[#ECEBE4] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <label
              htmlFor="quote-category-select"
              className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-[#575754]"
            >
              Topic
            </label>
            <Select
              id="quote-category-select"
              size="sm"
              searchable={false}
              ariaLabel="Quote Topic"
              value={quoteCategory}
              onChange={(val) =>
                handleSelectCategory(val as 'all' | QuoteCategory)
              }
              options={QUOTE_CATEGORIES.map((cat) => ({
                value: cat.id,
                label: cat.label,
              }))}
              className="w-28 sm:w-40"
            />
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefreshQuote}
            className="shrink-0 bg-[#FAFAFF] active:scale-[0.98]"
          >
            <RefreshIcon
              size={13}
              className={
                isRefreshing
                  ? 'rotate-180 transition-transform duration-300'
                  : 'transition-transform duration-300'
              }
            />
            New Quote
          </Button>
        </div>

        <div className="mt-5">
          <blockquote className="text-base font-medium leading-relaxed text-[#1C1C1C] sm:text-lg">
            &ldquo;{currentQuote.text}&rdquo;
          </blockquote>
          <div className="mt-2 flex items-center gap-2 text-xs text-[#575754]">
            <span className="font-semibold text-[#1C1C1C]">
              — {currentQuote.author}
            </span>
            <span>·</span>
            <span className="capitalize">{currentQuote.category}</span>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-3.5 sm:p-4">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B45309]">
            Hinglish Meaning
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#1C1C1C] sm:text-sm">
            {currentQuote.hinglishMeaning}
          </p>
        </div>
      </section>

      {/* Hub Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1. Money Snapshot */}
        <section className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-4 sm:p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
                  <MoneyIcon size={14} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#1C1C1C]">
                    Money Snapshot
                  </h2>
                  <p className="text-[11px] text-[#575754]">This month</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule('money')}
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Open →
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#575754]">
                  Income
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#15803D]">
                  {formatPaise(moneySnapshot.incomePaise)}
                </div>
              </div>
              <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#575754]">
                  Expense
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#BE123C]">
                  {formatPaise(moneySnapshot.expensePaise)}
                </div>
              </div>
              <div className="rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#575754]">
                  Net
                </div>
                <div className="mt-0.5 text-xs font-semibold text-[#1C1C1C]">
                  {formatPaise(moneySnapshot.netPaise)}
                </div>
              </div>
            </div>

            {moneySnapshot.recent.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                {moneySnapshot.recent.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-lg border border-[#DADDD8] bg-[#FAFAFF] px-3 py-1.5 text-xs"
                  >
                    <span className="truncate text-[#1C1C1C]">
                      {tx.note || tx.category}
                    </span>
                    <span
                      className={`shrink-0 font-medium ${
                        tx.type === 'credit' ? 'text-[#15803D]' : 'text-[#BE123C]'
                      }`}
                    >
                      {tx.type === 'credit' ? '+' : '-'}
                      {formatPaise(tx.amountInPaise)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 2. Quick Access: Watch Later & Bhakti */}
        <section className="surface-specular flex flex-col justify-between rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-4 sm:p-5">
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-[#1C1C1C]">
              Quick Access
            </h2>

            <button
              type="button"
              onClick={() => setActiveModule('watch_later')}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-3.5 text-left transition hover:bg-[#ECEBE4] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C]">
                  <BookmarkIcon size={15} />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#1C1C1C]">
                    Watch Later
                  </div>
                  <div className="text-[11px] text-[#575754]">
                    {watchLaterCount} unwatched {watchLaterCount === 1 ? 'item' : 'items'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium text-[#1D4ED8]">Open →</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveModule('bhakti')}
              className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#DADDD8] bg-[#FAFAFF] p-3.5 text-left transition hover:bg-[#ECEBE4] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C]">
                  <BhaktiIcon size={15} />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#1C1C1C]">
                    Bhakti Naam Jap
                  </div>
                  <div className="text-[11px] text-[#575754]">
                    {bhaktiCount} {bhaktiCount === 1 ? 'notebook' : 'notebooks'}
                  </div>
                </div>
              </div>
              <span className="text-xs font-medium text-[#1D4ED8]">Open →</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
