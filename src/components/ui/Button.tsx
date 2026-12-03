import type { ButtonHTMLAttributes, ReactNode } from 'react'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#1C1C1C] text-[#FAFAFF] hover:bg-[#2F2F2F] border border-transparent font-medium',
  secondary:
    'bg-[#EEF0F2] text-[#1C1C1C] border border-[#DADDD8] hover:bg-[#ECEBE4] hover:border-[#C5C8C2] surface-specular font-medium',
  ghost:
    'bg-transparent text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] border border-transparent font-medium',
  danger:
    'bg-[#BE123C]/10 text-[#BE123C] border border-[#BE123C]/25 hover:bg-[#BE123C]/15 font-medium',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs rounded-[6px] gap-1.5',
  md: 'h-11 px-4 text-sm rounded-[6px] gap-2',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 ease-out',
        'disabled:opacity-40 disabled:pointer-events-none cursor-pointer',
        variantClasses[variant],
        sizeClasses[size],
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}
