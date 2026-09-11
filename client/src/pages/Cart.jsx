import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { CartIcon } from '../components/Icons';
import { useCart } from '../context/CartContext';
import { formatINR } from '../lib/format';

export default function Cart() {
  const { items, subtotal, updateQuantity, removeItem, clearCart, acceptPriceChanges, loading, error, mode } = useCart();
  const changedItems = items.filter((item) => item.priceChanged || item.productChanged);

  if (mode === 'STAFF') {
    return <section className="section staff-customer-action-block"><div className="shell"><div className="staff-action-card"><span>STAFF ACCOUNT</span><h1>Cart and checkout are customer-only.</h1><p>Your staff account can browse the catalogue for technical reference, but it cannot create customer purchases. Use the Admin Console for operational work.</p><div><Button to="/admin">Open Admin Console</Button><Button to="/products" variant="outline">View catalogue</Button></div></div></div></section>;
  }

  if (loading) {
    return <section className="section cart-page"><div className="shell"><div className="cart-box"><div className="eyebrow">Your cart</div><h1>Loading cart…</h1><p>Syncing the cart for the current browser session.</p></div></div></section>;
  }

  if (!items.length) {
    return <section className="section cart-page"><div className="shell"><div className="cart-box"><CartIcon/><div className="eyebrow">Your cart</div><h1>Your cart is empty.</h1><p>{mode === 'ACCOUNT' ? 'Your signed-in cart is stored against your Selco account.' : 'Guest items stay only in this browser until you sign in.'}</p>{error && <p className="cart-inline-error">{error}</p>}<div className="cart-actions"><Button to="/products">Browse products</Button><Button to="/quote" variant="outline">Request custom quote</Button></div></div></div></section>;
  }

  return (
    <section className="section cart-page cart-page-filled">
      <div className="shell">
        <div className="cart-page-head">
          <div>
            <div className="eyebrow">Your cart · {mode === 'ACCOUNT' ? 'Account' : 'Guest'}</div>
            <h1>Production items</h1>
            <p>{mode === 'ACCOUNT'
              ? 'This cart belongs to your signed-in Selco account and will not be shown to another account on this browser.'
              : 'This is a guest cart stored only in this browser. Sign in before checkout and eligible items will merge into that account cart.'}</p>
            {error && <p className="cart-inline-error">{error}</p>}
          </div>
          <button className="clear-cart" onClick={() => clearCart()}>Clear cart</button>
        </div>

        {changedItems.length > 0 && mode === 'ACCOUNT' && <div className="cart-review-banner">
          <div><strong>Your cart needs review.</strong><p>{changedItems.length} item{changedItems.length > 1 ? 's have' : ' has'} changed since being added. Selco will not silently charge a changed price or configuration.</p></div>
          <button className="ui-btn ui-btn-primary" onClick={() => acceptPriceChanges()}>Accept current details</button>
        </div>}

        <div className="cart-layout">
          <div className="cart-items">
            {items.map((item) => (
              <article className={`cart-item ${(item.priceChanged || item.productChanged) ? 'cart-item-changed' : ''}`} key={item.productId}>
                <div className="cart-item-visual">{item.image ? <img src={item.image} alt={item.name} /> : <span>SELCO</span>}</div>
                <div className="cart-item-info">
                  <span className="product-kicker">{item.category}</span>
                  <h2><Link to={`/products/${item.slug}`}>{item.name}</Link></h2>
                  <div className="cart-item-meta"><span>{item.sellingMode}</span><span>MOQ {item.moq}</span><span>{formatINR(item.unitPrice)} / unit</span></div>
                  {item.priceChanged && <div className="price-change-note">Price changed from {formatINR(item.previousUnitPrice)} to {formatINR(item.unitPrice)}</div>}
                  {!item.priceChanged && item.productChanged && <div className="price-change-note">Product information changed. Review before checkout.</div>}
                  <button className="remove-item" onClick={() => removeItem(item.productId)}>Remove</button>
                </div>
                <div className="cart-item-quantity">
                  <span>Quantity</span>
                  <div className="quantity-control"><button onClick={() => updateQuantity(item.productId, item.quantity - 1)}>−</button><span>{item.quantity}</span><button onClick={() => updateQuantity(item.productId, item.quantity + 1)}>+</button></div>
                </div>
                <strong className="cart-line-total">{formatINR(item.unitPrice * item.quantity)}</strong>
              </article>
            ))}
          </div>
          <aside className="cart-summary">
            <div className="eyebrow">Order summary</div>
            <div className="summary-row"><span>Items</span><strong>{items.reduce((sum, item) => sum + item.quantity, 0)}</strong></div>
            <div className="summary-row"><span>Subtotal</span><strong>{formatINR(subtotal)}</strong></div>
            <div className="summary-row muted"><span>GST</span><span>Calculated at checkout</span></div>
            <div className="summary-row muted"><span>Shipping</span><span>Calculated at checkout</span></div>
            <div className="summary-total"><span>Current item value</span><strong>{formatINR(subtotal)}</strong></div>
            {changedItems.length > 0 && mode === 'ACCOUNT' ? <button className="checkout-disabled" disabled>Review cart changes first</button> : <Link className="checkout-live" to="/checkout">{mode === 'ACCOUNT' ? 'Proceed to checkout' : 'Sign in to checkout'}</Link>}
            <p>Product availability, current price, MOQ, specifications, shipping and tax are revalidated before your order is created.</p>
            <Link to="/products" className="text-link">Continue shopping</Link>
          </aside>
        </div>
      </div>
    </section>
  );
}
