import { Button } from './Button'
import { Dialog } from './Dialog'

interface ConfirmDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  itemLabel: string
  description?: string
  onConfirm: () => void | Promise<void>
}

export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title,
  itemLabel,
  description = 'This action removes the entry from your local database. You can undo from the notification if needed.',
  onConfirm,
}: ConfirmDeleteDialogProps) {
  async function handleConfirm() {
    await onConfirm()
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      maxWidthClass="max-w-sm"
    >
      <div className="space-y-4">
        <div className="rounded-[8px] border border-[#DADDD8] bg-[#EEF0F2] px-3.5 py-2.5">
          <p className="text-sm font-medium text-[#1C1C1C] truncate">
            {itemLabel}
          </p>
        </div>

        <p className="text-xs text-[#575754] leading-[1.6]">{description}</p>

        <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#DADDD8]">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => void handleConfirm()}
          >
            Delete
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
