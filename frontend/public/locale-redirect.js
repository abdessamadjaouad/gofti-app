// Old bookmarks and installed copies start here, then open the matching page.
(() => {
  const page = document.currentScript.dataset.page
  const appBookmark = /^#(accueil|panier|historique|plus)$/.test(location.hash)
  const installed = !location.hash && (matchMedia('(display-mode: standalone)').matches || navigator.standalone)
  let locale = 'fr'
  try { if (localStorage.getItem('gofti.locale') === 'ar') locale = 'ar' } catch { /* French is the default. */ }
  const app = page === 'app' || (page === 'landing' && (appBookmark || installed))
  const suffix = app ? '/app/' : page === 'data' ? '/donnees/' : '/'
  location.replace('/' + locale + suffix + location.search + location.hash)
})()
