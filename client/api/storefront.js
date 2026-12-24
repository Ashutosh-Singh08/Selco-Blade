import { readFile } from 'node:fs/promises';
import { render } from '../.render/entry.js';
import { dynamicPath, loadPage, sitemap } from '../src/lib/publicPages.js';

const shell = readFile(new URL('../.render/shell.html', import.meta.url), 'utf8');

export default async function storefront(req, res) {
  const url = new URL(req.url, 'https://www.selcoblade.com');
  const route = req.query?.route || url.searchParams.get('route') || url.pathname;
  if (typeof route !== 'string') {
    res.statusCode = 400;
    return res.end('Invalid page');
  }
  // Vercel also appends named rewrite captures. They are not browser filters.
  for (const key of ['route', 'section', 'slug']) url.searchParams.delete(key);
  const xml = route === '/sitemap.xml';
  const send = (status, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', `${xml ? 'application/xml' : 'text/html'}; charset=utf-8`);
    res.setHeader('Cache-Control', status === 200 ? 'public, max-age=0, s-maxage=300, stale-while-revalidate=600' : 'no-store');
    res.end(body);
  };
  try {
    if (xml) return send(200, await sitemap());
    const data = dynamicPath.test(route) ? await loadPage(route, url.search) : { notFound:true };
    return send(data.notFound ? 404 : 200, render(await shell, data));
  } catch (error) {
    if (!xml && error.status === 404) return send(404, render(await shell, { notFound:true }));
    // Never cache backend failures as missing products or an empty sitemap.
    console.error('Public route unavailable', error.message);
    res.setHeader('Retry-After', '60');
    return send(503, xml ? '<error>Catalogue temporarily unavailable</error>' : await shell);
  }
}
