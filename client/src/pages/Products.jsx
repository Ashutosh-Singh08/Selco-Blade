import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import SectionHeading from '../components/SectionHeading';
import { InlineError, LoadingGrid } from '../components/AsyncState';
import { Search } from '../components/Icons';
import Reveal from '../components/Reveal';
import { getApplications, getCategories, getProducts } from '../lib/api';
import { useDebouncedValue } from '../hooks/useDebouncedValue';

const modeOptions = [
  ['ALL', 'All'],
  ['STANDARD', 'Standard'],
  ['BOTH', 'Buy / quote'],
  ['CUSTOM', 'Custom']
];

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'ALL');
  const [application, setApplication] = useState(searchParams.get('application') || 'ALL');
  const [mode, setMode] = useState(searchParams.get('mode') || 'ALL');
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(searchParams.get('page')) || 1);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [categories, setCategories] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const debouncedQuery = useDebouncedValue(query, 300);

  useEffect(() => {
    const nextQuery = searchParams.get('q') || '';
    const nextCategory = searchParams.get('category') || 'ALL';
    const nextApplication = searchParams.get('application') || 'ALL';
    const nextMode = searchParams.get('mode') || 'ALL';
    const nextSort = searchParams.get('sort') || 'newest';
    const nextPage = Number(searchParams.get('page')) || 1;

    if (nextQuery !== query && nextQuery !== debouncedQuery) setQuery(nextQuery);
    if (nextCategory !== category) setCategory(nextCategory);
    if (nextApplication !== application) setApplication(nextApplication);
    if (nextMode !== mode) setMode(nextMode);
    if (nextSort !== sort) setSort(nextSort);
    if (nextPage !== page) setPage(nextPage);
  }, [searchParams]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getCategories(), getApplications()])
      .then(([categoryResponse, applicationResponse]) => {
        if (cancelled) return;
        setCategories(categoryResponse.data || []);
        setApplications(applicationResponse.data || []);
      })
      .catch(() => { if (!cancelled) { setCategories([]); setApplications([]); } });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const params = {};
    if (debouncedQuery) params.q = debouncedQuery;
    if (category !== 'ALL') params.category = category;
    if (application !== 'ALL') params.application = application;
    if (mode !== 'ALL') params.mode = mode;
    if (sort !== 'newest') params.sort = sort;
    if (page > 1) params.page = String(page);
    setSearchParams(params, { replace: true });
  }, [debouncedQuery, category, application, mode, sort, page, setSearchParams]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    const filters = { page, limit: 12, sort };
    if (debouncedQuery) filters.q = debouncedQuery;
    if (category !== 'ALL') filters.category = category;
    if (application !== 'ALL') filters.application = application;
    if (mode !== 'ALL') filters.sellingMode = mode;

    getProducts(filters)
      .then((response) => {
        if (cancelled) return;
        setProducts(response.data || []);
        setPagination(response.pagination || { page: 1, pages: 1, total: 0 });
      })
      .catch((requestError) => {
        if (cancelled) return;
        setProducts([]);
        setError(requestError.message);
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [debouncedQuery, category, application, mode, sort, page]);

  useEffect(() => { setPage(1); }, [debouncedQuery, category, application, mode, sort]);

  const activeCategoryName = useMemo(() => {
    if (category === 'ALL') return 'All categories';
    return categories.find((item) => item.slug === category || item._id === category)?.name || 'Category';
  }, [category, categories]);

  const activeApplicationName = useMemo(() => {
    if (application === 'ALL') return null;
    return applications.find((item) => item.slug === application || item._id === application)?.name || 'Application';
  }, [application, applications]);

  const retry = () => {
    setPage((current) => current);
    window.location.reload();
  };

  return (
    <>
      <section className="page-hero page-hero-catalogue">
        <div className="shell">
          <div className="eyebrow light-eyebrow">Product catalogue</div>
          <h1>Built around specifications,<br />not generic SKUs.</h1>
          <p>Browse Selco products by category, application and technical requirement. Listed prices and minimum quantities are shown on each product where applicable.</p>
        </div>
      </section>

      <section className="section catalogue-section">
        <div className="shell">
          <div className="category-filter-block">
            <div className="category-filter-head">
              <div><span className="eyebrow">Categories from database</span><h2>Browse by product family</h2></div>
              <span className="catalogue-result-count">{pagination.total || 0} active product{pagination.total === 1 ? '' : 's'}</span>
            </div>
            <div className="category-pills">
              <button className={category === 'ALL' ? 'active' : ''} onClick={() => setCategory('ALL')}>
                <span>All products</span>
              </button>
              {categories.map((item) => (
                <button key={item._id} className={category === item.slug ? 'active' : ''} onClick={() => setCategory(item.slug)}>
                  <span>{item.name}</span><small>{item.productCount ?? 0}</small>
                </button>
              ))}
            </div>
          </div>

          {applications.length > 0 && <div className="application-filter-block">
            <div className="application-filter-label"><span>Filter by application</span><small>A product can appear in more than one application.</small></div>
            <div className="application-filter-pills">
              <button className={application === 'ALL' ? 'active' : ''} onClick={() => setApplication('ALL')}>All applications</button>
              {applications.map((item) => <button key={item._id} className={application === item.slug ? 'active' : ''} onClick={() => setApplication(item.slug)}>{item.name}<small>{item.productCount ?? 0}</small></button>)}
            </div>
          </div>}

          <div className="catalogue-toolbar">
            <div className="catalogue-search"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, descriptions or applications" /></div>
            <div className="catalogue-controls">
              <div className="mode-tabs">
                {modeOptions.map(([value, label]) => <button onClick={() => setMode(value)} className={mode === value ? 'active' : ''} key={value}>{label}</button>)}
              </div>
              <select className="sort-select" value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort catalogue">
                <option value="newest">Newest</option>
                <option value="nameAsc">Name A–Z</option>
                <option value="priceAsc">Price low to high</option>
                <option value="priceDesc">Price high to low</option>
              </select>
            </div>
          </div>

          <div className="catalogue-context"><strong>{activeCategoryName}</strong>{activeApplicationName && <><span>•</span><span>{activeApplicationName}</span></>}<span>•</span><span>{mode === 'ALL' ? 'All selling modes' : mode}</span>{debouncedQuery && <><span>•</span><span>Search: “{debouncedQuery}”</span></>}</div>

          {loading && <LoadingGrid count={6} />}
          {!loading && error && <InlineError title="Catalogue API unavailable" message={error} onRetry={retry} />}
          {!loading && !error && products.length > 0 && (
            <div className="product-grid catalogue-grid">
              {products.map((product, index) => <Reveal key={product._id} delay={(index % 6) * 55}><ProductCard product={product} /></Reveal>)}
            </div>
          )}
          {!loading && !error && !products.length && (
            <div className="empty-state">
              <SectionHeading align="center" title="No matching products" copy="The database returned no active products for these filters. Add products in the Product Engine or try another search." />
            </div>
          )}

          {!loading && !error && pagination.pages > 1 && (
            <div className="pagination">
              <button className="ui-btn ui-btn-secondary" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
              <span>Page {pagination.page} of {pagination.pages}</span>
              <button className="ui-btn ui-btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage((value) => value + 1)}>Next</button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
