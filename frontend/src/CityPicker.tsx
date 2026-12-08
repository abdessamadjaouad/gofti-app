import type { City } from './api'
import { ChoicePicker } from './ChoicePicker'
import { localizedName, useCopy } from './locale'

// Keep showing the current city until App has loaded the new prices.
export function CityPicker({ city, cities, disabled, onChange }: {
  city?: City; cities: City[]; disabled: boolean; onChange: (cityId: number) => void
}) {
  const { locale, t } = useCopy()
  return <ChoicePicker label={t('city')} title={t('chooseCity')} icon="pin"
    value={city?.id} disabled={disabled} onChange={onChange}
    options={cities.map(item => ({ value: item.id, label: localizedName(locale, item, 'city') }))} />
}
