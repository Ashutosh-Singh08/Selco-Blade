const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };

export function ArrowRight({ className = '' }) {
  return <svg {...base} className={className}><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>;
}
export function ChevronDown({ className = '' }) {
  return <svg {...base} className={className}><path d="m6 9 6 6 6-6"/></svg>;
}
export function Search({ className = '' }) {
  return <svg {...base} className={className}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>;
}
export function User({ className = '' }) {
  return <svg {...base} className={className}><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></svg>;
}
export function CartIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="M3 4h2l2.1 10.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20 8H6"/><circle cx="9" cy="20" r="1"/><circle cx="17" cy="20" r="1"/></svg>;
}
export function MenuIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="M4 7h16M4 12h16M4 17h16"/></svg>;
}
export function CloseIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="m6 6 12 12M18 6 6 18"/></svg>;
}
export function RulerIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="m14.5 3.5 6 6-11 11-6-6 11-11Z"/><path d="m13 5 1.5 1.5M10.5 7.5 12 9M8 10l1.5 1.5M5.5 12.5 7 14"/></svg>;
}
export function ShieldIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="M12 3 5 6v5c0 4.8 3 8.1 7 10 4-1.9 7-5.2 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-4"/></svg>;
}
export function FactoryIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="M3 21V9l6 3V8l6 4V4h4v17H3Z"/><path d="M7 17h2M12 17h2M17 17h2"/></svg>;
}
export function TruckIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>;
}
export function MailIcon({ className = '' }) {
  return <svg {...base} className={className}><rect x="3" y="5" width="18" height="14" rx="1"/><path d="m4 7 8 6 8-6"/></svg>;
}
export function PhoneIcon({ className = '' }) {
  return <svg {...base} className={className}><path d="M6.5 3h3l1.5 4-2 1.5a15 15 0 0 0 6.5 6.5L17 13l4 1.5v3c0 1.4-1.1 2.5-2.5 2.5C10.5 20 4 13.5 4 5.5 4 4.1 5.1 3 6.5 3Z"/></svg>;
}
