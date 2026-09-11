import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { FactoryIcon, RulerIcon, ShieldIcon } from '../components/Icons';
import { createQuote, getCategories, getProduct, getSpecifications } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { isStaffUser } from '../lib/roles';

function fieldValueFromProduct(spec) {
  if (!spec) return '';
  if (spec.valueType === 'MEASUREMENT') return spec.value?.amount ?? '';
  if (spec.valueType === 'BOOLEAN') return spec.value === true ? 'true' : spec.value === false ? 'false' : '';
  return spec.value ?? '';
}

function DynamicSpecificationField({ definition, value, onChange, disabled = false }) {
  const id = `spec-${definition.key}`;
  const required = Boolean(definition.required);
  const label = <>{definition.name}{required && <sup>*</sup>}</>;

  if (definition.valueType === 'SELECT') {
    return <label htmlFor={id}>{label}<select id={id} required={required} disabled={disabled} value={value ?? ''} onChange={(event) => onChange(event.target.value)}><option value="">Select</option>{(definition.allowedValues || []).map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
  }
  if (definition.valueType === 'BOOLEAN') {
    return <label htmlFor={id}>{label}<select id={id} required={required} disabled={disabled} value={value ?? ''} onChange={(event) => onChange(event.target.value)}><option value="">Select</option><option value="true">Yes</option><option value="false">No</option></select></label>;
  }
  if (definition.valueType === 'MEASUREMENT') {
    return <label htmlFor={id}>{label}<div className="measurement-input"><input id={id} required={required} disabled={disabled} type="number" step="any" min={definition.validation?.min} max={definition.validation?.max} value={value ?? ''} onChange={(event) => onChange(event.target.value)} placeholder={`Enter ${definition.name.toLowerCase()}`} /><span>{definition.unit}</span></div></label>;
  }
  if (definition.valueType === 'NUMBER') {
    return <label htmlFor={id}>{label}<input id={id} required={required} disabled={disabled} type="number" step="any" min={definition.validation?.min} max={definition.validation?.max} value={value ?? ''} onChange={(event) => onChange(event.target.value)} placeholder={`Enter ${definition.name.toLowerCase()}`} /></label>;
  }
  return <label htmlFor={id}>{label}<input id={id} required={required} disabled={disabled} value={value ?? ''} minLength={definition.validation?.minLength} maxLength={definition.validation?.maxLength} onChange={(event) => onChange(event.target.value)} placeholder={`Enter ${definition.name.toLowerCase()}`} /></label>;
}

export default function Quote() {
  const { user } = useAuth();
  const staff = isStaffUser(user);
  const [searchParams] = useSearchParams();
  const productIdentifier = searchParams.get('product');
  const requestedQuantity = searchParams.get('quantity') || '';
  const requestedType = searchParams.get('type') === 'bulk' ? 'BULK_PRICE' : 'CUSTOM_CONFIGURATION';

  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [definitions, setDefinitions] = useState([]);
  const [specValues, setSpecValues] = useState({});
  const [categoryLoading, setCategoryLoading] = useState(true);
  const [categoryError, setCategoryError] = useState('');
  const [specLoading, setSpecLoading] = useState(false);
  const [preselectedProduct, setPreselectedProduct] = useState(null);
  const [quantity, setQuantity] = useState(requestedQuantity);
  const [requestType, setRequestType] = useState(requestedType);
  const [contact, setContact] = useState({ name: '', companyName: '', phone: '' });
  const [application, setApplication] = useState('');
  const [machineDetails, setMachineDetails] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdQuote, setCreatedQuote] = useState(null);

  useEffect(() => {
    if (!user) return;
    setContact({ name: user.name || '', companyName: user.companyName || '', phone: user.phone || '' });
  }, [user]);

  useEffect(() => {
    let cancelled = false;
    getCategories()
      .then((response) => {
        if (cancelled) return;
        setCategories(response.data || []);
        if (!productIdentifier && response.data?.length === 1) setSelectedCategory(response.data[0].slug);
      })
      .catch((error) => { if (!cancelled) setCategoryError(error.message); })
      .finally(() => { if (!cancelled) setCategoryLoading(false); });
    return () => { cancelled = true; };
  }, [productIdentifier]);

  useEffect(() => {
    if (!productIdentifier) return undefined;
    let cancelled = false;
    getProduct(productIdentifier)
      .then((response) => {
        if (cancelled) return;
        const product = response.data;
        setPreselectedProduct(product);
        if (product?.category?.slug) setSelectedCategory(product.category.slug);
        if (!requestedQuantity && product?.moq) setQuantity(String(product.moq));
        if (requestedType === 'BULK_PRICE') setRequestType('BULK_PRICE');
        else if (product?.sellingMode === 'STANDARD') setRequestType('BULK_PRICE');
      })
      .catch(() => { if (!cancelled) setPreselectedProduct(null); });
    return () => { cancelled = true; };
  }, [productIdentifier, requestedQuantity, requestedType]);

  useEffect(() => {
    if (!selectedCategory) {
      setDefinitions([]);
      return undefined;
    }
    let cancelled = false;
    setSpecLoading(true);
    getSpecifications(selectedCategory)
      .then((response) => {
        if (cancelled) return;
        const loaded = response.data || [];
        setDefinitions(loaded);
        const productSpecs = new Map((preselectedProduct?.specifications || []).map((spec) => [spec.key, spec]));
        const prefill = {};
        for (const definition of loaded) {
          const productSpec = productSpecs.get(definition.key);
          if (productSpec) prefill[definition.key] = fieldValueFromProduct(productSpec);
        }
        setSpecValues(prefill);
      })
      .catch(() => { if (!cancelled) { setDefinitions([]); setSpecValues({}); } })
      .finally(() => { if (!cancelled) setSpecLoading(false); });
    return () => { cancelled = true; };
  }, [selectedCategory, preselectedProduct]);

  const selectedCategoryName = useMemo(() => categories.find((item) => item.slug === selectedCategory)?.name || '', [categories, selectedCategory]);
  const isBulk = requestType === 'BULK_PRICE';

  const submit = async (event) => {
    event.preventDefault();
    setSubmitError('');
    if (!user) {
      setSubmitError('Sign in or create an account before submitting a quotation request.');
      return;
    }

    setSubmitting(true);
    try {
      const specifications = definitions
        .filter((definition) => specValues[definition.key] !== undefined && specValues[definition.key] !== '')
        .map((definition) => {
          let value = specValues[definition.key];
          if (definition.valueType === 'BOOLEAN') value = value === 'true';
          if (definition.valueType === 'NUMBER') value = Number(value);
          if (definition.valueType === 'MEASUREMENT') value = { amount: Number(value), unit: definition.unit };
          return { definitionId: definition._id, value };
        });

      const response = await createQuote({
        requestType,
        productId: preselectedProduct?._id || undefined,
        category: selectedCategory,
        quantity: Number(quantity),
        contact,
        specifications,
        application,
        machineDetails,
        additionalRequirements
      });
      setCreatedQuote(response.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (staff) {
    return <section className="section staff-customer-action-block"><div className="shell"><div className="staff-action-card"><span>STAFF ACCOUNT</span><h1>Customer quotation requests are disabled for staff.</h1><p>Use the catalogue for technical reference and the Admin Console for quotation review and operational work. Staff accounts cannot create customer quotes, carts, or orders.</p><div><Button to="/admin">Open Admin Console</Button><Button to="/products" variant="outline">View catalogue</Button></div></div></div></section>;
  }

  if (createdQuote) {
    return <section className="section quote-success"><div className="shell"><div className="success-box"><span>QUOTE REQUESTED</span><h1>Request {createdQuote.quoteNumber} is with Selco.</h1><p>Your request has been submitted to Selco. Sales can review the requirement, send commercial pricing with a validity date, and you can accept or decline the quotation from your account.</p><div className="success-actions"><Button to={`/quotes/${createdQuote.quoteNumber}`}>View request</Button><Button to="/account?tab=quotes" variant="outline">My quotations</Button></div></div></div></section>;
  }

  return (
    <>
      <section className="page-hero quote-hero"><div className="shell quote-hero-grid"><div><div className="eyebrow light-eyebrow">Request a quotation</div><h1>Tell us exactly<br />what you need.</h1><p>Custom specifications and bulk-price requests now enter Selco's real quotation workflow.</p></div><div className="quote-hero-points"><span><RulerIcon /> Dynamic dimensions</span><span><ShieldIcon /> Locked acceptance</span><span><FactoryIcon /> Staff review</span></div></div></section>
      <section className="section quote-section">
        <div className="shell quote-layout">
          <aside className="quote-aside"><span>QUOTE WORKFLOW</span><ol><li className="active"><b>01</b> Requirements</li><li><b>02</b> Under review</li><li><b>03</b> Quote sent</li><li><b>04</b> Acceptance</li><li><b>05</b> Payment & order</li></ol><p>Your request moves through review, quotation and acceptance while preserving the submitted technical requirement.</p></aside>
          <form className="quote-form" onSubmit={submit}>
            {preselectedProduct && <div className="quote-product-context"><span>Request started from product</span><strong>{preselectedProduct.name}</strong><small>{preselectedProduct.category?.name}</small></div>}

            <div className="form-section"><div className="form-section-title"><span>01</span><div><h2>Request type</h2><p>Choose whether you need a different configuration or better pricing for a listed product.</p></div></div><div className="quote-type-toggle"><button type="button" disabled={preselectedProduct?.sellingMode === 'STANDARD'} className={!isBulk ? 'active' : ''} onClick={() => setRequestType('CUSTOM_CONFIGURATION')}><strong>Custom configuration</strong><span>Different dimensions or technical requirements</span></button><button type="button" disabled={!preselectedProduct || preselectedProduct?.sellingMode === 'CUSTOM'} className={isBulk ? 'active' : ''} onClick={() => { setRequestType('BULK_PRICE'); if (preselectedProduct?.moq && Number(quantity || 0) < preselectedProduct.moq) setQuantity(String(preselectedProduct.moq)); }}><strong>Bulk pricing</strong><span>Better commercial price for the listed configuration</span></button></div></div>

            <div className="form-section"><div className="form-section-title"><span>02</span><div><h2>Contact details</h2><p>The email is tied to the authenticated account; name, phone and company are snapshotted with this request.</p></div></div>{user ? <div className="field-grid"><label>Contact name<input required value={contact.name} onChange={(e) => setContact((current) => ({ ...current, name: e.target.value }))} /></label><label>Company name<input value={contact.companyName} onChange={(e) => setContact((current) => ({ ...current, companyName: e.target.value }))} placeholder="Optional" /></label><label>Email<input disabled value={user.email} /></label><label>Phone<input required value={contact.phone} onChange={(e) => setContact((current) => ({ ...current, phone: e.target.value }))} placeholder="+91" /></label></div> : <div className="quote-login-required"><strong>Account required to submit</strong><p>You can configure the request while logged out, but quotation records belong to a customer account.</p><Link to="/login" state={{ from: `${window.location.pathname}${window.location.search}` }}>Sign in</Link><span>or</span><Link to="/register">Create account</Link></div>}</div>

            <div className="form-section"><div className="form-section-title"><span>03</span><div><h2>Product category</h2><p>Select the product family that best matches the requirement.</p></div></div><div className="field-grid"><label className="full">Category<select required disabled={categoryLoading || Boolean(preselectedProduct)} value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}><option value="">{categoryLoading ? 'Loading categories…' : 'Select product category'}</option>{categories.map((category) => <option key={category._id} value={category.slug}>{category.name}</option>)}</select></label></div>{categoryError && <div className="dynamic-form-placeholder error-text">Could not load categories: {categoryError}</div>}{selectedCategoryName && <div className="live-data-note">Specifications configured for <strong>{selectedCategoryName}</strong> are shown below.</div>}</div>

            <div className="form-section"><div className="form-section-title"><span>04</span><div><h2>Technical specification</h2><p>{isBulk ? 'Bulk pricing uses the listed product configuration and stores a snapshot of it.' : 'Fields change automatically by category and are validated again when the request is submitted.'}</p></div></div>
              {!selectedCategory && <div className="dynamic-form-placeholder">Select a category to load its common and category-specific specifications.</div>}
              {selectedCategory && specLoading && <div className="dynamic-form-placeholder">Loading specification definitions…</div>}
              {selectedCategory && !specLoading && definitions.length === 0 && <div className="dynamic-form-placeholder">No active specification definitions are configured for this category yet.</div>}
              {!specLoading && definitions.length > 0 && <div className="field-grid thirds dynamic-spec-grid">{definitions.map((definition) => <DynamicSpecificationField key={definition._id} definition={definition} disabled={isBulk} value={specValues[definition.key]} onChange={(value) => setSpecValues((current) => ({ ...current, [definition.key]: value }))} />)}</div>}
            </div>

            <div className="form-section"><div className="form-section-title"><span>05</span><div><h2>Application & quantity</h2><p>Context helps Selco review production feasibility and commercial pricing.</p></div></div><div className="field-grid"><label>Quantity<input required min={isBulk && preselectedProduct?.moq ? preselectedProduct.moq : 1} type="number" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="Required units" /></label><label>Machine / model<input value={machineDetails} onChange={(event) => setMachineDetails(event.target.value)} placeholder="If relevant" /></label><label className="full">Application<textarea rows="4" value={application} onChange={(event) => setApplication(event.target.value)} placeholder="What material are you cutting? Describe the machine and cutting process where relevant." /></label><label className="full">Additional requirements<textarea rows="4" value={additionalRequirements} onChange={(event) => setAdditionalRequirements(event.target.value)} placeholder="Edge preference, tolerance, delivery notes or any other information." /></label></div></div>

            {submitError && <div className="form-alert error">{submitError}</div>}
            <div className="quote-submit"><div><strong>{user ? 'This creates a real quotation record.' : 'Sign in before final submission.'}</strong><p>Acceptance later locks the quote. Payment and conversion to an order remain separate later milestones.</p></div><Button type="submit" disabled={submitting}>{submitting ? 'Submitting…' : isBulk ? 'Request better price' : 'Submit quote request'}</Button></div>
          </form>
        </div>
      </section>
    </>
  );
}
