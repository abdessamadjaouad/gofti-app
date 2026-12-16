import { useEffect, useRef, useState } from 'preact/hooks'
import { displayUnit, parseQuantity, quantityText, summarize, type Basket, type BasketLine } from './basket'
import { BasketDetails } from './BasketDetails'
import { localizedName, localizedSource, useCopy } from './locale'
import { basketShareText } from './share'
import { ShareBasket } from './ShareBasket'

interface BasketProps {
  basket: Basket | null
  update: (id: number, quantity: number) => void
  remove: (id: number) => void
  clear: () => void
  busy: boolean
  paused: boolean
  refresh?: () => void
}

// Keep the text the user is typing separate from the number stored in the basket. See
// parseQuantity() in basket.ts for accepted input and unit conversion.
function QuantityEditor({ line, update, close, disabled }: {
  line: BasketLine; update: BasketProps['update']; close: () => void; disabled: boolean
}) {
  const { locale, t } = useCopy()
  const dialog = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState(quantityText(line.quantity, line.unit))
  const quantity = parseQuantity(text, line.unit)
  const unit = displayUnit(line.unit, locale)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} onCancel={close} aria-labelledby="edit-title">
    <form onSubmit={e => { e.preventDefault(); if (quantity !== null && !disabled) { update(line.id, quantity); close() } }}>
      <h2 id="edit-title">{localizedName(locale, line, 'product')}</h2>
      <label class="edit-label">{t('quantity', { unit })}<input autoFocus dir="ltr" inputMode={line.unit === 'piece' ? 'numeric' : 'decimal'}
        value={text} onInput={e => setText(e.currentTarget.value)} aria-invalid={quantity === null} /></label>
      {quantity === null && <p class="missing">{line.unit === 'piece' ? t('wholeQuantity') : t('decimalQuantity')}</p>}
      <div class="actions"><button type="button" class="secondary" onClick={close}>{t('cancel')}</button><button disabled={disabled || quantity === null}>{t('apply')}</button></div>
    </form>
  </dialog>
}

// Render the in-memory basket passed in from App and report edits through callbacks.
// Shopping is paused while paused is true (offline, startup or recovery). The basket
// products and quantities stay visible, while prices stay hidden until the app has a
// connection and has finished any required repricing.
export function BasketView({ basket, update, remove, clear, busy, paused, refresh }: BasketProps) {
  const { locale, t } = useCopy()
  const [editing, setEditing] = useState<BasketLine | null>(null)
  if (!basket?.lines.length) return <><h1>{t('myBasket')}</h1><p>{t('emptyBasket')}</p><a class="text-link" href="#accueil">{t('chooseProduct')}</a></>
  const { subtotal, complete } = summarize(basket.lines)
  const disabled = busy || paused
  return <>
    <h1>{t('myBasket')}</h1>
    <p>{localizedName(locale, basket.city, 'city')} · {t('reference', { year: basket.city.reference_year })}</p>
    <small>{localizedSource(locale, basket.source, basket.source_ar)}</small>
    <p class="source">{t('temporaryBasket')}</p>
    {paused && <p class="notice">{t('pricesPaused')}</p>}
    <BasketDetails basket={basket} subtotal={subtotal} complete={complete} showPrices={!paused} lineActions={line => <>
      <button class="secondary" disabled={disabled} onClick={() => setEditing(line)} aria-label={t('editQuantity', { product: localizedName(locale, line, 'product') })}>{t('edit')}</button>
      <button class="text-button" disabled={disabled} onClick={() => remove(line.id)} aria-label={t('removeProduct', { product: localizedName(locale, line, 'product') })}>{t('remove')}</button>
    </>} />
    {!paused && <ShareBasket text={basketShareText(basket, locale)} disabled={busy} />}
    {refresh && <button class="text-button" disabled={disabled} onClick={refresh}>{t('refresh')}</button>}
    <button class="text-button" disabled={disabled} onClick={clear}>{t('clearBasket')}</button>
    {editing && <QuantityEditor line={editing} close={() => setEditing(null)} update={update} disabled={disabled} />}
  </>
}
