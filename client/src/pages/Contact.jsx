import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MailIcon, PhoneIcon, RulerIcon } from '../components/Icons';
import { getCompanyProfile } from '../lib/api';

export default function Contact() {
  const [company,setCompany]=useState(null);
  useEffect(()=>{let live=true;getCompanyProfile().then(r=>{if(live)setCompany(r.data)}).catch(()=>{});return()=>{live=false}},[]);
  const phones=company?.phoneNumbers||[];
  const address=[...(company?.addressLines||[]),[company?.city,company?.state,company?.postalCode].filter(Boolean).join(', ')].filter(Boolean).join(', ');
  return <>
    <section className="page-hero contact-hero"><div className="shell"><div className="eyebrow light-eyebrow">Contact</div><h1>Talk to Selco about<br/>your cutting requirement.</h1><p>For custom dimensions, technical requirements or bulk pricing, use the structured quotation form. For general enquiries, use the company contact details below.</p></div></section>
    <section className="section contact-section"><div className="shell contact-grid"><div className="contact-details">
      {company?.email&&<div className="contact-block"><MailIcon/><div><span>Email</span><strong>{company.email}</strong><a href={`mailto:${company.email}`}>Send email →</a></div></div>}
      {phones.length>0&&<div className="contact-block"><PhoneIcon/><div><span>Phone</span><strong>{phones.join(' / ')}</strong><a href={`tel:+91${phones[0].replace(/\D/g,'')}`}>Call Selco →</a></div></div>}
      {address&&<div className="contact-block"><RulerIcon/><div><span>Office</span><strong>{company?.companyName||'Selco Blade Industries'}</strong><small>{address}</small></div></div>}
    </div><div className="contact-form contact-cta-card"><div className="eyebrow">TECHNICAL REQUIREMENT</div><h2>Need a blade specification reviewed?</h2><p>Send dimensions, application, quantity and machine details through the quotation workflow so the requirement reaches Sales with the technical context attached.</p><Link className="primary-action" to="/quote">Request a quotation</Link><Link className="secondary-action" to="/products">Browse products</Link></div></div></section>
  </>;
}
