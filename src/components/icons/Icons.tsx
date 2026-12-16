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

export function RefreshIcon({ size = 15, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  )
}

export function LinkIcon({ size = 15, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </svg>
  )
}

export function LogOutIcon({ size = 15, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  )
}

export function XPlatformIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M4 4l16 16" />
      <path d="M20 4L4 20" />
    </svg>
  )
}

export function InstagramIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </svg>
  )
}

export function YouTubeIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <rect x="2.5" y="5" width="19" height="14" rx="4" />
      <path d="M10 9.5l5 2.5-5 2.5v-5z" />
    </svg>
  )
}

export function ThreadsIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M19 12a7 7 0 1 0-2.5 5.4" />
      <path d="M15.5 11.5a3.5 3.5 0 1 0-3.5 3.5c2 0 3.5-1.2 3.5-3.5V9" />
    </svg>
  )
}

export function UserIcon({ size = 15, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <circle cx="12" cy="8" r="4" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </svg>
  )
}

export function MoreVerticalIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <circle cx="12" cy="5.5" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="18.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function MoreHorizontalIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <circle cx="5.5" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function FlameIcon({
  size = 16,
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      {...createIconProps(size, props)}
      fill={filled ? 'currentColor' : 'none'}
      fillOpacity={filled ? 0.22 : undefined}
    >
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  )
}

export function CopyIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  )
}

export function BookmarkIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  )
}

export function PlayIcon({
  size = 16,
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      {...createIconProps(size, props)}
      fill={filled ? 'currentColor' : 'none'}
    >
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  )
}

export function ChevronLeftIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  )
}

export function ChevronRightIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M9 18l6-6-6-6" />
    </svg>
  )
}

export function Volume2Icon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  )
}

export function VolumeXIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="23" y1="9" x2="17" y2="15" />
      <line x1="17" y1="9" x2="23" y2="15" />
    </svg>
  )
}

export function Volume1Icon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    </svg>
  )
}

export function PauseIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none" />
      <rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function MaximizeIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
      <path d="M3 16v3a2 2 0 0 0 2 2h3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </svg>
  )
}

export function MinimizeIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
    </svg>
  )
}

export function SearchIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  )
}

export function PinterestIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 20.5 11 11" />
      <path d="M9.5 14.5c.8 1 2 1.5 3.2 1.2 2.2-.5 3.5-2.8 3.3-5.2-.3-2.6-2.5-4.3-5.2-4-2.5.3-4.3 2.3-4.3 4.8 0 1.2.4 2.2 1.2 2.8" />
    </svg>
  )
}

export function SunIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  )
}

export function MoonIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

export function IpoIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M3 17l6-6 4 4 7-7" />
      <path d="M15 8h5v5" />
      <path d="M3 20.5h18" />
    </svg>
  )
}

export function BhaktiIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z" />
      <path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H19" />
      <path d="M9 7.5h6" />
      <path d="M9 11.5h6" />
    </svg>
  )
}

export function VisionIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <rect x="6.5" y="7.5" width="5" height="4.5" rx="1" />
      <rect x="13.5" y="10.5" width="4" height="5" rx="1" />
    </svg>
  )
}

export function HabitsIcon({ size = 16, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M12 3c2.5 3.5 5 5.6 5 9a5 5 0 1 1-10 0c0-2 1-4 2.5-5.8.2 1.8 1.2 2.8 2.5 3.3-.4-2.2 0-4.3 0-6.5Z" />
    </svg>
  )
}

export function ManifestIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M12 3l2.2 5.2L19.5 10l-5.3 1.8L12 17l-2.2-5.2L4.5 10l5.3-1.8L12 3z" />
    </svg>
  )
}

export function HomeIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.5 20v-6h5v6" />
    </svg>
  )
}

export function MarketIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg {...createIconProps(size, props)}>
      <path d="M3 17l5.5-5.5 4 4L21 7" />
      <path d="M16 7h5v5" />
    </svg>
  )
}
