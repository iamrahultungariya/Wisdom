import { useEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronDownIcon } from '../icons/Icons'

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
}: SelectProps<T>) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selected = options.find((o) => o.value === value) ?? options[0]

  useEffect(() => {
    if (!open) return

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
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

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
            'absolute z-50 mt-1.5 min-w-full w-max max-w-[240px] rounded-[8px] border border-[#DADDD8] bg-[#FAFAFF] p-1 shadow-[0_8px_24px_rgba(28,28,28,0.1)] surface-specular',
            align === 'right' ? 'right-0' : 'left-0',
          ].join(' ')}
        >
          {options.map((opt) => {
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
          })}
        </div>
      )}
    </div>
  )
}
