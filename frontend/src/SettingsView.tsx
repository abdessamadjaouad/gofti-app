import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { City, Publication } from './api'
import { ChoicePicker } from './ChoicePicker'
import { CityPicker } from './CityPicker'
import { Icon } from './Icon'
import type { Theme } from './storage'

const themeOptions = [
  { value: 'system', label: 'Comme l’appareil', detail: 'Suit le thème de votre appareil.' },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
] satisfies { value: Theme; label: string; detail?: string }[]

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
      <Icon name="arrow" /> Retour aux réglages
    </button>
    <h1 ref={title} tabIndex={-1}>{section === 'about' ? 'À propos de Gofti' : 'Installation et données locales'}</h1>
    {section === 'about' ? <>
      <section class="panel settings">
        <h2>Estimer le coût de ses courses</h2>
        <p>Gofti vous aide à préparer votre budget avant d’aller au marché. Les prix sont indicatifs et peuvent différer de ceux des commerçants.</p>
      </section>
      <section class="panel settings">
        <h2>Source des prix</h2>
        <dl class="settings-facts">
          {publication && <><dt>Source</dt><dd>{publication.source}</dd></>}
          {city && <><dt>Ville et période</dt><dd>{city.name} · {city.reference_year}</dd></>}
          {publication && <><dt>Mise à jour</dt><dd><time dateTime={publication.publication_date}>
            {new Date(publication.publication_date + 'T00:00:00Z').toLocaleDateString('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })}
          </time></dd></>}
        </dl>
        {!publication && !city && <p>Les informations sur les prix sont indisponibles pour le moment.</p>}
        <p><a class="text-link" href="/donnees/">Comprendre les données de Gofti</a></p>
        <a class="text-link" href="/images/credits.txt">Crédits photographiques</a>
      </section>
    </> : <>
      <section class="panel settings">
        <h2>Installer Gofti</h2>
        <ol class="settings-steps">
          <li>Ouvrez le menu du navigateur. Sur iPhone, ouvrez le menu de partage.</li>
          <li>Choisissez « Installer l’application » ou « Sur l’écran d’accueil » si l’option est proposée.</li>
        </ol>
      </section>
      <section class="panel settings">
        <h2>Hors connexion</h2>
        <p>Après une première visite en ligne, vous pouvez retrouver vos estimations et modifier les quantités du panier. Rechercher un produit ou actualiser les prix demande une connexion.</p>
      </section>
      <section class="panel settings">
        <h2>Données sur cet appareil</h2>
        <p>Votre panier et vos estimations restent dans ce navigateur. Effacer les données du site les supprime.</p>
        {clearHistory && <button class="text-button danger" disabled={busy} onClick={clearHistory}>Effacer l’historique</button>}
      </section>
    </>}
  </>

  return <>
    <h1>Plus</h1>
    <section class="panel settings">
      <h2>Préférences</h2>
      <ChoicePicker label="Apparence" title="Choisir l’apparence" icon="gear"
        value={theme} options={themeOptions} disabled={busy} onChange={setTheme} />
      {cities.length > 0 && <CityPicker city={city} cities={cities} disabled={disableNetwork} onChange={selectCity} />}
    </section>
    <section class="panel settings">
      <h2>Informations</h2>
      <button type="button" class="option-row" ref={aboutButton} onClick={() => setSection('about')}>
        <span class="option-icon"><Icon name="info" /></span>
        <span class="option-copy"><strong>À propos</strong><small>Gofti et la source des prix</small></span>
        <Icon name="chevron" />
      </button>
      <button type="button" class="option-row" ref={localButton} onClick={() => setSection('local')}>
        <span class="option-icon"><Icon name="phone" /></span>
        <span class="option-copy"><strong>Installation et données</strong><small>Accès hors connexion et historique</small></span>
        <Icon name="chevron" />
      </button>
    </section>
  </>
}
