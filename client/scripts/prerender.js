import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { build } from 'vite';
import { api, staticPaths } from '../src/lib/publicPages.js';
import { publicGroups, publicListing } from '../src/lib/catalogue.js';

// Bundle the same React routes for Node. Keep the renderer outside the public output.
await build({ build: { ssr:'src/entry-server.jsx', outDir:'.render', copyPublicDir:false, rollupOptions:{ output:{ inlineDynamicImports:true, entryFileNames:'entry.js' } } } });
const { render } = await import('../.render/entry.js');
const template = await readFile('dist/index.html', 'utf8');
await writeFile('.render/shell.html', template);
await writeFile('dist/private.html', template.replace('<title>', '<meta data-seo name="robots" content="noindex"><title>'));
await writeFile('dist/404.html', render(template, { pathname:'/404', notFound:true }));

// A sleeping API must not prevent a frontend release. The browser revalidates these reads.
async function optional(path, transform = r => r.data) {
  if (process.env.SELCO_OFFLINE === '1') return undefined;
  try { return transform(await api(path)); }
  catch (error) { console.warn(`Skipping ${path} at build: ${error.message}`); }
}
const [company, hero, categories, applications, listing] = await Promise.all([
  optional('/company'), optional('/homepage'), optional('/categories', r => publicGroups(r).data),
  optional('/applications', r => publicGroups(r).data), optional('/products?storefront=1&limit=100&sort=newest', publicListing)
]);
for (const pathname of staticPaths) {
  const file = `dist${pathname === '/' ? '/index' : pathname}.html`;
  const data = { pathname, search:'', company };
  if (pathname === '/catalogue') data.catalogue = listing?.pagination?.total <= listing?.data?.length ? listing.data : undefined;
  if (pathname === '/manufacturing') data.hero = hero;
  if (pathname === '/') Object.assign(data, { hero, categories, applications,
    listing: listing && { data:listing.data.slice(0,hero?.featuredProductLimit || 3) } });
  await mkdir(dirname(file), { recursive:true });
  await writeFile(file, render(template, data));
}
console.log(`Rendered ${staticPaths.length} public routes. Catalogue and sitemap render on demand.`);
