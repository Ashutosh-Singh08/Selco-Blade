import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { InlineError } from '../components/AsyncState';
import { ArrowRight } from '../components/Icons';
import { applicationGuide } from '../data/industry';
import { getApplication } from '../lib/api';
import { usePageData } from '../lib/pageData';
import { CatalogueResults } from './Products';
import './catalogue.css';

export default function ApplicationDetail() {
  const { slug } = useParams();
  return <ApplicationLanding key={slug} slug={slug} />;
}

function ApplicationLanding({ slug }) {
  const { application: initialApplication } = usePageData();
  const [application, setApplication] = useState(initialApplication || null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (application) return;
    let cancelled = false;
    setError(null);
    getApplication(slug)
      .then(({ data }) => { if (!cancelled) setApplication(data); })
      .catch((requestError) => { if (!cancelled) setError(requestError); });
    return () => { cancelled = true; };
  }, [slug, application, retry]);

  if (error) {
    const missing = error.status === 404;
    return (
      <section className="section catalogue-section">
        <div className="shell">
          <InlineError
            title={missing ? 'Application not found' : 'We couldn’t load this application'}
            message="Browse other applications or use the blade finder to match a blade to your material."
            onRetry={missing ? undefined : () => setRetry((value) => value + 1)}
          />
          <div className="catalogue-actions">
            <Button to="/applications" variant="outline">All applications</Button>
            <Button to="/blade-finder">Find a blade</Button>
          </div>
        </div>
      </section>
    );
  }

  const name = application?.name || 'Cutting applications';

  return (
    <>
      <section className={`page-hero catalogue-hero application-detail-hero ${application?.imageUrl ? 'has-media' : ''}`}>
        {application?.imageUrl && <div className="application-detail-media" aria-hidden="true"><img src={application.imageUrl} alt="" /><span /></div>}
        <div className="shell application-detail-hero-content">
          <nav className="breadcrumbs light-breadcrumbs" aria-label="Breadcrumb">
            <Link to="/applications">Applications</Link><span>/</span><strong>{name}</strong>
          </nav>
          <h1>{name}</h1>
          <p>{application?.description || application?.shortDescription || 'Compare cutting blades by size, edge type and material before placing your order.'}</p>
          <div className="catalogue-actions">
            <Button to="/blade-finder">Find a blade</Button>
            <Link className="text-link inverse" to="/quote">Request a quote <ArrowRight /></Link>
          </div>
        </div>
      </section>
      <section className="section catalogue-section">
        <div className="shell">
          {application && (
            <div className="application-detail-heading">
              <div>
                <h2>Choosing your blade</h2>
                <p>{applicationGuide(application)}</p>
              </div>
              <Button to={`/products?application=${encodeURIComponent(application.slug)}`} variant="outline">Filter by category</Button>
            </div>
          )}
          <CatalogueResults application={slug} />
        </div>
      </section>
    </>
  );
}
