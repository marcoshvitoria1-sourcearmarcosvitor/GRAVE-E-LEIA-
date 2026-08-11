import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Configuração pronta para Cloudflare Pages.
// Saída em "dist", sem dependência de CDN externo.
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  },
  server: {
    host: true
  }
});
