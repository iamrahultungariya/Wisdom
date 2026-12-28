import type { User } from '@supabase/supabase-js'
import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import {
  BhaktiIcon,
  BookmarkIcon,
  RefreshIcon,
} from '../../components/icons/Icons'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import { db } from '../../db/dexie'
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
            onClick={() => setActiveModule('watch_later')}
          >
            <BookmarkIcon size={14} />
            Watch Later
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

      {/* Quick Access */}
      <div className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setActiveModule('watch_later')}
          className="surface-specular flex w-full items-center justify-between gap-3 rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-5 text-left transition hover:bg-[#ECEBE4] cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
              <BookmarkIcon size={16} />
            </span>
            <div>
              <div className="text-sm font-semibold text-[#1C1C1C]">
                Watch Later
              </div>
              <div className="text-xs text-[#575754]">
                {watchLaterCount} unwatched {watchLaterCount === 1 ? 'item' : 'items'}
              </div>
            </div>
          </div>
          <span className="text-xs font-medium text-[#1D4ED8]">Open →</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModule('bhakti')}
          className="surface-specular flex w-full items-center justify-between gap-3 rounded-2xl border border-[#DADDD8] bg-[#EEF0F2] p-5 text-left transition hover:bg-[#ECEBE4] cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DADDD8] bg-[#FAFAFF] text-[#1C1C1C]">
              <BhaktiIcon size={16} />
            </span>
            <div>
              <div className="text-sm font-semibold text-[#1C1C1C]">
                Bhakti Naam Jap
              </div>
              <div className="text-xs text-[#575754]">
                {bhaktiCount} {bhaktiCount === 1 ? 'notebook' : 'notebooks'}
              </div>
            </div>
          </div>
          <span className="text-xs font-medium text-[#1D4ED8]">Open →</span>
        </button>
      </div>
    </div>
  )
}
