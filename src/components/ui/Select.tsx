import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckIcon, ChevronDownIcon, PlusIcon } from '../icons/Icons'

export interface SelectOption<T extends string> {
  value: T
  label: string
}

interface SelectProps<T extends string> {
  id?: string
  value: T
  onChange: (value: T) => void
  options: ReadonlyArray<SelectOption<T>>
  ariaLabel?: string
  size?: 'sm' | 'md'
  className?: string
  align?: 'left' | 'right'
  searchable?: boolean
  searchPlaceholder?: string
  allowCreate?: boolean
  createLabel?: string
  createPlaceholder?: string
  onCreateOption?: (newValue: string) => void
}

export function Select<T extends string>({
  id,
  value,
  onChange,
  options,
  ariaLabel,
  size = 'md',
  className = '',
  align = 'left',
  searchable = true,
  searchPlaceholder = 'Search...',
  allowCreate = false,
  createLabel = '+ New Category',
  createPlaceholder = 'Enter category name...',
  onCreateOption,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [newValue, setNewValue] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const createInputRef = useRef<HTMLInputElement>(null)

  const selected = options.find((o) => o.value === value)

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q))
  }, [options, search])

  useEffect(() => {
    if (!open) {
      setSearch('')
      setIsCreating(false)
      setNewValue('')
      return
    }

    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus()
    }, 10)

    function handlePointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false)
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  useEffect(() => {
    if (isCreating) {
      createInputRef.current?.focus()
    }
  }, [isCreating])

  function handleCommitCreate() {
    const trimmed = newValue.trim()
    if (!trimmed) return
    onCreateOption?.(trimmed)
    onChange(trimmed as T)
    setNewValue('')
    setIsCreating(false)
    setOpen(false)
  }

  const heightClass = size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-10 px-3 text-sm'

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          'w-full inline-flex items-center justify-between gap-2 rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C] font-medium',
          'hover:bg-[#ECEBE4] focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 cursor-pointer',
          heightClass,
        ].join(' ')}
      >
        <span className="truncate">{selected?.label ?? value}</span>
        <ChevronDownIcon
          size={14}
          className={`text-[#575754] shrink-0 transition-transform duration-100 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={[
            'absolute z-50 mt-1.5 min-w-full w-max min-w-[200px] max-w-[min(270px,calc(100vw-2rem))] rounded-[8px] border border-[#DADDD8] bg-[#FAFAFF] p-1.5 shadow-[0_8px_24px_rgba(28,28,28,0.1)] surface-specular',
            align === 'right' ? 'right-0' : 'left-0',
          ].join(' ')}
        >
          {searchable && (
            <div className="pb-1.5 mb-1 border-b border-[#DADDD8]">
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={searchPlaceholder}
                className="w-full h-8 px-2.5 text-xs text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none"
              />
            </div>
          )}

          <div className="max-h-52 overflow-y-auto space-y-0.5">
            {filteredOptions.length === 0 ? (
              <p className="px-2.5 py-2 text-xs text-[#575754] text-center">
                No matches
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value)
                      setOpen(false)
                    }}
                    className={[
                      'w-full flex items-center justify-between gap-3 px-2.5 py-1.5 text-left rounded-[6px] transition-colors duration-100 cursor-pointer',
                      size === 'sm' ? 'text-xs' : 'text-sm',
                      isSelected
                        ? 'bg-[#ECEBE4] text-[#1C1C1C] font-medium'
                        : 'text-[#1C1C1C] hover:bg-[#EEF0F2]',
                    ].join(' ')}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && (
                      <CheckIcon size={13} className="text-[#1C1C1C] shrink-0" />
                    )}
                  </button>
                )
              })
            )}
          </div>

          {allowCreate && (
            <div className="pt-1.5 mt-1 border-t border-[#DADDD8]">
              {isCreating ? (
                <div className="flex items-center gap-1">
                  <input
                    ref={createInputRef}
                    type="text"
                    value={newValue}
                    onChange={(e) => setNewValue(e.target.value)}
                    onKeyDown={(e) => {
                      e.stopPropagation()
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleCommitCreate()
                      }
                    }}
                    placeholder={createPlaceholder}
                    className="flex-1 min-w-0 h-8 px-2 text-xs text-[#1C1C1C] bg-[#EEF0F2] border border-[#DADDD8] rounded-[6px] placeholder:text-[#575754]/70 focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCommitCreate}
                    disabled={!newValue.trim()}
                    className="h-8 px-2.5 rounded-[6px] bg-[#1C1C1C] text-[#FAFAFF] text-xs font-medium disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsCreating(true)}
                  className="w-full flex items-center gap-1.5 px-2.5 py-1.5 text-left rounded-[6px] text-xs font-medium text-[#1C1C1C] hover:bg-[#EEF0F2] transition-colors cursor-pointer"
                >
                  <PlusIcon size={12} />
                  <span>{createLabel.replace(/^\+\s*/, '')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
