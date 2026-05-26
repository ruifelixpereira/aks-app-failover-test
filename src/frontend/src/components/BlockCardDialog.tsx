import { useEffect, useRef, useState } from 'react'
import type { CardDetail } from '@/types/banking'

interface BlockCardDialogProps {
  open: boolean
  action: 'block' | 'unblock'
  card?: CardDetail | null
  submitting?: boolean
  onClose: () => void
  onConfirm: (reason: string) => Promise<void> | void
}

export const BlockCardDialog = ({
  open,
  action,
  card,
  submitting = false,
  onClose,
  onConfirm,
}: BlockCardDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) {
      return
    }

    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal()
      } else {
        dialog.setAttribute('open', 'true')
      }
    }

    if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  const handleClose = () => {
    setReason('')
    onClose()
  }

  const handleConfirm = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await onConfirm(reason)
    setReason('')
  }

  return (
    <dialog ref={dialogRef} onClose={handleClose}>
      <article>
        <header>
          <button type="button" aria-label="Close" rel="prev" onClick={handleClose} />
          <h3>{action === 'block' ? 'Block card' : 'Unblock card'}</h3>
        </header>
        <p>
          {action === 'block' ? 'Block' : 'Unblock'} {card?.maskedPan ?? 'this card'} and record a customer-facing reason.
        </p>
        <form onSubmit={handleConfirm} className="stack-lg">
          <label>
            Reason
            <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} required />
          </label>

          <footer className="actions-row">
            <button type="button" className="secondary" onClick={handleClose}>
              Cancel
            </button>
            <button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : action === 'block' ? 'Confirm block' : 'Confirm unblock'}
            </button>
          </footer>
        </form>
      </article>
    </dialog>
  )
}

export default BlockCardDialog
