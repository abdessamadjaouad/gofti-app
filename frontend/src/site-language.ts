import './language.css'

// Carry the matching section anchor over and remember explicit language choices.
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[data-language]')) {
  // The actual href also works when JavaScript is disabled.
  const destination = new URL(link.href)
  const syncAnchor = () => {
    destination.hash = location.hash
    destination.search = location.search
    link.href = destination.href
  }
  syncAnchor()
  window.addEventListener('hashchange', syncAnchor)
  link.addEventListener('click', () => {
    try { localStorage.setItem('gofti.locale', link.dataset.language ?? 'fr') } catch { /* The link can still navigate. */ }
  })
}
