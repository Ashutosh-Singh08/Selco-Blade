import { useEffect, useState } from 'react';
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

export default function Home(){
  const [products,setProducts]=useState([]); const [categories,setCategories]=useState([]); const [applications,setApplications]=useState([]);
  const [hero,setHero]=useState(fallbackHero); const [loading,setLoading]=useState(true); const [error,setError]=useState(''); const [reducedMotion,setReducedMotion]=useState(false);

  useEffect(()=>{
    const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const update=()=>setReducedMotion(Boolean(media?.matches)); update(); media?.addEventListener?.('change',update);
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
    let cancelled=false; setLoading(true); setError('');
    getProducts({limit:hero.featuredProductLimit||3,sort:'newest'}).then(r=>{if(!cancelled)setProducts(r.data||[])}).catch(e=>{if(!cancelled)setError(e.message)}).finally(()=>{if(!cancelled)setLoading(false)});
    return()=>{cancelled=true};
  },[hero.featuredProductLimit]);

  const showVideo=hero.videoEnabled && hero.heroVideo?.url && !reducedMotion;
  const visibleApplications=applications.slice(0,hero.applicationLimit||6);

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
          <div className="home-hero-actions"><Button to={hero.primaryCta?.link||'/products'}>{hero.primaryCta?.label||'Explore products'}</Button><Button to={hero.secondaryCta?.link||'/quote'} variant="ghost">{hero.secondaryCta?.label||'Request custom blade'}</Button></div>
        </div>
        <div className="home-hero-proof"><span>STANDARD</span><span>CUSTOM</span><span>BULK</span><span>MADE TO ORDER</span></div>
      </div>
    </section>

    <section className="home-category-band"><div className="shell home-category-inner"><div><span className="home-mini-label">PRODUCT FAMILIES</span><h2>Built for industrial cutting.</h2></div><div className="home-category-links">{categories.slice(0,5).map(c=><Link key={c._id} to={`/products?category=${c.slug}`}><span>{c.name}</span><small>{c.productCount??0} products</small><ArrowRight/></Link>)}<Link className="home-category-all" to="/products"><span>All products</span><ArrowRight/></Link></div></div></section>

    <section className="home-applications-clean"><div className="shell">
      <Reveal className="home-section-heading"><div><span>APPLICATIONS</span><h2>Start with the material you cut.</h2></div><p>Explore blades by application, then narrow the right configuration for the machine, material and cut.</p></Reveal>
      <div className="home-application-grid">{visibleApplications.map((item,index)=><Reveal as={Link} to={`/applications/${item.slug}`} className="home-application-card" key={item._id} delay={index*50}>
        <div className="home-application-media">{item.imageUrl?<img src={item.imageUrl} alt=""/>:<div className={`home-application-fallback fallback-${(index%4)+1}`}/>}<div className="home-application-overlay"/></div>
        <div className="home-application-copy"><span>{String(index+1).padStart(2,'0')}</span><div><h3>{item.name}</h3><p>{item.shortDescription||'Explore suitable cutting products and configurations.'}</p></div><ArrowRight/></div>
      </Reveal>)}</div>
      <div className="home-centered-link"><Button to="/applications" variant="outline">Explore all applications</Button></div>
    </div></section>

    <section className="home-featured-products"><div className="shell">
      <div className="home-section-heading"><div><span>SELECTED PRODUCTS</span><h2>Core cutting solutions.</h2></div><Button to="/products" variant="outline">Full catalogue</Button></div>
      {error?<InlineError title="Storefront API unavailable" message={error}/>:loading?<div className="home-product-loading">Loading catalogue…</div>:products.length?<div className="product-grid">{products.map((p,i)=><Reveal key={p._id} delay={i*70}><ProductCard product={p}/></Reveal>)}</div>:<div className="home-empty-products"><strong>No active products published yet.</strong><p>Add products in the Admin Console and they will appear here.</p></div>}
    </div></section>

    <section className="home-quality-strip"><div className="shell home-quality-grid">
      <Reveal className="home-quality-copy"><span className="home-mini-label">MANUFACTURING APPROACH</span><h2>Precision before volume.</h2><p>Standard and made-to-order blades move through controlled production and quality checks before they are released for shipment.</p><Link to="/about" className="text-link inverse">How Selco works <ArrowRight/></Link></Reveal>
      <div className="home-quality-points"><Reveal delay={60}><FactoryIcon/><strong>Production controlled</strong><p>Manufacturing stages and quantities are tracked against the order.</p></Reveal><Reveal delay={120}><ShieldIcon/><strong>Quality checked</strong><p>Passed and rejected quantities remain visible through the workflow.</p></Reveal><Reveal delay={180}><RulerIcon/><strong>Configured to requirement</strong><p>Custom dimensions and non-common specifications route through quotation.</p></Reveal></div>
    </div></section>

    <section className="home-final-cta"><div className="shell home-final-cta-inner"><div><span>CUSTOM REQUIREMENT</span><h2>Need a blade outside the catalogue?</h2><p>Send the dimensions, material, machine and quantity. Selco can review the requirement before manufacturing.</p></div><Button to="/quote" variant="white">Request custom blade</Button></div></section>
  </>;
}
