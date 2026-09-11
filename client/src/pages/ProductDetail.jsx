import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/Button';
import BladeVisual from '../components/BladeVisual';
import { InlineError } from '../components/AsyncState';
import { ArrowRight, RulerIcon } from '../components/Icons';
import { formatINR } from '../lib/format';
import { getProduct } from '../lib/api';
import {
  canPurchase,
  canRequestQuote,
  firstBulkQuantity,
  formatSpecificationValue,
  primaryImage,
  productCategoryName,
  productPrice,
  visualTypeForProduct
} from '../lib/product';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { isStaffUser } from '../lib/roles';

export default function ProductDetail() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [cartError, setCartError] = useState('');
  const [activeImage, setActiveImage] = useState(null);
  const { addItem } = useCart();
  const { user } = useAuth();
  const staff = isStaffUser(user);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setAdded(false);

    getProduct(id)
      .then((response) => {
        if (cancelled) return;
        setProduct(response.data);
        setActiveImage(primaryImage(response.data));
        setQty(Math.max(Number(response.data?.moq) || 1, 1));
      })
      .catch((requestError) => {
        if (cancelled) return;
        setProduct(null);
        setError(requestError.message);
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [id]);

  const buyable = canPurchase(product);
  const quoteable = canRequestQuote(product);
  const price = productPrice(product);
  const images = product?.images || [];
  const image = activeImage || primaryImage(product);
  const bulkFrom = firstBulkQuantity(product);
  const reachedBulkThreshold = bulkFrom && qty >= bulkFrom;
  const specs = useMemo(() => product?.specifications || [], [product]);

  const addToCart = async () => {
    setCartError('');
    const success = await addItem(product, qty);
    if (success) {
      setAdded(true);
      window.setTimeout(() => setAdded(false), 2200);
    } else {
      setCartError('Could not add this item to your cart. Please try again.');
    }
  };

  if (loading) {
    return <section className="section product-detail"><div className="shell"><div className="detail-loading"><div className="skeleton detail-skeleton-visual"/><div><div className="skeleton skeleton-line short"/><div className="skeleton detail-skeleton-title"/><div className="skeleton skeleton-line"/><div className="skeleton skeleton-line medium"/></div></div></div></section>;
  }

  if (error || !product) {
    return <section className="section product-detail"><div className="shell"><InlineError title="Product could not be loaded" message={error || 'Product not found.'} /><div style={{marginTop:20}}><Button to="/products" variant="outline">Back to catalogue</Button></div></div></section>;
  }

  return (
    <section className="product-detail section">
      <div className="shell">
        <div className="breadcrumbs"><Link to="/products">Products</Link><span>/</span><Link to={`/products?category=${product.category?.slug || ''}`}>{productCategoryName(product)}</Link><span>/</span><strong>{product.name}</strong></div>
        <div className="product-detail-grid">
          <div className="product-detail-media">
            <div className="product-detail-visual">
              <div className="technical-corner top-left">SELCO / {(product.sku || product.slug || 'PRODUCT').toUpperCase()}</div>
              {image ? <img className="detail-product-photo" src={image.url} alt={image.alt || product.name} /> : <BladeVisual type={visualTypeForProduct(product)} />}
              <div className="visual-scale"><span>0</span><i /><i /><i /><i /><span>100</span></div>
            </div>
            {images.length > 1 && <div className="product-gallery-thumbs" aria-label="Product images">{images.map((entry,index)=><button key={`${entry.publicId||entry.url}-${index}`} type="button" className={(image?.url===entry.url)?'active':''} onClick={()=>setActiveImage(entry)}><img src={entry.url} alt={entry.alt || `${product.name} view ${index+1}`}/></button>)}</div>}
          </div>

          <div className="product-config-panel">
            <div className="product-kicker">{productCategoryName(product)}</div>
            <h1>{product.name}</h1>
            <p className="detail-copy">{product.shortDescription || product.description || 'Industrial cutting product configured through the Selco Product Engine.'}</p>
            <div className="selling-mode"><span>{product.sellingMode}</span> selling mode</div>

            {product.applications?.length > 0 && <div className="product-application-chips">
              {product.applications.map((application) => <Link key={application._id || application.slug} to={`/applications/${application.slug}`}>{application.name}</Link>)}
            </div>}

            {specs.length > 0 && (
              <div className="detail-spec-summary">
                {specs.slice(0, 6).map((spec) => (
                  <div key={spec.definitionId || spec.key}><span>{spec.name}</span><strong>{formatSpecificationValue(spec)}</strong></div>
                ))}
              </div>
            )}

            <div className="price-block">
              <div><span>{buyable ? 'Listed price' : 'Commercial pricing'}</span><strong>{buyable ? formatINR(price) : 'Quote required'}</strong></div>
              {product.moq && <div className="moq-chip">MOQ {product.moq}</div>}
            </div>

            {staff && <div className="staff-storefront-notice"><strong>Staff catalogue view</strong><p>Purchasing and customer quotation actions are disabled for staff accounts. Use the Admin Console for operational work.</p><Link to="/admin">Open Admin Console →</Link></div>}

            {buyable && !staff && (
              <>
                <div className="purchase-row">
                  <div className="quantity-control"><button onClick={() => setQty((value) => Math.max(product.moq ?? 1, value - 1))}>−</button><span>{qty}</span><button onClick={() => setQty((value) => value + 1)}>+</button></div>
                  <button className="add-cart-btn" onClick={addToCart}>{added ? 'Added to cart' : 'Add to cart'} <ArrowRight /></button>
                </div>
                {cartError && <p className="cart-inline-error">{cartError}</p>}
                {bulkFrom && (
                  <Link to={`/quote?product=${encodeURIComponent(product.slug)}&quantity=${qty}&type=bulk`} className={`better-price ${reachedBulkThreshold ? 'bulk-active' : ''}`}>
                    {reachedBulkThreshold ? `Quantity qualifies for better-price request` : `Better pricing available from ${bulkFrom}+ units`} <strong>Request pricing</strong> <ArrowRight />
                  </Link>
                )}
              </>
            )}

            {!staff && !buyable && quoteable && <Button to={`/quote?product=${encodeURIComponent(product.slug)}&type=custom`}>Request configuration quote</Button>}
            {!staff && buyable && quoteable && !bulkFrom && <Link to={`/quote?product=${encodeURIComponent(product.slug)}&type=custom`} className="better-price">Need a different configuration? <strong>Request custom quote</strong> <ArrowRight /></Link>}

            {!staff && quoteable && <div className="custom-size-note"><RulerIcon /><div><strong>Need another size?</strong><p>Custom dimensions should go through the structured quotation workflow.</p></div><Link to={`/quote?product=${encodeURIComponent(product.slug)}&type=custom`}>Request custom quote</Link></div>}
          </div>
        </div>

        <div className="product-info-grid">
          <div><div className="eyebrow">Technical overview</div><h2>Database-backed specifications</h2><p>These values are loaded from the Product Engine. Category-specific and common specification definitions can be changed in the backend without rewriting this product-detail layout.</p>{product.description && product.description !== product.shortDescription && <p className="long-description">{product.description}</p>}</div>
          <div className="spec-table">
            {specs.length ? specs.map((spec) => <div key={spec.definitionId || spec.key}><span>{spec.name}</span><strong>{formatSpecificationValue(spec)}</strong></div>) : <div><span>Specifications</span><strong>Not published yet</strong></div>}
          </div>
        </div>
      </div>
    </section>
  );
}
