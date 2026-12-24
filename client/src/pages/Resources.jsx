import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { ArrowRight } from '../components/Icons';
import { guides } from '../data/guides';
import './buyer-tools.css';

const diagrams = {
  band: <>
    <rect x="16" y="24" width="128" height="44" rx="22" />
    <rect x="21" y="29" width="118" height="34" rx="17" />
    <path d="M16 17V5m128 12V5M16 11h128M22 8l-6 3 6 3m116-6 6 3-6 3" stroke="var(--red)" />
  </>,
  round: <>
    <circle cx="80" cy="40" r="35" /><circle cx="80" cy="40" r="31" /><circle cx="80" cy="40" r="10" />
    <path strokeDasharray="5 3" d="M35 40h90M80 0v80" />
    <path stroke="var(--red)" d="M50 70l60-60m-10-2 5 7 7 5M48 60l7 5 5 7" />
  </>,
  foam: <>
    <path d="M13 25l31-18h102l-31 18zM13 25v14h102l31-18V7m-31 18v14M13 54l17-10m104-10 12 2-31 18H13v14h102l31-18V36m-31 18v14" />
    <path d="M2 46h115l38-22" stroke="var(--red)" strokeDasharray="5 3" />
  </>,
  tissue: <>
    <ellipse cx="45" cy="47" rx="19" ry="27" /><ellipse cx="45" cy="47" rx="6" ry="9" />
    <path d="M41 21l68-15c25-5 35 48 8 53L48 74m10-57c26-4 33 49 7 53m33-62c26-4 33 49 7 53" />
    <path d="M78 12c26-4 33 49 7 53" stroke="var(--red)" />
  </>,
  leather: <>
    <path d="M10 32h65q18 0 35-12l34-17 6 11-34 17q-18 12-41 12H10zM10 48h65q23 0 41 12l30 10-3 8-35-11q-16-9-33-9H10z" />
    <path d="M92 46l57-11v22z" stroke="var(--red)" />
  </>,
  cost: <>
    <path d="M12 7v62h134M30 68V42h18v26m18 0V28h18v40m18 0V15h18v53" />
    <path d="M20 22l55 18 63 10m-6-6 6 6-8 4" stroke="var(--red)" />
  </>
};

function GuideDiagram({ guide }) {
  return <svg viewBox="0 0 160 80" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    {diagrams[guide.diagram]}
  </svg>;
}

function GuideIndex() {
  return <>
    <header className="buyer-hero">
      <div className="shell">
        <div className="eyebrow light-eyebrow">Buyer resources</div>
        <h1>Industrial blade guides</h1>
        <p>Check a replacement size, describe the cut or compare trial results. Start with the question on your purchase order.</p>
      </div>
    </header>
    <section className="shell guide-library" aria-label="Technical guides">
      {guides.map((guide, index) => (
        <Link to={`/resources/${guide.slug}`} className="guide-card" key={guide.slug}>
          <div className="guide-drawing"><span>FIG. {String(index + 1).padStart(2, '0')}</span><GuideDiagram guide={guide} /></div>
          <div className="guide-card-body">
            <span className="eyebrow">{guide.topic}</span>
            <h2>{guide.title}</h2>
            <p>{guide.description}</p>
            <span className="buyer-link">Read guide <ArrowRight /></span>
          </div>
        </Link>
      ))}
    </section>
    <div className="shell buyer-callout">
      <h2>Have your blade specifications ready?</h2>
      <Button to="/blade-finder">Open blade finder</Button>
    </div>
  </>;
}

function GuideArticle({ guide }) {
  return <article>
    <header className="buyer-hero guide-hero">
      <div className="shell">
        <Link to="/resources" className="eyebrow light-eyebrow">← All guides</Link>
        <h1>{guide.title}</h1>
        <p>{guide.description}</p>
      </div>
    </header>
    <div className="shell guide-layout">
      <div className="guide-copy">
        {guide.sections.map(section => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <p>{section.text}</p>
            {section.points && <ul>{section.points.map(point => <li key={point}>{point}</li>)}</ul>}
          </section>
        ))}
        <div className="guide-example"><strong>In practice</strong><p>{guide.example}</p></div>
      </div>
      <aside className="guide-aside">
        <div className="guide-drawing"><GuideDiagram guide={guide} /></div>
        <div className="guide-actions">
          <h2>Related products</h2>
          <Link className="buyer-link" to={`/products/${guide.product.slug}`}>{guide.product.name} <ArrowRight /></Link>
          <Link className="buyer-link" to={guide.catalogue.to}>{guide.catalogue.label} <ArrowRight /></Link>
          <Button to="/blade-finder">Find a blade</Button>
          <Button to="/quote" variant="outline">Request a quote</Button>
        </div>
      </aside>
    </div>
    <nav className="shell guide-more" aria-label="Other technical guides">
      <h2>More buyer guides</h2>
      {guides.filter(item => item.slug !== guide.slug).map(item => (
        <Link className="buyer-link" key={item.slug} to={`/resources/${item.slug}`}>{item.title} <ArrowRight /></Link>
      ))}
    </nav>
  </article>;
}

export default function Resources() {
  const { slug } = useParams();
  if (!slug) return <GuideIndex />;
  const guide = guides.find(item => item.slug === slug);
  if (guide) return <GuideArticle guide={guide} />;
  return <section className="buyer-hero">
    <div className="shell">
      <div className="eyebrow light-eyebrow">404</div>
      <h1>Guide not found</h1>
      <Button to="/resources" variant="white">All buyer guides</Button>
    </div>
  </section>;
}
