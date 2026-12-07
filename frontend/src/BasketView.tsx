import { useEffect, useRef, useState } from 'preact/hooks'
import { displayUnit, lineCents, money, parseQuantity, quantityText, summarize, type Basket, type BasketLine, type Estimate } from './basket'

interface BasketProps {
  basket: Basket | null
  update: (id: number, quantity: number) => void
  remove: (id: number) => void
  save: () => void
}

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

function LineAmount({ line }: { line: BasketLine }) {
  const cents = lineCents(line)
  return cents === null ? <span class="missing">Prix indisponible</span> : <strong>{money(cents)}</strong>
}

export function BasketView({ basket, update, remove, save }: BasketProps) {
  const [editing, setEditing] = useState<BasketLine | null>(null)
  if (!basket?.lines.length) return <><h1>Mon panier</h1><p>Votre panier est vide.</p><a class="text-link" href="#accueil">Choisir un produit</a></>
  const { subtotal, complete } = summarize(basket.lines)
  return <>
    <h1>Mon panier</h1><p>{basket.city.name} · Référence {basket.city.reference_year}</p>
    <small>{basket.source}</small>
    <ul>{basket.lines.map(line => <li class="panel" key={line.id}>
      <div class="row"><strong>{line.name}</strong><LineAmount line={line} /></div>
      <p>{quantityText(line.quantity, line.unit)} {displayUnit(line.unit)}</p>
      <div class="actions"><button class="secondary" onClick={() => setEditing(line)} aria-label={'Modifier la quantité de ' + line.name}>Modifier</button>
        <button class="text-button" onClick={() => remove(line.id)} aria-label={'Retirer ' + line.name}>Retirer</button></div>
    </li>)}</ul>
    {!complete && <p class="notice">Estimation incomplète. Un ou plusieurs prix sont indisponibles.</p>}
    <div class="total"><span>{complete ? 'Total estimé' : 'Sous-total connu'}</span><strong>{money(subtotal)}</strong></div>
    <button class="primary-wide" onClick={save}>Enregistrer l’estimation</button>
    {editing && <QuantityEditor line={editing} close={() => setEditing(null)} update={update} />}
  </>
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
export function History({ estimates }: { estimates: Estimate[] }) {
  return <><h1>Historique</h1>
    {!estimates.length && <p>Vos estimations enregistrées apparaîtront ici.</p>}
    {estimates.map((estimate, index) => <details class="panel" key={estimate.savedAt + index}>
      <summary><strong>{estimate.basket.city.name} · {money(BigInt(estimate.subtotalCents))}</strong>
        <small>{estimate.complete ? 'Total estimé' : 'Sous-total connu · estimation incomplète'}</small>
        <small>{dateFormat.format(new Date(estimate.savedAt))}</small></summary>
      <p>Référence {estimate.basket.city.reference_year} · {estimate.basket.source}</p>
      <ul>{estimate.basket.lines.map(line => <li class="history-line" key={line.id}>
        <span>{line.name} · {quantityText(line.quantity, line.unit)} {displayUnit(line.unit)}</span><LineAmount line={line} />
      </li>)}</ul>
    </details>)}
  </>
}
