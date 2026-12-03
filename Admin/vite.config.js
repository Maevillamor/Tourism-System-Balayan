import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'


export default defineConfig({
  plugins: [react()],
  publicDir: 'Public',
  server: { host: true, port: 5174, strictPort: true },
})