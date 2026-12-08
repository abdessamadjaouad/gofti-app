import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { City, Publication } from './api'
import { ChoicePicker } from './ChoicePicker'
import { CityPicker } from './CityPicker'
import { Icon } from './Icon'
import { displayDate, localizedName, localizedSource, useCopy } from './locale'
import type { Theme } from './storage'

type Section = 'about' | 'local'

// The settings explain the current price source and expose only choices that
// affect shopping or the data stored on this device.
export function SettingsView({ theme, setTheme, city, cities, selectCity, publication, disableNetwork, busy, clearHistory }: {
  theme: Theme
  setTheme: (theme: Theme) => void
  city?: City
  cities: City[]
  selectCity: (id: number) => void
  publication?: Publication
  disableNetwork: boolean
  busy: boolean
  clearHistory?: () => void
}) {
  const { locale, t } = useCopy()
  const themeOptions = [
    { value: 'system', label: t('deviceAppearance'), detail: t('deviceDescription') },
    { value: 'light', label: t('light') },
    { value: 'dark', label: t('dark') },
  ] satisfies { value: Theme; label: string; detail?: string }[]
  const [section, setSection] = useState<Section | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const lastSection = useRef<Section | null>(null)
  const aboutButton = useRef<HTMLButtonElement>(null)
  const localButton = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    // Move focus with the content so keyboard users can keep their place.
    if (section) title.current?.focus()
    else if (lastSection.current === 'about') aboutButton.current?.focus()
    else if (lastSection.current === 'local') localButton.current?.focus()
    lastSection.current = section
  }, [section])

  if (section) return <>
    <button type="button" class="text-button settings-back" onClick={() => setSection(null)}>
      <Icon name="arrow" /> {t('backSettings')}
    </button>
    <h1 ref={title} tabIndex={-1}>{section === 'about' ? t('aboutTitle') : t('localTitle')}</h1>
    {section === 'about' ? <>
      <section class="panel settings">
        <h2>{t('costTitle')}</h2>
        <p>{t('costDescription')}</p>
      </section>
      <section class="panel settings">
        <h2>{t('sourcesTitle')}</h2>
        <dl class="settings-facts">
          {publication && <><dt>{t('source')}</dt><dd>{localizedSource(locale, publication.source, publication.source_ar)}</dd></>}
          {city && <><dt>{t('cityPeriod')}</dt><dd>{localizedName(locale, city, 'city')} · {city.reference_year}</dd></>}
          {publication && <><dt>{t('updated')}</dt><dd><time dateTime={publication.publication_date}>
            {displayDate(locale, publication.publication_date, true)}
          </time></dd></>}
        </dl>
        {!publication && !city && <p>{t('sourceUnavailable')}</p>}
        <p><a class="text-link" href={'/' + locale + '/donnees/'}>{t('dataLink')}</a></p>
        <a class="text-link" href={'/' + locale + '/donnees/#credits'}>{t('photoCredits')}</a>
      </section>
    </> : <>
      <section class="panel settings">
        <h2>{t('installTitle')}</h2>
        <ol class="settings-steps">
          <li>{t('installStepMenu')}</li>
          <li>{t('installStepAdd')}</li>
        </ol>
      </section>
      <section class="panel settings">
        <h2>{t('offline')}</h2>
        <p>{t('offlineDescription')}</p>
      </section>
      <section class="panel settings">
        <h2>{t('localData')}</h2>
        <p>{t('localDescription')}</p>
        {clearHistory && <button class="text-button danger" disabled={busy} onClick={clearHistory}>{t('clearHistory')}</button>}
      </section>
    </>}
  </>

  return <>
    <h1>{t('settings')}</h1>
    <section class="panel settings">
      <h2>{t('preferences')}</h2>
      <ChoicePicker label={t('appearance')} title={t('chooseAppearance')} icon="gear"
        value={theme} options={themeOptions} disabled={busy} onChange={setTheme} />
      {cities.length > 0 && <CityPicker city={city} cities={cities} disabled={disableNetwork} onChange={selectCity} />}
    </section>
    <section class="panel settings">
      <h2>{t('information')}</h2>
      <button type="button" class="option-row" ref={aboutButton} onClick={() => setSection('about')}>
        <span class="option-icon"><Icon name="info" /></span>
        <span class="option-copy"><strong>{t('about')}</strong><small>{t('aboutDescription')}</small></span>
        <Icon name="chevron" />
      </button>
      <button type="button" class="option-row" ref={localButton} onClick={() => setSection('local')}>
        <span class="option-icon"><Icon name="phone" /></span>
        <span class="option-copy"><strong>{t('installation')}</strong><small>{t('installationDescription')}</small></span>
        <Icon name="chevron" />
      </button>
    </section>
  </>
}
