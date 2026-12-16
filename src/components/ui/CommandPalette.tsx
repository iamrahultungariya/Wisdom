import * as RadixDialog from '@radix-ui/react-dialog'
import { useLiveQuery } from 'dexie-react-hooks'
import { m } from 'framer-motion'
import { useEffect, useMemo, useState } from 'react'
import {
  BhaktiIcon,
  BookmarkIcon,
  CalendarIcon,
  HabitsIcon,
  HomeIcon,
  ManifestIcon,
  MarketIcon,
  MoneyIcon,
  PlayIcon,
  PostsIcon,
  ScheduleIcon,
  SearchIcon,
  UserIcon,
  VisionIcon,
  YouTubeIcon,
} from '../icons/Icons'
import { db } from '../../db/dexie'
import { formatPaise } from '../../lib/money'
import { useAppStore } from '../../store/useAppStore'
import type { AppModule } from '../../types/domain'

interface CommandItem {
  id: string
  group: 'Navigate' | 'Watch Later' | 'Schedule' | 'YouTube Scripts' | 'Money'
  label: string
  subtitle?: string
  keywords?: string
  Icon: typeof ScheduleIcon
  onSelect: () => void
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const MODULE_COMMANDS: Array<{
  module: AppModule
  label: string
  subtitle: string
  Icon: typeof ScheduleIcon
}> = [
  {
    module: 'home',
    label: 'Home',
    subtitle: 'Today hub, quotes, vision spotlight & quick actions',
    Icon: HomeIcon,
  },
  {
    module: 'vision',
    label: 'Vision Studio',
    subtitle: 'Infinite vision canvas, timeline & achievements',
    Icon: VisionIcon,
  },
  {
    module: 'manifest',
    label: 'Manifest',
    subtitle: 'Daily manifestation journal, affirmations & letters',
    Icon: ManifestIcon,
  },
  {
    module: 'schedule',
    label: 'Schedule',
    subtitle: 'Daily time-blocks & streaks',
    Icon: ScheduleIcon,
  },
  {
    module: 'habits',
    label: 'Habits',
    subtitle: 'Full / Lite consistency & rest tokens',
    Icon: HabitsIcon,
  },
  {
    module: 'calendar',
    label: 'Calendar',
    subtitle: 'Future plans, events & expected payments',
    Icon: CalendarIcon,
  },
  {
    module: 'watch_later',
    label: 'Watch Later',
    subtitle: 'Saved videos, playlists & notes',
    Icon: BookmarkIcon,
  },
  {
    module: 'youtube',
    label: 'YouTube',
    subtitle: 'Scripts, timestamps & production pipeline',
    Icon: YouTubeIcon,
  },
  {
    module: 'posts',
    label: 'Posts',
    subtitle: 'Content drafts & social accounts',
    Icon: PostsIcon,
  },
  {
    module: 'money',
    label: 'Money',
    subtitle: 'Manual ledger & balances',
    Icon: MoneyIcon,
  },
  {
    module: 'market',
    label: 'Market',
    subtitle: 'Shree25 & Kuberji11 live indices & charts',
    Icon: MarketIcon,
  },
  {
    module: 'bhakti',
    label: 'Bhakti',
    subtitle: 'Naam jap ruled writing notebook',
    Icon: BhaktiIcon,
  },
  {
    module: 'profile',
    label: 'Profile',
    subtitle: 'Account, sync & local cache',
    Icon: UserIcon,
  },
]

export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {open && (
        <RadixDialog.Portal>
          <RadixDialog.Overlay asChild>
            <div
              onClick={() => onOpenChange(false)}
              className="fixed inset-0 z-50 bg-[#1C1C1C]/25"
            />
          </RadixDialog.Overlay>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) onOpenChange(false)
            }}
            className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4"
          >
            <CommandPaletteBody onOpenChange={onOpenChange} />
          </div>
        </RadixDialog.Portal>
      )}
    </RadixDialog.Root>
  )
}

function CommandPaletteBody({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void
}) {
  const setActiveModule = useAppStore((s) => s.setActiveModule)
  const setSelectedDate = useAppStore((s) => s.setSelectedDate)
  const setPendingWatchLaterPlayId = useAppStore(
    (s) => s.setPendingWatchLaterPlayId,
  )

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const watchLaterItems = useLiveQuery(
    () => db.watchLaterItems.orderBy('createdAt').reverse().limit(40).toArray(),
    [],
    [],
  )
  const scheduleBlocks = useLiveQuery(
    () => db.scheduleBlocks.orderBy('createdAt').reverse().limit(30).toArray(),
    [],
    [],
  )
  const youtubeScripts = useLiveQuery(
    () => db.youtubeScripts.orderBy('updatedAt').reverse().limit(25).toArray(),
    [],
    [],
  )
  const transactions = useLiveQuery(
    () => db.transactions.orderBy('createdAt').reverse().limit(25).toArray(),
    [],
    [],
  )

  const allItems = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = []

    for (const mod of MODULE_COMMANDS) {
      list.push({
        id: `nav-${mod.module}`,
        group: 'Navigate',
        label: mod.label,
        subtitle: mod.subtitle,
        Icon: mod.Icon,
        onSelect: () => {
          setActiveModule(mod.module)
          onOpenChange(false)
        },
      })
    }

    for (const item of watchLaterItems) {
      list.push({
        id: `wl-${item.id}`,
        group: 'Watch Later',
        label: item.title,
        subtitle: `${item.category}${item.duration ? ` · ${item.duration}` : ''}`,
        keywords: `${item.category} ${item.note ?? ''}`,
        Icon: PlayIcon,
        onSelect: () => {
          setPendingWatchLaterPlayId(item.id)
          setActiveModule('watch_later')
          onOpenChange(false)
        },
      })
    }

    for (const block of scheduleBlocks) {
      list.push({
        id: `sched-${block.id}`,
        group: 'Schedule',
        label: block.title,
        subtitle: `${block.date} at ${block.startTime}`,
        keywords: block.notes,
        Icon: ScheduleIcon,
        onSelect: () => {
          setSelectedDate(block.date)
          setActiveModule('schedule')
          onOpenChange(false)
        },
      })
    }

    for (const script of youtubeScripts) {
      list.push({
        id: `yt-${script.id}`,
        group: 'YouTube Scripts',
        label: script.title,
        subtitle: script.status,
        keywords: script.description,
        Icon: YouTubeIcon,
        onSelect: () => {
          setActiveModule('youtube')
          onOpenChange(false)
        },
      })
    }

    for (const tx of transactions) {
      list.push({
        id: `tx-${tx.id}`,
        group: 'Money',
        label: tx.note,
        subtitle: `${tx.type === 'credit' ? '+' : '-'}${formatPaise(tx.amountInPaise)} · ${tx.category} · ${tx.date}`,
        keywords: tx.category,
        Icon: MoneyIcon,
        onSelect: () => {
          setActiveModule('money')
          onOpenChange(false)
        },
      })
    }

    return list
  }, [
    onOpenChange,
    scheduleBlocks,
    setActiveModule,
    setPendingWatchLaterPlayId,
    setSelectedDate,
    transactions,
    watchLaterItems,
    youtubeScripts,
  ])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      return allItems.slice(0, 14)
    }
    return allItems
      .filter((item) => {
        const hay = `${item.group} ${item.label} ${item.subtitle ?? ''} ${item.keywords ?? ''}`.toLowerCase()
        return hay.includes(q)
      })
      .slice(0, 18)
  }, [allItems, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (filtered.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (i + 1) % filtered.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (i - 1 + filtered.length) % filtered.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      filtered[activeIndex]?.onSelect()
    }
  }

  return (
    <RadixDialog.Content asChild>
      <m.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.1, ease: 'easeOut' }}
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg overflow-hidden bg-[#FAFAFF] border border-[#DADDD8] rounded-[16px] shadow-[0_16px_40px_rgba(28,28,28,0.16)]"
      >
                <RadixDialog.Title className="sr-only">
                  Command Palette
                </RadixDialog.Title>
                <RadixDialog.Description className="sr-only">
                  Search modules, watch later videos, schedule blocks, scripts, and transactions.
                </RadixDialog.Description>

                {/* Search Header */}
                <div className="flex items-center gap-2.5 px-4 py-3 bg-[#EEF0F2] border-b border-[#DADDD8]">
                  <SearchIcon size={16} className="text-[#575754] shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Jump to module, play a saved video, or search..."
                    className="flex-1 bg-transparent text-sm text-[#1C1C1C] placeholder:text-[#575754]/70 focus:outline-none"
                  />
                  <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-[4px] text-[10px] font-medium bg-[#FAFAFF] text-[#575754] border border-[#DADDD8]">
                    ESC
                  </kbd>
                </div>

                {/* Results List */}
                <div className="max-h-[55vh] overflow-y-auto p-1.5">
                  {filtered.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#575754]">
                      No matching commands or items for "{query}".
                    </div>
                  ) : (
                    filtered.map((item, idx) => {
                      const isSelected = idx === activeIndex
                      const prevGroup = idx > 0 ? filtered[idx - 1]?.group : null
                      const showGroup = item.group !== prevGroup
                      const Icon = item.Icon
                      return (
                        <div key={item.id}>
                          {showGroup && (
                            <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#575754]">
                              {item.group}
                            </div>
                          )}
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.onSelect}
                            className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[8px] text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#EEF0F2] text-[#1C1C1C]'
                                : 'text-[#1C1C1C] hover:bg-[#EEF0F2]/60'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`h-7 w-7 rounded-[6px] flex items-center justify-center shrink-0 border ${
                                  isSelected
                                    ? 'bg-[#1C1C1C] text-[#FAFAFF] border-[#1C1C1C]'
                                    : 'bg-[#FAFAFF] text-[#575754] border-[#DADDD8]'
                                }`}
                              >
                                <Icon size={14} />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-[#1C1C1C] truncate">
                                  {item.label}
                                </div>
                                {item.subtitle && (
                                  <div className="text-[11px] text-[#575754] truncate">
                                    {item.subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                            {isSelected && (
                              <span className="text-[10px] font-medium text-[#575754] shrink-0">
                                ↵
                              </span>
                            )}
                          </button>
                        </div>
                      )
                    })
                  )}
                </div>

        {/* Footer Hint */}
        <div className="flex items-center justify-between px-4 py-2 bg-[#EEF0F2]/60 border-t border-[#DADDD8] text-[10px] text-[#575754]">
          <span>↑↓ Navigate · ↵ Open</span>
          <span>Ctrl + K to toggle</span>
        </div>
      </m.div>
    </RadixDialog.Content>
  )
}
