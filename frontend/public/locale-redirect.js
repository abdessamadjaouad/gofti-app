// Old bookmarks and installed copies start here, then open the matching page.
// The URL selects the language, so legacy root entries default to French.
(() => {
  const page = document.currentScript.dataset.page
  const appBookmark = /^#(accueil|panier|historique|plus)$/.test(location.hash)
  const installed = !location.hash && (matchMedia('(display-mode: standalone)').matches || navigator.standalone)
  const app = page === 'app' || (page === 'landing' && (appBookmark || installed))
  const suffix = app ? '/app/' : page === 'data' ? '/donnees/' : '/'
  location.replace('/fr' + suffix + location.search + location.hash)
})()
