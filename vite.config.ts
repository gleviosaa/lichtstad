import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import { rooms } from './tools/rooms.mjs';
import { passOn } from './tools/report-relay.mjs';
// which commit a bug report is about
const build = () => { try { return (process.env.WORKERS_CI_COMMIT_SHA || execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString()).trim().slice(0, 7); } catch { return 'unknown'; } };
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build()) },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000, assetsInlineLimit: 0 },
  server: { hmr: false },
  plugins:[{name:'lichtstad-presence',
    configureServer(s){s.middlewares.use(rooms());s.middlewares.use(passOn());},
    configurePreviewServer(s){s.middlewares.use(rooms());s.middlewares.use(passOn());}
  }]
});
