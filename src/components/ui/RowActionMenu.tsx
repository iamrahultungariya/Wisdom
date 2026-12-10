import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MoreVerticalIcon } from '../icons/Icons'

export interface RowActionItem {
  label: string
  icon?: ReactNode
  onClick: () => void
  tone?: 'default' | 'danger'
}

interface RowActionMenuProps {
  items: RowActionItem[]
  ariaLabel: string
}

export function RowActionMenu({ items, ariaLabel }: RowActionMenuProps) {
  const [open, setOpen] = useState(false)
  const [openUpward, setOpenUpward] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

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

  function handleToggle() {
    if (!open && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      setOpenUpward(spaceBelow < 160 && rect.top > spaceBelow)
    }
    setOpen((prev) => !prev)
  }

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={handleToggle}
        className="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[#2E2E2B] bg-[#EEF0F2]/70 border border-[#DADDD8]/80 hover:text-[#1C1C1C] hover:bg-[#ECEBE4] hover:border-[#BDBDB6] transition-colors duration-100 cursor-pointer"
      >
        <MoreVerticalIcon size={16} />
      </button>

      {open && (
        <div
          role="menu"
          className={[
            'absolute right-0 z-50 min-w-[156px] rounded-[10px] border border-[#DADDD8] bg-[#FAFAFF] p-1 shadow-[0_10px_28px_rgba(28,28,28,0.12)] surface-specular',
            openUpward ? 'bottom-full mb-1' : 'top-full mt-1',
          ].join(' ')}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                item.onClick()
              }}
              className={[
                'w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium rounded-[6px] text-left transition-colors duration-100 cursor-pointer',
                item.tone === 'danger'
                  ? 'text-[#BE123C] hover:bg-[#BE123C]/10'
                  : 'text-[#1C1C1C] hover:bg-[#EEF0F2]',
              ].join(' ')}
            >
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
