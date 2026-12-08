import { useId, useRef } from 'preact/hooks'
import { Icon } from './Icon'
import { useCopy } from './locale'

interface Choice<T extends string | number> {
  value: T
  label: string
  detail?: string
}

// The native dialog supplies keyboard focus, Escape and a modal backdrop.
// We style the options ourselves so city, category and appearance share one picker.
export function ChoicePicker<T extends string | number>({ label, title, icon, chevron = 'chevron', value, options, disabled, onChange }: {
  label: string
  title: string
  icon: 'pin' | 'gear' | 'filter'
  chevron?: 'chevron' | 'chevron-down'
  value?: T
  options: Choice<T>[]
  disabled: boolean
  onChange: (value: T) => void
}) {
  const { t } = useCopy()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const selected = options.find(option => option.value === value)
  return <>
    <button type="button" class="option-row" aria-haspopup="dialog" disabled={disabled}
      onClick={() => dialog.current?.showModal()}>
      <span class="option-icon"><Icon name={icon} /></span>
      <span class="option-copy"><small>{label}</small><strong>{selected?.label ?? title}</strong></span>
      <Icon name={chevron} />
    </button>
    <dialog class="choice-dialog" ref={dialog} aria-labelledby={titleId} onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close()
    }}>
      <div class="choice-sheet">
        <div class="choice-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" class="text-button" onClick={event => event.currentTarget.closest('dialog')?.close()}>
            {t('close')}
          </button>
        </div>
        <ul class="choice-list">
          {options.map(option => <li key={option.value}>
            <button type="button" class="choice-option" aria-pressed={option.value === value}
              autoFocus={option.value === value}
              onClick={() => {
                dialog.current?.close()
                if (option.value !== value) onChange(option.value)
              }}>
              <span class="option-copy"><strong>{option.label}</strong>{option.detail && <small>{option.detail}</small>}</span>
              {option.value === value && <Icon name="check" />}
            </button>
          </li>)}
        </ul>
      </div>
    </dialog>
  </>
}
