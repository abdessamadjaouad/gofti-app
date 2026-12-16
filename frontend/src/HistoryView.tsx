import { Icon } from './Icon'
import { useCopy } from './locale'

// V1 keeps History clickable as a preview of the V2 account feature. Saving and
// reuse stay out of the temporary-basket release, so this view has no actions.
export function HistoryView() {
  const { t } = useCopy()
  return <>
    <h1>{t('history')}</h1>
    <div class="panel history-empty">
      <span class="option-icon"><Icon name="clock" /></span>
      <div><strong>{t('historyComingSoon')}</strong><p>{t('historyComingSoonText')}</p></div>
    </div>
  </>
}
