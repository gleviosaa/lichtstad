import { defineConfig } from 'vite';
import { rooms } from './tools/rooms.mjs';
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { hmr: false },
  plugins:[{name:'lichtstad-presence',
    configureServer(s){s.middlewares.use(rooms());},
    configurePreviewServer(s){s.middlewares.use(rooms());}
  }]
});
