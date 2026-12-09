import { useEffect, useRef, useState } from 'react'
import {
  computeFloatingPosition,
  type FloatingPosition,
} from '../../lib/floatingPosition'
import { ScheduleIcon } from '../icons/Icons'

interface TimePickerProps {
  id?: string
  value: string
  onChange: (hhmm: string) => void
  ariaLabel?: string
  size?: 'sm' | 'md'
  className?: string
}

const DIAL_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const DIAL_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]
const POPOVER_HEIGHT = 335
const POPOVER_WIDTH = 248
const DIAL_CENTER = 104
const DIAL_RADIUS = 78

function parse24h(value: string): {
  hour24: number
  minute: number
  rawMinuteStr: string
} {
  const parts = (value || '09:00').split(':')
  const hStr = parts[0] ?? '09'
  const mStr = parts[1] ?? '00'
  const h = Number(hStr)
  const cleanMStr = mStr.replace(/\D/g, '').slice(0, 2)
  const m = cleanMStr.length > 0 ? Number(cleanMStr) : 0
  return {
    hour24: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 9,
    minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
    rawMinuteStr: cleanMStr,
  }
}

function to24h(hour12: number, period: 'AM' | 'PM'): number {
  if (period === 'AM') return hour12 === 12 ? 0 : hour12
  return hour12 === 12 ? 12 : hour12 + 12
}

function format12h(hour24: number, rawMinuteStr: string): string {
  const period = hour24 >= 12 ? 'PM' : 'AM'
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  const minDisplay = rawMinuteStr.length === 0 ? '__' : rawMinuteStr
  return `${String(h12).padStart(2, '0')}:${minDisplay} ${period}`
}

function format24hString(hour24: number, minuteStr: string): string {
  return `${String(hour24).padStart(2, '0')}:${minuteStr}`
}

export function TimePicker({
  id,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: TimePickerProps) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'hour' | 'minute'>('hour')
  const [pos, setPos] = useState<FloatingPosition>({ top: 0, left: 0 })
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const minuteInputRef = useRef<HTMLInputElement>(null)

  const { hour24, minute, rawMinuteStr } = parse24h(value)
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM'
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12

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
      setPos(computeFloatingPosition(rect, POPOVER_WIDTH, POPOVER_HEIGHT))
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
  }, [open])

  function handleToggle() {
    if (!open) {
      setMode('hour')
      if (triggerRef.current) {
        const rect = triggerRef.current.getBoundingClientRect()
        setPos(computeFloatingPosition(rect, POPOVER_WIDTH, POPOVER_HEIGHT))
      }
    }
    setOpen((prev) => !prev)
  }

  function handlePeriodChange(nextPeriod: 'AM' | 'PM') {
    if (nextPeriod === period) return
    const nextH24 = to24h(hour12, nextPeriod)
    onChange(format24hString(nextH24, rawMinuteStr))
  }

  function handleHourSelect(h12: number) {
    const nextH24 = to24h(h12, period)
    onChange(format24hString(nextH24, rawMinuteStr))
    setMode('minute')
    setTimeout(() => minuteInputRef.current?.focus(), 0)
  }

  function handleMinuteSelect(min: number) {
    onChange(format24hString(hour24, String(min).padStart(2, '0')))
  }

  function handleMinuteInputChange(raw: string) {
    // Allow 0, 1, or 2 digits without auto-padding with 0; validate 2 digits on Save/Create
    let digits = raw.replace(/\D/g, '').slice(0, 2)
    if (digits.length === 2 && Number(digits) > 59) {
      digits = '59'
    }
    onChange(format24hString(hour24, digits))
  }

  // Hand angle in degrees (0 deg = 12 o'clock)
  const activeStep = mode === 'hour' ? hour12 % 12 : minute / 5
  const handAngleRad = ((activeStep * 30 - 90) * Math.PI) / 180
  const handEndX = DIAL_CENTER + Math.cos(handAngleRad) * DIAL_RADIUS
  const handEndY = DIAL_CENTER + Math.sin(handAngleRad) * DIAL_RADIUS

  const heightClass = size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-sm'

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
          'w-full inline-flex items-center justify-between gap-2 rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C] font-medium tabular-nums',
          'hover:bg-[#ECEBE4] focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 cursor-pointer',
          heightClass,
        ].join(' ')}
      >
        <span className="truncate">{format12h(hour24, rawMinuteStr)}</span>
        <ScheduleIcon size={14} className="text-[#575754] shrink-0" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Clock time selector"
          {...({ popover: 'manual' } as Record<string, string>)}
          style={{
            position: 'fixed',
            inset: 'auto',
            margin: 0,
            top: `${pos.top}px`,
            left: `${pos.left}px`,
          }}
          className="z-[60] w-[248px] rounded-[12px] border border-[#DADDD8] bg-[#FAFAFF] p-3 shadow-[0_12px_32px_rgba(28,28,28,0.14)] surface-specular"
        >
          {/* Digital Readout + Manual Minute Input + AM/PM Toggle */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#DADDD8]">
            <div className="flex items-center gap-0.5 tabular-nums">
              <button
                type="button"
                onClick={() => setMode('hour')}
                className={[
                  'px-2 py-1 rounded-[6px] text-lg font-semibold leading-none transition-colors duration-100 cursor-pointer',
                  mode === 'hour'
                    ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                    : 'bg-[#EEF0F2] text-[#1C1C1C] hover:bg-[#ECEBE4]',
                ].join(' ')}
              >
                {String(hour12).padStart(2, '0')}
              </button>
              <span className="text-base font-semibold text-[#575754]">:</span>
              <input
                ref={minuteInputRef}
                type="text"
                inputMode="numeric"
                maxLength={2}
                aria-label="Minutes (2 digits)"
                placeholder="--"
                value={rawMinuteStr}
                onFocus={() => setMode('minute')}
                onClick={() => setMode('minute')}
                onChange={(e) => handleMinuteInputChange(e.target.value)}
                className={[
                  'w-10 px-1.5 py-1 rounded-[6px] text-lg font-semibold leading-none text-center tabular-nums transition-colors duration-100 focus:outline-none',
                  mode === 'minute'
                    ? 'bg-[#1C1C1C] text-[#FAFAFF] placeholder:text-[#FAFAFF]/50'
                    : 'bg-[#EEF0F2] text-[#1C1C1C] hover:bg-[#ECEBE4] placeholder:text-[#575754]/50',
                ].join(' ')}
              />
            </div>

            <div className="inline-flex rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] p-0.5">
              {(['AM', 'PM'] as const).map((p) => {
                const active = period === p
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePeriodChange(p)}
                    className={[
                      'px-2 py-1 text-[11px] font-semibold rounded-[4px] transition-colors duration-100 cursor-pointer',
                      active
                        ? 'bg-[#1C1C1C] text-[#FAFAFF]'
                        : 'text-[#575754] hover:text-[#1C1C1C]',
                    ].join(' ')}
                  >
                    {p}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Analog Clock Face */}
          <div className="my-3 flex justify-center">
            <div className="relative h-[208px] w-[208px] rounded-full bg-[#EEF0F2] border border-[#DADDD8]">
              {/* Hand SVG */}
              <svg
                width="208"
                height="208"
                viewBox="0 0 208 208"
                className="absolute inset-0 pointer-events-none"
                aria-hidden="true"
              >
                <line
                  x1={DIAL_CENTER}
                  y1={DIAL_CENTER}
                  x2={handEndX}
                  y2={handEndY}
                  stroke="var(--color-ink)"
                  strokeWidth="1.5"
                />
                <circle
                  cx={DIAL_CENTER}
                  cy={DIAL_CENTER}
                  r="3"
                  fill="var(--color-ink)"
                />
              </svg>

              {mode === 'hour'
                ? DIAL_HOURS.map((h, idx) => {
                    const rad = ((idx * 30 - 90) * Math.PI) / 180
                    const x = DIAL_CENTER + Math.cos(rad) * DIAL_RADIUS
                    const y = DIAL_CENTER + Math.sin(rad) * DIAL_RADIUS
                    const active = h === hour12

                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => handleHourSelect(h)}
                        style={{ left: `${x}px`, top: `${y}px` }}
                        className={[
                          'absolute -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full text-xs font-medium tabular-nums flex items-center justify-center transition-colors duration-100 cursor-pointer',
                          active
                            ? 'bg-[#1C1C1C] text-[#FAFAFF] font-semibold'
                            : 'text-[#1C1C1C] hover:bg-[#ECEBE4]',
                        ].join(' ')}
                      >
                        {h}
                      </button>
                    )
                  })
                : DIAL_MINUTES.map((m, idx) => {
                    const rad = ((idx * 30 - 90) * Math.PI) / 180
                    const x = DIAL_CENTER + Math.cos(rad) * DIAL_RADIUS
                    const y = DIAL_CENTER + Math.sin(rad) * DIAL_RADIUS
                    const active =
                      rawMinuteStr.length === 2 && m === minute

                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleMinuteSelect(m)}
                        style={{ left: `${x}px`, top: `${y}px` }}
                        className={[
                          'absolute -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full text-xs font-medium tabular-nums flex items-center justify-center transition-colors duration-100 cursor-pointer',
                          active
                            ? 'bg-[#1C1C1C] text-[#FAFAFF] font-semibold'
                            : 'text-[#1C1C1C] hover:bg-[#ECEBE4]',
                        ].join(' ')}
                      >
                        {String(m).padStart(2, '0')}
                      </button>
                    )
                  })}
            </div>
          </div>

          <div className="pt-2 border-t border-[#DADDD8] flex items-center justify-between">
            <span className="text-[11px] text-[#575754]">
              {mode === 'hour' ? 'Select hour' : 'Tap dial or type mins'}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-[#1C1C1C] hover:underline cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
