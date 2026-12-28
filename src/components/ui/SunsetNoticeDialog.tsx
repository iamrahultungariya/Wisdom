import { useState } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'

const SUNSET_STORAGE_KEY = 'wisdom-sunset-notice-dismissed'

export function SunsetNoticeDialog() {
  const [open, setOpen] = useState(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.sessionStorage.getItem(SUNSET_STORAGE_KEY) !== '1'
    } catch {
      return true
    }
  })

  function handleDismiss() {
    try {
      window.sessionStorage.setItem(SUNSET_STORAGE_KEY, '1')
    } catch {
      // ignore storage errors
    }
    setOpen(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleDismiss()
      }}
      title="Sunset Notice"
      description="Important update about Wisdom"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#B45309]/25 bg-[#B45309]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#B45309]" />
          <span>Sunsetting Soon</span>
        </div>

        <div className="space-y-2 text-sm leading-relaxed text-[#1C1C1C]">
          <p>
            <strong>Wisdom</strong> will be sunset in a few months. Several
            modules have already been retired as we wind down the app.
          </p>
          <p className="text-xs text-[#575754]">
            Please back up or save any important items from{' '}
            <span className="font-medium text-[#1C1C1C]">Watch Later</span> and{' '}
            <span className="font-medium text-[#1C1C1C]">Bhakti</span> before
            shutdown.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="primary" size="md" onClick={handleDismiss}>
            I Understand
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
