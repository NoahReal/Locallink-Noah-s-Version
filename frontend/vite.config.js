import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Ports chosen so this runs alongside other local projects (e.g. LocalLink on 5173/8000).
const API_PORT = process.env.API_PORT || 8001

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.PORT || 5174),
    strictPort: true,
    proxy: { '/api': `http://localhost:${API_PORT}` },
  },
})
