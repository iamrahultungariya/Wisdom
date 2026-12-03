# Wisdom — Personal OS (Schedule, Calendar, Posts & Manual Money Ledger)

> **Aesthetic Spec Declaration:**
> - **Surface Palette:** Canvas `#09090B` -> Surface `#111113` -> Elevated `#18181B` | 1px `border-white/[0.07]` | Top specular `inset 0 1px 0 rgba(255,255,255,0.06)`
> - **Typography Scale:** Display `tracking-[-0.035em] leading-[1.08]` | Body `leading-[1.6] max-w-[65ch]` | `tabular-nums` mandatory on all numbers, money, dates, and times
> - **Layout Blueprint:** High-density hairline grid (`divide-x divide-y divide-white/[0.07]`), 1px bottom-bordered topbar, clean viewports with zero inline form clutter
> - **Density & States:** Strict 8pt grid, nested radius ($R_{outer} = R_{inner} + Padding$), 100% 4-state completeness (Loading, Empty, Error with retry, Overflow truncation)

---

## Spec

- **Goal:** Build a distraction-free, local-first Personal OS uniting Daily Schedule, Calendar View (Future Plans + cross-linked Posts & Expected Payments), Posts Pipeline, and a Manual Account Money Ledger (`+` Credit / `-` Debit).
- **Core UX Principle (`Ctrl + E` Quick Entry):** Every workspace page displays **only necessary information** — zero permanent entry forms cluttering the canvas. Pressing `Ctrl + E` (or clicking `+ Entry`) opens a context-aware Quick Entry dialog defaulting to the active view's entry type (Money / Schedule / Plan / Post), with instant tab switching.
- **Non-goals:** No automatic bank sync, no rigid budget-limit guilt alerts, no generic AI-slop gradients or hover-tilt animations.
- **Constraints:**
  - Stack: React 19, TypeScript (`strict: true`), Tailwind CSS v4 (`@theme`, `oklch()`), Framer Motion (`motion/react`), Zustand (selectors + slice pattern), TanStack Query, Dexie.js (IndexedDB local-first), Zod, Base UI / Radix Dialog & Popover, Sonner (Undo toasts), `date-fns` v4.
  - Money math: Integer paise (`amountInPaise: number`) only; formatted via `Intl.NumberFormat('en-IN')` + `tabular-nums`.
  - Custom SVG Icons: Handcrafted `24x24` `1.5px` stroke system in `src/components/icons/` (no icon-in-circle bloat).
  - Motion: Purposeful only (`layoutId` orientation, optimistic row entry, dialog focus entry, `MotionConfig reducedMotion="user"`). Hover capped at 120-150ms luminance/border shift.

---

## Adversarial Critique Summary
- **Floating-point money drift:** Mitigated by storing `amountInPaise` as safe integers and validating with Zod `.int().positive()`.
- **Local DB loss / browser clear:** Mitigated by built-in JSON/CSV export & import in Slice 4.
- **Delete accidents:** Mitigated by soft-undo pattern via Sonner toast instead of blocking confirmation modals.
- **Keyboard collisions:** `Ctrl + E` must `e.preventDefault()` cleanly (overrides browser search focus) and respect active modal/input focus states.
- **4-state completeness:** Every view must handle Loading, Empty (with `Ctrl + E` CTA), Error (with retry), and Overflow (`truncate min-w-0`).

---

## Execution Slices

- **Slice 1: Data Contracts, Integer Money Math, Dexie DB & Zustand Store**
  - Files: `src/types/domain.ts`, `src/lib/money.ts`, `src/lib/schemas.ts`, `src/db/dexie.ts`, `src/store/useAppStore.ts`
  - Verify: `pnpm exec tsc --noEmit`
- **Slice 2: Design System (Tailwind v4 `@theme`), Custom SVG Icons & UI Primitives**
  - Files: `src/index.css`, `src/components/icons/Icons.tsx`, `src/components/ui/Dialog.tsx`, `src/components/ui/Button.tsx`, `src/components/ui/Badge.tsx`
  - Verify: `pnpm exec tsc --noEmit && pnpm run build`
- **Slice 3: App Shell + `Ctrl + E` Context-Aware Quick Entry Modal + Sonner Undo**
  - Files: `src/components/layout/AppShell.tsx`, `src/components/entry/QuickEntryModal.tsx`, `src/App.tsx`
  - Verify: `pnpm exec tsc --noEmit && pnpm run build` + `Ctrl+E` keyboard test
- **Slice 4: Money Ledger Module (Manual `+` / `-` Cashbook & Running Balance)**
  - Files: `src/features/money/MoneyView.tsx`, `src/features/money/useLedger.ts`, `src/features/money/LedgerBackup.tsx`
  - Verify: `pnpm exec tsc --noEmit && pnpm run build`
- **Slice 5: Daily Schedule + Calendar View (Future Plans + Cross-linked Timeline)**
  - Files: `src/features/schedule/ScheduleView.tsx`, `src/features/calendar/CalendarView.tsx`
  - Verify: `pnpm exec tsc --noEmit && pnpm run build`
- **Slice 6: Posts Pipeline (Idea -> Draft -> Scheduled -> Published)**
  - Files: `src/features/posts/PostsView.tsx`
  - Verify: `pnpm exec tsc --noEmit && pnpm run build`
- **Slice 7: Final Verification Gate (4-state UI, 375/768/1280px, Keyboard & Reduced Motion)**
  - Verify: Full `tsc --noEmit`, `pnpm run build`, and live browser audit.
