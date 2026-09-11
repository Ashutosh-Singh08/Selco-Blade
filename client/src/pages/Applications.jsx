import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import SectionHeading from '../components/SectionHeading';
import { ArrowRight } from '../components/Icons';
import Reveal from '../components/Reveal';
import { getApplications } from '../lib/api';
import { InlineError } from '../components/AsyncState';

export default function Applications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getApplications()
      .then((response) => { if (!cancelled) setApplications(response.data || []); })
      .catch((requestError) => { if (!cancelled) setError(requestError.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  return (
    <>
      <section className="page-hero applications-hero">
        <div className="shell">
          <div className="eyebrow light-eyebrow">Applications</div>
          <h1>The material comes first.</h1>
          <p>Choose an application to see products linked to that cutting environment. A single Selco product can serve several applications.</p>
        </div>
      </section>
      <section className="section">
        <div className="shell">
          <SectionHeading eyebrow="Application groups" title="Find blades by the work they need to do." copy="These groups are managed from the Selco Admin Console and connect directly to the live product catalogue." />
          {loading && <div className="application-loading-grid">{Array.from({length:6}).map((_,i)=><div className="application-card application-card-skeleton" key={i}/>)}</div>}
          {!loading && error && <InlineError title="Applications unavailable" message={error} />}
          {!loading && !error && (
            <div className="application-card-grid">
              {applications.map((item, idx) => (
                <Reveal as="div" key={item._id} delay={(idx % 6) * 55}>
                  <Link className="application-card-link" to={`/applications/${item.slug}`}>
                    <div className="application-card-number">{String(idx + 1).padStart(2,'0')}</div>
                    <div className={`application-card-art ${item.imageUrl ? 'has-image' : 'fallback'}`} aria-hidden="true">
                      {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : <span className={`application-card-fallback application-card-fallback-${(idx % 4) + 1}`} />}
                      {item.imageUrl && <span className="application-card-image-shade" />}
                    </div>
                    <div className="application-card-copy">
                      <div><h2>{item.name}</h2><p>{item.shortDescription || 'Explore products configured for this application.'}</p></div>
                      <div className="application-card-meta"><span>{item.productCount ?? 0} product{item.productCount === 1 ? '' : 's'}</span><strong>Explore <ArrowRight /></strong></div>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
      <section className="bulk-cta">
        <div className="shell bulk-inner"><div><div className="eyebrow light-eyebrow">Not sure where your requirement fits?</div><h2>Describe the cut.</h2><p>Send the material, machine and dimensions. Selco can review the requirement through the custom quote workflow.</p></div><Button to="/quote" variant="white">Request a quote</Button></div>
      </section>
    </>
  );
}
