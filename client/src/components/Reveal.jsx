import { useEffect, useRef, useState } from 'react';

export default function Reveal({ children, className = '', delay = 0, as: Tag = 'div', ...rest }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => typeof window === 'undefined' || Boolean(document.getElementById('page-data')));

  useEffect(() => {
    if (visible) return undefined;
    const node = ref.current;
    if (!node) return undefined;
    if (!('IntersectionObserver' in window) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.14, rootMargin: '0px 0px -7% 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return <Tag {...rest} ref={ref} className={`scroll-reveal ${visible ? 'is-visible' : ''} ${className}`.trim()} style={{ '--reveal-delay': `${delay}ms`, ...(rest.style || {}) }}>{children}</Tag>;
}
