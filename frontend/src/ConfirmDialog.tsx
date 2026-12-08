import { useEffect, useId, useRef } from 'preact/hooks'
import { useCopy } from './locale'

// Native dialog handles focus and Escape. Its buttons use Gofti's language.
export function ConfirmDialog({ message, finish }: { message: string; finish: (confirmed: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const { t } = useCopy()
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog class="confirm-dialog" ref={dialog} aria-labelledby={title}
    onClose={event => finish(event.currentTarget.returnValue === 'yes')}>
    <p id={title}>{message}</p>
    <form method="dialog" class="actions">
      <button autoFocus class="secondary" value="no">{t('cancel')}</button>
      <button value="yes">{t('confirm')}</button>
    </form>
  </dialog>
}
