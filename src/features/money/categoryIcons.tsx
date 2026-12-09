import type { ReactNode } from 'react'

export type CategoryIconId =
  | 'tag'
  | 'utensils'
  | 'coffee'
  | 'shopping-cart'
  | 'shopping-bag'
  | 'car'
  | 'fuel'
  | 'bus'
  | 'plane'
  | 'home'
  | 'zap'
  | 'wifi'
  | 'smartphone'
  | 'heart-pulse'
  | 'dumbbell'
  | 'film'
  | 'music'
  | 'gamepad'
  | 'book'
  | 'graduation-cap'
  | 'laptop'
  | 'briefcase'
  | 'wallet'
  | 'landmark'
  | 'trending-up'
  | 'coins'
  | 'receipt'
  | 'repeat'
  | 'gift'
  | 'wrench'
  | 'scissors'
  | 'shirt'
  | 'paw'
  | 'sparkles'
  | 'shield'
  | 'star'
  | 'send'
  | 'receive'
  | 'cashback'
  | 'swap'
  | 'credit-card'
  | 'qr-code'
  | 'banknote'
  | 'piggy-bank'
  | 'percent'
  | 'refund'

export interface CategoryIconDef {
  id: CategoryIconId
  label: string
  render: (size: number) => ReactNode
}

function svg(size: number, children: ReactNode) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const CATEGORY_ICONS: CategoryIconDef[] = [
  {
    id: 'tag',
    label: 'General / Tag',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l8.59-8.59a1 1 0 0 0 0-1.41Z" />
          <path d="M7 7h.01" />
        </>,
      ),
  },
  {
    id: 'utensils',
    label: 'Food & Dining',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </>,
      ),
  },
  {
    id: 'coffee',
    label: 'Coffee & Cafe',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M10 2v2" />
          <path d="M14 2v2" />
          <path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1" />
          <path d="M6 2v2" />
        </>,
      ),
  },
  {
    id: 'shopping-cart',
    label: 'Groceries',
    render: (s) =>
      svg(
        s,
        <>
          <circle cx="8" cy="21" r="1" />
          <circle cx="19" cy="21" r="1" />
          <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
        </>,
      ),
  },
  {
    id: 'shopping-bag',
    label: 'Shopping',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </>,
      ),
  },
  {
    id: 'car',
    label: 'Car / Cab',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" />
          <circle cx="7" cy="17" r="2" />
          <path d="M9 17h6" />
          <circle cx="17" cy="17" r="2" />
        </>,
      ),
  },
  {
    id: 'fuel',
    label: 'Fuel',
    render: (s) =>
      svg(
        s,
        <>
          <line x1="3" x2="15" y1="22" y2="22" />
          <line x1="4" x2="14" y1="9" y2="9" />
          <path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18" />
          <path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5" />
        </>,
      ),
  },
  {
    id: 'bus',
    label: 'Transit / Metro',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M8 6v6" />
          <path d="M15 6v6" />
          <path d="M2 12h19.6" />
          <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3" />
          <circle cx="7" cy="18" r="2" />
          <path d="M9 18h5" />
          <circle cx="16" cy="18" r="2" />
        </>,
      ),
  },
  {
    id: 'plane',
    label: 'Travel / Flights',
    render: (s) =>
      svg(
        s,
        <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />,
      ),
  },
  {
    id: 'home',
    label: 'Home / Rent',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
          <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </>,
      ),
  },
  {
    id: 'zap',
    label: 'Electricity / Bills',
    render: (s) =>
      svg(
        s,
        <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />,
      ),
  },
  {
    id: 'wifi',
    label: 'Internet / Wi-Fi',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M12 20h.01" />
          <path d="M2 8.82a15 15 0 0 1 20 0" />
          <path d="M5 12.859a10 10 0 0 1 14 0" />
          <path d="M8.5 16.429a5 5 0 0 1 7 0" />
        </>,
      ),
  },
  {
    id: 'smartphone',
    label: 'Mobile / Recharge',
    render: (s) =>
      svg(
        s,
        <>
          <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
          <path d="M12 18h.01" />
        </>,
      ),
  },
  {
    id: 'heart-pulse',
    label: 'Health / Medical',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
          <path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />
        </>,
      ),
  },
  {
    id: 'dumbbell',
    label: 'Fitness / Gym',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M14.4 14.4 9.6 9.6" />
          <path d="M18.657 21.485a2 2 0 1 1-2.829-2.828l-1.767 1.768a2 2 0 1 1-2.829-2.829l6.364-6.364a2 2 0 1 1 2.829 2.829l-1.768 1.767a2 2 0 1 1 2.828 2.829z" />
          <path d="m21.5 21.5-1.4-1.4" />
          <path d="M3.9 3.9 2.5 2.5" />
          <path d="M6.404 12.768a2 2 0 1 1-2.829-2.829l1.768-1.767a2 2 0 1 1-2.828-2.829l2.828-2.828a2 2 0 1 1 2.829 2.828l1.767-1.768a2 2 0 1 1 2.829 2.829z" />
        </>,
      ),
  },
  {
    id: 'film',
    label: 'Movies / Media',
    render: (s) =>
      svg(
        s,
        <>
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M7 3v18" />
          <path d="M3 7.5h4" />
          <path d="M3 12h18" />
          <path d="M3 16.5h4" />
          <path d="M17 3v18" />
          <path d="M17 7.5h4" />
          <path d="M17 16.5h4" />
        </>,
      ),
  },
  {
    id: 'music',
    label: 'Music / Audio',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </>,
      ),
  },
  {
    id: 'gamepad',
    label: 'Gaming',
    render: (s) =>
      svg(
        s,
        <>
          <line x1="6" x2="10" y1="11" y2="11" />
          <line x1="8" x2="8" y1="9" y2="13" />
          <line x1="15" x2="15.01" y1="12" y2="12" />
          <line x1="18" x2="18.01" y1="10" y2="10" />
          <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
        </>,
      ),
  },
  {
    id: 'book',
    label: 'Books',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
        </>,
      ),
  },
  {
    id: 'graduation-cap',
    label: 'Education',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" />
          <path d="M22 10v6" />
          <path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5" />
        </>,
      ),
  },
  {
    id: 'laptop',
    label: 'Tech / Gear',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16" />
        </>,
      ),
  },
  {
    id: 'briefcase',
    label: 'Work / Freelance',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
          <rect width="20" height="14" x="2" y="6" rx="2" />
        </>,
      ),
  },
  {
    id: 'wallet',
    label: 'Salary / Income',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </>,
      ),
  },
  {
    id: 'landmark',
    label: 'Bank / Taxes',
    render: (s) =>
      svg(
        s,
        <>
          <line x1="3" x2="21" y1="22" y2="22" />
          <line x1="6" x2="6" y1="18" y2="11" />
          <line x1="10" x2="10" y1="18" y2="11" />
          <line x1="14" x2="14" y1="18" y2="11" />
          <line x1="18" x2="18" y1="18" y2="11" />
          <polygon points="12 2 20 7 4 7" />
        </>,
      ),
  },
  {
    id: 'trending-up',
    label: 'Investments',
    render: (s) =>
      svg(
        s,
        <>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </>,
      ),
  },
  {
    id: 'coins',
    label: 'Savings / Cashback',
    render: (s) =>
      svg(
        s,
        <>
          <circle cx="8" cy="8" r="6" />
          <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
          <path d="M7 6h1v4" />
          <path d="m16.71 13.88.7.71-2.82 2.82" />
        </>,
      ),
  },
  {
    id: 'receipt',
    label: 'Invoice / Receipt',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
          <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
          <path d="M12 17.5v-11" />
        </>,
      ),
  },
  {
    id: 'repeat',
    label: 'Subscriptions',
    render: (s) =>
      svg(
        s,
        <>
          <path d="m17 2 4 4-4 4" />
          <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
          <path d="m7 22-4-4 4-4" />
          <path d="M21 13v1a4 4 0 0 1-4 4H3" />
        </>,
      ),
  },
  {
    id: 'gift',
    label: 'Gifts',
    render: (s) =>
      svg(
        s,
        <>
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M12 8v13" />
          <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
        </>,
      ),
  },
  {
    id: 'wrench',
    label: 'Repairs / Maintenance',
    render: (s) =>
      svg(
        s,
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />,
      ),
  },
  {
    id: 'scissors',
    label: 'Personal Care',
    render: (s) =>
      svg(
        s,
        <>
          <circle cx="6" cy="6" r="3" />
          <path d="M8.12 8.12 12 12" />
          <path d="M20 4 8.12 15.88" />
          <circle cx="6" cy="18" r="3" />
          <path d="M14.8 14.8 20 20" />
        </>,
      ),
  },
  {
    id: 'shirt',
    label: 'Clothing',
    render: (s) =>
      svg(
        s,
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />,
      ),
  },
  {
    id: 'paw',
    label: 'Pets',
    render: (s) =>
      svg(
        s,
        <>
          <circle cx="11" cy="4" r="2" />
          <circle cx="18" cy="8" r="2" />
          <circle cx="20" cy="16" r="2" />
          <path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z" />
        </>,
      ),
  },
  {
    id: 'sparkles',
    label: 'Lifestyle / Bonus',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
        </>,
      ),
  },
  {
    id: 'shield',
    label: 'Insurance',
    render: (s) =>
      svg(
        s,
        <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />,
      ),
  },
  {
    id: 'star',
    label: 'Other / Favorite',
    render: (s) =>
      svg(
        s,
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
      ),
  },
  {
    id: 'send',
    label: 'Send / Pay',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
          <path d="m21.854 2.147-10.94 10.939" />
        </>,
      ),
  },
  {
    id: 'receive',
    label: 'Receive / Inflow',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M12 3v12" />
          <path d="m8 11 4 4 4-4" />
          <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </>,
      ),
  },
  {
    id: 'cashback',
    label: 'Cashback / Rewards',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z" />
          <path d="m15 9-6 6" />
          <path d="M9 9h.01" />
          <path d="M15 15h.01" />
        </>,
      ),
  },
  {
    id: 'swap',
    label: 'Transfer / Swap',
    render: (s) =>
      svg(
        s,
        <>
          <path d="m16 3 4 4-4 4" />
          <path d="M20 7H4" />
          <path d="m8 21-4-4 4-4" />
          <path d="M4 17h16" />
        </>,
      ),
  },
  {
    id: 'credit-card',
    label: 'Card / EMI',
    render: (s) =>
      svg(
        s,
        <>
          <rect width="20" height="14" x="2" y="5" rx="2" />
          <line x1="2" x2="22" y1="10" y2="10" />
        </>,
      ),
  },
  {
    id: 'qr-code',
    label: 'UPI / QR Pay',
    render: (s) =>
      svg(
        s,
        <>
          <rect width="5" height="5" x="3" y="3" rx="1" />
          <rect width="5" height="5" x="16" y="3" rx="1" />
          <rect width="5" height="5" x="3" y="16" rx="1" />
          <path d="M21 16h-3a2 2 0 0 0-2 2v3" />
          <path d="M21 21v.01" />
          <path d="M12 7v3a2 2 0 0 1-2 2H7" />
          <path d="M3 12h.01" />
          <path d="M12 3h.01" />
          <path d="M12 16v.01" />
          <path d="M16 12h1" />
          <path d="M21 12v.01" />
          <path d="M12 21v-1" />
        </>,
      ),
  },
  {
    id: 'banknote',
    label: 'Cash / Banknote',
    render: (s) =>
      svg(
        s,
        <>
          <rect width="20" height="12" x="2" y="6" rx="2" />
          <circle cx="12" cy="12" r="2" />
          <path d="M6 12h.01M18 12h.01" />
        </>,
      ),
  },
  {
    id: 'piggy-bank',
    label: 'Savings / Piggy Bank',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z" />
          <path d="M2 9v1c0 1.1.9 2 2 2h1" />
          <path d="M16 11h.01" />
        </>,
      ),
  },
  {
    id: 'percent',
    label: 'Discount / Tax',
    render: (s) =>
      svg(
        s,
        <>
          <line x1="19" x2="5" y1="5" y2="19" />
          <circle cx="6.5" cy="6.5" r="2.5" />
          <circle cx="17.5" cy="17.5" r="2.5" />
        </>,
      ),
  },
  {
    id: 'refund',
    label: 'Refund / Return',
    render: (s) =>
      svg(
        s,
        <>
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </>,
      ),
  },
]

export interface MoneyCategoryItem {
  id: string
  name: string
  icon: CategoryIconId
  builtIn?: boolean
}

export const BUILT_IN_MONEY_CATEGORIES: MoneyCategoryItem[] = [
  { id: 'builtin-general', name: 'General', icon: 'tag', builtIn: true },
  { id: 'builtin-food', name: 'Food & Dining', icon: 'utensils', builtIn: true },
  { id: 'builtin-groceries', name: 'Groceries', icon: 'shopping-cart', builtIn: true },
  { id: 'builtin-coffee', name: 'Coffee & Snacks', icon: 'coffee', builtIn: true },
  { id: 'builtin-transport', name: 'Transport', icon: 'car', builtIn: true },
  { id: 'builtin-fuel', name: 'Fuel', icon: 'fuel', builtIn: true },
  { id: 'builtin-shopping', name: 'Shopping', icon: 'shopping-bag', builtIn: true },
  { id: 'builtin-bills', name: 'Bills & Utilities', icon: 'zap', builtIn: true },
  { id: 'builtin-rent', name: 'Rent & Housing', icon: 'home', builtIn: true },
  { id: 'builtin-health', name: 'Health', icon: 'heart-pulse', builtIn: true },
  { id: 'builtin-entertainment', name: 'Entertainment', icon: 'film', builtIn: true },
  { id: 'builtin-subscriptions', name: 'Subscriptions', icon: 'repeat', builtIn: true },
  { id: 'builtin-education', name: 'Education', icon: 'graduation-cap', builtIn: true },
  { id: 'builtin-travel', name: 'Travel', icon: 'plane', builtIn: true },
  { id: 'builtin-salary', name: 'Salary', icon: 'wallet', builtIn: true },
  { id: 'builtin-freelance', name: 'Freelance', icon: 'briefcase', builtIn: true },
  { id: 'builtin-investments', name: 'Investments', icon: 'trending-up', builtIn: true },
  { id: 'builtin-gifts', name: 'Gifts', icon: 'gift', builtIn: true },
  { id: 'builtin-send', name: 'Send', icon: 'send', builtIn: true },
  { id: 'builtin-receive', name: 'Receive', icon: 'receive', builtIn: true },
  { id: 'builtin-cashback', name: 'Cashback', icon: 'cashback', builtIn: true },
  { id: 'builtin-transfer', name: 'Transfer', icon: 'swap', builtIn: true },
  { id: 'builtin-refund', name: 'Refund', icon: 'refund', builtIn: true },
]

export function resolveCategoryIcon(
  categoryName: string,
  customCategories: MoneyCategoryItem[],
): CategoryIconId {
  const normalized = categoryName.trim().toLowerCase()
  const customMatch = customCategories.find(
    (c) => c.name.trim().toLowerCase() === normalized,
  )
  if (customMatch) return customMatch.icon

  const builtInMatch = BUILT_IN_MONEY_CATEGORIES.find(
    (c) => c.name.trim().toLowerCase() === normalized,
  )
  if (builtInMatch) return builtInMatch.icon

  return 'tag'
}
