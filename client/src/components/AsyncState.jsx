export function LoadingGrid({ count = 3 }) {
  return <div className="product-grid catalogue-grid" aria-label="Loading products">
    {Array.from({ length: count }).map((_, index) => (
      <div className="product-card skeleton-card" key={index}>
        <div className="skeleton skeleton-visual" />
        <div className="product-card-body">
          <div className="skeleton skeleton-line short" />
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line medium" />
        </div>
      </div>
    ))}
  </div>;
}

export function InlineError({ title = 'Could not load data', message, onRetry }) {
  return <div className="api-state api-error">
    <strong>{title}</strong>
    <p>{message || 'The storefront could not reach the Selco API.'}</p>
    {onRetry && <button className="ui-btn ui-btn-secondary" type="button" onClick={onRetry}>Try again</button>}
  </div>;
}
