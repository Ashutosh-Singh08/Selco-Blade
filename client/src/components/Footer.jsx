import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MailIcon, PhoneIcon } from './Icons';
import { getCompanyProfile } from '../lib/api';

export default function Footer() {
  const [company,setCompany]=useState(null);
  useEffect(()=>{let live=true;getCompanyProfile().then(r=>{if(live)setCompany(r.data)}).catch(()=>{});return()=>{live=false}},[]);
  const phones=company?.phoneNumbers||[];
  return <footer className="site-footer"><div className="shell footer-grid"><div className="footer-brand"><img src="/selco-logo.jpeg" alt="Selco Blade Industries"/><p>Industrial cutting blades for standard requirements, made-to-specification applications and production-scale orders.</p><div className="footer-tagline"><span>Precision</span><i>◆</i><span>Performance</span><i>◆</i><span>Durability</span></div></div><div><h4>Products</h4><Link to="/products">All products</Link><Link to="/applications">Applications</Link><Link to="/quote">Custom requirements</Link></div><div><h4>Company</h4><Link to="/about">About Selco</Link><Link to="/contact">Contact</Link><Link to="/quote">Bulk & custom quotations</Link></div><div><h4>Contact</h4>{company?.email&&<a href={`mailto:${company.email}`}><MailIcon/> {company.email}</a>}{phones.map(phone=><a key={phone} href={`tel:+91${phone.replace(/\D/g,'')}`}><PhoneIcon/> {phone}</a>)}<Link to="/contact" className="footer-contact-link">Contact Selco <ArrowRight/></Link></div></div><div className="shell footer-bottom"><span>© {new Date().getFullYear()} Selco Blade Industries. All rights reserved.</span></div></footer>;
}
