import { EditIcon, TrashIcon } from '../../components/icons/Icons'
import { Select } from '../../components/ui/Select'
import type { WatchLaterPlatform, WatchLaterPlaylist } from '../../types/domain'
import type { WatchLaterFormatFilter } from './watchLaterUtils'

interface WatchLaterFiltersProps {
  searchQuery: string
  onSearchChange: (val: string) => void
  selectedCategory: string
  onCategoryChange: (val: string) => void
  categories: string[]
  platformFilter: WatchLaterPlatform | 'all'
  onPlatformChange: (val: WatchLaterPlatform | 'all') => void
  formatFilter: WatchLaterFormatFilter
  onFormatChange: (val: WatchLaterFormatFilter) => void
  visiblePlaylists: WatchLaterPlaylist[]
  selectedPlaylistId: string
  onPlaylistChange: (val: string) => void
  playlistItemCounts: Record<string, number>
  selectedPlaylist?: WatchLaterPlaylist
  onEditPlaylist: (pl: WatchLaterPlaylist) => void
  onDeletePlaylist: (pl: WatchLaterPlaylist) => void
}

export function WatchLaterFilters({
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  categories,
  platformFilter,
  onPlatformChange,
  formatFilter,
  onFormatChange,
  visiblePlaylists,
  selectedPlaylistId,
  onPlaylistChange,
  playlistItemCounts,
  selectedPlaylist,
  onEditPlaylist,
  onDeletePlaylist,
}: WatchLaterFiltersProps) {
  return (
    <div className="bg-[#FAFAFF] border border-[#DADDD8] rounded-[10px] p-4 space-y-3">
      <div className="flex flex-row items-center gap-2 sm:gap-3">
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by title or personal note..."
          className="flex-1 min-w-0 h-10 px-3 text-sm text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100"
        />

        <Select
          ariaLabel="Filter by category"
          value={selectedCategory}
          onChange={onCategoryChange}
          options={[
            { value: 'all', label: 'All Categories' },
            ...categories.map((cat) => ({ value: cat, label: cat })),
          ]}
          searchPlaceholder="Search category..."
          align="right"
          className="w-32 sm:w-44 shrink-0"
        />

        <Select
          ariaLabel="Filter by app"
          value={platformFilter}
          onChange={(val) => onPlatformChange(val as WatchLaterPlatform | 'all')}
          options={[
            { value: 'all', label: 'All Apps' },
            { value: 'youtube', label: 'YouTube' },
            { value: 'instagram', label: 'Instagram' },
            { value: 'x', label: 'X (Twitter)' },
            { value: 'pinterest', label: 'Pinterest' },
          ]}
          searchPlaceholder="Search app..."
          align="right"
          className="w-28 sm:w-36 shrink-0"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-[#575754] shrink-0">
            Format
          </span>
          <Select<WatchLaterFormatFilter>
            ariaLabel="Filter by format"
            size="sm"
            searchable={false}
            value={formatFilter}
            onChange={onFormatChange}
            options={[
              { value: 'all', label: 'All Formats' },
              { value: 'videos', label: 'Videos' },
              { value: 'shortform', label: 'Shorts & Reels' },
              { value: 'posts', label: 'X & Pins' },
            ]}
            className="w-[152px]"
          />
        </div>

        {visiblePlaylists.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-[#575754] shrink-0">
              Playlist
            </span>
            <Select
              ariaLabel="Filter by playlist"
              size="sm"
              searchable={visiblePlaylists.length > 6}
              searchPlaceholder="Search playlist..."
              value={selectedPlaylistId}
              onChange={onPlaylistChange}
              options={[
                { value: 'all', label: 'All Playlists' },
                ...visiblePlaylists.map((pl) => ({
                  value: pl.id,
                  label: `${pl.name} (${playlistItemCounts[pl.id] ?? 0})`,
                })),
              ]}
              className="w-[184px]"
            />
            {selectedPlaylist && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEditPlaylist(selectedPlaylist)}
                  title="Edit selected playlist"
                  aria-label="Edit selected playlist"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors cursor-pointer"
                >
                  <EditIcon size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlaylist(selectedPlaylist)}
                  title="Delete selected playlist"
                  aria-label="Delete selected playlist"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] text-[#575754] hover:text-[#BE123C] hover:bg-[#BE123C]/10 transition-colors cursor-pointer"
                >
                  <TrashIcon size={13} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
