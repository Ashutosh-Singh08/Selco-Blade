import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const id = import.meta.env.VITE_GA_MEASUREMENT_ID;
const enabled = /^G-[A-Z0-9]+$/.test(id || '');
const key = 'selco-measurement';
function preference() {
  try { return localStorage.getItem(key); } catch { return 'off'; }
}

// GA4 is optional and opt-in. Never pass a quote, search string or account URL.
export function track(action, fields = {}) {
  if (enabled && preference() === 'on') window.gtag?.('event', action, fields);
}

export default function Analytics() {
  const { pathname } = useLocation();
  const [choice, choose] = useState(null);
  const publicPage = /^\/(?:$|products|catalogue|categories|applications|contact|quote(?:\/|$)|about|manufacturing|blade-finder|resources)/.test(pathname);
  useEffect(() => {
    if (enabled) choose(preference());
  }, []);
  useEffect(() => {
    if (!enabled) return;
    window[`ga-disable-${id}`] = !publicPage || choice !== 'on';
    if (!publicPage || choice !== 'on') return;
    if (!window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id, { send_page_view:false, allow_google_signals:false, allow_ad_personalization_signals:false });
      const script = document.createElement('script');
      script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
      script.async = true;
      document.head.appendChild(script);
    }
    window.gtag('set', { page_location:location.origin + pathname, page_referrer:'' });
    track('page_view', { page_location:location.origin + pathname });
    function click(event) {
      const href = event.target.closest('a')?.getAttribute('href') || '';
      if (href.startsWith('tel:')) track('call_sales');
      if (href.startsWith('mailto:')) track('email_sales');
      if (href.startsWith('https://wa.me/')) track('whatsapp_enquiry');
      if (href.startsWith('/quote')) track('quote_start');
    }
    document.addEventListener('click', click);
    return () => document.removeEventListener('click', click);
  }, [pathname,choice,publicPage]);
  function save(value) {
    try { localStorage.setItem(key,value); } catch { return; }
    window[`ga-disable-${id}`] = value !== 'on';
    choose(value);
  }
  if (!enabled || !publicPage) return null;
  if (choice) return <button className="measurement-reset" onClick={() => choose(null)}>Analytics preferences</button>;
  return <aside className="measurement">Allow Google Analytics to measure visits and sales enquiries? <button onClick={() => save('off')}>Decline</button> <button onClick={() => save('on')}>Allow</button></aside>;
}
