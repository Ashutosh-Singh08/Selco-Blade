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

export default function ProductCard({ product }) {
  const { user } = useAuth();
  const staff = isStaffUser(user);
  const price = productPrice(product);
  const image = primaryImage(product);
  const bulkFrom = firstBulkQuantity(product);
  const buyable = canPurchase(product);
  const quoteable = canRequestQuote(product);

  return (
    <article className="product-card">
      <div className="product-visual-wrap">
        {image ? (
          <img className="product-photo" src={image.url} alt={image.alt || product.name} />
        ) : (
          <BladeVisual type={visualTypeForProduct(product)} className="product-visual" />
        )}
        <span className={`mode-badge mode-${product.sellingMode?.toLowerCase()}`}>{product.sellingMode}</span>
      </div>
      <div className="product-card-body">
        <div className="product-kicker">{productCategoryName(product)}</div>
        <h3>{product.name}</h3>
        <p>{product.shortDescription || product.description || 'Technical product configuration available from Selco.'}</p>
        <div className="product-meta">
          <span>{buyable && price !== null ? `From ${formatINR(price)}` : 'Quote based'}</span>
          {product.moq ? <span>MOQ {product.moq}</span> : null}
        </div>
        {bulkFrom && <div className="product-bulk-note">Better pricing from {bulkFrom}+ units</div>}
        <div className="product-card-actions">
          <Link to={`/products/${product.slug || product._id}`} className="text-link">View details <ArrowRight /></Link>
          {quoteable && !buyable && !staff && <Link to={`/quote?product=${encodeURIComponent(product.slug || product._id)}`} className="small-link">Request quote</Link>}
          {staff && <span className="staff-view-label">Staff view</span>}
        </div>
      </div>
    </article>
  );
}
