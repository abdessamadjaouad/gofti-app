import { useEffect, useRef, useState } from 'preact/hooks'
import { money, type Estimate } from './basket'
import { BasketDetails } from './BasketDetails'
import { Icon } from './Icon'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

// A summary opens its saved snapshot. Give BasketDetails no line actions so
// the saved estimate stays read-only. Only App can persist a deletion.
export function HistoryView({ estimates, remove, reuse, busy, online }: {
  estimates: Estimate[]
  remove: (estimate: Estimate) => boolean
  reuse: (estimate: Estimate) => void
  busy: boolean
  online: boolean
}) {
  const [selected, setSelected] = useState<Estimate | null>(null)
  const listTitle = useRef<HTMLHeadingElement>(null)
  const detailTitle = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    // Opening details replaces the list, so move focus to the new screen title.
    if (selected) detailTitle.current?.focus()
  }, [selected])

  // Restore focus after the list mounts again, including after a deletion.
  function closeDetails() {
    setSelected(null)
    requestAnimationFrame(() => listTitle.current?.focus())
  }

  if (selected) {
    return <div class="history-detail">
      <button class="text-button history-back" onClick={closeDetails}><Icon name="arrow" /> Retour à l’historique</button>
      <h1 ref={detailTitle} tabIndex={-1}>{selected.basket.city.name}</h1>
      <p class="history-date">Enregistré le <time dateTime={selected.savedAt}>{dateFormat.format(new Date(selected.savedAt))}</time></p>
      <p class="source">Référence {selected.basket.city.reference_year} · {selected.basket.source}</p>
      <h2>Produits du panier</h2>
      <BasketDetails basket={selected.basket} subtotal={BigInt(selected.subtotalCents)} complete={selected.complete} />
      <button class="primary-wide" disabled={busy || !online || !selected.basket.lines.length} onClick={() => reuse(selected)}>
        Réutiliser ce panier
      </button>
      <button class="text-button danger" disabled={busy} onClick={() => {
        if (remove(selected)) closeDetails()
      }}>Supprimer cette estimation</button>
    </div>
  }

  return <>
    <h1 ref={listTitle} tabIndex={-1}>Historique</h1>
    {estimates.length === 0 ? <div class="panel history-empty">
      <span class="option-icon"><Icon name="basket" /></span>
      <div><strong>Aucun panier enregistré</strong><p>Enregistrez une estimation depuis votre panier pour la retrouver ici.</p></div>
    </div> : <ul class="estimate-list">
      {estimates.map((estimate, index) => {
        const productCount = estimate.basket.lines.length
        return <li key={estimate.savedAt + index}>
          <button class="panel estimate-card" onClick={() => setSelected(estimate)}>
            <span class="estimate-summary">
              <strong>{estimate.basket.city.name}</strong>
              <time dateTime={estimate.savedAt}>{dateFormat.format(new Date(estimate.savedAt))}</time>
              <small>{productCount} {productCount === 1 ? 'produit' : 'produits'}</small>
            </span>
            <span class="estimate-amount">
              <strong class="price">{money(BigInt(estimate.subtotalCents))}</strong>
              <small>{estimate.complete ? 'Total estimé' : 'Sous-total connu'}</small>
            </span>
            <Icon name="chevron" />
          </button>
        </li>
      })}
    </ul>}
  </>
}
