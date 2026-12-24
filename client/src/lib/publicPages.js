import { pages, origin, escape } from './seo.js';
import { published, publicGroups, publicListing } from './catalogue.js';

export const slugPattern = /^[a-z0-9][a-z0-9-]*$/i;
export const dynamicPath = /^\/(products|applications|categories)(?:\/([a-z0-9][a-z0-9-]*))?$/i;
export const staticPaths = Object.keys(pages).filter(path => !dynamicPath.test(path));

// Server reads only public resources. No request cookies or user headers are forwarded.
export async function api(path) {
  const base = (process.env.SEO_API_URL || 'https://selco-blade-1.onrender.com/api').replace(/\/$/, '');
  const response = await fetch(base + path, { signal:AbortSignal.timeout(12000) });
  if (!response.ok) throw Object.assign(new Error(`Catalogue returned ${response.status}`), { status:response.status });
  return response.json();
}

export async function sitemap(read = api) {
  const urls = new Set(Object.keys(pages));
  const [categories, applications] = await Promise.all([read('/categories'), read('/applications')]);
  let page = 1;
  const families = new Set();
  const industries = new Set();
  while (true) {
    const response = await read(`/products?storefront=1&limit=100&page=${page}`);
    for (const product of response.data.filter(published)) {
      if (!product.slug || !slugPattern.test(product.slug)) continue;
      if (!product.seo?.noindex) urls.add(`/products/${product.slug}`);
      families.add(product.category?.slug);
      product.applications?.forEach(a => industries.add(a.slug));
    }
    if (page >= (response.pagination?.pages || 1)) break;
    page++;
  }
  for (const [group, data, active] of [['categories',categories,families], ['applications',applications,industries]]) {
    for (const item of publicGroups(data).data) {
      if (!item.seo?.noindex && active.has(item.slug) && slugPattern.test(item.slug)) urls.add(`/${group}/${item.slug}`);
    }
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...urls].map(path => `<url><loc>${escape(origin + path)}</loc></url>`).join('\n') + '\n</urlset>';
}

export async function loadPage(pathname, search = '', read = api) {
  const match = dynamicPath.exec(pathname);
  const data = { pathname, search };
  if (!match) return { ...data, notFound:true };
  const [,group,slug] = match;
  if (group === 'products' && slug) {
    data.product = (await read(`/products/${slug}`)).data;
    return published(data.product) ? data : { ...data, product:null, notFound:true };
  }
  if (group === 'categories' && !slug) return { ...data, notFound:true };
  const params = new URLSearchParams(search);
  const page = Number(params.get('page')) || 1;
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) return { ...data, notFound:true };
  const tasks = [read('/applications').then(r => { data.applications = publicGroups(r).data; })];
  if (group !== 'applications') tasks.push(read('/categories').then(r => { data.categories = publicGroups(r).data; }));
  if (group !== 'applications' || slug) {
    const filters = new URLSearchParams({ page, limit:12, storefront:1 });
    if (group !== 'applications') {
      for (const key of ['category','application','sort','q','mode']) {
        const value = params.get(key)?.trim();
        if (value && value !== 'ALL') filters.set(key === 'mode' ? 'sellingMode' : key, value);
      }
    }
    if (slug) filters.set(group === 'categories' ? 'category' : 'application', slug);
    tasks.push(read(`/products?${filters}`).then(r => { data.listing = publicListing(r); }));
  }
  await Promise.all(tasks);
  if (group === 'categories') data.category = data.categories.find(c => c.slug === slug);
  if (group === 'applications' && slug) data.application = data.applications.find(a => a.slug === slug);
  if ((slug && (!(data.category || data.application) || (!data.listing?.data.length && !params.size))) || (page > 1 && page > data.listing?.pagination.pages)) data.notFound = true;
  return data;
}
