import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts } from '../lib/api';
import { useCompanyProfile } from '../components/Enquiry';
import { primaryImage, formatSpecificationValue } from '../lib/product';
import { usePageData } from '../lib/pageData';
import { track } from '../components/Analytics';

export default function Catalogue() {
  const initial = usePageData();
  const company = useCompanyProfile(initial.company);
  const [products, setProducts] = useState(initial.catalogue || null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    async function load() {
      const items = [];
      for (let page = 1; live; page++) {
        const result = await getProducts({page, limit:100, sort:'nameAsc'});
        items.push(...result.data);
        if (page >= (result.pagination?.pages || 1)) break;
      }
      if (live) setProducts(items);
    }
    load().catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);
  return <section className="print-catalogue shell">
    <div className="showcase-heading"><div><div className="selco-label">Selco Blade Industries</div><h1>Industrial blade catalogue</h1></div>
      <button className="btn btn-primary" disabled={!products?.length} onClick={() => { track('catalogue_print'); window.print(); }}>Print / Save as PDF</button></div>
    <p>www.selcoblade.com · New Delhi, India · {company?.phoneNumbers?.join(' / ')} {company?.email}</p>
    <p>Confirm dimensions and availability before ordering. <Link to="/quote">Request custom blades →</Link></p>
    {failed ? <p role="alert">Catalogue unavailable. Please reload or contact Selco.</p> : !products ? <p role="status">Preparing catalogue…</p> : !products.length && <p>No products to display.</p>}
    {products?.map(p => <article key={p.slug}>
      {primaryImage(p) && <img width="120" height="120" src={primaryImage(p).url} alt={p.name}/>}
      <div><small>{p.category?.name} · {p.sku}</small><h2><Link to={`/products/${p.slug}`}>{p.name}</Link></h2><p>{p.shortDescription || p.description}</p>
      <p>{p.specifications?.map(s => `${s.name}: ${formatSpecificationValue(s)}`).join(' · ')}</p></div>
    </article>)}
  </section>;
}
