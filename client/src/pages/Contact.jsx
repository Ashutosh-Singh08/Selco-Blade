import { useState } from 'react';
import { Link } from 'react-router-dom';
import Enquiry, { phoneLink, useCompanyProfile } from '../components/Enquiry';
import { MailIcon, PhoneIcon, FactoryIcon } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { usePageData } from '../lib/pageData';
import { isStaffUser } from '../lib/roles';

export default function Contact() {
  const { company: initialCompany } = usePageData();
  const company = useCompanyProfile(initialCompany);
  const { user, loading } = useAuth();
  const staff = isStaffUser(user);
  const [notes, setNotes] = useState('');
  const [quantity, setQuantity] = useState('');
  const phones = company?.phoneNumbers?.filter((phone) => phoneLink(phone)) || [];
  const address = [...(company?.addressLines || []), [company?.city, company?.state, company?.postalCode].filter(Boolean).join(', ')].filter(Boolean).join(', ');
  const params = new URLSearchParams();
  if (notes.trim()) params.set('notes', notes.trim());
  if (Number.isSafeInteger(Number(quantity)) && Number(quantity) > 0) params.set('quantity', quantity);

  return (
    <>
      <section className="page-hero contact-hero selco-lead-hero">
        <div className="shell">
          <div className="eyebrow light-eyebrow">Contact Selco</div>
          <h1>Talk to a blade specialist.</h1>
          <p>Tell us what you cut and which machine you use. We can help you check dimensions, choose an edge or price a bulk order.</p>
        </div>
      </section>
      <section className="section contact-section selco-contact">
        <div className="shell contact-grid">
          <div className="contact-details">
            {phones.length > 0 && (
              <div className="contact-block"><PhoneIcon /><div><span>Call Selco</span>
                {phones.map((phone) => <a key={phone} href={phoneLink(phone)}>{phone}</a>)}
              </div></div>
            )}
            {company?.email && <div className="contact-block"><MailIcon /><div><span>Email</span><a href={`mailto:${company.email}`}>{company.email}</a></div></div>}
            {address && <div className="contact-block"><FactoryIcon /><div><span>Office</span><strong>{company.companyName || 'Selco Blade Industries'}</strong><small>{address}</small><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer">View on Google Maps →</a>{company.gstin && <small>GSTIN: {company.gstin}</small>}</div></div>}
            {!phones.length && !company?.email && !address && <div className="contact-block"><PhoneIcon /><p role="status">{company ? 'Contact details are temporarily unavailable.' : 'Loading contact details…'}</p></div>}
          </div>
          <div className="contact-options">
            {!staff && !loading && <Enquiry company={company} notes={notes} onNotesChange={setNotes} quantity={quantity} onQuantityChange={setQuantity} />}
            <div className="contact-next">
              {!staff && !loading && <Link className="text-link" to={params.size ? `/quote?${params}` : '/quote'}>Request a formal quote →</Link>}
              <Link className="text-link" to="/products">Browse blades →</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
