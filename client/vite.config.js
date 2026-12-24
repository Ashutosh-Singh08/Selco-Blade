import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { dynamicPath, staticPaths } from './src/lib/publicPages.js';

// Exercise the same generated HTML and functions locally with `npm run preview`.
const storefrontPreview = {
  name: 'storefront-preview',
  async configurePreviewServer(server) {
    const { default: storefront } = await import(pathToFileURL(resolve('api/storefront.js')).href);
    server.middlewares.use(async (req, res, next) => {
      const { pathname: path } = new URL(req.url, 'http://localhost');
      try {
        if (path === '/sitemap.xml' || dynamicPath.test(path)) return await storefront(req,res);
        if (!req.headers.accept?.includes('text/html') || path === '/' || path.startsWith('/api/')) return next();
        if (staticPaths.includes(path)) req.url = `${path}.html`;
        else if (/^\/(account|cart|checkout|login|register|forgot-password|orders|quotes|admin)(\/|$)/.test(path)) req.url = '/private.html';
        else {
          res.statusCode = 404;
          res.setHeader('Content-Type','text/html; charset=utf-8');
          return res.end(await readFile('dist/404.html'));
        }
        next();
      } catch (error) { next(error); }
    });
  }
};

export default defineConfig({
  plugins: [react(), storefrontPreview],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/uploads': 'http://localhost:5000'
    }
  }
});
