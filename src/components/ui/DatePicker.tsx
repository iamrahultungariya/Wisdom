import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  computeFloatingPosition,
  type FloatingPosition,
} from '../../lib/floatingPosition'
import { CalendarIcon } from '../icons/Icons'

interface DatePickerProps {
  id?: string
  value: string
  onChange: (isoDate: string) => void
  placeholder?: string
  optional?: boolean
  ariaLabel?: string
  size?: 'sm' | 'md'
  align?: 'left' | 'right'
  className?: string
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const POPOVER_HEIGHT = 310
const POPOVER_WIDTH = 264

function getTodayIso(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatTriggerDate(iso: string, placeholder: string): string {
  if (!iso) return placeholder
  try {
    return format(parseISO(iso), 'dd MMM yyyy')
  } catch {
    return iso
  }
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Select date',
  optional = false,
  ariaLabel,
  size = 'md',
  align = 'left',
  className = '',
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<FloatingPosition>({ top: 0, left: 0 })
  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    try {
      return value ? startOfMonth(parseISO(value)) : startOfMonth(new Date())
    } catch {
      return startOfMonth(new Date())
    }
  })

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const panel = popoverRef.current
    try {
      panel?.showPopover?.()
    } catch {
      // Ignore if popover is already open or unsupported
    }

    function updatePosition() {
      if (!triggerRef.current) return
      const rect = triggerRef.current.getBoundingClientRect()
      setPos(
        computeFloatingPosition(rect, POPOVER_WIDTH, POPOVER_HEIGHT, {
          align,
        }),
      )
    }

    updatePosition()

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
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      try {
        panel?.hidePopover?.()
      } catch {
        // Ignore if already hidden
      }
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, align])

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthCursor), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(monthCursor), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [monthCursor])

  const todayIso = getTodayIso()
  const heightClass = size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-sm'

  function handleToggle() {
    if (!open) {
      try {
        setMonthCursor(
          value ? startOfMonth(parseISO(value)) : startOfMonth(new Date()),
        )
      } catch {
        setMonthCursor(startOfMonth(new Date()))
      }

      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect()
        setPos(
          computeFloatingPosition(rect, POPOVER_WIDTH, POPOVER_HEIGHT, {
            align,
          }),
        )
      }
    }
    setOpen((prev) => !prev)
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={handleToggle}
        className={[
          'w-full inline-flex items-center justify-between gap-2 rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] font-medium tabular-nums',
          'hover:bg-[#ECEBE4] focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 cursor-pointer',
          value ? 'text-[#1C1C1C]' : 'text-[#575754]/80',
          heightClass,
        ].join(' ')}
      >
        <span className="truncate">{formatTriggerDate(value, placeholder)}</span>
        <CalendarIcon size={14} className="text-[#575754] shrink-0" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Date selector"
          {...({ popover: 'manual' } as Record<string, string>)}
          style={{
            position: 'fixed',
            inset: 'auto',
            margin: 0,
            top: `${pos.top}px`,
            left: `${pos.left}px`,
          }}
          className="z-[60] w-[264px] rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] p-3 shadow-[0_10px_28px_rgba(28,28,28,0.12)] surface-specular"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <button
              type="button"
              onClick={() => setMonthCursor((d) => subMonths(d, 1))}
              className="h-7 px-2 rounded-[6px] text-xs font-medium text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] cursor-pointer"
            >
              Prev
            </button>
            <span className="text-xs font-semibold text-[#1C1C1C]">
              {format(monthCursor, 'MMM yyyy')}
            </span>
            <button
              type="button"
              onClick={() => setMonthCursor((d) => addMonths(d, 1))}
              className="h-7 px-2 rounded-[6px] text-xs font-medium text-[#575754] hover:text-[#1C1C1C] hover:bg-[#EEF0F2] cursor-pointer"
            >
              Next
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 mb-1">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-medium text-[#575754] py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {days.map((day) => {
              const iso = format(day, 'yyyy-MM-dd')
              const inMonth = isSameMonth(day, monthCursor)
              const isSelected = iso === value
              const isToday = iso === todayIso

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso)
                    setOpen(false)
                  }}
                  className={[
                    'h-8 w-full rounded-[6px] text-xs tabular-nums transition-colors duration-100 cursor-pointer flex items-center justify-center',
                    isSelected
                      ? 'bg-[#1C1C1C] text-[#FAFAFF] font-semibold'
                      : isToday
                        ? 'bg-[#ECEBE4] text-[#1C1C1C] font-semibold border border-[#DADDD8]'
                        : inMonth
                          ? 'text-[#1C1C1C] hover:bg-[#EEF0F2]'
                          : 'text-[#575754]/45 hover:bg-[#EEF0F2]/60',
                  ].join(' ')}
                >
                  {format(day, 'd')}
                </button>
              )
            })}
          </div>

          <div className="mt-2.5 pt-2 border-t border-[#DADDD8] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(todayIso)
                setOpen(false)
              }}
              className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
            >
              Today
            </button>

            {optional && value && (
              <button
                type="button"
                onClick={() => {
                  onChange('')
                  setOpen(false)
                }}
                className="text-xs font-medium text-[#575754] hover:text-[#BE123C] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
