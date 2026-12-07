import type { ComponentChildren } from 'preact'
import { displayUnit, lineCents, money, quantityText, type Basket, type BasketLine } from './basket'
import { ProductPhoto } from './ProductPhoto'

interface DetailsProps {
  basket: Basket
  subtotal: bigint
  complete: boolean
  lineActions?: (line: BasketLine) => ComponentChildren
}

// The active basket and saved estimates share the same visual details.
// The caller supplies the total so history can show the amount stored at save time.
export function BasketDetails({ basket, subtotal, complete, lineActions }: DetailsProps) {
  return <>
    <ul>
      {basket.lines.map(line => {
        const cents = lineCents(line)
        return <li class="panel" key={line.id}>
          <div class="basket-product">
            <ProductPhoto name={line.name} url={line.image_url} />
            <div class="product-copy">
              <div class="row">
                <strong>{line.name}</strong>
                {cents === null ? <span class="missing">Prix indisponible</span> : <strong>{money(cents)}</strong>}
              </div>
              <small>{quantityText(line.quantity, line.unit)} {displayUnit(line.unit)}</small>
            </div>
          </div>
          {lineActions && <div class="actions basket-actions">{lineActions(line)}</div>}
        </li>
      })}
    </ul>
    {!complete && <p class="notice">Estimation incomplète. Un ou plusieurs prix sont indisponibles.</p>}
    <div class="total">
      <span>{complete ? 'Total estimé' : 'Sous-total connu'}</span>
      <strong>{money(subtotal)}</strong>
    </div>
  </>
}
