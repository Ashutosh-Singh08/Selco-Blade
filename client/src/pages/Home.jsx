import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import ProductCard from '../components/ProductCard';
import { ArrowRight, FactoryIcon, RulerIcon, ShieldIcon } from '../components/Icons';
import { getApplications, getCategories, getHomepageSettings, getProducts } from '../lib/api';
import { InlineError } from '../components/AsyncState';
import Reveal from '../components/Reveal';

const fallbackHero = {
  eyebrow:'INDUSTRIAL CUTTING SOLUTIONS', headline:'Precision blades.', highlightedHeadline:'Built to perform.',
  description:'Bandknife blades and industrial cutting solutions for standard requirements, custom dimensions and production-scale orders.',
  primaryCta:{label:'Explore products',link:'/products'}, secondaryCta:{label:'Request custom blade',link:'/quote'},
  heroVideo:{url:''}, heroPoster:{url:''}, videoEnabled:true, featuredProductLimit:3, applicationLimit:6
};

const capabilityCards = [
  { kicker:'PRODUCT RANGE', value:'Standard + Custom', label:'Blade configurations', Icon:RulerIcon },
  { kicker:'PRODUCTION', value:'Made to Order', label:'Configured to requirement', Icon:FactoryIcon },
  { kicker:'QUALITY', value:'Controlled QC', label:'Checked before release', Icon:ShieldIcon },
  { kicker:'SUPPLY', value:'Bulk Ready', label:'Production-scale orders', Icon:ArrowRight }
];

export default function Home(){
  const [products,setProducts]=useState([]);
  const [categories,setCategories]=useState([]);
  const [applications,setApplications]=useState([]);
  const [hero,setHero]=useState(fallbackHero);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [reducedMotion,setReducedMotion]=useState(false);
  const [activeIndustry,setActiveIndustry]=useState(0);

  useEffect(()=>{
    const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update=()=>setReducedMotion(Boolean(media?.matches));
    update();
    media?.addEventListener?.('change',update);
    return ()=>media?.removeEventListener?.('change',update);
  },[]);

  useEffect(()=>{
    let cancelled=false;
    Promise.allSettled([getHomepageSettings(),getCategories(),getApplications()]).then(([h,c,a])=>{
      if(cancelled)return;
      if(h.status==='fulfilled') setHero({...fallbackHero,...h.value.data,primaryCta:{...fallbackHero.primaryCta,...h.value.data?.primaryCta},secondaryCta:{...fallbackHero.secondaryCta,...h.value.data?.secondaryCta}});
      if(c.status==='fulfilled') setCategories(c.value.data||[]);
      if(a.status==='fulfilled') setApplications(a.value.data||[]);
    });
    return()=>{cancelled=true};
  },[]);

  useEffect(()=>{
    let cancelled=false;
    setLoading(true);
    setError('');
    getProducts({limit:Math.max(hero.featuredProductLimit||3,4),sort:'newest'})
      .then(r=>{if(!cancelled)setProducts(r.data||[])})
      .catch(e=>{if(!cancelled)setError(e.message)})
      .finally(()=>{if(!cancelled)setLoading(false)});
    return()=>{cancelled=true};
  },[hero.featuredProductLimit]);

  const showVideo=hero.videoEnabled && hero.heroVideo?.url && !reducedMotion;
  const visibleApplications=useMemo(()=>applications.slice(0,Math.max(hero.applicationLimit||6,6)),[applications,hero.applicationLimit]);
  const selectedIndustry=visibleApplications[activeIndustry] || visibleApplications[0];

  useEffect(()=>{
    if(activeIndustry >= visibleApplications.length) setActiveIndustry(0);
  },[activeIndustry,visibleApplications.length]);

  return <>
    <section className="home-video-hero">
      <div className="home-hero-media" aria-hidden="true">
        {showVideo ? <video src={hero.heroVideo.url} poster={hero.heroPoster?.url||undefined} autoPlay muted loop playsInline preload="metadata"/> : hero.heroPoster?.url ? <img src={hero.heroPoster.url} alt=""/> : <div className="home-hero-fallback"/>}
      </div>
      <div className="home-hero-shade"/>
      <div className="shell home-hero-inner">
        <div className="home-hero-copy">
          <div className="home-hero-eyebrow"><span/>{hero.eyebrow}</div>
          <h1>{hero.headline}<strong>{hero.highlightedHeadline}</strong></h1>
          <p>{hero.description}</p>
          <div className="home-hero-actions">
            <Button to={hero.primaryCta?.link||'/products'}>{hero.primaryCta?.label||'Explore products'}</Button>
            <Button to={hero.secondaryCta?.link||'/quote'} variant="ghost">{hero.secondaryCta?.label||'Request custom blade'}</Button>
          </div>
        </div>
        <div className="home-hero-proof"><span>STANDARD</span><span>CUSTOM</span><span>BULK</span><span>MADE TO ORDER</span></div>
      </div>
    </section>

    <nav className="home-quick-access" aria-label="Quick access">
      <div className="shell home-quick-access-grid">
        <Link to="/products"><span>01</span><strong>Products</strong><small>Browse blade catalogue</small><ArrowRight/></Link>
        <Link to="/quote"><span>02</span><strong>Get a Quote</strong><small>Send your requirement</small><ArrowRight/></Link>
        <Link to="/applications"><span>03</span><strong>Applications</strong><small>Find by material or use</small><ArrowRight/></Link>
        <Link to="/quote"><span>04</span><strong>Custom Blades</strong><small>Sizes beyond the catalogue</small><ArrowRight/></Link>
      </div>
    </nav>

    <section className="home-featured-products home-featured-products-priority"><div className="shell">
      <Reveal className="home-section-heading home-products-heading">
        <div><span>PRODUCTS</span><h2>Cutting solutions, upfront.</h2></div>
        <div className="home-heading-action"><p>Start with the catalogue, then request a custom specification when a standard configuration does not fit.</p><Button to="/products" variant="outline">View all products</Button></div>
      </Reveal>
      {error?<InlineError title="Storefront API unavailable" message={error}/>:loading?<div className="home-product-loading">Loading catalogue…</div>:products.length?<div className="product-grid home-priority-product-grid">{products.map((p,i)=><Reveal key={p._id} delay={i*55}><ProductCard product={p}/></Reveal>)}</div>:<div className="home-empty-products"><strong>No active products published yet.</strong><p>Add products in the Admin Console and they will appear here.</p></div>}
      <div className="home-mobile-product-cta"><Button to="/products">Browse all products</Button><Button to="/quote" variant="outline">Request quote</Button></div>
    </div></section>

    <section className="home-category-band"><div className="shell home-category-inner"><div><span className="home-mini-label">PRODUCT FAMILIES</span><h2>Built for industrial cutting.</h2></div><div className="home-category-links">{categories.slice(0,5).map(c=><Link key={c._id} to={`/products?category=${c.slug}`}><span>{c.name}</span><small>{c.productCount??0} products</small><ArrowRight/></Link>)}<Link className="home-category-all" to="/products"><span>All products</span><ArrowRight/></Link></div></div></section>

    <section className="home-industries-section">
      <div className="home-industries-media" aria-hidden="true">
        {selectedIndustry?.imageUrl ? <img src={selectedIndustry.imageUrl} alt=""/> : <div className="home-industries-fallback"/>}
        <div className="home-industries-shade"/>
      </div>
      <div className="shell home-industries-inner">
        <Reveal className="home-industries-heading"><span>INDUSTRIES WE SERVE</span><h2>Start with what you cut.</h2><p>Choose an application to explore suitable blade configurations for the material, machine and cutting requirement.</p></Reveal>
        {visibleApplications.length ? <>
          <div className="home-industry-tabs" role="tablist" aria-label="Industries and applications">
            {visibleApplications.map((item,index)=><button key={item._id} type="button" role="tab" aria-selected={index===activeIndustry} className={index===activeIndustry?'active':''} onClick={()=>setActiveIndustry(index)}><span>{String(index+1).padStart(2,'0')}</span><strong>{item.name}</strong></button>)}
          </div>
          <Reveal className="home-industry-detail" key={selectedIndustry?._id || 'industry'}>
            <div><span className="home-mini-label">SELECTED APPLICATION</span><h3>{selectedIndustry?.name}</h3><p>{selectedIndustry?.shortDescription||'Explore cutting products and configurations selected for this application.'}</p></div>
            {selectedIndustry && <Link className="home-industry-link" to={`/applications/${selectedIndustry.slug}`}>Explore application <ArrowRight/></Link>}
          </Reveal>
        </>:<div className="home-industry-detail home-industry-empty"><div><h3>Application catalogue coming soon.</h3><p>Publish applications from the Admin Console to populate this section.</p></div><Link className="home-industry-link" to="/applications">View applications <ArrowRight/></Link></div>}
      </div>
    </section>

    <section className="home-achievements"><div className="shell">
      <Reveal className="home-achievements-heading"><span>CAPABILITY AT A GLANCE</span><h2>What Selco is built to deliver.</h2><p>Clear capabilities without inflated marketing numbers. Verified company milestones can be added here once confirmed by the client.</p></Reveal>
      <div className="home-achievement-grid">{capabilityCards.map(({kicker,value,label,Icon},index)=><Reveal className="home-achievement-card" key={kicker} delay={index*55}><Icon/><span>{kicker}</span><strong>{value}</strong><small>{label}</small></Reveal>)}</div>
    </div></section>

    <section className="home-quality-strip"><div className="shell home-quality-grid">
      <Reveal className="home-quality-copy"><span className="home-mini-label">MANUFACTURING APPROACH</span><h2>Precision before volume.</h2><p>Standard and made-to-order blades move through controlled production and quality checks before they are released for shipment.</p><Link to="/about" className="text-link inverse">How Selco works <ArrowRight/></Link></Reveal>
      <div className="home-quality-points"><Reveal delay={60}><FactoryIcon/><strong>Production controlled</strong><p>Manufacturing stages and quantities are tracked against the order.</p></Reveal><Reveal delay={120}><ShieldIcon/><strong>Quality checked</strong><p>Passed and rejected quantities remain visible through the workflow.</p></Reveal><Reveal delay={180}><RulerIcon/><strong>Configured to requirement</strong><p>Custom dimensions and non-common specifications route through quotation.</p></Reveal></div>
    </div></section>

    <section className="home-final-cta"><div className="shell home-final-cta-inner"><div><span>CUSTOM REQUIREMENT</span><h2>Need a blade outside the catalogue?</h2><p>Send the dimensions, material, machine and quantity. Selco can review the requirement before manufacturing.</p></div><Button to="/quote" variant="white">Request custom blade</Button></div></section>

    <div className="home-mobile-sticky-actions" aria-label="Quick actions">
      <Link to="/products"><strong>Products</strong><span>Browse catalogue</span></Link>
      <Link to="/quote"><strong>Get Quote</strong><span>Send requirement</span></Link>
    </div>
  </>;
}
