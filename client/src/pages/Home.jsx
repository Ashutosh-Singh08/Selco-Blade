import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { ArrowRight, FactoryIcon, RulerIcon, ShieldIcon, TruckIcon } from '../components/Icons';
import { getApplications, getCategories, getHomepageSettings, getProducts } from '../lib/api';
import { usePageData } from '../lib/pageData';
import { heroContent } from '../lib/homepage';
import { guides } from '../data/guides';

const features = [
  [FactoryIcon, 'Made in New Delhi', 'Industrial blade manufacturing', '/about'],
  [RulerIcon, 'Custom dimensions', 'Made to your specification', '/quote'],
  [ShieldIcon, 'Quality checked', 'Inspected before dispatch', '/manufacturing'],
  [TruckIcon, 'Bulk supply', 'For production orders', '/contact']
];
const faq = [
  ['What do I need to order a replacement band knife?', 'Send the full loop length, width and thickness in millimetres, along with the edge type, machine model, material you cut and quantity. Check these against your machine manual.'],
  ['Can I request a blade that isn’t in the catalogue?', 'Yes. Select Custom configuration on the quote form and share your machine and application details. Our team will review feasibility, pricing and the expected lead time.'],
  ['How do I confirm payment and delivery?', 'After you place an order, Selco contacts you to confirm the details and arrange payment. Sign in to your account to follow production and shipment updates.']
];

export default function Home() {
  const initial = usePageData();
  const [products, setProducts] = useState(initial.listing?.data);
  const [hero, setHero] = useState(initial.hero || {});
  const [categories, setCategories] = useState(initial.categories || []);
  const [industries, setIndustries] = useState(initial.applications || []);
  const limit = hero.featuredProductLimit || 3;
  useEffect(() => {
    let live = true;
    const load = (get, set) => get().then(r => { if (live) set(r.data); }).catch(() => {});
    load(getHomepageSettings, setHero);
    load(getCategories, setCategories);
    load(getApplications, setIndustries);
    return () => { live = false; };
  }, []);
  useEffect(() => {
    let live = true;
    getProducts({ limit, sort:'newest' }).then(r => { if (live) setProducts(r.data); })
      .catch(() => { if (live && !initial.listing) setProducts([]); });
    return () => { live = false; };
  }, [limit]);

  const copy = heroContent(hero);
  return <>
    <section className="precision">
      <img className="precision-art" src={copy.art} srcSet={copy.art === '/steel-hero.webp' ? '/steel-mobile.webp 840w, /steel-hero.webp 1800w' : undefined} sizes="(max-width:680px) 100vw, 64vw" alt="" fetchPriority="high" />
      <div className="shell precision-inner">
        <div className="precision-copy">
          <div className="selco-label">{copy.eyebrow}</div>
          <h1>{copy.headline} <strong>{copy.highlightedHeadline}</strong></h1>
          <p>{copy.description}</p>
          <div className="precision-actions">
            <Link to={hero.primaryCta?.link || '/products'}>{hero.primaryCta?.label || 'Explore products'}<ArrowRight /></Link>
            <Link to={hero.secondaryCta?.link || '/quote'}>{hero.secondaryCta?.label || 'Request custom blade'}</Link>
          </div>
        </div>
        <Link to="/blade-finder" className="precision-finder"><RulerIcon /> Find your blade <ArrowRight /></Link>
      </div>
    </section>
    <div className="benefit-strip"><div className="shell">{features.map(([Icon,title,sub,path]) => <Link key={title} to={path}><Icon /><span><strong>{title}</strong>{sub}</span></Link>)}</div></div>
    <section className="shell showcase">
      <div className="showcase-heading"><div><div className="selco-label">Product catalogue</div><h2>Featured blades</h2></div><Link to="/products" className="text-link">View all products <ArrowRight /></Link></div>
      {products?.length ? <div className="product-grid">{products.slice(0,limit).map(product => <ProductCard key={product._id} product={product} />)}</div> : <p role="status">{products ? 'For current availability, contact our sales team.' : 'Loading products…'}</p>}
      <div className="family-links">{categories.filter(c => c.productCount).map(c => <Link key={c.slug} to={`/categories/${c.slug}`}>{c.name}<ArrowRight /></Link>)}</div>
    </section>
    <section className="industry-band"><div className="shell">
      <div><div className="selco-label">Applications</div><h2>What do you cut?</h2><p>Start with your material. Compare blade sizes and edge types for your machine.</p><Link className="text-link" to="/blade-finder">Use the blade finder <ArrowRight /></Link></div>
      <div className="industry-links">{industries.slice(0,hero.applicationLimit || 6).map(i => <Link key={i.slug} to={`/applications/${i.slug}`}>{i.name}<ArrowRight /></Link>)}<Link to="/applications">All applications <ArrowRight /></Link></div>
    </div></section>
    <section className="shell showcase"><div className="showcase-heading"><div><div className="selco-label">Technical guides</div><h2>Choosing a replacement</h2></div><Link to="/resources" className="text-link">All guides <ArrowRight /></Link></div>
      <div className="guide-index">{guides.slice(0,3).map(g => <Link key={g.slug} to={`/resources/${g.slug}`}><small>{g.topic}</small><h3>{g.title}</h3><ArrowRight /></Link>)}</div>
    </section>
    {hero.testimonial?.quote && hero.testimonial?.attribution && <figure className="customer-story shell"><blockquote>“{hero.testimonial.quote}”</blockquote><figcaption>{hero.testimonial.attribution}</figcaption></figure>}
    <section className="shell blade-faq"><h2>Ordering blades</h2><div>{faq.map(([q,a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    <section className="home-final-cta"><div className="shell home-final-cta-inner"><div><span>CUSTOM REQUIREMENTS</span><h2>Need a different size?</h2><p>Send the blade dimensions, application and quantity for a quotation.</p></div><Link to="/quote" className="btn btn-white">Request a quote <ArrowRight /></Link></div></section>
  </>;
}
