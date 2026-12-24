import { guides } from '../data/guides.js';
import { canPurchase, formatSpecificationValue, primaryImage } from './product.js';
import { applicationGuide, categoryDescription } from '../data/industry.js';

export const origin = 'https://www.selcoblade.com';
const brand = 'Selco Blade Industries';
export const pages = {
  '/': ['Band Knife Blade Manufacturer in Delhi', 'Find standard and custom industrial band knife blades for foam, leather, EVA and tissue paper. Compare specifications or request a quote from Selco in New Delhi.'],
  '/catalogue': ['Print the Industrial Blade Catalogue', 'Save a copy of Selco’s current blade range and technical specifications for your purchasing team.'],
  '/products': ['Industrial Cutting Blades & Band Knives', 'Compare blade dimensions, applications, listed prices and minimum order quantities for band knives, round paper blades and industrial cutters.'],
  '/applications': ['Cutting Blades by Material & Application', 'Select an industrial blade for tissue conversion, leather splitting, foam cutting or EVA sheet production.'],
  '/about': ['About Selco Blade Industries, New Delhi', 'Learn how Selco supplies industrial band knives and paper cutting blades for standard and made-to-order requirements.'],
  '/contact': ['Contact Selco Blade Industries, New Delhi', 'Get directions and contact the Selco team in New Delhi for blade sizes, order enquiries and bulk pricing.'],
  '/quote': ['Request a Custom Blade Quote', 'Send Selco your machine, material, blade dimensions and quantity for custom manufacturing or volume pricing.'],
  '/manufacturing': ['Custom Blade Manufacturing & Quality Checks', 'Follow a made-to-order blade from specification review through joining, sharpening, quality checks and dispatch.'],
  '/blade-finder': ['Industrial Blade Finder', 'Shortlist cutting blades by material and dimensions, compare your options and request a custom size.'],
  '/resources': ['Industrial Blade Selection Guides', 'Practical technical guides for specifying replacement band knives and industrial cutting blades.'],
  ...Object.fromEntries(guides.map(g => [`/resources/${g.slug}`, [g.title, g.description]]))
};

function imageUrl(path) {
  try {
    const url = new URL(path || '/steel-hero.webp', origin);
    if (url.protocol === 'https:') return url.href;
  } catch { /* Use the site image for malformed media URLs. */ }
  return `${origin}/steel-hero.webp`;
}

export function metadata(pathname, data = {}, search = '') {
  const { product, application, category, company } = data;
  const params = new URLSearchParams(search);
  const page = Number(params.get('page'));
  const list = pathname === '/products' || category || application;
  const suffix = list && Number.isSafeInteger(page) && page > 1 ? `?page=${page}` : '';
  const filtered = list && ['mode','application','category','sort','q'].some(k => params.has(k));
  let [name, description] = pages[pathname] || [];
  let path = pathname;
  if (product) {
    name = product.name;
    path = `/products/${product.slug}`;
    const dimensions = (product.specifications || []).filter(s => ['length','width','thickness','diameter'].includes(s.key)).map(s => `${s.name}: ${formatSpecificationValue(s)}`);
    description = [product.shortDescription || product.description, dimensions.join(', '), 'Check sizes and request pricing from Selco.'].filter(Boolean).join(' ');
  } else if (category) {
    name = category.name;
    description = categoryDescription(category);
    path = `/categories/${category.slug}`;
  } else if (application) {
    name = `${application.name} Cutting Blades`;
    description = applicationGuide(application);
    path = `/applications/${application.slug}`;
  }
  const seo = (product || application)?.seo;
  if (seo?.description) description = seo.description;
  const noindex = !name || Boolean(filtered || data.notFound || seo?.noindex);
  const displayName = seo?.title || name;
  const title = displayName ? `${displayName}${suffix ? ` – Page ${page}` : ''}${displayName.includes(brand) ? '' : ` | ${brand}`}` : brand;
  const url = origin + path + suffix;
  const image = imageUrl(primaryImage(product)?.url || application?.imageUrl);
  const article = pathname.startsWith('/resources/');
  const graph = [];
  if (pathname === '/' || pathname === '/contact') {
    graph.push({ '@type': company?.city ? ['Organization','LocalBusiness'] : 'Organization', '@id': `${origin}/#company`, name: brand, url: `${origin}/`, logo: `${origin}/brand.webp`, image,
      telephone: company?.phoneNumbers?.[0], email: company?.email || undefined,
      address: company?.city ? { '@type':'PostalAddress', streetAddress: company.addressLines?.join(', '), addressLocality:company.city, addressRegion:company.state, postalCode:company.postalCode, addressCountry:'IN' } : undefined });
  }
  if (product) {
    graph.push({ '@type':'Product', name, description, url, sku:product.sku, image: primaryImage(product) ? image : undefined,
      category:product.category?.name, additionalProperty:product.specifications?.map(s => ({ '@type':'PropertyValue', name:s.name, value:formatSpecificationValue(s) })),
      offers:canPurchase(product) ? { '@type':'Offer', url, price:product.listedPrice.amount, priceCurrency:product.listedPrice.currency || 'INR', seller:{ '@type':'Organization', name:brand } } : undefined });
  }
  if (article && name) graph.push({ '@type':'Article', headline:name, description, url, image, author:{ '@type':'Organization', name:brand, url:origin } });
  if (pathname !== '/' && !noindex) {
    const crumbs = [['Home','/']];
    if (product || category) crumbs.push(['Products','/products']);
    if (application) crumbs.push(['Applications','/applications']);
    if (article) crumbs.push(['Guides','/resources']);
    crumbs.push([name, path + suffix]);
    graph.push({ '@type':'BreadcrumbList', itemListElement: crumbs.map(([label,href], index) => ({ '@type':'ListItem', position:index+1, name:label, item:origin+href })) });
  }
  return { title, description: description?.slice(0, 180), image, url, noindex, type:article ? 'article' : product ? 'product' : 'website', schema:{ '@context':'https://schema.org', '@graph':graph } };
}

export const serialize = value => JSON.stringify(value).replace(/</g, '\\u003c');
export const escape = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

// Shared by SSR and React navigation; only replace tags we own.
export function headTags(meta) {
  const tags = [['title', {}, meta.title]];
  if (meta.noindex) tags.push(['meta', { name:'robots', content:'noindex,follow' }]);
  else {
    tags.push(['link', { rel:'canonical', href:meta.url }], ['meta', { name:'description', content:meta.description }], ['meta', { name:'twitter:card', content:'summary_large_image' }]);
    for (const key of ['title','description','type','image','url']) tags.push(['meta', { property:`og:${key}`, content:meta[key] }]);
    if (meta.schema['@graph'].length) tags.push(['script', { type:'application/ld+json' }, serialize(meta.schema)]);
  }
  return tags;
}

export function headHtml(meta) {
  return headTags(meta).map(([tag,attrs,value]) => {
    const attributes = Object.entries(attrs).map(([key,v]) => ` ${key}="${escape(v)}"`).join('');
    return `<${tag} data-seo${attributes}>` + (value === undefined ? '' : `${tag === 'script' ? value : escape(value)}</${tag}>`);
  }).join('\n');
}
