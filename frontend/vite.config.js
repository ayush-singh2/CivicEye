import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// host:true so a phone on the LAN can open it for real camera + GPS.
export default defineConfig({
  plugins: [react()],
  server: { host: true, port: 5173 },
})
