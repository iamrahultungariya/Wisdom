import { useEffect, useRef, useState } from 'react'
import { ScheduleIcon } from '../icons/Icons'

interface TimePickerProps {
  id?: string
  value: string
  onChange: (hhmm: string) => void
  ariaLabel?: string
  size?: 'sm' | 'md'
  className?: string
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
const MINUTES = [
  '00',
  '05',
  '10',
  '15',
  '20',
  '25',
  '30',
  '35',
  '40',
  '45',
  '50',
  '55',
]

export function TimePicker({
  id,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  className = '',
}: TimePickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const [hour = '09', minute = '00'] = value.split(':')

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

  const heightClass = size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-sm'

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={[
          'w-full inline-flex items-center justify-between gap-2 rounded-[6px] border border-[#DADDD8] bg-[#EEF0F2] text-[#1C1C1C] font-medium tabular-nums',
          'hover:bg-[#ECEBE4] focus:bg-[#FAFAFF] focus:border-[#1C1C1C] focus:outline-none transition-colors duration-100 cursor-pointer',
          heightClass,
        ].join(' ')}
      >
        <span>{value || '09:00'}</span>
        <ScheduleIcon size={14} className="text-[#575754] shrink-0" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Time selector"
          className="absolute left-0 z-50 mt-1.5 w-[200px] rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] p-2 shadow-[0_10px_28px_rgba(28,28,28,0.12)] surface-specular"
        >
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#575754]">
                Hour
              </p>
              <div className="max-h-44 overflow-y-auto space-y-0.5 pr-0.5">
                {HOURS.map((h) => {
                  const active = h === hour
                  return (
                    <button
                      key={h}
                      type="button"
                      onClick={() => onChange(`${h}:${minute}`)}
                      className={[
                        'w-full py-1 px-2 text-xs text-center rounded-[6px] tabular-nums transition-colors duration-100 cursor-pointer',
                        active
                          ? 'bg-[#1C1C1C] text-[#FAFAFF] font-semibold'
                          : 'text-[#1C1C1C] hover:bg-[#EEF0F2]',
                      ].join(' ')}
                    >
                      {h}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#575754]">
                Min
              </p>
              <div className="max-h-44 overflow-y-auto space-y-0.5 pr-0.5">
                {MINUTES.map((m) => {
                  const active = m === minute
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        onChange(`${hour}:${m}`)
                        setOpen(false)
                      }}
                      className={[
                        'w-full py-1 px-2 text-xs text-center rounded-[6px] tabular-nums transition-colors duration-100 cursor-pointer',
                        active
                          ? 'bg-[#1C1C1C] text-[#FAFAFF] font-semibold'
                          : 'text-[#1C1C1C] hover:bg-[#EEF0F2]',
                      ].join(' ')}
                    >
                      {m}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
