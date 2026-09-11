import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { changePassword, createAddress, deleteAddress, downloadMyInvoicePdf, getAddresses, getMyInvoices, getMyOrders, getMyQuotes, saveBlob, updateAddress, updateProfile } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatQuoteDate, quoteRequestTypeLabel, quoteStatusClass, quoteStatusLabel } from '../lib/quote';
import { formatOrderDate, orderStatusClass, orderStatusLabel, orderPaymentLabel } from '../lib/order';
import { formatINR } from '../lib/format';
import { isStaffUser, roleLabel } from '../lib/roles';

const emptyAddress = {
  label: 'Address', recipientName: '', companyName: '', phone: '', line1: '', line2: '',
  city: '', state: '', postalCode: '', country: 'India', isDefaultBilling: false, isDefaultShipping: false
};

function AddressForm({ initial, onCancel, onSaved }) {
  const [form, setForm] = useState(initial || emptyAddress);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      const payload = initial?._id ? await updateAddress(initial._id, form) : await createAddress(form);
      onSaved(payload.data);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };
  return <form className="address-editor" onSubmit={submit}>
    {error && <div className="form-alert error">{error}</div>}
    <div className="form-grid two"><label>Label<input value={form.label} onChange={(e) => set('label', e.target.value)} placeholder="Factory / Home / Office" /></label><label>Recipient / contact name<input required value={form.recipientName} onChange={(e) => set('recipientName', e.target.value)} /></label></div>
    <div className="form-grid two"><label>Company <span className="optional">optional</span><input value={form.companyName} onChange={(e) => set('companyName', e.target.value)} /></label><label>Phone<input required value={form.phone} onChange={(e) => set('phone', e.target.value)} /></label></div>
    <label>Address line 1<input required value={form.line1} onChange={(e) => set('line1', e.target.value)} /></label>
    <label>Address line 2 <span className="optional">optional</span><input value={form.line2} onChange={(e) => set('line2', e.target.value)} /></label>
    <div className="form-grid three"><label>City<input required value={form.city} onChange={(e) => set('city', e.target.value)} /></label><label>State<input required value={form.state} onChange={(e) => set('state', e.target.value)} /></label><label>PIN / postal code<input required value={form.postalCode} onChange={(e) => set('postalCode', e.target.value)} /></label></div>
    <label>Country<input required value={form.country} onChange={(e) => set('country', e.target.value)} /></label>
    <div className="check-row"><label><input type="checkbox" checked={form.isDefaultShipping} onChange={(e) => set('isDefaultShipping', e.target.checked)} /> Default shipping</label><label><input type="checkbox" checked={form.isDefaultBilling} onChange={(e) => set('isDefaultBilling', e.target.checked)} /> Default billing</label></div>
    <div className="editor-actions"><button type="button" className="secondary-action" onClick={onCancel}>Cancel</button><button className="primary-action" disabled={saving}>{saving ? 'Saving…' : 'Save address'}</button></div>
  </form>;
}

export default function Account() {
  const { user, setUser, logout } = useAuth();
  const staff = isStaffUser(user);
  const allowedTabs = staff ? ['profile', 'security'] : ['overview', 'orders', 'quotes', 'invoices', 'profile', 'addresses', 'security'];
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTab] = useState(allowedTabs.includes(requestedTab) ? requestedTab : (staff ? 'profile' : 'overview'));
  const [addresses, setAddresses] = useState([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderError, setOrderError] = useState('');
  const [quotes, setQuotes] = useState([]);
  const [loadingQuotes, setLoadingQuotes] = useState(true);
  const [quoteError, setQuoteError] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [invoiceError, setInvoiceError] = useState('');
  const [editingAddress, setEditingAddress] = useState(null);
  const [addingAddress, setAddingAddress] = useState(false);
  const [profile, setProfile] = useState({ name: user.name, phone: user.phone || '', accountType: user.accountType, companyName: user.companyName || '', gstin: user.gstin || '' });
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [passwordMessage, setPasswordMessage] = useState('');

  useEffect(() => {
    if (requestedTab && requestedTab !== tab && allowedTabs.includes(requestedTab)) setTab(requestedTab);
    if (!allowedTabs.includes(tab)) setTab(staff ? 'profile' : 'overview');
  }, [requestedTab, staff]);

  useEffect(() => {
    if (staff) {
      setLoadingAddresses(false); setLoadingOrders(false); setLoadingQuotes(false); setLoadingInvoices(false);
      return;
    }
    getAddresses().then((p) => setAddresses(p.data)).catch(console.error).finally(() => setLoadingAddresses(false));
    getMyOrders().then((p) => setOrders(p.data || [])).catch((err) => setOrderError(err.message)).finally(() => setLoadingOrders(false));
    getMyQuotes().then((p) => setQuotes(p.data || [])).catch((err) => setQuoteError(err.message)).finally(() => setLoadingQuotes(false));
    getMyInvoices().then((p) => setInvoices(p.data || [])).catch((err) => setInvoiceError(err.message)).finally(() => setLoadingInvoices(false));
  }, [staff]);

  const selectTab = (next) => {
    setTab(next);
    if (next === 'overview') setSearchParams({});
    else setSearchParams({ tab: next });
  };

  const saveProfile = async (event) => {
    event.preventDefault(); setProfileError(''); setProfileMessage('');
    try {
      const payload = await updateProfile(profile);
      setUser(payload.data.user); setProfileMessage('Profile updated.');
    } catch (err) { setProfileError(err.message); }
  };

  const savePassword = async (event) => {
    event.preventDefault(); setPasswordMessage('');
    try {
      await changePassword(passwords); setPasswords({ currentPassword: '', newPassword: '' }); setPasswordMessage('Password updated.');
    } catch (err) { setPasswordMessage(err.message); }
  };

  const removeAddress = async (id) => {
    if (!window.confirm('Remove this saved address?')) return;
    await deleteAddress(id); setAddresses((items) => items.filter((item) => item._id !== id));
  };

  const upsertAddress = (saved) => {
    setAddresses((items) => {
      const normalized = items.map((item) => ({ ...item, ...(saved.isDefaultShipping ? { isDefaultShipping: false } : {}), ...(saved.isDefaultBilling ? { isDefaultBilling: false } : {}) }));
      const exists = normalized.some((item) => item._id === saved._id);
      return exists ? normalized.map((item) => item._id === saved._id ? saved : item) : [saved, ...normalized];
    });
    setEditingAddress(null); setAddingAddress(false);
  };

  const signOut = async () => { await logout(); navigate('/'); };

  if (staff) return <section className="account-page staff-account-page">
    <div className="shell account-header"><div><span className="eyebrow">STAFF ACCOUNT</span><h1>{user.name}</h1><p>{roleLabel(user.role)} · {user.email}</p></div><div className="staff-account-actions"><Link className="primary-action" to="/admin">Open Admin Console</Link><button className="secondary-action" onClick={signOut}>Sign out</button></div></div>
    <div className="shell account-layout staff-account-layout">
      <aside className="account-nav"><button className={tab === 'profile' ? 'active' : ''} onClick={() => selectTab('profile')}>Profile</button><button className={tab === 'security' ? 'active' : ''} onClick={() => selectTab('security')}>Security</button></aside>
      <div className="account-content">
        {tab === 'profile' && <div className="account-panel"><div className="panel-kicker">STAFF PROFILE</div><h2>Your account details</h2><p className="staff-account-note">Customer purchasing, quotes, carts and checkout are intentionally unavailable to staff roles. Use the Admin Console for business operations.</p>{profileError && <div className="form-alert error">{profileError}</div>}{profileMessage && <div className="form-alert success">{profileMessage}</div>}<form className="auth-form profile-form" onSubmit={saveProfile}><div className="form-grid two"><label>Full name<input required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label><label>Phone<input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label></div><label>Email address<input value={user.email} disabled /></label><label>Role<input value={roleLabel(user.role)} disabled /></label><button className="primary-action">Save profile</button></form></div>}
        {tab === 'security' && <div className="account-panel"><div className="panel-kicker">SECURITY</div><h2>Change password</h2>{passwordMessage && <div className={`form-alert ${passwordMessage === 'Password updated.' ? 'success' : 'error'}`}>{passwordMessage}</div>}<form className="auth-form password-form" onSubmit={savePassword}><label>Current password<input type="password" autoComplete="current-password" required value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} /></label><label>New password<input type="password" autoComplete="new-password" minLength="8" required value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} /><small>Minimum 8 characters.</small></label><button className="primary-action">Update password</button></form></div>}
      </div>
    </div>
  </section>;

  return <section className="account-page">
    <div className="shell account-header"><div><span className="eyebrow">CUSTOMER ACCOUNT</span><h1>{user.accountType === 'BUSINESS' && user.companyName ? user.companyName : user.name}</h1><p>{user.email}</p></div><button className="secondary-action" onClick={signOut}>Sign out</button></div>
    <div className="shell account-layout">
      <aside className="account-nav"><button className={tab === 'overview' ? 'active' : ''} onClick={() => selectTab('overview')}>Overview</button><button className={tab === 'orders' ? 'active' : ''} onClick={() => selectTab('orders')}>Orders <span>{orders.length}</span></button><button className={tab === 'quotes' ? 'active' : ''} onClick={() => selectTab('quotes')}>Quotations <span>{quotes.length}</span></button><button className={tab === 'invoices' ? 'active' : ''} onClick={() => selectTab('invoices')}>Invoices <span>{invoices.length}</span></button><button className={tab === 'profile' ? 'active' : ''} onClick={() => selectTab('profile')}>Profile</button><button className={tab === 'addresses' ? 'active' : ''} onClick={() => selectTab('addresses')}>Addresses <span>{addresses.length}</span></button><button className={tab === 'security' ? 'active' : ''} onClick={() => selectTab('security')}>Security</button></aside>
      <div className="account-content">
        {tab === 'overview' && <div className="account-panel"><div className="panel-kicker">ACCOUNT OVERVIEW</div><h2>Your Selco buying workspace.</h2><div className="account-stat-grid"><div><span>Account type</span><strong>{user.accountType === 'BUSINESS' ? 'Business' : 'Individual'}</strong></div><div><span>Orders</span><strong>{orders.length}</strong></div><div><span>Quotation requests</span><strong>{quotes.length}</strong></div><div><span>Saved addresses</span><strong>{addresses.length}</strong></div></div><div className="account-next"><strong>Your account is ready</strong><p>Track orders, quotations, invoices, manufacturing progress and shipment updates from one place.</p></div></div>}

        {tab === 'orders' && <div className="account-panel"><div className="panel-title-row"><div><div className="panel-kicker">ORDERS</div><h2>My orders</h2></div><Link className="primary-action" to="/products">Shop products</Link></div>{orderError && <div className="form-alert error">{orderError}</div>}{loadingOrders ? <p>Loading orders…</p> : orders.length === 0 ? <div className="empty-account-state"><strong>No orders yet.</strong><p>Standard product checkout orders will appear here.</p><Link to="/products">Browse products</Link></div> : <div className="order-account-list">{orders.map((order) => <Link key={order._id} to={`/orders/${order.orderNumber}`} className="order-account-row"><div><strong>{order.orderNumber}</strong><span>{order.items?.[0]?.productSnapshot?.name || 'Selco order'}{order.items?.length > 1 ? ` + ${order.items.length - 1} more` : ''}</span></div><div><span>{orderPaymentLabel(order)}</span><small>{formatOrderDate(order.createdAt)}</small></div><span className={orderStatusClass(order.status)}>{orderStatusLabel[order.status] || order.status}</span><strong>{formatINR(order.totals?.grandTotal || 0)}</strong><b>→</b></Link>)}</div>}</div>}

        {tab === 'quotes' && <div className="account-panel"><div className="panel-title-row"><div><div className="panel-kicker">QUOTATIONS</div><h2>My quotation requests</h2></div><Link className="primary-action" to="/quote">New request</Link></div>{quoteError && <div className="form-alert error">{quoteError}</div>}{loadingQuotes ? <p>Loading quotations…</p> : quotes.length === 0 ? <div className="empty-account-state"><strong>No quotation requests yet.</strong><p>Custom dimensions and bulk-pricing requests will appear here.</p><Link to="/quote">Request a quotation</Link></div> : <div className="quote-account-list">{quotes.map((quote) => <Link key={quote._id} to={`/quotes/${quote.quoteNumber}`} className="quote-account-row"><div><strong>{quote.quoteNumber}</strong><span>{quote.items?.[0]?.productSnapshot?.name || quote.items?.[0]?.categorySnapshot?.name || 'Custom requirement'}</span></div><div><span>{quoteRequestTypeLabel(quote.requestType)}</span><small>{formatQuoteDate(quote.createdAt)}</small></div><span className={quoteStatusClass(quote.status)}>{quoteStatusLabel[quote.status] || quote.status}</span><b>→</b></Link>)}</div>}</div>}

        {tab === 'invoices' && <div className="account-panel"><div className="panel-title-row"><div><div className="panel-kicker">INVOICES</div><h2>My invoices</h2></div></div>{invoiceError && <div className="form-alert error">{invoiceError}</div>}{loadingInvoices ? <p>Loading invoices…</p> : invoices.length === 0 ? <div className="empty-account-state"><strong>No invoices yet.</strong><p>A finalized tax invoice is generated automatically after a successful online payment.</p></div> : <div className="customer-invoice-list">{invoices.map((invoice) => <article key={invoice._id}><div><strong>{invoice.invoiceNumber}</strong><span>{invoice.orderNumber || 'Online order'} · {formatOrderDate(invoice.invoiceDate)}</span></div><div><strong>{formatINR(invoice.totals?.grandTotal || 0)}</strong><button className="ui-btn ui-btn-secondary" onClick={async () => { const blob = await downloadMyInvoicePdf(invoice.invoiceNumber || invoice._id); await saveBlob(blob, `${invoice.invoiceNumber}.pdf`); }}>Download PDF</button></div></article>)}</div>}</div>}

        {tab === 'profile' && <div className="account-panel"><div className="panel-kicker">PROFILE</div><h2>Customer details</h2>{profileError && <div className="form-alert error">{profileError}</div>}{profileMessage && <div className="form-alert success">{profileMessage}</div>}<form className="auth-form profile-form" onSubmit={saveProfile}><div className="account-type-toggle"><button type="button" className={profile.accountType === 'INDIVIDUAL' ? 'active' : ''} onClick={() => setProfile({ ...profile, accountType: 'INDIVIDUAL' })}><strong>Individual</strong><span>Personal purchase</span></button><button type="button" className={profile.accountType === 'BUSINESS' ? 'active' : ''} onClick={() => setProfile({ ...profile, accountType: 'BUSINESS' })}><strong>Business</strong><span>Company purchase</span></button></div><div className="form-grid two"><label>{profile.accountType === 'BUSINESS' ? 'Contact person' : 'Full name'}<input required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label><label>Phone<input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label></div>{profile.accountType === 'BUSINESS' && <div className="form-grid two"><label>Company name<input required value={profile.companyName} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} /></label><label>GSTIN <span className="optional">optional</span><input maxLength="15" value={profile.gstin} onChange={(e) => setProfile({ ...profile, gstin: e.target.value.toUpperCase() })} /></label></div>}<label>Email address<input value={user.email} disabled /></label><button className="primary-action">Save profile</button></form></div>}

        {tab === 'addresses' && <div className="account-panel"><div className="panel-title-row"><div><div className="panel-kicker">ADDRESSES</div><h2>Billing & shipping</h2></div>{!addingAddress && !editingAddress && <button className="primary-action" onClick={() => setAddingAddress(true)}>Add address</button>}</div>{(addingAddress || editingAddress) && <AddressForm initial={editingAddress} onCancel={() => { setAddingAddress(false); setEditingAddress(null); }} onSaved={upsertAddress} />}{!addingAddress && !editingAddress && (loadingAddresses ? <p>Loading addresses…</p> : addresses.length === 0 ? <div className="empty-account-state"><strong>No saved addresses yet.</strong><p>Add one now so later checkout does not ask you to re-enter everything.</p></div> : <div className="address-grid">{addresses.map((address) => <article className="address-card" key={address._id}><div className="address-card-top"><strong>{address.label || 'Address'}</strong><div className="address-tags">{address.isDefaultShipping && <span>Shipping</span>}{address.isDefaultBilling && <span>Billing</span>}</div></div><p><b>{address.recipientName}</b>{address.companyName && <><br />{address.companyName}</>}<br />{address.line1}{address.line2 ? `, ${address.line2}` : ''}<br />{address.city}, {address.state} {address.postalCode}<br />{address.country}<br />{address.phone}</p><div className="address-actions"><button onClick={() => setEditingAddress(address)}>Edit</button><button className="danger-link" onClick={() => removeAddress(address._id)}>Remove</button></div></article>)}</div>)}</div>}

        {tab === 'security' && <div className="account-panel"><div className="panel-kicker">SECURITY</div><h2>Change password</h2>{passwordMessage && <div className={`form-alert ${passwordMessage === 'Password updated.' ? 'success' : 'error'}`}>{passwordMessage}</div>}<form className="auth-form password-form" onSubmit={savePassword}><label>Current password<input type="password" autoComplete="current-password" required value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} /></label><label>New password<input type="password" autoComplete="new-password" minLength="8" required value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} /><small>Minimum 8 characters.</small></label><button className="primary-action">Update password</button></form></div>}
      </div>
    </div>
  </section>;
}
