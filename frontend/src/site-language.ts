import './language.css'

// Carry the matching section anchor and query across a language switch. The
// localized URL already stores the language, so no browser preference is written.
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
}
