import type { SVGProps } from 'react'

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number
}

function createIconProps(size = 18, props: IconProps): SVGProps<SVGSVGElement> {
  const { size: _ignored, ...rest } = props
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': rest['aria-label'] ? undefined : true,
    ...rest,
  }
}

export function ScheduleIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  )
}

export function CalendarIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
      <path d="M3 9.5h18" />
      <path d="M8 2.5v4" />
      <path d="M16 2.5v4" />
    </svg>
  )
}

export function PostsIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M4 5.5h16" />
      <path d="M4 10.5h10" />
      <path d="M4 15.5h7" />
      <path d="M14.5 19.5l5.5-5.5-2-2-5.5 5.5-.5 2.5 2.5-.5z" />
    </svg>
  )
}

export function MoneyIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
      <path d="M2.5 10h19" />
      <path d="M6.5 14.5h4" />
    </svg>
  )
}

export function PlusIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  )
}

export function CloseIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  )
}

export function ArrowUpRightIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M7 17L17 7" />
      <path d="M8 7h9v9" />
    </svg>
  )
}

export function ArrowDownLeftIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M17 7L7 17" />
      <path d="M16 17H7V8" />
    </svg>
  )
}

export function CheckIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

export function TrashIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M4 6.5h16" />
      <path d="M9.5 6.5V4.5h5v2" />
      <path d="M6.5 6.5l1 13h9l1-13" />
    </svg>
  )
}

export function DownloadIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M12 4v11" />
      <path d="M7.5 11.5L12 16l4.5-4.5" />
      <path d="M4 19.5h16" />
    </svg>
  )
}

export function ChevronDownIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

export function EditIcon({ size = 15, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
    </svg>
  )
}
