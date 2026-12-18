import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';

const FILM_PHOTOS_DIR = path.resolve(__dirname, '../Film photos');

function createFullResMiddleware() {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const rawUrl = req.url ?? '';
    if (!rawUrl.startsWith('/fullres/')) {
      next();
      return;
    }

    const relativePath = decodeURIComponent(rawUrl.slice('/fullres/'.length).split('?')[0]);
    const filePath = path.resolve(FILM_PHOTOS_DIR, relativePath);

    // Prevent path traversal outside FILM_PHOTOS_DIR
    if (!filePath.startsWith(FILM_PHOTOS_DIR + path.sep)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    fs.stat(filePath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }

      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Content-Length', stats.size);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      fs.createReadStream(filePath).pipe(res);
    });
  };
}

function serveLocalFullResPlugin(): Plugin {
  const middleware = createFullResMiddleware();
  return {
    name: 'serve-local-fullres',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serveLocalFullResPlugin()],
});
