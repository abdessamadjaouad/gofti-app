import type { ComponentChildren } from 'preact'
import { displayUnit, lineCents, money, quantityText, type Basket, type BasketLine } from './basket'
import { ProductPhoto } from './ProductPhoto'
import { localizedName, useCopy } from './locale'

interface DetailsProps {
  basket: Basket
  subtotal: bigint
  complete: boolean
  lineActions?: (line: BasketLine) => ComponentChildren
}

// The active basket and saved estimates share the same visual details.
// The caller supplies the total so history can show the amount stored at save time.
export function BasketDetails({ basket, subtotal, complete, lineActions }: DetailsProps) {
  const { locale, t } = useCopy()
  return <>
    <ul>
      {basket.lines.map(line => {
        const cents = lineCents(line)
        const name = localizedName(locale, line, 'product')
        return <li class="panel" key={line.id}>
          <div class="basket-product">
            <ProductPhoto name={name} url={line.image_url} />
            <div class="product-copy">
              <div class="row">
                <strong>{name}</strong>
                {cents === null ? <span class="missing">{t('missingPrice')}</span> : <strong><bdi>{money(cents, locale)}</bdi></strong>}
              </div>
              <small><bdi>{quantityText(line.quantity, line.unit)} {displayUnit(line.unit, locale)}</bdi></small>
            </div>
          </div>
          {lineActions && <div class="actions basket-actions">{lineActions(line)}</div>}
        </li>
      })}
    </ul>
    {!complete && <p class="notice">{t('incomplete')}</p>}
    <div class="total">
      <span>{complete ? t('estimated') : t('subtotal')}</span>
      <strong><bdi>{money(subtotal, locale)}</bdi></strong>
    </div>
  </>
}
