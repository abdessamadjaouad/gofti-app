import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    // Build three real HTML pages so direct links work on the static server.
    rolldownOptions: { input: ['index.html', 'app/index.html', 'donnees/index.html'] },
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
