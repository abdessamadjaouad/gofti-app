import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const origin = new URL(process.env.GOFTI_PUBLIC_URL || 'http://localhost:4173').origin
const suffixes = { landing: '/', data: '/donnees/', app: '/app/' }
const languages = { fr: { lang: 'fr-MA', dir: 'ltr' }, ar: { lang: 'ar-MA', dir: 'rtl' } }
const manifest = JSON.parse(await readFile(new URL('public/manifest.webmanifest', root), 'utf8'))

// Generate actual HTML files so static hosting and crawlers see localized metadata.
async function save(path, content) {
  const file = new URL(path, root)
  await mkdir(dirname(fileURLToPath(file)), { recursive: true })
  await writeFile(file, content)
}

// Escape plain copy on the way into HTML. Templates contain the actual markup.
function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll('&amp;nbsp;', '&nbsp;')
}

for (const [key, suffix] of Object.entries(suffixes)) {
  const template = await readFile(new URL('templates/' + key + '.html', root), 'utf8')
  for (const [language, attributes] of Object.entries(languages)) {
    const messages = JSON.parse(await readFile(new URL('templates/' + language + '.json', root), 'utf8'))
    const app = JSON.parse(await readFile(new URL('src/locales/' + language + '.json', root), 'utf8'))
    const base = '/' + language
    const values = {
      ...messages, ...attributes, base, appTitle: app.appTitle,
      logo: language === 'ar' ? '/gofti-logo-ar.svg' : '/gofti-logo.svg',
      headerLogoWidth: language === 'ar' ? '113' : '132',
      footerLogoWidth: language === 'ar' ? '93' : '108',
      alternateLinks: [
        `<link rel="canonical" href="${origin}${base}${suffix}">`,
        ...Object.entries(languages).map(([code, config]) =>
          `<link rel="alternate" hreflang="${config.lang}" href="${origin}/${code}${suffix}">`),
        `<link rel="alternate" hreflang="x-default" href="${origin}${suffix}">`,
      ].join('\n    '),
      languageSwitch: `<div class="language-switch" aria-label="${messages.language}">` +
        `<a href="/fr${suffix}" data-language="fr" lang="fr" dir="ltr"${language === 'fr' ? ' aria-current="true"' : ''}>Français</a>` +
        `<a href="/ar${suffix}" data-language="ar" lang="ar" dir="rtl"${language === 'ar' ? ' aria-current="true"' : ''}>العربية</a></div>`,
    }
    const html = template.replace(/\{\{(\w+)\}\}/g, (_, token) => {
      if (values[token] === undefined) throw new Error('Missing page token ' + token)
      return token === 'alternateLinks' || token === 'languageSwitch' ? values[token] : escapeHtml(values[token])
    })
    await save(base.slice(1) + suffix + 'index.html', html)
  }
}

// Each localized shortcut opens its own app route while retaining the shared
// manifest id. The root manifest keeps /app/ for older root-installed shortcuts.
for (const [language, { lang, dir }] of Object.entries(languages)) {
  const { appTitle, brandName } = JSON.parse(await readFile(new URL('src/locales/' + language + '.json', root), 'utf8'))
  await save(`public/${language}/app/manifest.webmanifest`, JSON.stringify({
    ...manifest, lang, dir, name: appTitle, short_name: brandName, start_url: `/${language}/app/`,
  }, null, 2) + '\n')
}
