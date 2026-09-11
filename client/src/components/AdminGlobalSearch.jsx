import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from './Icons';
import { searchAdmin } from '../lib/api';

const typeLabels = {
  CUSTOMER: 'Customer',
  ORDER: 'Order',
  QUOTE: 'Quotation',
  PRODUCT: 'Product',
  MANUFACTURING: 'Manufacturing',
  PAYMENT: 'Payment',
  SHIPMENT: 'Shipment',
  INVOICE: 'Invoice'
};

export default function AdminGlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const timer = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    window.clearTimeout(timer.current);
    const value = query.trim();
    if (value.length < 2) {
      setResults([]);
      setError('');
      return undefined;
    }
    timer.current = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await searchAdmin(value);
        setResults(response.data || []);
      } catch (requestError) {
        setError(requestError.message || 'Search unavailable.');
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => window.clearTimeout(timer.current);
  }, [query]);

  const choose = (item) => {
    setQuery('');
    setResults([]);
    navigate(item.path || '/admin');
  };

  return <div className="admin-global-search">
    <div className="admin-global-search-field">
      <Search />
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders, quotes, customers, invoices…" aria-label="Search admin records" />
      {loading && <span className="admin-search-loading">Searching…</span>}
    </div>
    {(results.length > 0 || error || query.trim().length >= 2) && <div className="admin-search-results">
      {error && <div className="admin-search-empty">{error}</div>}
      {!error && !loading && results.length === 0 && <div className="admin-search-empty">No matching records.</div>}
      {results.map((item) => <button key={`${item.type}-${item.id}`} type="button" onClick={() => choose(item)}>
        <span>{typeLabels[item.type] || item.type}</span>
        <strong>{item.title}</strong>
        <small>{item.subtitle || ''}</small>
      </button>)}
    </div>}
  </div>;
}
