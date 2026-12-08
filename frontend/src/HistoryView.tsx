import { useEffect, useRef, useState } from 'preact/hooks'
import { money, type Estimate } from './basket'
import { BasketDetails } from './BasketDetails'
import { Icon } from './Icon'
import { displayDate, localizedName, localizedSource, productCount, useCopy } from './locale'

// A summary opens its saved snapshot. Give BasketDetails no line actions so
// the saved estimate stays read-only. Only App can persist a deletion.
export function HistoryView({ estimates, remove, reuse, busy, online }: {
  estimates: Estimate[]
  remove: (estimate: Estimate) => Promise<boolean>
  reuse: (estimate: Estimate) => void
  busy: boolean
  online: boolean
}) {
  const { locale, t } = useCopy()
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
      <button class="text-button history-back" onClick={closeDetails}><Icon name="arrow" /> {t('backHistory')}</button>
      <h1 ref={detailTitle} tabIndex={-1}>{localizedName(locale, selected.basket.city, 'city')}</h1>
      <p class="history-date">{t('savedAt')} <time dateTime={selected.savedAt}>{displayDate(locale, selected.savedAt)}</time></p>
      <p class="source">{t('reference', { year: selected.basket.city.reference_year })} · {localizedSource(locale, selected.basket.source, selected.basket.source_ar)}</p>
      <h2>{t('basketProducts')}</h2>
      <BasketDetails basket={selected.basket} subtotal={BigInt(selected.subtotalCents)} complete={selected.complete} />
      <button class="primary-wide" disabled={busy || !online || !selected.basket.lines.length} onClick={() => reuse(selected)}>
        {t('reuse')}
      </button>
      <button class="text-button danger" disabled={busy} onClick={async () => {
        if (await remove(selected)) closeDetails()
      }}>{t('deleteEstimate')}</button>
    </div>
  }

  return <>
    <h1 ref={listTitle} tabIndex={-1}>{t('history')}</h1>
    {estimates.length === 0 ? <div class="panel history-empty">
      <span class="option-icon"><Icon name="basket" /></span>
      <div><strong>{t('noEstimates')}</strong><p>{t('savePrompt')}</p></div>
    </div> : <ul class="estimate-list">
      {estimates.map((estimate, index) => {
        return <li key={estimate.savedAt + index}>
          <button class="panel estimate-card" onClick={() => setSelected(estimate)}>
            <span class="estimate-summary">
              <strong>{localizedName(locale, estimate.basket.city, 'city')}</strong>
              <time dateTime={estimate.savedAt}>{displayDate(locale, estimate.savedAt)}</time>
              <small>{productCount(locale, estimate.basket.lines.length)}</small>
            </span>
            <span class="estimate-amount">
              <strong class="price"><bdi>{money(BigInt(estimate.subtotalCents), locale)}</bdi></strong>
              <small>{estimate.complete ? t('estimated') : t('subtotal')}</small>
            </span>
            <Icon name="chevron" />
          </button>
        </li>
      })}
    </ul>}
  </>
}
