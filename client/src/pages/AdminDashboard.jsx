import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAdminDashboard } from '../lib/api';
import { formatINR } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { roleLabel } from '../lib/roles';

const metricMeta = {
  customers: ['Customers', 'Registered customer accounts'],
  products: ['Products', 'Catalogue records'],
  activeProducts: ['Active products', 'Visible and sellable'],
  quotesPending: ['Open quotations', 'Sales workflow in progress'],
  ordersOpen: ['Open orders', 'Not cancelled or complete'],
  revenue30d: ['Paid value · 30d', 'Orders recorded as paid'],
  paidOrders30d: ['Paid orders · 30d', 'Orders paid in last 30 days'],
  payLaterOutstanding: ['Pay-later outstanding', 'Confirmed orders still awaiting payment'],
  productionOpen: ['Production queue', 'Jobs not ready yet'],
  shippingOpen: ['Active shipments', 'Not delivered / closed'],
  invoicesFinalized: ['Invoices', 'Finalized billing records']
};

const paths = {
  quotesPending:'/admin/quotes', ordersOpen:'/admin/orders', productionOpen:'/admin/manufacturing',
  shippingOpen:'/admin/shipping', invoicesFinalized:'/admin/invoices', payLaterOutstanding:'/admin/orders',
  customers:'/admin/customers', products:'/admin/catalog', activeProducts:'/admin/catalog',
  revenue30d:'/admin/orders', paidOrders30d:'/admin/orders'
};

const attentionByRole = {
  SALES: ['quotesPending', 'ordersOpen'],
  PRODUCTION: ['productionOpen'],
  ACCOUNTS: ['payLaterOutstanding'],
  SHIPPING: ['shippingOpen'],
  SUPER_ADMIN: ['quotesPending', 'ordersOpen', 'payLaterOutstanding', 'productionOpen', 'shippingOpen']
};

const quickLinks = {
  SALES: [['Review quotations','/admin/quotes'],['Open orders','/admin/orders'],['Find customer','/admin/customers']],
  PRODUCTION: [['Open production queue','/admin/manufacturing']],
  ACCOUNTS: [['Billing desk','/admin/invoices']],
  SHIPPING: [['Open shipping desk','/admin/shipping']],
  SUPER_ADMIN: [['Orders','/admin/orders'],['Production','/admin/manufacturing'],['Invoices','/admin/invoices'],['Shipping','/admin/shipping']]
};

export default function AdminDashboard(){
  const { user } = useAuth();
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  useEffect(()=>{ getAdminDashboard().then(r=>setData(r.data)).catch(e=>setError(e.message)); },[]);

  const attention = useMemo(() => {
    if (!data) return [];
    if (Array.isArray(data.attention)) return data.attention.filter((item) => Number(item.count || 0) > 0).map((item) => ({ ...item, value: Number(item.count || 0), meta: [item.label, item.description] }));
    return (attentionByRole[user?.role] || []).map((key) => ({ key, value: Number(data.metrics?.[key] || 0), meta: metricMeta[key], path: paths[key] })).filter((item) => item.value > 0);
  }, [data, user?.role]);

  return <section className="admin-dashboard-page">
    <div className="admin-page-head">
      <div><span className="admin-overline">{roleLabel(user?.role)} WORKSPACE</span><h1>Good to see you, {user?.name?.split(' ')[0]}.</h1><p>Start with the work that needs attention, then move into the relevant desk.</p></div>
      <div className="admin-quick-links">{(quickLinks[user?.role] || []).map(([label,path]) => <Link key={path} to={path}>{label}<span>→</span></Link>)}</div>
    </div>

    <div className="admin-page-body">
      {error && <div className="form-alert error">{error}</div>}
      {!data ? <div className="admin-loading-panel">Loading your workspace…</div> : <>
        <section className="admin-attention-section">
          <div className="admin-section-heading"><div><span>PRIORITY</span><h2>Needs attention</h2></div><p>Only work relevant to your role is shown here.</p></div>
          {attention.length ? <div className="admin-attention-grid">{attention.map((item) => <Link to={item.path} className="admin-attention-card" key={item.key}>
            <div><span>{item.meta?.[0]}</span><strong>{item.value.toLocaleString('en-IN')}</strong></div><p>{item.meta?.[1]}</p><b>Open desk →</b>
          </Link>)}</div> : <div className="admin-clear-state"><strong>No urgent queue right now.</strong><span>Your role-specific operational queues are clear.</span></div>}
        </section>

        <section className="admin-overview-section">
          <div className="admin-section-heading"><div><span>OVERVIEW</span><h2>Business snapshot</h2></div></div>
          <div className="admin-metric-grid">{Object.entries(data.metrics||{}).map(([key,value])=>{
            const meta=metricMeta[key]||[key,'']; const display=key==='revenue30d'?formatINR(value):Number(value||0).toLocaleString('en-IN');
            return <Link to={paths[key]||'/admin'} className="admin-metric-card" key={key}><span>{meta[0]}</span><strong>{display}</strong><small>{meta[1]}</small></Link>;
          })}</div>
        </section>

        {(data.recentOrders?.length>0 || data.recentQuotes?.length>0 || data.recentAudit?.length>0) && <section className="admin-activity-section">
          <div className="admin-section-heading"><div><span>RECENT</span><h2>Latest activity</h2></div></div>
          <div className="admin-dashboard-columns">
            {data.recentOrders?.length>0 && <article className="admin-dash-panel"><div className="admin-dash-panel-head"><div><span>SALES</span><h3>Recent orders</h3></div><Link to="/admin/orders">View all →</Link></div>{data.recentOrders.slice(0,5).map(o=><Link className="admin-dash-row" key={o._id} to="/admin/orders"><div><strong>{o.orderNumber}</strong><span>{o.customerSnapshot?.companyName||o.customerSnapshot?.name}</span></div><div><b>{formatINR(o.totals?.grandTotal||0)}</b><span>{o.status}</span></div></Link>)}</article>}
            {data.recentQuotes?.length>0 && <article className="admin-dash-panel"><div className="admin-dash-panel-head"><div><span>SALES</span><h3>Recent quotations</h3></div><Link to="/admin/quotes">View all →</Link></div>{data.recentQuotes.slice(0,5).map(q=><Link className="admin-dash-row" key={q._id} to="/admin/quotes"><div><strong>{q.quoteNumber}</strong><span>{q.contactSnapshot?.companyName||q.contactSnapshot?.name}</span></div><div><b>{q.commercial?.amount?formatINR(q.commercial.amount):'—'}</b><span>{q.status}</span></div></Link>)}</article>}
            {data.recentAudit?.length>0 && <article className="admin-dash-panel"><div className="admin-dash-panel-head"><div><span>SYSTEM</span><h3>Recent changes</h3></div><Link to="/admin/audit">Audit logs →</Link></div>{data.recentAudit.slice(0,5).map(a=><div className="admin-dash-row" key={a._id}><div><strong>{a.action?.replaceAll('_',' ')}</strong><span>{a.entityLabel||a.entityId}</span></div><div><b>{a.actorName||a.actorRole}</b><span>{new Date(a.createdAt).toLocaleString()}</span></div></div>)}</article>}
          </div>
        </section>}
      </>}
    </div>
  </section>;
}
