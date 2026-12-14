import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  resolve: { alias: { '@db': raiz, '#modo': fileURLToPath(new URL(mode === 'demo' ? './src/api/demo.js' : './src/api/demo-stub.js', import.meta.url)) } },
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  server: { fs: { allow: [raiz] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
}));
