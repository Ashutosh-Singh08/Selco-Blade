import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import ProductCard from '../components/ProductCard';
import Reveal from '../components/Reveal';
import { InlineError, LoadingGrid } from '../components/AsyncState';
import { getApplication, getProducts } from '../lib/api';

export default function ApplicationDetail() {
  const { slug } = useParams();
  const [application, setApplication] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError('');
    Promise.all([getApplication(slug), getProducts({ application: slug, limit: 24, sort: 'nameAsc' })])
      .then(([appResponse, productResponse]) => {
        if (cancelled) return;
        setApplication(appResponse.data);
        setProducts(productResponse.data || []);
      })
      .catch((requestError) => { if (!cancelled) setError(requestError.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [slug]);

  if (loading) return <><section className="page-hero application-detail-hero"><div className="shell"><div className="eyebrow light-eyebrow">Application</div><h1>Loading application…</h1></div></section><section className="section"><div className="shell"><LoadingGrid count={6}/></div></section></>;
  if (error || !application) return <section className="section"><div className="shell"><InlineError title="Application could not be loaded" message={error || 'Application not found.'}/><div style={{marginTop:18}}><Button to="/applications" variant="outline">Back to applications</Button></div></div></section>;

  return <>
    <section className={`page-hero application-detail-hero ${application.imageUrl ? 'has-media' : ''}`}>
      {application.imageUrl && <div className="application-detail-media" aria-hidden="true"><img src={application.imageUrl} alt=""/><span/></div>}
      <div className="shell application-detail-hero-content"><div className="breadcrumbs light-breadcrumbs"><Link to="/applications">Applications</Link><span>/</span><strong>{application.name}</strong></div><div className="eyebrow light-eyebrow">Application</div><h1>{application.name}</h1><p>{application.description || application.shortDescription || 'Products linked to this cutting application.'}</p></div>
    </section>
    <section className="section"><div className="shell"><div className="application-detail-heading"><div><span className="eyebrow">Recommended catalogue</span><h2>Products for {application.name}</h2><p>Products can belong to multiple application groups, so the same blade may appear in other relevant industries as well.</p></div><Button to={`/products?application=${application.slug}`} variant="outline">Open filtered catalogue</Button></div>
      {products.length ? <div className="product-grid catalogue-grid">{products.map((product,index)=><Reveal key={product._id} delay={(index%6)*50}><ProductCard product={product}/></Reveal>)}</div> : <div className="application-empty"><strong>No active products linked yet.</strong><p>Selco staff can assign this application to products from Admin → Catalogue.</p><Button to="/quote">Request a custom quote</Button></div>}
    </div></section>
  </>;
}
