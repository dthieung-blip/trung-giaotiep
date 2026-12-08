import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { mandarinTtsPlugin } from './vite-tts-plugin.mjs';

const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const basePath = env?.VITE_BASE_PATH || '/';

export default defineConfig({
  plugins: [react(), mandarinTtsPlugin()],
  base: basePath,
  server: {
    port: 5173,
    open: false,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('framer-motion')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            return 'vendor-react';
          }
          if (id.includes('/src/data/')) {
            return 'academic-data';
          }
          return undefined;
        },
      },
    },
  },
});
