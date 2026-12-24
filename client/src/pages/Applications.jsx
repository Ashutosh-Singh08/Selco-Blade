import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { ArrowRight } from '../components/Icons';
import { usePageData } from '../lib/pageData';
import { InlineError } from '../components/AsyncState';
import { applicationGuide } from '../data/industry';
import { getApplications } from '../lib/api';
import './catalogue.css';

export default function Applications() {
  const { applications: initialApplications } = usePageData();
  const [items, setItems] = useState(initialApplications || null);
  const applications = items?.filter((item) => item.productCount > 0);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (items) return;
    let cancelled = false;
    setError(false);
    getApplications()
      .then(({ data }) => { if (!cancelled) setItems(data || []); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [items, retry]);

  return (
    <>
      <section className="page-hero applications-hero catalogue-hero">
        <div className="shell">
          <div className="eyebrow light-eyebrow">Cutting applications</div>
          <h1>What are you cutting?</h1>
          <p>Choose your material to compare blades for the job, from splitting leather and EVA sheets to cutting paper and tissue rolls.</p>
          <div className="catalogue-actions">
            <Button to="/blade-finder">Find a blade</Button>
            <Link className="text-link inverse" to="/products">Shop by category <ArrowRight /></Link>
          </div>
        </div>
      </section>
      <section className="section catalogue-section">
        <div className="shell">
          {error && <InlineError title="We couldn’t load the applications" message="Please try again or browse the full product catalogue." onRetry={() => setRetry((value) => value + 1)} />}
          {!applications && !error && (
            <div className="application-loading-grid" aria-label="Loading applications">
              {Array.from({ length: 6 }, (_, index) => <div className="application-card application-card-skeleton" key={index} />)}
            </div>
          )}
          {applications?.length === 0 && (
            <div className="application-empty">
              <strong>No applications to browse right now</strong>
              <p>Explore the full blade range or send us your cutting requirements.</p>
              <Button to="/products" variant="outline">All products</Button>
            </div>
          )}
          {applications?.length > 0 && (
            <div className="application-card-grid">
              {applications.map((item, index) => (
                <Link key={item._id} className="application-card-link" to={`/applications/${item.slug}`}>
                  <div className={`application-card-art ${item.imageUrl ? 'has-image' : 'fallback'}`} aria-hidden="true">
                    {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : <span className={`application-card-fallback application-card-fallback-${(index % 4) + 1}`} />}
                    {item.imageUrl && <span className="application-card-image-shade" />}
                  </div>
                  <div className="application-card-copy">
                    <div><h2>{item.name}</h2><p>{item.shortDescription || applicationGuide(item)}</p></div>
                    <div className="application-card-meta">
                      <span>{item.productCount} product{item.productCount === 1 ? '' : 's'}</span>
                      <strong>View blades <ArrowRight /></strong>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
      <section className="bulk-cta catalogue-quote">
        <div className="shell bulk-inner">
          <div>
            <h2>Need a different size or edge?</h2>
            <p>Tell us what you cut, your machine model and the dimensions of your current blade. Include the quantity you need for a custom quote.</p>
          </div>
          <Button to="/quote" variant="white">Request a quote</Button>
        </div>
      </section>
    </>
  );
}
