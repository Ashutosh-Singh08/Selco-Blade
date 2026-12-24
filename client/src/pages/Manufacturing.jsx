import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageData } from '../lib/pageData';
import { getHomepageSettings } from '../lib/api';
import { ArrowRight } from '../components/Icons';

const steps = [
  ['Specification review', 'We review the machine, material, edge profile and dimensions against your request. For custom work, confirm the quotation and quantity before production.'],
  ['Material and preparation', 'The blade material and dimensions follow the approved specification. For an endless band knife, the strip ends are prepared for joining.'],
  ['Joining and edge finishing', 'An endless blade needs a continuous joint. The cutting edge is finished according to the blade type and the material to be processed.'],
  ['Quality check and dispatch', 'The team checks the finished blades against the order. Accepted quantities are released for packing and dispatch. You can follow shipments in your account.']
];
const examples = [
  ['tissue-paper-band-knives-5m', 'Tissue splitting band knife', 'tissue-paper-cutting-band-knives-5-meter'],
  ['band-knife-blades-splitting-leather', 'Leather splitting loop', 'band-knife-blades-for-splitting-leather'],
  ['15inch-round-paper-cutting-blade', 'Round paper cutting blade', '15inch-round-paper-cutting-blade']
];

export default function Manufacturing() {
  const { hero } = usePageData();
  const [settings, setSettings] = useState(hero);
  const media = settings?.videoEnabled && settings.heroVideo?.url ? settings : null;
  useEffect(() => {
    getHomepageSettings().then(({data}) => setSettings(data)).catch(() => {});
  }, []);
  return <>
    <section className="page-hero"><div className="shell"><div className="eyebrow light-eyebrow">New Delhi, India</div><h1>Custom blade manufacturing</h1><p>From the dimensions on your machine drawing to the finished cutting edge.</p></div></section>
    <section className="shell workshop">
      <div>{steps.map(([title, description],i) => <article key={title}><span>0{i+1}</span><div><h2>{title}</h2><p>{description}</p></div></article>)}</div>
      <figure>{media ? <video controls playsInline preload="none" poster={media.heroPoster?.url} src={media.heroVideo.url} aria-label="Band knife machine application example" /> : <img src="/steel-hero.webp" alt="Continuous steel blade loops"/>}<figcaption>{media ? 'Application example · Band knife splitting machine' : 'Band knife geometry · Illustration'}</figcaption></figure>
    </section>
    {settings?.gallery?.length > 0 && <section className="shell showcase"><div className="showcase-heading"><h2>Inside the workshop</h2></div>
      <div className="guide-index factory-gallery">{settings.gallery.map((photo,index) => <figure key={photo.url + index}><img src={photo.url} alt={photo.caption} loading="lazy" /><figcaption>{photo.caption}</figcaption></figure>)}</div>
    </section>}
    <section className="shell showcase"><div className="showcase-heading"><h2>Blade profiles</h2><Link to="/quote" className="text-link">Send a specification <ArrowRight /></Link></div>
      <div className="guide-index">{examples.map(([file,name,slug]) => <Link key={slug} to={`/products/${slug}`}><img width="250" height="250" src={`/catalog/indiamart/${file}.webp`} loading="lazy" alt={name} /><h3>{name}</h3><ArrowRight /></Link>)}</div>
    </section>
  </>;
}
