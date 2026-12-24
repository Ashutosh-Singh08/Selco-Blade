import test from 'node:test';
import assert from 'node:assert/strict';
import { headHtml, metadata, origin, pages, serialize } from '../src/lib/seo.js';
import { loadPage, sitemap } from '../src/lib/publicPages.js';
import { publicListing } from '../src/lib/catalogue.js';

const product = { slug:'foam-knife', name:'Foam Knife', sellingMode:'BOTH', listedPrice:{ amount:1250 }, category:{ slug:'band-knives' }, applications:[{ slug:'foam' }], images:[{url:'/foam.webp'}] };
const demo = { slug:'circular-blade', description:'sdfasf' };
const group = slug => ({ slug, name:slug, productCount:1 });
const read = async path => {
  if (path === '/products/foam-knife') return { data:product };
  if (path === '/categories') return { data:[group('band-knives')] };
  if (path === '/applications') return { data:[group('foam'), group('unused')] };
  const page = Number(new URL(path,origin).searchParams.get('page'));
  return { data:page === 2 ? [{ slug:'tissue' },{ slug:'excluded', seo:{ noindex:true } }] : [product,demo], pagination:{ page, pages:2, total:4, limit:2 } };
};

test('all public pages have distinct titles, descriptions and canonical www URLs', () => {
  const titles = new Set();
  for (const path of Object.keys(pages)) {
    const meta = metadata(path);
    assert.equal(meta.url, origin + path);
    assert.ok(meta.description && !meta.noindex);
    titles.add(meta.title);
  }
  assert.equal(titles.size, Object.keys(pages).length);
});
test('real product schema, absolute media and no made-up stock or quote prices', () => {
  const meta = metadata('/products/id',{product});
  const [item,crumbs] = meta.schema['@graph'];
  assert.equal(item.offers.price,1250);
  assert.equal(item.offers.availability,undefined);
  assert.equal(item.image,origin+'/foam.webp');
  assert.equal(crumbs.itemListElement.at(-1).item,origin+'/products/foam-knife');
  assert.equal(metadata('/products/id',{product:{...product,sellingMode:'CUSTOM'}}).schema['@graph'][0].offers,undefined);
});
test('head and page data serialization tolerate markup in catalogue fields', () => {
  const value = '</script><tag data-x="A&B">';
  const html = headHtml(metadata('/products/id',{ product:{...product,name:value,shortDescription:value} }));
  assert.ok(!html.includes('<tag'));
  assert.equal(JSON.parse(serialize(value)),value);
  assert.ok(!serialize(value).includes('<'));
});
test('noindex is scoped to non-public, filtered, absent and excluded pages', () => {
  for (const p of ['/account','/login','/checkout','/admin','/cart','/missing']) assert.ok(metadata(p).noindex);
  assert.ok(metadata('/products',{},'?q=foam').noindex);
  assert.equal(metadata('/products',{},'?page=2').url,origin+'/products?page=2');
  assert.ok(metadata('/products/item',{product:{ ...product,seo:{ noindex:true } }}).noindex);
  assert.match(metadata('/products/item',{product:{ ...product,seo:{ title:'Custom title' } }}).title,/Custom title/);
});
test('sitemap reads all pages, excludes demo, empty groups, noindex and private pages',async () => {
  const xml = await sitemap(read);
  assert.match(xml,/products\/foam-knife/);
  assert.match(xml,/products\/tissue/);
  assert.match(xml,/applications\/foam/);
  assert.match(xml,/categories\/band-knives/);
  assert.doesNotMatch(xml,/\/unused|\/cart|\/admin|\/excluded|circular-blade/);
  await assert.rejects(sitemap(async () => { throw new Error('unavailable'); }));
});
test('catalogue filters, application data and missing pages use the public API',async () => {
  assert.equal((await loadPage('/products/foam-knife','',read)).product.name,product.name);
  assert.equal((await loadPage('/applications/foam','',read)).application.slug,'foam');
  assert.equal((await loadPage('/products','?page=9',read)).notFound,true);
  assert.equal((await loadPage('/categories/unknown','',read)).notFound,true);
  const paths = [];
  await loadPage('/products','?q=cutting&mode=BOTH&status=ALL',p=>{ paths.push(p);return read(p); });
  const listing = paths.find(p=>p.startsWith('/products?'));
  assert.match(listing,/q=cutting/);
  assert.match(listing,/sellingMode=BOTH/);
  assert.doesNotMatch(listing,/status/);
  assert.equal(publicListing({data:[product,demo],pagination:{limit:12,total:2}}).pagination.total,1);
});
