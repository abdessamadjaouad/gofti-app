import { useId, useRef, useState } from 'preact/hooks'
import { useCopy } from './locale'
import './share-basket.css'

// Browsers reject navigator.share() with an AbortError when the shopper
// dismisses the system share sheet. That is a deliberate cancel, not a
// failure, so handleShare() uses this check to stay quietly in the basket
// instead of opening the copy fallback.
function isShareCancelled(error: unknown) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name: unknown }).name === 'AbortError'
  )
}

// Hand the localized estimate to the device. Follow handleShare() for the
// native share sheet and the copy-text fallback.
export function ShareBasket({ text, disabled }: { text: string; disabled?: boolean }) {
  const { t } = useCopy()
  const shareButton = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const copyButton = useRef<HTMLButtonElement>(null)
  const textArea = useRef<HTMLTextAreaElement>(null)
  // Guard re-entry while the share sheet is open so a double tap cannot call
  // navigator.share() twice. A ref (not state) keeps the button enabled and
  // focused while the system sheet covers the page.
  const sharing = useRef(false)
  const [status, setStatus] = useState<'copied' | 'copyFailed' | ''>('')
  const titleId = useId()
  const hintId = useId()

  // Open the fallback dialog and move focus to its main action, copying.
  // Native showModal() already traps focus and handles Escape; focusing the
  // copy button afterwards makes the next step obvious for keyboard and
  // switch users. Status starts empty so a previous copy result is never
  // announced for a fresh opening.
  function openFallback() {
    setStatus('')
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
    copyButton.current?.focus()
  }

  // Try the device sheet first. This runs inside the click handler because
  // browsers only allow navigator.share() during a user gesture, so do not
  // await anything before the share() call. Unsupported browsers and real
  // failures continue to openFallback(); a cancellation returns silently.
  async function handleShare() {
    if (sharing.current) return
    sharing.current = true
    try {
      if (typeof navigator.share === 'function' && navigator.canShare?.({ text }) !== false) {
        await navigator.share({ text })
        return
      }
    } catch (error) {
      if (isShareCancelled(error)) return
    } finally {
      sharing.current = false
    }
    openFallback()
  }

  // Copy from inside the fallback dialog. Clipboard access can still be
  // denied (permissions, insecure context, older browsers), so on rejection
  // the read-only textarea stays selectable: focus it and select its text so
  // the shopper can copy by hand, and say so in the localized status line.
  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable')
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('copyFailed')
      textArea.current?.focus()
      textArea.current?.select()
    }
  }

  // Restore focus to the share button whenever the dialog closes, whether by
  // the close button, Escape, or a backdrop click. Native dialogs usually do
  // this already; doing it explicitly keeps the promise in one place.
  function handleDialogClose() {
    shareButton.current?.focus()
  }

  return (
    <>
      <button
        ref={shareButton}
        type="button"
        class="share-basket-button"
        disabled={disabled || !text}
        onClick={() => { void handleShare() }}
      >
        {t('shareBasket')}
      </button>
      <dialog
        ref={dialog}
        class="share-basket-dialog"
        aria-labelledby={titleId}
        aria-describedby={hintId}
        onClose={handleDialogClose}
        onClick={event => {
          // Same backdrop dismissal as ChoicePicker: clicking the dialog
          // element itself means the click landed outside its content.
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
      >
        <h2 id={titleId}>{t('shareBasket')}</h2>
        <p id={hintId} class="share-basket-hint">{t('shareFallbackHint')}</p>
        <label class="share-basket-field">
          <span>{t('basketText')}</span>
          <textarea
            ref={textArea}
            class="share-basket-text"
            readOnly
            rows={8}
            value={text}
          />
        </label>
        {/* Always mounted so screen readers announce the copy result when text
            appears; the CSS reserves one line so the dialog does not jump. */}
        <p class="share-basket-status" role="status">{status && t(status)}</p>
        <div class="actions share-basket-actions">
          <button ref={copyButton} type="button" onClick={() => { void handleCopy() }}>
            {t('copyText')}
          </button>
          <button type="button" class="secondary" onClick={() => dialog.current?.close()}>
            {t('close')}
          </button>
        </div>
      </dialog>
    </>
  )
}
