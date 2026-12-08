import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    // Build static locale entries and the neutral URLs used by old bookmarks.
    rolldownOptions: { input: ['', 'fr/', 'ar/'].flatMap(prefix =>
      ['', 'app/', 'donnees/'].map(page => prefix + page + 'index.html')) },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:8000',
      '/health': 'http://127.0.0.1:8000',
    },
  },
})
