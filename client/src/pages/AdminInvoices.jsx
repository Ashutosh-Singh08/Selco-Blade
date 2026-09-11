import { useEffect, useMemo, useState } from 'react';
import Reveal from '../components/Reveal';
import { formatINR } from '../lib/format';
import {
  cancelAdminInvoice,
  createAdminBillingCustomer,
  createAdminManualInvoice,
  downloadAdminInvoicePdf,
  finalizeAdminInvoice,
  getAdminBillingCustomers,
  getAdminInvoice,
  getAdminInvoices,
  getAdminInvoiceSettings,
  saveBlob,
  updateAdminInvoiceSettings,
  updateAdminManualInvoice
} from '../lib/api';
import { invoiceSourceLabel, invoiceStatusClass, invoiceStatusLabel, invoiceTypeLabel } from '../lib/invoice';

const today = () => new Date().toISOString().slice(0, 10);
const emptyCustomer = { name: '', companyName: '', email: '', phone: '', gstin: '', pan: '', billingAddress: '', shippingAddress: '', city: '', state: '', postalCode: '', stateCode: '' };
const emptyItem = () => ({ description: '', detail: '', hsnSac: '', quantity: 1, unit: 'pcs', rate: '' });

function freshForm(settings) {
  return {
    documentType: 'PROFORMA_INVOICE', invoiceDate: today(), orderDate: '', dueDate: '', orderNumber: '', paymentTerm: settings?.defaultPaymentTerm || 'Immediate',
    paymentReference: '', challanNumber: '', lrNumber: '', transporter: '', vehicleNumber: '', gstRate: settings?.defaultGstRate ?? 18,
    discount: 0, shippingCharge: 0, publicNote: '', billingCustomerId: '', customer: { ...emptyCustomer }, items: [emptyItem()]
  };
}
function dateLabel(value) { return value ? new Date(value).toLocaleDateString('en-IN') : '—'; }
function moneyCalc(form, settings) {
  const subtotal = form.items.reduce((sum, item) => sum + (Number(item.quantity || 0) * Number(item.rate || 0)), 0);
  const discount = Math.min(Math.max(Number(form.discount || 0), 0), subtotal);
  const shipping = Math.max(Number(form.shippingCharge || 0), 0);
  const taxable = Math.max(subtotal - discount, 0) + (settings?.gstOnShipping ? shipping : 0);
  const tax = taxable * Number(form.gstRate || 0) / 100;
  return { subtotal, discount, shipping, tax, total: Math.round(subtotal - discount + shipping + tax) };
}

function DownloadButton({ invoice, label = 'PDF' }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const blob = await downloadAdminInvoicePdf(invoice.invoiceNumber || invoice._id);
      await saveBlob(blob, `${invoice.invoiceNumber || 'invoice-draft'}.pdf`);
    } finally { setBusy(false); }
  };
  return <button type="button" className="ui-btn ui-btn-secondary" onClick={download} disabled={busy}>{busy ? 'Preparing…' : label}</button>;
}

function InvoiceList({ onSelect, selectedId, refreshToken }) {
  const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [filters, setFilters] = useState({ q: '', status: 'ALL', source: 'ALL', documentType: 'ALL' });
  const load = async () => { setLoading(true); setError(''); try { const p = await getAdminInvoices(filters); setRows(p.data || []); } catch (e) { setError(e.message); } finally { setLoading(false); } };
  useEffect(() => { load(); }, [refreshToken]);
  return <div className="billing-list-panel">
    <form className="billing-filterbar" onSubmit={(e) => { e.preventDefault(); load(); }}>
      <input placeholder="Invoice / order / customer / GSTIN" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })}/>
      <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="ALL">All statuses</option><option>DRAFT</option><option>FINALIZED</option><option>CANCELLED</option></select>
      <select value={filters.source} onChange={(e) => setFilters({ ...filters, source: e.target.value })}><option value="ALL">All sources</option><option value="ONLINE_ORDER">Online</option><option value="MANUAL">Manual</option></select>
      <button className="ui-btn ui-btn-primary">Search</button>
    </form>
    {error && <div className="form-alert error">{error}</div>}
    {loading ? <div className="admin-list-state">Loading invoices…</div> : rows.length === 0 ? <div className="admin-list-state">No invoices match these filters.</div> : <div className="billing-invoice-list">{rows.map((invoice) => <button type="button" key={invoice._id} className={selectedId === invoice._id ? 'active' : ''} onClick={() => onSelect(invoice)}><div><strong>{invoice.invoiceNumber || 'Draft invoice'}</strong><span className={invoiceStatusClass(invoice.status)}>{invoiceStatusLabel[invoice.status]}</span></div><span>{invoice.customerSnapshot?.companyName || invoice.customerSnapshot?.name}</span><small>{invoiceSourceLabel[invoice.source]} · {dateLabel(invoice.invoiceDate)} · {formatINR(invoice.totals?.grandTotal || 0)}</small></button>)}</div>}
  </div>;
}

function InvoiceDetail({ invoice, onChanged, onEdit }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  if (!invoice) return <div className="billing-empty-detail">Select an invoice, or create a new manual invoice.</div>;
  const finalize = async () => { if (!window.confirm('Finalize this invoice? Financial fields will be locked.')) return; setBusy(true); setError(''); try { const p = await finalizeAdminInvoice(invoice._id); onChanged(p.data); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const cancel = async () => { const reason = window.prompt('Reason for cancelling this invoice?'); if (reason === null) return; setBusy(true); setError(''); try { const p = await cancelAdminInvoice(invoice._id, reason); onChanged(p.data); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return <Reveal><div className="billing-detail-card">
    {error && <div className="form-alert error">{error}</div>}
    <div className="billing-detail-head"><div><div className="panel-kicker">{invoiceTypeLabel[invoice.documentType]}</div><h2>{invoice.invoiceNumber || 'Draft invoice'}</h2><p>{invoiceSourceLabel[invoice.source]} · {dateLabel(invoice.invoiceDate)}</p></div><span className={invoiceStatusClass(invoice.status)}>{invoiceStatusLabel[invoice.status]}</span></div>
    <div className="billing-snapshot-grid"><div><span>Customer</span><strong>{invoice.customerSnapshot?.companyName || invoice.customerSnapshot?.name}</strong><small>{invoice.customerSnapshot?.gstin || 'No GSTIN'}</small></div><div><span>Order</span><strong>{invoice.orderNumber || 'Offline/manual'}</strong><small>{invoice.paymentTerm || '—'}</small></div><div><span>Grand total</span><strong>{formatINR(invoice.totals?.grandTotal || 0)}</strong><small>{invoice.totals?.structure?.replace('_', ' + ')}</small></div></div>
    <div className="billing-items-preview"><div className="billing-items-head"><span>Description</span><span>HSN</span><span>Qty</span><span>Rate</span><span>Amount</span></div>{(invoice.items || []).map((item, i) => <div key={i}><div><strong>{item.description}</strong>{item.detail && <small>{item.detail}</small>}</div><span>{item.hsnSac || '—'}</span><span>{item.quantity} {item.unit}</span><span>{formatINR(item.rate)}</span><strong>{formatINR(item.amount)}</strong></div>)}</div>
    <div className="billing-detail-totals"><span>Taxable <strong>{formatINR(invoice.totals?.taxableAmount || 0)}</strong></span><span>Tax <strong>{formatINR(invoice.totals?.taxTotal || 0)}</strong></span><span>Total <strong>{formatINR(invoice.totals?.grandTotal || 0)}</strong></span></div>
    <div className="billing-detail-actions">{invoice.status === 'DRAFT' && invoice.source === 'MANUAL' && <button className="ui-btn ui-btn-secondary" onClick={() => onEdit(invoice)}>Edit draft</button>}<DownloadButton invoice={invoice} label={invoice.status === 'DRAFT' ? 'Preview PDF' : 'Download PDF'} />{invoice.status === 'DRAFT' && <button className="ui-btn ui-btn-primary" disabled={busy} onClick={finalize}>{busy ? 'Finalizing…' : 'Finalize invoice'}</button>}{invoice.status === 'FINALIZED' && <button className="ui-btn ui-btn-danger" disabled={busy} onClick={cancel}>Cancel invoice</button>}</div>
    {invoice.status === 'FINALIZED' && <p className="billing-lock-note">Finalized invoices are historical snapshots. Later changes to products or Invoice Settings do not rewrite this invoice.</p>}
  </div></Reveal>;
}

function ManualInvoiceForm({ settings, customers, editing, onSaved, onCustomerSaved }) {
  const [form, setForm] = useState(() => freshForm(settings)); const [saving, setSaving] = useState(false); const [error, setError] = useState('');
  useEffect(() => {
    if (!editing) { setForm(freshForm(settings)); return; }
    setForm({
      documentType: editing.documentType, invoiceDate: String(editing.invoiceDate || '').slice(0,10), orderDate: String(editing.orderDate || '').slice(0,10), dueDate: String(editing.dueDate || '').slice(0,10),
      orderNumber: editing.orderNumber || '', paymentTerm: editing.paymentTerm || '', paymentReference: editing.paymentReference || '', challanNumber: editing.challanNumber || '', lrNumber: editing.lrNumber || '', transporter: editing.transporter || '', vehicleNumber: editing.vehicleNumber || '',
      gstRate: editing.totals?.gstRate ?? settings?.defaultGstRate ?? 18, discount: editing.totals?.discount || 0, shippingCharge: editing.totals?.shippingCharge || 0, publicNote: editing.publicNote || '', billingCustomerId: editing.billingCustomer || '',
      customer: { ...emptyCustomer, ...(editing.customerSnapshot || {}) }, items: (editing.items || []).map((item) => ({ description: item.description, detail: item.detail || '', hsnSac: item.hsnSac || '', quantity: item.quantity, unit: item.unit || 'pcs', rate: item.rate }))
    });
  }, [editing, settings]);
  const totals = useMemo(() => moneyCalc(form, settings), [form, settings]);
  const setCustomer = (key, value) => setForm((f) => ({ ...f, customer: { ...f.customer, [key]: value } }));
  const updateItem = (index, key, value) => setForm((f) => ({ ...f, items: f.items.map((item, i) => i === index ? { ...item, [key]: value } : item) }));
  const pickCustomer = (id) => { const c = customers.find((x) => x._id === id); if (!c) return setForm((f) => ({ ...f, billingCustomerId: '' })); setForm((f) => ({ ...f, billingCustomerId: id, customer: { ...emptyCustomer, ...c } })); };
  const saveCustomer = async () => { setSaving(true); setError(''); try { const p = await createAdminBillingCustomer(form.customer); onCustomerSaved(p.data); setForm((f) => ({ ...f, billingCustomerId: p.data._id })); } catch (e) { setError(e.message); } finally { setSaving(false); } };
  const submit = async (e) => { e.preventDefault(); setSaving(true); setError(''); try { const p = editing ? await updateAdminManualInvoice(editing._id, form) : await createAdminManualInvoice(form); onSaved(p.data); } catch (err) { setError(err.message); } finally { setSaving(false); } };
  return <Reveal><form className="billing-form" onSubmit={submit}>
    <div className="billing-form-title"><div><div className="panel-kicker">MANUAL / OFFLINE BILLING</div><h2>{editing ? 'Edit invoice draft' : 'Create invoice'}</h2><p>Selco defaults are loaded automatically. Enter only invoice-specific customer and sale details.</p></div><div className="billing-live-total"><span>Live total</span><strong>{formatINR(totals.total)}</strong></div></div>
    {error && <div className="form-alert error">{error}</div>}
    <section className="billing-form-section"><h3>Document</h3><div className="ui-form-grid four"><label>Document type<select value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })}><option value="PROFORMA_INVOICE">Proforma Invoice</option><option value="TAX_INVOICE">Tax Invoice</option></select></label><label>Invoice date<input type="date" required value={form.invoiceDate} onChange={(e) => setForm({ ...form, invoiceDate: e.target.value })}/></label><label>Order no. <span>optional</span><input value={form.orderNumber} onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}/></label><label>Payment term<input value={form.paymentTerm} onChange={(e) => setForm({ ...form, paymentTerm: e.target.value })}/></label></div></section>
    <section className="billing-form-section"><div className="billing-section-heading"><h3>Customer</h3><div className="saved-customer-picker"><select value={form.billingCustomerId} onChange={(e) => pickCustomer(e.target.value)}><option value="">Select saved customer…</option>{customers.map((c) => <option key={c._id} value={c._id}>{c.companyName || c.name}{c.gstin ? ` · ${c.gstin}` : ''}</option>)}</select><button type="button" className="ui-btn ui-btn-quiet" onClick={saveCustomer} disabled={saving}>Save current customer</button></div></div><div className="ui-form-grid three"><label>Contact name<input required value={form.customer.name} onChange={(e) => setCustomer('name', e.target.value)}/></label><label>Company<input value={form.customer.companyName} onChange={(e) => setCustomer('companyName', e.target.value)}/></label><label>GSTIN<input maxLength="15" value={form.customer.gstin} onChange={(e) => setCustomer('gstin', e.target.value.toUpperCase())}/></label><label>Phone<input value={form.customer.phone} onChange={(e) => setCustomer('phone', e.target.value)}/></label><label>Email<input type="email" value={form.customer.email} onChange={(e) => setCustomer('email', e.target.value)}/></label><label>State<input required value={form.customer.state} onChange={(e) => setCustomer('state', e.target.value)}/></label><label>State code<input value={form.customer.stateCode} onChange={(e) => setCustomer('stateCode', e.target.value)}/></label><label>City<input value={form.customer.city} onChange={(e) => setCustomer('city', e.target.value)}/></label><label>PIN<input value={form.customer.postalCode} onChange={(e) => setCustomer('postalCode', e.target.value)}/></label></div><div className="ui-form-grid two"><label>Billing address<textarea rows="3" required value={form.customer.billingAddress} onChange={(e) => setCustomer('billingAddress', e.target.value)}/></label><label>Shipping address <span>leave blank to use billing</span><textarea rows="3" value={form.customer.shippingAddress} onChange={(e) => setCustomer('shippingAddress', e.target.value)}/></label></div></section>
    <section className="billing-form-section"><div className="billing-section-heading"><h3>Items</h3><button type="button" className="ui-btn ui-btn-secondary" onClick={() => setForm((f) => ({ ...f, items: [...f.items, emptyItem()] }))}>+ Add item</button></div><div className="manual-item-table"><div className="manual-item-head"><span>Description</span><span>HSN/SAC</span><span>Qty</span><span>Rate</span><span>Per</span><span>Amount</span><span/></div>{form.items.map((item, index) => <div className="manual-item-row" key={index}><div><input required placeholder="Band Knife Blade" value={item.description} onChange={(e) => updateItem(index, 'description', e.target.value)}/><input className="item-detail-input" placeholder="Dimensions / specifications (optional)" value={item.detail} onChange={(e) => updateItem(index, 'detail', e.target.value)}/></div><input value={item.hsnSac} onChange={(e) => updateItem(index, 'hsnSac', e.target.value)}/><input type="number" min="0.0001" step="any" required value={item.quantity} onChange={(e) => updateItem(index, 'quantity', e.target.value)}/><input type="number" min="0" step="0.01" required value={item.rate} onChange={(e) => updateItem(index, 'rate', e.target.value)}/><input value={item.unit} onChange={(e) => updateItem(index, 'unit', e.target.value)}/><strong>{formatINR(Number(item.quantity || 0) * Number(item.rate || 0))}</strong><button type="button" className="item-remove" aria-label="Remove item" disabled={form.items.length === 1} onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== index) }))}>×</button></div>)}</div></section>
    <section className="billing-form-section"><h3>Tax, transport & references</h3><div className="ui-form-grid four"><label>GST rate %<input type="number" min="0" max="100" step="0.01" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: e.target.value })}/></label><label>Discount<input type="number" min="0" step="0.01" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })}/></label><label>Shipping charge<input type="number" min="0" step="0.01" value={form.shippingCharge} onChange={(e) => setForm({ ...form, shippingCharge: e.target.value })}/></label><label>Due date<input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })}/></label><label>Transporter<input value={form.transporter} onChange={(e) => setForm({ ...form, transporter: e.target.value })}/></label><label>L.R. no.<input value={form.lrNumber} onChange={(e) => setForm({ ...form, lrNumber: e.target.value })}/></label><label>Vehicle no.<input value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}/></label><label>Challan no.<input value={form.challanNumber} onChange={(e) => setForm({ ...form, challanNumber: e.target.value })}/></label></div><label className="ui-field-full">Public note<textarea rows="2" value={form.publicNote} onChange={(e) => setForm({ ...form, publicNote: e.target.value })}/></label></section>
    <div className="billing-form-summary"><div><span>Subtotal</span><strong>{formatINR(totals.subtotal)}</strong></div><div><span>Tax</span><strong>{formatINR(totals.tax)}</strong></div><div><span>Grand total</span><strong>{formatINR(totals.total)}</strong></div></div>
    <div className="billing-form-actions"><button className="ui-btn ui-btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Save draft & preview'}</button></div>
  </form></Reveal>;
}

function SettingsPanel({ settings, onSaved }) {
  const [form, setForm] = useState(settings); const [saving, setSaving] = useState(false); const [message, setMessage] = useState('');
  useEffect(() => setForm(settings), [settings]);
  if (!form) return <div className="admin-list-state">Loading invoice settings…</div>;
  const save = async (e) => { e.preventDefault(); setSaving(true); setMessage(''); try { const p = await updateAdminInvoiceSettings(form); onSaved(p.data); setMessage('Invoice defaults saved. New invoices will use these values; old finalized invoices stay unchanged.'); } catch (err) { setMessage(err.message); } finally { setSaving(false); } };
  return <Reveal><form className="billing-form settings-form" onSubmit={save}><div className="billing-form-title"><div><div className="panel-kicker">SAVED DEFAULTS</div><h2>Invoice Settings</h2><p>These values are auto-filled into every new online and manual invoice. Change them here only when Selco's business details change.</p></div><img className="settings-logo-preview" src={form.logoUrl || '/selco-logo.jpeg'} alt="Selco logo"/></div>{message && <div className={`form-alert ${message.startsWith('Invoice defaults') ? 'success' : 'error'}`}>{message}</div>}
    <section className="billing-form-section"><h3>Company identity</h3><div className="ui-form-grid three"><label>Company name<input required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })}/></label><label>GSTIN<input value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}/></label><label>Udyam no.<input value={form.udyamNumber} onChange={(e) => setForm({ ...form, udyamNumber: e.target.value.toUpperCase() })}/></label><label>Website<input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })}/></label><label>Email<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></label><label>Phone numbers <span>comma-separated</span><input value={(form.phoneNumbers || []).join(', ')} onChange={(e) => setForm({ ...form, phoneNumbers: e.target.value.split(',').map((v) => v.trim()) })}/></label></div><div className="ui-form-grid two"><label>Address lines <span>one per line</span><textarea rows="3" value={(form.addressLines || []).join('\n')} onChange={(e) => setForm({ ...form, addressLines: e.target.value.split('\n') })}/></label><div className="ui-form-grid two"><label>City<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}/></label><label>State<input required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}/></label><label>PIN<input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })}/></label><label>State code<input value={form.stateCode} onChange={(e) => setForm({ ...form, stateCode: e.target.value })}/></label></div></div></section>
    <section className="billing-form-section"><h3>Bank & tax defaults</h3><div className="ui-form-grid four"><label>Bank name<input value={form.bank?.bankName || ''} onChange={(e) => setForm({ ...form, bank: { ...form.bank, bankName: e.target.value } })}/></label><label>Account number<input value={form.bank?.accountNumber || ''} onChange={(e) => setForm({ ...form, bank: { ...form.bank, accountNumber: e.target.value } })}/></label><label>Branch<input value={form.bank?.branch || ''} onChange={(e) => setForm({ ...form, bank: { ...form.bank, branch: e.target.value } })}/></label><label>IFSC<input value={form.bank?.ifsc || ''} onChange={(e) => setForm({ ...form, bank: { ...form.bank, ifsc: e.target.value.toUpperCase() } })}/></label><label>Default GST %<input type="number" min="0" max="100" step="0.01" value={form.defaultGstRate} onChange={(e) => setForm({ ...form, defaultGstRate: e.target.value })}/></label><label>Payment term<input value={form.defaultPaymentTerm} onChange={(e) => setForm({ ...form, defaultPaymentTerm: e.target.value })}/></label><label>Tax invoice prefix<input value={form.numbering?.taxInvoicePrefix || ''} onChange={(e) => setForm({ ...form, numbering: { ...form.numbering, taxInvoicePrefix: e.target.value } })}/></label><label>Proforma prefix<input value={form.numbering?.proformaPrefix || ''} onChange={(e) => setForm({ ...form, numbering: { ...form.numbering, proformaPrefix: e.target.value } })}/></label></div></section>
    <section className="billing-form-section"><h3>Terms & footer</h3><div className="ui-form-grid two"><label>Terms <span>one per line</span><textarea rows="5" value={(form.defaultTerms || []).join('\n')} onChange={(e) => setForm({ ...form, defaultTerms: e.target.value.split('\n') })}/></label><div><label>Jurisdiction<input value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}/></label><label>Industrial-use text<input value={form.industrialUseText} onChange={(e) => setForm({ ...form, industrialUseText: e.target.value })}/></label><label>Authorized signatory label<input value={form.authorizedSignatoryLabel} onChange={(e) => setForm({ ...form, authorizedSignatoryLabel: e.target.value })}/></label></div></div></section><div className="billing-form-actions"><button className="ui-btn ui-btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save invoice defaults'}</button></div>
  </form></Reveal>;
}

function CustomersPanel({ customers, onSaved }) {
  return <Reveal><div className="billing-form"><div className="billing-form-title"><div><div className="panel-kicker">OFFLINE CUSTOMERS</div><h2>Saved billing customers</h2><p>Customers saved while creating manual invoices appear here and can be reused without retyping GST and address details.</p></div></div><div className="saved-customer-grid">{customers.length === 0 ? <div className="admin-list-state">No saved offline customers yet. Save one from the manual invoice form.</div> : customers.map((c) => <article key={c._id}><strong>{c.companyName || c.name}</strong><span>{c.name}</span><span>{c.gstin || 'No GSTIN'}</span><small>{c.state}{c.phone ? ` · ${c.phone}` : ''}</small></article>)}</div></div></Reveal>;
}

export default function AdminInvoices() {
  const [tab, setTab] = useState('INVOICES'); const [settings, setSettings] = useState(null); const [customers, setCustomers] = useState([]); const [selected, setSelected] = useState(null); const [editing, setEditing] = useState(null); const [refreshToken, setRefreshToken] = useState(0); const [error, setError] = useState('');
  const loadBase = async () => { try { const [s,c] = await Promise.all([getAdminInvoiceSettings(), getAdminBillingCustomers()]); setSettings(s.data); setCustomers(c.data || []); } catch (e) { setError(e.message); } };
  useEffect(() => { loadBase(); }, []);
  const chooseInvoice = async (row) => { setError(''); try { const p = await getAdminInvoice(row.invoiceNumber || row._id); setSelected(p.data); } catch (e) { setError(e.message); } };
  const changed = (invoice) => { setSelected(invoice); setRefreshToken((n) => n + 1); };
  const savedDraft = (invoice) => { changed(invoice); setEditing(null); setTab('INVOICES'); };
  return <section className="admin-invoices-page"><div className="shell admin-head"><div className="eyebrow">SELCO ACCOUNTS</div><h1>Billing & Invoice Desk</h1><p>Automatic invoices for online orders and fast manual billing for offline, phone and WhatsApp customers — both using the same fixed Selco invoice template.</p></div>
    <div className="shell billing-tabs">{[['INVOICES','Invoices'],['NEW','New manual invoice'],['SETTINGS','Invoice settings'],['CUSTOMERS','Saved customers']].map(([key,label]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => { setTab(key); if (key !== 'NEW') setEditing(null); }}>{label}</button>)}</div>
    <div className="shell">{error && <div className="form-alert error">{error}</div>}
      {tab === 'INVOICES' && <div className="billing-desk-layout"><InvoiceList onSelect={chooseInvoice} selectedId={selected?._id} refreshToken={refreshToken}/><InvoiceDetail invoice={selected} onChanged={changed} onEdit={(invoice) => { setEditing(invoice); setTab('NEW'); }}/></div>}
      {tab === 'NEW' && <ManualInvoiceForm settings={settings} customers={customers} editing={editing} onSaved={savedDraft} onCustomerSaved={(c) => { setCustomers((list) => [c, ...list]); }}/>} 
      {tab === 'SETTINGS' && <SettingsPanel settings={settings} onSaved={setSettings}/>} 
      {tab === 'CUSTOMERS' && <CustomersPanel customers={customers} onSaved={() => {}}/>}
    </div>
  </section>;
}
