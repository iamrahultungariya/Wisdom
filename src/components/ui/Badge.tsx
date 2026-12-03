import type { ReactNode } from 'react'

type BadgeTone = 'neutral' | 'credit' | 'debit' | 'accent' | 'warning'

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#ECEBE4] text-[#1C1C1C] border-[#DADDD8]',
  credit: 'bg-[#15803D]/10 text-[#15803D] border-[#15803D]/25',
  debit: 'bg-[#BE123C]/10 text-[#BE123C] border-[#BE123C]/25',
  accent: 'bg-[#1D4ED8]/10 text-[#1D4ED8] border-[#1D4ED8]/25',
  warning: 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]/25',
}

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[#575754]',
  credit: 'bg-[#15803D]',
  debit: 'bg-[#BE123C]',
  accent: 'bg-[#1D4ED8]',
  warning: 'bg-[#B45309]',
}

export interface BadgeProps {
  tone?: BadgeTone
  dot?: boolean
  children: ReactNode
  className?: string
}

export function Badge({
  tone = 'neutral',
  dot = false,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium leading-none rounded-[6px] border',
        toneClasses[tone],
        className,
      ].join(' ')}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotClasses[tone]}`} />}
      {children}
    </span>
  )
}
