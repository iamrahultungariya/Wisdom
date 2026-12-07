import * as RadixDialog from '@radix-ui/react-dialog'
import { m } from 'framer-motion'
import type { ReactNode } from 'react'
import { CloseIcon } from '../icons/Icons'

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  maxWidthClass?: string
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidthClass = 'max-w-lg',
}: DialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      {open && (
        <RadixDialog.Portal>
          <RadixDialog.Overlay asChild>
            <div className="fixed inset-0 z-50 bg-[#1C1C1C]/20" />
          </RadixDialog.Overlay>

          <RadixDialog.Content asChild>
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
              <m.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.1, ease: 'easeOut' }}
                className={[
                  'pointer-events-auto w-full max-h-[92dvh] flex flex-col overflow-hidden bg-[#FAFAFF] border border-[#DADDD8] shadow-[0_12px_32px_rgba(28,28,28,0.12)]',
                  'rounded-t-[16px] sm:rounded-[16px]',
                  maxWidthClass,
                ].join(' ')}
              >
                <div className="flex items-start justify-between gap-4 px-6 py-4 bg-[#EEF0F2] border-b border-[#DADDD8] rounded-t-[16px] shrink-0">
                  <div className="min-w-0">
                    <RadixDialog.Title className="text-base font-semibold tracking-[-0.015em] text-[#1C1C1C] truncate">
                      {title}
                    </RadixDialog.Title>
                    {description && (
                      <RadixDialog.Description className="mt-1 text-xs text-[#575754]">
                        {description}
                      </RadixDialog.Description>
                    )}
                  </div>

                  <RadixDialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close dialog"
                      className="h-9 w-9 inline-flex items-center justify-center rounded-[6px] text-[#575754] hover:text-[#1C1C1C] hover:bg-[#ECEBE4] transition-colors duration-100 cursor-pointer shrink-0"
                    >
                      <CloseIcon size={16} />
                    </button>
                  </RadixDialog.Close>
                </div>

                <div className="p-6 flex-1 min-h-0 overflow-y-auto">{children}</div>
              </m.div>
            </div>
          </RadixDialog.Content>
        </RadixDialog.Portal>
      )}
    </RadixDialog.Root>
  )
}
