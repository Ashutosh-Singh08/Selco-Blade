import { Link } from 'react-router-dom';
import { ArrowRight, MailIcon, PhoneIcon } from './Icons';
import { useCompanyProfile, phoneLink } from './Enquiry';
import { usePageData } from '../lib/pageData';

export default function Footer() {
  const { company: initialCompany } = usePageData();
  const company = useCompanyProfile(initialCompany);
  const phones=company?.phoneNumbers||[];
  return <footer className="site-footer"><div className="shell footer-grid"><div className="footer-brand"><img loading="lazy" width="636" height="187" src="/brand.webp" alt="Selco Blade Industries"/><p>Industrial cutting blades for standard requirements, made-to-specification applications and production-scale orders.</p><div className="footer-tagline"><span>Precision</span><i>◆</i><span>Performance</span><i>◆</i><span>Durability</span></div></div><div><h4>Products</h4><Link to="/products">All products</Link><Link to="/catalogue">Print catalogue</Link><Link to="/applications">Applications</Link><Link to="/blade-finder">Blade finder</Link><Link to="/quote">Custom requirements</Link></div><div><h4>Company</h4><Link to="/about">About Selco</Link><Link to="/manufacturing">Manufacturing</Link><Link to="/resources">Technical guides</Link><Link to="/contact">Contact</Link><Link to="/quote">Bulk & custom quotations</Link></div><div><h4>Contact</h4>{company?.city && <p>{[...(company.addressLines || []), company.city, company.postalCode].filter(Boolean).join(', ')}</p>}{company?.email&&<a href={`mailto:${company.email}`}><MailIcon/> {company.email}</a>}{phones.map(phone=><a key={phone} href={phoneLink(phone)}><PhoneIcon/> {phone}</a>)}<Link to="/contact" className="footer-contact-link">Contact Selco <ArrowRight/></Link></div></div><div className="shell footer-bottom"><span>© {new Date().getFullYear()} Selco Blade Industries. All rights reserved.</span></div></footer>;
}
