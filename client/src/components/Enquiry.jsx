import { useEffect, useState } from 'react';
import { getCompanyProfile } from '../lib/api';
import { usePageData } from '../lib/pageData';
import { formatSpecificationValue } from '../lib/product';
import { MailIcon, PhoneIcon } from './Icons';
import '../product-improvements.css';

// WhatsApp needs an explicitly configured international number, not the office line.
const configuredNumber = (import.meta.env.VITE_WHATSAPP_NUMBER || '').trim().replace(/[\s()-]/g, '');
const whatsapp = /^\+?[1-9]\d{7,14}$/.test(configuredNumber) ? configuredNumber.replace(/^\+/, '') : '';

export function phoneLink(phone) {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return undefined;
  if (digits.length === 10 && !phone.trim().startsWith('+')) return `tel:+91${digits}`;
  return `tel:+${digits.replace(/^00/, '')}`;
}

export function useCompanyProfile(initialCompany, enabled = true) {
  const [profile, setProfile] = useState(initialCompany || null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    getCompanyProfile()
      .then(({ data }) => { if (live) setProfile(data || {}); })
      .catch(() => { if (live) setProfile((current) => current || {}); });
    return () => { live = false; };
  }, [enabled]);
  return profile;
}

export default function Enquiry({ company, product, specs = [], quantity, onQuantityChange, notes, onNotesChange }) {
  const { company: initialCompany } = usePageData();
  const profile = useCompanyProfile(initialCompany, company === undefined && !whatsapp);
  const [origin, setOrigin] = useState('');
  useEffect(() => { setOrigin(window.location.origin); }, []);
  const contact = company ?? profile;
  const phone = contact?.phoneNumbers?.find((number) => phoneLink(number));
  const [copy, setCopy] = useState(null);
  const validQuantity = Number.isSafeInteger(Number(quantity)) && Number(quantity) > 0;
  const lines = [
    'Hello Selco, please advise on pricing, availability and fit.',
    product && `Product: ${product.name}${product.sku ? ` (${product.sku})` : ''}`,
    specs.map((item) => `${item.name}: ${formatSpecificationValue(item)}`).join(' · '),
    validQuantity && `Quantity: ${Number(quantity)}`,
    notes.trim(),
    product && `${origin}/products/${encodeURIComponent(product.slug || product._id)}`
  ];
  const message = lines.filter(Boolean).join('\n');
  const body = encodeURIComponent(message);
  const subject = encodeURIComponent(`Enquiry: ${product?.name || 'Industrial cutting blades'}`);

  async function copyRequest() {
    try {
      await navigator.clipboard.writeText(message);
      setCopy({ message, success: true });
    } catch {
      setCopy({ message, success: false });
    }
  }

  let guidance = contact ? 'Copy your request to share with Selco, or request a formal quote.' : 'Looking up contact details…';
  if (phone) guidance = `Call ${phone} with your requirements.`;
  if (whatsapp || contact?.email) guidance = 'Review and send the draft in your app.';
  if (copy?.message === message) {
    guidance = copy.success ? 'Copied. Paste your request into a message to Selco.' : (
      <label>Copy the text below to share your request.
        <textarea readOnly rows="5" value={message} onFocus={(event) => event.target.select()} />
      </label>
    );
  }

  return (
    <section className="selco-enquiry" aria-label="Quick enquiry">
      <div className="enquiry-heading"><h2>Quick enquiry</h2><span>No sign-in needed</span></div>
      {product && <p>{product.name}{validQuantity && ` · Qty: ${Number(quantity)}`}</p>}
      <div className="enquiry-fields">
        <label>What do you need? <span>(optional)</span>
          <textarea rows="2" value={notes} maxLength={4000} onChange={(event) => onNotesChange(event.target.value)}
            placeholder={product ? 'Material to cut, machine model or different dimensions' : 'Blade type, size, material to cut or a question'} />
        </label>
        {onQuantityChange && <label>Quantity
          <input type="number" inputMode="numeric" min="1" step="1" placeholder="Units" value={quantity} onChange={(event) => onQuantityChange(event.target.value)} />
        </label>}
      </div>
      <div className="enquiry-actions">
        {whatsapp ? (
          <a href={`https://wa.me/${whatsapp}?text=${body}`} target="_blank" rel="noopener noreferrer">Open WhatsApp</a>
        ) : (
          <>
            {phone && <a href={phoneLink(phone)}><PhoneIcon />Call Selco</a>}
            {contact?.email && <a href={`mailto:${contact.email}?subject=${subject}&body=${body}`}><MailIcon />Email enquiry</a>}
          </>
        )}
        <button type="button" onClick={copyRequest}>Copy request</button>
      </div>
      <div role="status">{guidance}</div>
    </section>
  );
}
