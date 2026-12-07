import { useEffect, useRef, useState } from 'preact/hooks'
import { displayUnit, parseQuantity, quantityText, summarize, type Basket, type BasketLine } from './basket'
import { BasketDetails } from './BasketDetails'

interface BasketProps {
  basket: Basket | null
  update: (id: number, quantity: number) => void
  remove: (id: number) => void
  clear: () => void
  save: () => void
  busy: boolean
  refresh?: () => void
}

// Keep the text the user is typing separate from the number stored in the basket. See
// parseQuantity() in basket.ts for accepted input and unit conversion.
function QuantityEditor({ line, update, close }: { line: BasketLine; update: BasketProps['update']; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState(quantityText(line.quantity, line.unit))
  const quantity = parseQuantity(text, line.unit)
  const unit = displayUnit(line.unit)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} onCancel={close} aria-labelledby="edit-title">
    <form onSubmit={e => { e.preventDefault(); if (quantity !== null) { update(line.id, quantity); close() } }}>
      <h2 id="edit-title">{line.name}</h2>
      <label class="edit-label">Quantité ({unit})<input autoFocus inputMode={line.unit === 'piece' ? 'numeric' : 'decimal'}
        value={text} onInput={e => setText(e.currentTarget.value)} aria-invalid={quantity === null} /></label>
      {quantity === null && <p class="missing">{line.unit === 'piece' ? 'Saisissez un nombre entier positif.' : 'Saisissez une quantité positive, avec trois décimales au maximum.'}</p>}
      <div class="actions"><button type="button" class="secondary" onClick={close}>Annuler</button><button disabled={quantity === null}>Appliquer</button></div>
    </form>
  </dialog>
}

// Render the basket passed in from App and report edits through callbacks. Look in
// main.tsx for the functions that save those changes.
export function BasketView({ basket, update, remove, clear, save, busy, refresh }: BasketProps) {
  const [editing, setEditing] = useState<BasketLine | null>(null)
  if (!basket?.lines.length) return <><h1>Mon panier</h1><p>Votre panier est vide.</p><a class="text-link" href="#accueil">Choisir un produit</a></>
  const { subtotal, complete } = summarize(basket.lines)
  return <>
    <h1>Mon panier</h1>
    <p>{basket.city.name} · Référence {basket.city.reference_year}</p>
    <small>{basket.source}</small>
    <BasketDetails basket={basket} subtotal={subtotal} complete={complete} lineActions={line => <>
      <button class="secondary" disabled={busy} onClick={() => setEditing(line)} aria-label={'Modifier la quantité de ' + line.name}>Modifier</button>
      <button class="text-button" disabled={busy} onClick={() => remove(line.id)} aria-label={'Retirer ' + line.name}>Retirer</button>
    </>} />
    <button class="primary-wide" disabled={busy} onClick={save}>Enregistrer l’estimation</button>
    {refresh && <button class="text-button" disabled={busy} onClick={refresh}>Actualiser les prix</button>}
    <button class="text-button" disabled={busy} onClick={clear}>Vider le panier</button>
    {editing && <QuantityEditor line={editing} close={() => setEditing(null)} update={update} />}
  </>
}
