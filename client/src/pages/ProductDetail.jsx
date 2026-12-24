import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import Enquiry from '../components/Enquiry';
import { ProductPhoto, productSummary, sellingLabel } from '../components/ProductCard';
import { InlineError } from '../components/AsyncState';
import { ArrowRight, RulerIcon } from '../components/Icons';
import { formatINR } from '../lib/format';
import { getProduct } from '../lib/api';
import { usePageData } from '../lib/pageData';
import {
  canPurchase,
  canRequestQuote,
  firstBulkQuantity,
  formatSpecificationValue,
  primaryImage,
  productCategoryName,
  productPrice
} from '../lib/product';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { isStaffUser } from '../lib/roles';

const keySpecs = ['length', 'width', 'diameter', 'bore', 'thickness', 'edge_type', 'tpi', 'material', 'quality_grade', 'joint_type', 'shape', 'usage'];

function selectionAdvice(product, specs) {
  const value = (key) => formatSpecificationValue(specs.find((item) => item.key === key));
  const name = `${product.name} ${value('shape')} ${value('edge_type')}`;
  if (/round|circle|circular/i.test(name)) {
    const diameter = value('diameter');
    return `Check the ${diameter === '—' ? '' : `${diameter} `}outside diameter against your machine’s blade clearance. Confirm the centre bore, mounting holes and blade thickness as well as the material you cut.`;
  }
  if (/toothed|serrated/i.test(name)) return 'Match the tooth pitch and edge profile to your existing blade. Include the material thickness and teeth per inch (TPI) when asking about a replacement.';
  if (/leather/i.test(name)) return 'For leather splitting, tell us the hide thickness and the finished gauge you need. Check loop length, width and thickness against the splitter’s specification.';
  if (/eva|foam/i.test(name)) return 'For sheet splitting, include the foam density, starting thickness and target sheet thickness. Share the machine model so we can check the blade dimensions.';
  if (/tissue/i.test(name)) return 'For tissue converting, specify whether you split rolls or cut sheets. Include the number of plies, roll or stack dimensions and the blade size specified for your line.';
  if (/band\s*knife|band\s*knives/i.test(`${name} ${productCategoryName(product)}`)) return 'Check the full loop length, width and thickness in your machine manual. If you need a different edge, describe the material and the finish you want.';
  return 'Compare the blade dimensions and mounting arrangement with your machine manual. For help choosing a replacement, share the model, material and thickness you cut.';
}

function Datasheet({ product, specs, applications, advice }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const summary = productSummary(product);
  const sheet = [
    'SELCO BLADE INDUSTRIES  /  PRODUCT DATASHEET',
    product.name,
    product.sku && `SKU: ${product.sku}`,
    `${productCategoryName(product)} · ${sellingLabel(product)}`,
    `Minimum order: ${product.moq || 1}`,
    `\n${summary}`,
    product.description !== summary && product.description,
    applications.length > 0 && `Applications: ${applications.map((item) => item.name).join(', ')}`,
    '\nSPECIFICATIONS',
    specs.length ? specs.map((spec) => `${spec.name}: ${formatSpecificationValue(spec)}`).join('\n') : 'Confirm dimensions with Selco before ordering.',
    '\nSELECTION GUIDE',
    advice,
    `\n${origin}/products/${encodeURIComponent(product.slug || product._id)}`
  ].filter(Boolean).join('\n');

  return (
    <div className="datasheet-actions">
      <a download={`selco-${product.slug || product.sku || product._id}.txt`} href={`data:text/plain;charset=utf-8,${encodeURIComponent(sheet)}`}>Download datasheet (TXT)</a>
      <button type="button" onClick={() => window.print()}>Print / Save PDF</button>
    </div>
  );
}

function ProductView({ product }) {
  const minimum = Math.max(Number(product.moq) || 1, 1);
  const [quantity, setQuantity] = useState(String(minimum));
  const [notes, setNotes] = useState('');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [cartError, setCartError] = useState('');
  const [selectedUrl, setSelectedUrl] = useState('');
  const image = product.images?.find((entry) => entry.url === selectedUrl) || primaryImage(product);
  const { addItem } = useCart();
  const { user, loading } = useAuth();
  const staff = isStaffUser(user);
  const buyable = canPurchase(product);
  const quoteable = canRequestQuote(product);
  const bulkFrom = firstBulkQuantity(product);
  const qty = Math.max(minimum, Number(quantity) || minimum);
  const summary = productSummary(product);
  const applications = (product.applications || []).filter((item) => item?.slug && item.status !== 'INACTIVE');
  const specs = (product.specifications || []).filter((spec) => spec.definitionStatus !== 'INACTIVE' && formatSpecificationValue(spec) !== '—');
  const highlights = keySpecs.map((key) => specs.find((spec) => spec.key === key)).filter(Boolean).slice(0, 4);
  const advice = selectionAdvice(product, specs);
  const categoryPath = product.category?.slug && `/categories/${encodeURIComponent(product.category.slug)}`;

  function quoteLink(type) {
    const params = new URLSearchParams({ product: product.slug || product._id, quantity: qty, type });
    if (notes.trim()) params.set('notes', notes.trim());
    return `/quote?${params}`;
  }

  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(false), 2200);
    return () => window.clearTimeout(timer);
  }, [added]);

  async function addToCart() {
    setCartError('');
    setAdding(true);
    try {
      const success = await addItem(product, qty);
      if (success) setAdded(true);
      else setCartError('Could not add this item to your cart. Please try again.');
    } finally {
      setAdding(false);
    }
  }

  return (
    <section className="product-detail section selco-detail">
      <div className="shell">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/products">Products</Link><span>/</span>
          {categoryPath && <><Link to={categoryPath}>{productCategoryName(product)}</Link><span>/</span></>}
          <strong aria-current="page">{product.name}</strong>
        </nav>
        <div className="product-detail-grid">
          <div className="product-detail-media">
            <div className="product-detail-visual">
              <ProductPhoto product={product} image={image} detail />
            </div>
            {product.images?.length > 1 && (
              <div className="product-gallery-thumbs" role="group" aria-label="Product views">
                {product.images.map((entry, index) => (
                  <button key={entry.url} type="button" className={image === entry ? 'active' : ''} aria-pressed={image === entry}
                    aria-label={`Show ${entry.alt || product.name}, view ${index + 1}`} onClick={() => setSelectedUrl(entry.url)}>
                    <ProductPhoto product={product} image={entry} thumbnail />
                  </button>
                ))}
              </div>
            )}
            <Datasheet product={product} specs={specs} applications={applications} advice={advice} />
          </div>

          <div className="product-config-panel">
            <div className="product-kicker">{productCategoryName(product)} {product.sku && ` / ${product.sku}`}</div>
            <h1>{product.name}</h1>
            <p className="detail-copy">{summary}</p>
            <div className="selling-mode"><span>{sellingLabel(product)}</span><a href="#specifications">View specifications ↓</a></div>
            {highlights.length > 0 && (
              <div className="detail-spec-summary">
                {highlights.map((spec) => <div key={spec.key}><span>{spec.name}</span><strong>{formatSpecificationValue(spec)}</strong></div>)}
              </div>
            )}
            <div className="price-block">
              <div><span>{buyable ? 'Price per unit' : 'Custom size'}</span><strong>{buyable ? formatINR(productPrice(product)) : 'Price on request'}</strong></div>
              <div className="moq-chip">Min. order: {minimum}</div>
            </div>
            {staff && <div className="staff-storefront-notice"><strong>Staff catalogue view</strong><p>Only customers can place orders and request quotes.</p><Link to="/admin">Open Admin Console →</Link></div>}
            {!loading && !staff && (
              <div className="product-order">
                <div className="purchase-row">
                  <div className="quantity-control">
                    <button type="button" aria-label="Decrease quantity" disabled={qty <= minimum} onClick={() => setQuantity(String(qty - 1))}>−</button>
                    <input aria-label="Quantity" type="text" inputMode="numeric" value={quantity} maxLength={9}
                      onChange={(e) => { if (/^\d*$/.test(e.target.value)) setQuantity(e.target.value); }} onBlur={() => setQuantity(String(qty))} />
                    <button type="button" aria-label="Increase quantity" onClick={() => setQuantity(String(qty + 1))}>+</button>
                  </div>
                  {buyable ? (
                    <button type="button" className="add-cart-btn" onClick={addToCart} disabled={adding} aria-live="polite">
                      {adding ? 'Adding…' : added ? 'Added to cart' : 'Add to cart'} <ArrowRight />
                    </button>
                  ) : quoteable && <Button to={quoteLink('custom')}>Request quote</Button>}
                </div>
                {cartError && <p className="cart-inline-error" role="alert">{cartError}</p>}
                {buyable && (
                  <div className="product-quote-links">
                    <Link to={quoteLink('bulk')}>{bulkFrom && qty < bulkFrom ? `Bulk pricing for ${bulkFrom}+ units` : 'Request bulk pricing'} <ArrowRight /></Link>
                    {quoteable && <Link to={quoteLink('custom')}><RulerIcon />Request a custom size</Link>}
                  </div>
                )}
                <Enquiry product={product} specs={highlights} quantity={qty} notes={notes} onNotesChange={setNotes} />
              </div>
            )}
          </div>

          <div className="selection-guide">
            <h2>Choosing the right fit</h2>
            <p>{advice}</p>
            {applications.length > 0 && (
              <div className="product-application-chips">
                {applications.map((item) => <Link key={item.slug} to={`/applications/${encodeURIComponent(item.slug)}`}>{item.name} →</Link>)}
              </div>
            )}
          </div>
        </div>

        <section id="specifications" className="product-info-grid">
          <div>
            <div className="eyebrow">{product.sku || productCategoryName(product)}</div>
            <h2>Specifications</h2>
            {product.description && product.description !== summary && <p>{product.description}</p>}
            {categoryPath && <Link className="text-link" to={categoryPath}>Explore {productCategoryName(product)} <ArrowRight /></Link>}
          </div>
          {specs.length ? (
            <div className="spec-table">
              {specs.map((spec) => <div key={spec.definitionId || spec.key}><span>{spec.name}</span><strong>{formatSpecificationValue(spec)}</strong></div>)}
            </div>
          ) : <p>Share your machine model and existing blade measurements with Selco to confirm dimensions before ordering.</p>}
        </section>
      </div>
    </section>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const { product: initialProduct } = usePageData();
  const [product, setProduct] = useState(initialProduct || null);
  const [loading, setLoading] = useState(!initialProduct);

  useEffect(() => {
    let cancelled = false;
    setLoading(!initialProduct);
    setProduct(initialProduct || null);
    getProduct(id)
      .then(({ data }) => { if (!cancelled) setProduct(data); })
      .catch((error) => { if (!cancelled && error.status === 404) setProduct(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id, initialProduct]);

  if (loading) {
    return <section className="section product-detail"><div className="shell"><div className="detail-loading"><div className="skeleton detail-skeleton-visual"/><div><div className="skeleton skeleton-line short"/><div className="skeleton detail-skeleton-title"/><div className="skeleton skeleton-line"/><div className="skeleton skeleton-line medium"/></div></div></div></section>;
  }
  if (!product) {
    return <section className="section product-detail"><div className="shell"><InlineError title="Product unavailable" message="Please try again or browse the catalogue for another blade." /><Button to="/products" variant="outline">Back to catalogue</Button></div></section>;
  }
  return <ProductView key={id} product={product} />;
}
