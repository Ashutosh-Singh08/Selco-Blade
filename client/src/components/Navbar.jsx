import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { CartIcon, CloseIcon, MenuIcon, Search, User } from './Icons';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { isStaffUser, roleLabel } from '../lib/roles';
import { usePageData } from '../lib/pageData';
import { phoneLink, useCompanyProfile } from './Enquiry';

const customerNav = [
  ['Products', '/products'],
  ['Applications', '/applications'],
  ['Blade Finder', '/blade-finder'],
  ['Guides', '/resources'],
  ['About', '/about'],
  ['Contact', '/contact']
];

const staffNav = [
  ['Products', '/products'],
  ['Applications', '/applications'],
  ['About', '/about'],
  ['Contact', '/contact']
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const { company: initialCompany } = usePageData();
  const company = useCompanyProfile(initialCompany);
  const navigate = useNavigate();
  const { itemCount } = useCart();
  const { user } = useAuth();
  const staff = isStaffUser(user);
  const nav = staff ? staffNav : customerNav;

  useEffect(() => {
    const closeOnDesktop = () => {
      if (window.innerWidth > 960) setOpen(false);
    };
    window.addEventListener('resize', closeOnDesktop);
    return () => window.removeEventListener('resize', closeOnDesktop);
  }, []);

  useEffect(() => {
    const close = event => {
      if (event.key === 'Escape') { setOpen(false); setSearchOpen(false); }
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  const submitSearch = (event) => {
    event.preventDefault();
    const value = query.trim();
    setSearchOpen(false);
    navigate(value ? `/products?q=${encodeURIComponent(value)}` : '/products');
  };

  return (
    <>
      <div className="utility-bar">
        <div className="shell utility-inner">
          <div className="utility-copy">Selco Blade Industries &nbsp; / &nbsp; New Delhi, India</div>
          <div className="utility-links">
            {company?.phoneNumbers?.[0]
              ? <a href={phoneLink(company.phoneNumbers[0])}>Call</a>
              : <Link to="/contact">Call</Link>}
            {company?.email
              ? <a href={`mailto:${company.email}`}>Email</a>
              : <Link to="/contact">Enquire</Link>}
            {!staff && <Link to="/quote">Request a Quote</Link>}
            {!staff && <Link to={user ? "/account?tab=orders" : "/login"}>Track Order</Link>}
            {staff && <Link to="/admin">{roleLabel(user.role)} Desk</Link>}
          </div>
        </div>
      </div>
      <header className="site-header">
        <div className="shell nav-shell">
          <Link to="/" className="brand" aria-label="Selco Blade Industries home">
            <img width="636" height="187" src="/brand.webp" alt="Selco Blade Industries" />
          </Link>
          <nav className="desktop-nav" aria-label="Primary navigation">
            {nav.map(([label, path]) => (
              <NavLink key={path} to={path} className={({ isActive }) => isActive ? 'active' : ''}>{label}</NavLink>
            ))}
            {staff && <NavLink to="/admin" className={({ isActive }) => isActive ? 'active' : ''}>Admin Console</NavLink>}
          </nav>
          <div className="nav-actions">
            <button className="icon-btn" aria-label="Search products" onClick={() => setSearchOpen(true)}><Search /></button>
            <Link className="icon-btn desktop-only account-nav-icon" to={user ? (staff ? "/account?tab=profile" : "/account") : "/login"} aria-label={user ? "Your account" : "Sign in"}><User />{user && <span className="account-dot" />}</Link>
            {!staff && <Link className="icon-btn cart-nav-button" to="/cart" aria-label={`Cart with ${itemCount} items`}>
              <CartIcon />
              {itemCount > 0 && <span className="cart-count">{itemCount > 99 ? '99+' : itemCount}</span>}
            </Link>}
            {!staff && <Link to="/quote" className="nav-quote desktop-only">Request a Quote</Link>}
            {staff && <Link to="/admin" className="nav-quote desktop-only staff-console-cta">Open Console</Link>}
            <button className="icon-btn mobile-menu-btn" onClick={() => setOpen(true)} aria-label="Open menu"><MenuIcon /></button>
          </div>
        </div>
      </header>

      {searchOpen && (
        <div className="search-overlay" role="dialog" aria-modal="true" aria-label="Search products">
          <button className="search-backdrop" onClick={() => setSearchOpen(false)} aria-label="Close search" />
          <form className="search-panel" onSubmit={submitSearch}>
            <div className="search-panel-head"><span>Search Selco catalogue</span><button type="button" className="icon-btn" onClick={() => setSearchOpen(false)}><CloseIcon /></button></div>
            <div className="global-search-field"><Search /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Blade name, category, application…" /></div>
            <button className="nav-quote" type="submit">Search products</button>
          </form>
        </div>
      )}

      <div className={`mobile-drawer ${open ? 'open' : ''}`} aria-hidden={!open} inert={!open}>
        <button className="drawer-backdrop" onClick={() => setOpen(false)} aria-label="Close menu" />
        <div className="drawer-panel">
          <div className="drawer-head">
            <span>Menu</span>
            <button className="icon-btn" onClick={() => setOpen(false)}><CloseIcon /></button>
          </div>
          {!staff && <div className="drawer-quick-actions">
            <Link onClick={() => setOpen(false)} to="/products"><span>Browse</span><strong>Products</strong></Link>
            <Link onClick={() => setOpen(false)} to="/quote"><span>Need a size?</span><strong>Get Quote</strong></Link>
          </div>}
          <nav>
            {nav.map(([label, path]) => <NavLink onClick={() => setOpen(false)} key={path} to={path}>{label}</NavLink>)}
            {staff && <NavLink onClick={() => setOpen(false)} to="/admin">Admin Console</NavLink>}
          </nav>
          <NavLink onClick={() => setOpen(false)} to={user ? (staff ? "/account?tab=profile" : "/account") : "/login"}>{user ? `${staff ? 'Staff account' : 'Account'} · ${user.name.split(" ")[0]}` : "Sign in / Register"}</NavLink>
          {!staff && <Link onClick={() => setOpen(false)} to="/quote" className="nav-quote drawer-quote">Request a Quote</Link>}
          {staff && <Link onClick={() => setOpen(false)} to="/admin" className="nav-quote drawer-quote">Open Admin Console</Link>}
        </div>
      </div>
    </>
  );
}
