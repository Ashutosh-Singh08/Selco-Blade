import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { Button } from '../components/Button';
import { InlineError, LoadingGrid } from '../components/AsyncState';
import { ArrowRight, Search } from '../components/Icons';
import { usePageData } from '../lib/pageData';
import { categoryDescription } from '../data/industry';
import { getApplications, getCategories, getProducts } from '../lib/api';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import './catalogue.css';

const modeOptions = [
  ['', 'All options'],
  ['STANDARD', 'Buy only'],
  ['BOTH', 'Buy or quote'],
  ['CUSTOM', 'Custom quote']
];

const sortOptions = [
  ['', 'Newest first'],
  ['nameAsc', 'Name A–Z'],
  ['priceAsc', 'Price: low to high'],
  ['priceDesc', 'Price: high to low']
];

function filterParams(params, key, value) {
  const next = new URLSearchParams(params);
  next.delete('page');
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

function categoryPath(slug) {
  return slug ? `/categories/${encodeURIComponent(slug)}` : '/products';
}

// Both the catalogue and individual application pages use the same paged product list.
export function CatalogueResults({ category, application, mode, sort, query = '', resetTo }) {
  const [params] = useSearchParams();
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const debouncedQuery = useDebouncedValue(query, 300);
  const { listing } = usePageData();
  const [result, setResult] = useState(listing || null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const resultsRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setResult(listing || null);
    setError(null);
    if (listing || query !== debouncedQuery) return;

    getProducts({ page, limit: 12, category, application, sellingMode: mode, sort, q: debouncedQuery.trim() })
      .then((response) => { if (!cancelled) setResult(response); })
      .catch((requestError) => { if (!cancelled) setError(requestError); });
    return () => { cancelled = true; };
  }, [listing, page, category, application, mode, sort, query, debouncedQuery, retry]);

  const products = result?.data || [];
  const { total = products.length, pages = 1 } = result?.pagination || {};
  const outOfRange = page > 1 && page > pages;
  const pageLink = (number) => ({ search: filterParams(params, 'page', number > 1 ? number : '').toString() });
  const focusResults = (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView?.({ block: 'start' });
  };

  return (
    <section className="catalogue-results" ref={resultsRef} tabIndex={-1} aria-label="Products">
      <div className="catalogue-summary" role="status">
        {result && !outOfRange && <strong>{total} product{total === 1 ? '' : 's'}{query && ` for “${query}”`}</strong>}
        {!result && !error && <strong>Finding products…</strong>}
        {resetTo && <Link to={resetTo}>Clear filters</Link>}
      </div>
      {!result && !error && <LoadingGrid count={6} />}
      {error && (error.status === 404 ? (
        <div className="application-empty">
          <strong>This selection is no longer available.</strong>
          <p>Choose a different category or application to see more products.</p>
          <Button to="/products" variant="outline">All products</Button>
        </div>
      ) : (
        <InlineError title="We couldn’t load the products" message="Please try again or contact Selco for help choosing a blade." onRetry={() => setRetry((value) => value + 1)} />
      ))}
      {products.length > 0 && (
        <div className="product-grid catalogue-grid">
          {products.map((product) => <ProductCard key={product._id} product={product} />)}
        </div>
      )}
      {result && !products.length && (
        <div className="application-empty">
          <strong>{outOfRange ? 'This page is no longer available.' : 'No matching products'}</strong>
          {outOfRange ? (
            <p><Link to={pageLink(1)}>Return to the first page</Link></p>
          ) : (
            <p>Try <Link to="/products">all products</Link> or <Link to="/quote">request a custom quote</Link> with your material and blade dimensions.</p>
          )}
        </div>
      )}
      {pages > 1 && !outOfRange && (
        <nav className="pagination" aria-label="Product pages">
          {page > 1 && <Link to={pageLink(page - 1)} rel="prev" onClick={focusResults}>Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link to={pageLink(page + 1)} rel="next" onClick={focusResults}>Next</Link>}
        </nav>
      )}
    </section>
  );
}

export default function Products() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const { categories: initialCategories, applications: initialApplications } = usePageData();
  const [categories, setCategories] = useState(initialCategories || null);
  const [applicationItems, setApplicationItems] = useState(initialApplications || null);
  const applications = applicationItems?.filter((item) => item.productCount > 0) || [];
  const [categoryError, setCategoryError] = useState(false);
  const [retry, setRetry] = useState(0);

  // Read filters directly from the URL so opening a link or going back never resets its page.
  const category = slug || (params.get('category') === 'ALL' ? '' : params.get('category'));
  const application = params.get('application') === 'ALL' ? '' : params.get('application') || '';
  const query = params.get('q') || '';
  const mode = modeOptions.find(([key]) => key === params.get('mode'))?.[0] || '';
  const sort = sortOptions.find(([key]) => key === params.get('sort'))?.[0] || '';
  const activeCategory = categories?.find((item) => item.slug === category || item._id === category);
  const activeApplication = applications.find((item) => item.slug === application || item._id === application);
  const hasFilters = query || application || mode || sort;

  useEffect(() => {
    if (categories) return;
    let cancelled = false;
    setCategoryError(false);
    getCategories()
      .then(({ data }) => { if (!cancelled) setCategories(data || []); })
      .catch(() => { if (!cancelled) setCategoryError(true); });
    return () => { cancelled = true; };
  }, [categories, retry]);

  useEffect(() => {
    if (applicationItems) return;
    let cancelled = false;
    getApplications()
      .then(({ data }) => { if (!cancelled) setApplicationItems(data || []); })
      .catch(() => { if (!cancelled) setApplicationItems([]); });
    return () => { cancelled = true; };
  }, [applicationItems]);

  const updateFilter = (key, value) => {
    const next = filterParams(params, key, value);
    if (slug) next.delete('category');
    setParams(next, { replace: key === 'q' });
  };
  const categoryLink = (value) => ({
    pathname: categoryPath(value),
    search: filterParams(params, 'category', '').toString()
  });
  const missingCategory = category && categories && !activeCategory;

  return (
    <>
      <section className="page-hero page-hero-catalogue catalogue-hero">
        <div className="shell">
          {category ? (
            <nav className="breadcrumbs light-breadcrumbs" aria-label="Breadcrumb">
              <Link to="/products">Product catalogue</Link><span>/</span><strong>{activeCategory?.name || 'Category'}</strong>
            </nav>
          ) : <div className="eyebrow light-eyebrow">Product catalogue</div>}
          <h1>{activeCategory?.name || (missingCategory ? 'Category not found' : 'Industrial blades & cutters')}</h1>
          <p>{activeCategory ? categoryDescription(activeCategory) : missingCategory
            ? 'Choose another product category below or tell us what you need to cut.'
            : 'Compare band knives, paper cutting blades and circular cutters by material and machine. Check dimensions, prices and minimum order quantities before you buy.'}</p>
          <div className="catalogue-actions">
            <Button to="/blade-finder">Find a blade</Button>
            <Link className="text-link inverse" to="/quote">Request a quote <ArrowRight /></Link>
            <Link className="text-link inverse" to="/catalogue">Print / save catalogue <ArrowRight /></Link>
          </div>
        </div>
      </section>

      <section className="section catalogue-section">
        <div className="shell">
          <div className="catalogue-nav-heading">
            <h2>Browse by category</h2>
            <Link to={activeApplication ? `/applications/${activeApplication.slug}` : '/applications'}>
              {activeApplication ? `Explore ${activeApplication.name}` : 'Browse by application'} <ArrowRight />
            </Link>
          </div>
          {categoryError && <InlineError title="Categories couldn’t be loaded" message="Please try again to browse by blade type." onRetry={() => setRetry((value) => value + 1)} />}
          <nav className="catalogue-categories" aria-label="Product categories">
            <Link to={categoryLink('')} aria-current={!category ? 'page' : undefined}>All categories</Link>
            {categories?.filter((item) => item.productCount > 0).map((item) => (
              <Link key={item._id} to={categoryLink(item.slug)} aria-current={activeCategory === item ? 'page' : undefined}>
                {item.name}<small>{item.productCount}</small>
              </Link>
            ))}
          </nav>

          {!missingCategory && (
            <>
              <div className="catalogue-filters">
                <label>Search products
                  <span className="catalogue-search"><Search /><input type="search" value={query} onChange={(event) => updateFilter('q', event.target.value)} placeholder="Try tissue, leather or EVA" /></span>
                </label>
                <label>Application
                  <select value={activeApplication?.slug || application} onChange={(event) => updateFilter('application', event.target.value)}>
                    <option value="">All applications</option>
                    {application && !activeApplication && <option value={application} disabled>Selected application</option>}
                    {applications.map((item) => <option key={item._id} value={item.slug}>{item.name}</option>)}
                  </select>
                </label>
                <label>Order type
                  <select value={mode} onChange={(event) => updateFilter('mode', event.target.value)}>
                    {modeOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                <label>Sort by
                  <select value={sort} onChange={(event) => updateFilter('sort', event.target.value)}>
                    {sortOptions.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
              </div>
              <CatalogueResults
                category={category} application={application} mode={mode} sort={sort || 'newest'}
                query={query} resetTo={hasFilters ? categoryPath(activeCategory?.slug) : null}
              />
            </>
          )}
        </div>
      </section>
    </>
  );
}
