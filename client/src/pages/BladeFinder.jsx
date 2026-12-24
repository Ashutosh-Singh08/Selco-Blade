import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { InlineError } from '../components/AsyncState';
import { Button } from '../components/Button';
import { ArrowRight, CloseIcon, RulerIcon, Search } from '../components/Icons';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { getApplications, getProducts } from '../lib/api';
import { formatINR } from '../lib/format';
import { canPurchase, formatSpecificationValue, primaryImage, productCategoryName, productPrice } from '../lib/product';
import './buyer-tools.css';

const shortlistLimit = 3;
const specOrder = ['length', 'width', 'thickness', 'diameter', 'edge_type', 'material', 'shape', 'usage'];

function listedPrice(product) {
  return canPurchase(product) ? formatINR(productPrice(product)) : 'On request';
}

function BladeResult({ product, selected, full, onToggle }) {
  const image = primaryImage(product);
  const specs = specOrder.map(key => product.specifications?.find(spec => spec.key === key)).filter(Boolean).slice(0, 4);
  const path = `/products/${product.slug}`;

  return <article className={`finder-result${selected ? ' is-saved' : ''}`}>
    <div className="finder-photo">
      {image ? <img src={image.url} alt="" loading="lazy" /> : <RulerIcon />}
    </div>
    <div>
      <span className="finder-meta">{productCategoryName(product)}</span>
      <h3><Link to={path}>{product.name}</Link></h3>
      {specs.length ? <dl>{specs.map(spec => (
        <div key={spec.key}><dt>{spec.name}</dt><dd>{formatSpecificationValue(spec)}</dd></div>
      ))}</dl> : <p>{product.shortDescription || 'Ask for the dimensions and edge profile.'}</p>}
      <Link className="buyer-link" to={path}>View product <ArrowRight /></Link>
    </div>
    <div className="finder-pick">
      <div><strong>{listedPrice(product)}</strong>{product.moq && <small>Min. order: {product.moq}</small>}</div>
      <button type="button" aria-label={`Shortlist ${product.name}`} aria-pressed={selected} disabled={full && !selected} onClick={onToggle}>
        {selected ? '✓ Shortlisted' : '+ Shortlist'}
      </button>
    </div>
  </article>;
}

function Comparison({ products, onRemove, quotePath }) {
  const dialog = useRef(null);
  const fields = new Map(products.flatMap(product => (product.specifications || []).map(spec => [spec.key, spec.name])));
  const rows = [
    ['Listed price', listedPrice],
    ['Minimum order', product => product.moq ?? '—'],
    ...Array.from(fields, ([key, name]) => [name, product => formatSpecificationValue(product.specifications?.find(spec => spec.key === key))])
  ];

  return <>
    <button className="finder-compare" type="button" disabled={!products.length} onClick={() => dialog.current.showModal()}>
      Compare ({products.length}/{shortlistLimit})
    </button>
    <dialog ref={dialog} className="finder-dialog" aria-labelledby="comparison-title">
      <div className="finder-heading">
        <h2 id="comparison-title">Your shortlist</h2>
        <button type="button" aria-label="Close comparison" onClick={() => dialog.current.close()}><CloseIcon /></button>
      </div>
      <p>“—” means not listed. Confirm fit, operating limits and edge geometry before ordering.</p>
      <div className="finder-table" tabIndex={0} role="region" aria-label="Shortlisted blade specifications">
        <table>
          <thead><tr>
            <th scope="col">Product</th>
            {products.map(product => <th key={product.slug} scope="col">
              <Link to={`/products/${product.slug}`}>{product.name}</Link>
              <button type="button" aria-label={`Remove ${product.name}`} onClick={() => {
                if (products.length === 1) dialog.current.close();
                onRemove(product);
              }}>Remove</button>
            </th>)}
          </tr></thead>
          <tbody>{rows.map(([name, value], index) => (
            <tr key={index}><th scope="row">{name}</th>{products.map(product => <td key={product.slug}>{value(product)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <Button to={quotePath}>Request a custom quote</Button>
    </dialog>
  </>;
}

function Matches({ application, query, shortlist, toggle, reset, quotePath }) {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const heading = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    getProducts({ application, q: query, sort: 'nameAsc', page, limit: 24 })
      .then(response => {
        if (cancelled) return;
        setProducts(response.data.filter(product => product.slug));
        setPages(response.pagination?.pages || 1);
      })
      .catch(err => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [application, query, page, retry]);

  const full = shortlist.length === shortlistLimit;
  const changePage = next => {
    setPage(next);
    heading.current.scrollIntoView();
  };

  return <section className="finder-results">
    <div ref={heading} className="finder-heading finder-toolbar">
      <h2 aria-live="polite">{loading ? 'Searching…' : error ? 'Results' : `${products.length} ${products.length === 1 ? 'result' : 'results'}${pages > 1 ? ' on page' : ''}`}</h2>
      <Comparison products={shortlist} onRemove={toggle} quotePath={quotePath} />
    </div>
    <p className="finder-hint" role="status">{full ? 'Shortlist full. Remove a blade to add another.' : 'Shortlist up to three blades, even across different searches.'}</p>
    {loading ? <div className="skeleton finder-loading" /> : error ? (
      <InlineError title="Products unavailable" message={error} onRetry={() => setRetry(value => value + 1)} />
    ) : products.length ? products.map(product => (
      <BladeResult key={product.slug} product={product} full={full} selected={shortlist.some(item => item.slug === product.slug)} onToggle={() => toggle(product)} />
    )) : (
      <div className="finder-empty">
        <h3>No blades found</h3>
        <p>Try a broader keyword or send your machine details for a custom quote.</p>
        <button type="button" className="buyer-link" onClick={reset}>Clear filters</button>
        <Link className="buyer-link" to={quotePath}>Request a custom quote <ArrowRight /></Link>
      </div>
    )}
    {!loading && !error && pages > 1 && <div className="pagination">
      <button type="button" disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button type="button" disabled={page === pages} onClick={() => changePage(page + 1)}>Next</button>
    </div>}
  </section>;
}

export default function BladeFinder() {
  const [applications, setApplications] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [application, setApplication] = useState('');
  const [search, setSearch] = useState('');
  const [size, setSize] = useState('');
  const [shortlist, setShortlist] = useState([]);
  const query = useDebouncedValue(search.trim());

  useEffect(() => {
    let cancelled = false;
    setError('');
    getApplications()
      .then(response => {
        if (!cancelled) setApplications((response.data || []).filter(item => item.slug && item.productCount > 0));
      })
      .catch(err => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [retry]);

  const toggle = product => {
    setShortlist(current => {
      if (current.some(item => item.slug === product.slug)) return current.filter(item => item.slug !== product.slug);
      return current.length < shortlistLimit ? [...current, product] : current;
    });
  };
  const reset = () => {
    setApplication('');
    setSearch('');
  };
  const applicationName = applications?.find(item => item.slug === application)?.name;
  const notes = [
    'Blade finder: please review my cutting requirement.',
    applicationName && `Application: ${applicationName}`,
    search.trim() && `Search: ${search.trim()}`,
    size.trim() && `Requested dimensions: ${size.trim()}`,
    shortlist.length > 0 && `Shortlisted for review: ${shortlist.map(product => `${product.name} (${product.sku || product.slug})`).join('; ')}`
  ].filter(Boolean).join('\n');
  const quotePath = `/quote?notes=${encodeURIComponent(notes)}`;

  return <>
    <header className="buyer-hero">
      <div className="shell">
        <div className="eyebrow light-eyebrow">Selection tool</div>
        <h1>Blade finder</h1>
        <p>Filter by application and compare listed specifications. A catalogue match does not confirm machine fit or cutting performance.</p>
      </div>
    </header>
    <div className="shell finder-layout">
      <aside>
        <div className="finder-panel">
          <div className="finder-heading">
            <h2>Filters</h2>
            <button type="button" className="buyer-link" onClick={reset}>Reset</button>
          </div>
          <label htmlFor="finder-search">Keyword</label>
          <div className="finder-search">
            <Search />
            <input id="finder-search" type="search" placeholder="e.g. tissue or EVA" value={search} maxLength={100} onChange={event => setSearch(event.target.value)} />
          </div>
          {error ? <InlineError title="Applications unavailable" message={error} onRetry={() => setRetry(value => value + 1)} /> :
            !applications ? <p role="status">Loading applications…</p> : applications.length > 0 && (
              <fieldset>
                <legend>Application</legend>
                {[{ slug: '', name: 'All applications' }, ...applications].map(item => (
                  <button type="button" key={item.slug} aria-pressed={application === item.slug} onClick={() => setApplication(item.slug)}>{item.name}</button>
                ))}
              </fieldset>
            )}
        </div>
        <div className="finder-panel finder-quote">
          <h2>Need a custom size?</h2>
          <p>Send your dimensions and shortlist for review. Dimensions don’t filter the results.</p>
          <label htmlFor="finder-size">Size with units (optional)</label>
          <input id="finder-size" value={size} maxLength={120} placeholder="e.g. 5000 × 40 × 0.6 mm" onChange={event => setSize(event.target.value)} />
          <Button to={quotePath}>Request a custom quote</Button>
          <Link className="buyer-link" to="/resources">Blade sizing guides <ArrowRight /></Link>
        </div>
      </aside>
      <Matches key={`${application}:${query}`} application={application} query={query} shortlist={shortlist} toggle={toggle} reset={reset} quotePath={quotePath} />
    </div>
  </>;
}
