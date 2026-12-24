import { useState } from 'react';
import { Link } from 'react-router-dom';
import BladeVisual from './BladeVisual';
import { ArrowRight } from './Icons';
import { formatINR } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { isStaffUser } from '../lib/roles';
import {
  canPurchase,
  canRequestQuote,
  firstBulkQuantity,
  primaryImage,
  productCategoryName,
  productPrice,
  visualTypeForProduct
} from '../lib/product';
import '../product-improvements.css';

export function sellingLabel(product) {
  if (!canPurchase(product)) return 'Made to order';
  return canRequestQuote(product) ? 'Standard or custom' : 'Standard size';
}

export function productSummary(product) {
  if (product.shortDescription) return product.shortDescription;
  if (product.description) return product.description;
  const uses = product.applications?.map((item) => item?.name).filter(Boolean);
  if (uses?.length) return `${productCategoryName(product)} for ${uses.join(', ')}.`;
  return `Check the size and material of ${product.name} against your machine requirements before ordering.`;
}

// Only transform versioned Cloudinary originals. Local catalogue photos are already WebP.
function responsiveSources(url, widths) {
  if (!/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/v\d+\//.test(url)) return undefined;
  return widths.map((width) => `${url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${width}/`)} ${width}w`).join(', ');
}

export function ProductPhoto({ product, image, detail = false, thumbnail = false }) {
  const [failed, setFailed] = useState('');
  if (!image?.url || failed === image.url) {
    return <BladeVisual type={visualTypeForProduct(product)} className={detail ? '' : 'product-visual'} />;
  }
  const sources = responsiveSources(image.url, thumbnail ? [96, 192] : [320, 480, 720, 960, 1280]);
  const view = product.images.indexOf(image) + 1;
  const alt = image.alt?.trim() || `${product.name} — ${productCategoryName(product)}`;
  return (
    <img
      className={detail ? 'detail-product-photo' : 'product-photo'} src={image.url}
      srcSet={sources} sizes={sources ? (thumbnail ? '72px' : detail ? '(max-width: 900px) 95vw, 570px' : '(max-width: 650px) 95vw, (max-width: 1100px) 46vw, 380px') : undefined}
      alt={thumbnail ? '' : `${alt}${product.images.length > 1 ? `, view ${view}` : ''}`}
      loading={detail ? 'eager' : 'lazy'} decoding="async" fetchPriority={detail ? 'high' : 'auto'}
      onError={() => setFailed(image.url)}
    />
  );
}

export default function ProductCard({ product }) {
  const { user, loading } = useAuth();
  const staff = isStaffUser(user);
  const bulkFrom = firstBulkQuantity(product);
  const buyable = canPurchase(product);
  const identifier = encodeURIComponent(product.slug || product._id);
  const path = `/products/${identifier}`;

  return (
    <article className="product-card selco-card">
      <Link className="product-visual-wrap" to={path} aria-label={`View ${product.name}`}>
        <ProductPhoto product={product} image={primaryImage(product)} />
        <span className={`mode-badge mode-${product.sellingMode?.toLowerCase()}`}>{sellingLabel(product)}</span>
      </Link>
      <div className="product-card-body">
        <div className="product-kicker">{productCategoryName(product)}</div>
        <h3><Link to={path}>{product.name}</Link></h3>
        <p>{productSummary(product)}</p>
        <div className="product-meta">
          <span>{buyable ? `${formatINR(productPrice(product))} per unit` : 'Price on request'}</span>
          {product.moq && <span>Min. order: {product.moq}</span>}
        </div>
        {buyable && bulkFrom && <div className="product-bulk-note">Ask about pricing for {bulkFrom}+ units</div>}
        <div className="product-card-actions">
          <Link to={path} className="text-link" aria-label={`View details for ${product.name}`}>View details <ArrowRight /></Link>
          {canRequestQuote(product) && !staff && !loading && (
            <Link to={`/quote?product=${identifier}&type=custom`} className="small-link" aria-label={`Request a custom quote for ${product.name}`}>Request quote</Link>
          )}
          {staff && <span className="staff-view-label">Staff view</span>}
        </div>
      </div>
    </article>
  );
}
