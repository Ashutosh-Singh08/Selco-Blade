import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../components/Button';
import { track } from '../components/Analytics';
import Enquiry from '../components/Enquiry';
import { formatSpecificationValue } from '../lib/product';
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
  const [searchParams] = useSearchParams();
  return <QuoteRequest key={searchParams.toString()} searchParams={searchParams} />;
}

function QuoteRequest({ searchParams }) {
  const { user, loading } = useAuth();
  const staff = isStaffUser(user);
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
  const [requestType, setRequestType] = useState('CUSTOM_CONFIGURATION');
  const [contact, setContact] = useState({ name: '', companyName: '', phone: '' });
  const [application, setApplication] = useState('');
  const [machineDetails, setMachineDetails] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState(() => (searchParams.get('notes') || '').slice(0, 4000));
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
        if (!requestedQuantity && product?.moq) setQuantity((current) => current || String(product.moq));
        if (product?.sellingMode === 'STANDARD' || (requestedType === 'BULK_PRICE' && product?.sellingMode === 'BOTH')) setRequestType('BULK_PRICE');
      })
      .catch(() => { if (!cancelled) setPreselectedProduct(null); });
    return () => { cancelled = true; };
  }, [productIdentifier, requestedQuantity, requestedType]);

  useEffect(() => {
    if (!selectedCategory) {
      setDefinitions([]);
      setSpecLoading(false);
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
      track('generate_lead', { method:'quotation' });
      setCreatedQuote(response.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (staff) {
    return <section className="section staff-customer-action-block"><div className="shell"><div className="staff-action-card"><span>Staff account</span><h1>Quotes are for customer accounts.</h1><p>Review existing requests in the Admin Console or browse the catalogue for specifications.</p><div><Button to="/admin">Open Admin Console</Button><Button to="/products" variant="outline">View catalogue</Button></div></div></div></section>;
  }

  if (createdQuote) {
    return <section className="section quote-success"><div className="shell"><div className="success-box"><span>Quote requested</span><h1>We’ve received request {createdQuote.quoteNumber}.</h1><p>Selco will review your requirements. You can track the request and accept or decline the quote in your account.</p><div className="success-actions"><Button to={`/quotes/${createdQuote.quoteNumber}`}>View request</Button><Button to="/account?tab=quotes" variant="outline">My quotations</Button></div></div></div></section>;
  }

  const returnParams = new URLSearchParams(searchParams);
  if (additionalRequirements) returnParams.set('notes', additionalRequirements);
  else returnParams.delete('notes');
  if (quantity) returnParams.set('quantity', quantity);
  else returnParams.delete('quantity');
  returnParams.set('type', isBulk ? 'bulk' : 'custom');
  const loginState = { from: `/quote?${returnParams}` };

  return (
    <>
      <section className="page-hero quote-hero selco-lead-hero">
        <div className="shell">
          <div className="eyebrow light-eyebrow">Custom blades & bulk pricing</div>
          <h1>Request a quotation.</h1>
          <p>Ask a quick question or sign in for a written quote you can review and accept in your account.</p>
        </div>
      </section>
      <section className="section quote-section selco-quote">
        <div className="shell quote-layout">
          <aside className="quote-aside">
            <span>How to get a quote</span>
            <ol><li className="active"><b>01</b> Share your requirements</li><li><b>02</b> Selco checks the fit and price</li><li><b>03</b> Review your quote</li></ol>
            <p>Not sure of the dimensions? Include your machine model and the material you cut.</p>
          </aside>
          <div className="quote-options">
            {!loading && (
              <Enquiry product={preselectedProduct} quantity={quantity} onQuantityChange={setQuantity}
                notes={additionalRequirements} onNotesChange={setAdditionalRequirements} />
            )}
            <form className="quote-form" onSubmit={submit}>
              <div className="formal-quote-heading">
                <h2>Formal quotation</h2>
                {!loading && !user && <Link to="/login" state={loginState}>Sign in to submit →</Link>}
              </div>
              {preselectedProduct && <div className="quote-product-context"><span>Selected blade</span><strong><Link to={`/products/${encodeURIComponent(preselectedProduct.slug || preselectedProduct._id)}`}>{preselectedProduct.name}</Link></strong><small>{preselectedProduct.category?.name}</small></div>}

              <div className="form-section">
                <div className="form-section-title"><span>01</span><div><h2>Request type</h2><p>Choose a custom blade or ask about pricing for a larger order.</p></div></div>
                <div className="quote-type-toggle">
                  <button type="button" disabled={preselectedProduct?.sellingMode === 'STANDARD'} aria-pressed={!isBulk} className={!isBulk ? 'active' : ''} onClick={() => setRequestType('CUSTOM_CONFIGURATION')}>
                    <strong>Custom blade</strong><span>Specify dimensions, material or edge</span>
                  </button>
                  <button type="button" disabled={!preselectedProduct || preselectedProduct.sellingMode === 'CUSTOM'} aria-pressed={isBulk} className={isBulk ? 'active' : ''} onClick={() => {
                    setRequestType('BULK_PRICE');
                    if (Number(quantity) < preselectedProduct.moq) setQuantity(String(preselectedProduct.moq));
                  }}>
                    <strong>Bulk pricing</strong><span>Order more of the same size and finish</span>
                  </button>
                </div>
                {!preselectedProduct && <div className="live-data-note">For bulk pricing, <Link to="/products">choose a product in the catalogue</Link> first.</div>}
              </div>

              <div className="form-section">
                <div className="form-section-title"><span>02</span><div><h2>Contact details</h2><p>Who should we contact about this quote?</p></div></div>
                {user ? (
                  <div className="field-grid">
                    <label>Contact name<input required autoComplete="name" value={contact.name} onChange={(e) => setContact((current) => ({ ...current, name: e.target.value }))} /></label>
                    <label>Company name<input autoComplete="organization" value={contact.companyName} onChange={(e) => setContact((current) => ({ ...current, companyName: e.target.value }))} placeholder="Optional" /></label>
                    <label>Email<input disabled value={user.email} /></label>
                    <label>Phone<input required type="tel" autoComplete="tel" value={contact.phone} onChange={(e) => setContact((current) => ({ ...current, phone: e.target.value }))} placeholder="+91" /></label>
                  </div>
                ) : (
                  <div className="quote-login-required"><strong>Sign in before completing the form</strong><p>Your account keeps your quotes and replies together.</p><Link to="/login" state={loginState}>Sign in</Link><span>or</span><Link to="/register">Create account</Link></div>
                )}
              </div>

              <div className="form-section">
                <div className="form-section-title"><span>03</span><div><h2>Product category</h2><p>Choose the blade family closest to your needs.</p></div></div>
                <div className="field-grid"><label className="full">Category
                  <select required disabled={categoryLoading || Boolean(preselectedProduct)} value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
                    <option value="">{categoryLoading ? 'Loading categories…' : 'Select product category'}</option>
                    {categories.map((category) => <option key={category._id} value={category.slug}>{category.name}</option>)}
                  </select>
                </label></div>
                {categoryError && <div className="dynamic-form-placeholder error-text">Categories are unavailable. Please try again or use the quick enquiry above.</div>}
              </div>

              <div className="form-section">
                <div className="form-section-title"><span>04</span><div><h2>Blade specifications</h2><p>{isBulk ? 'These are the listed specifications for your order.' : 'Enter the measurements you know. Marked fields are required.'}</p></div></div>
                {isBulk ? (
                  <div className="spec-table">
                    {preselectedProduct.specifications?.length ? preselectedProduct.specifications.map((spec) => <div key={spec.key}><span>{spec.name}</span><strong>{formatSpecificationValue(spec)}</strong></div>) : <p>Use the standard size for {preselectedProduct.name}.</p>}
                  </div>
                ) : (
                  <>
                    {!selectedCategory && <div className="dynamic-form-placeholder">Choose a category to see the measurements we need.</div>}
                    {selectedCategory && specLoading && <div className="dynamic-form-placeholder">Loading specifications…</div>}
                    {selectedCategory && !specLoading && !definitions.length && <div className="dynamic-form-placeholder">Include your dimensions for {selectedCategoryName || 'this blade'} under additional requirements.</div>}
                    {!specLoading && definitions.length > 0 && <div className="field-grid thirds dynamic-spec-grid">{definitions.map((definition) => <DynamicSpecificationField key={definition._id} definition={definition} value={specValues[definition.key]} onChange={(value) => setSpecValues((current) => ({ ...current, [definition.key]: value }))} />)}</div>}
                  </>
                )}
              </div>

              <div className="form-section">
                <div className="form-section-title"><span>05</span><div><h2>Application & quantity</h2><p>Tell us what you cut and how many units you need.</p></div></div>
                <div className="field-grid">
                  <label>Quantity<input required min={isBulk && preselectedProduct?.moq ? preselectedProduct.moq : 1} type="number" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="Required units" /></label>
                  <label>Machine / model<input value={machineDetails} onChange={(event) => setMachineDetails(event.target.value)} placeholder="If relevant" /></label>
                  <label className="full">Application<textarea rows="3" value={application} onChange={(event) => setApplication(event.target.value)} placeholder="Material, thickness and cutting process" /></label>
                  <label className="full">Additional requirements<textarea rows="3" maxLength={4000} value={additionalRequirements} onChange={(event) => setAdditionalRequirements(event.target.value)} placeholder="Edge preference, tolerance or delivery notes" /></label>
                </div>
              </div>
              {submitError && <div className="form-alert error" role="alert">{submitError}</div>}
              <div className="quote-submit">
                <div><strong>Review your details before sending.</strong><p>Requesting a quote does not place an order.</p></div>
                {user ? <Button type="submit" disabled={submitting || specLoading || categoryLoading}>{submitting ? 'Submitting…' : isBulk ? 'Request bulk pricing' : 'Submit quote request'}</Button> : <Button to="/login" state={loginState}>Sign in to submit</Button>}
              </div>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
