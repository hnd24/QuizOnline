import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative base + HashRouter => the build works on GitHub Pages (any repo name) and any static host.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // KaTeX + highlight.js make one ~300 kB (gzip) bundle; fine for this app.
  build: { chunkSizeWarningLimit: 1200 },
})
