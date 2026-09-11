import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleLabel } from '../lib/roles';
import AdminGlobalSearch from './AdminGlobalSearch';

const groups = [
  {
    label: 'Workspace',
    items: [
      { to: '/admin', label: 'Overview', roles: ['SALES','PRODUCTION','ACCOUNTS','SHIPPING','SUPER_ADMIN'], end: true }
    ]
  },
  {
    label: 'Sales',
    items: [
      { to: '/admin/orders', label: 'Orders', roles: ['SALES','SUPER_ADMIN'] },
      { to: '/admin/quotes', label: 'Quotations', roles: ['SALES','SUPER_ADMIN'] },
      { to: '/admin/customers', label: 'Customers', roles: ['SALES','SUPER_ADMIN'] }
    ]
  },
  {
    label: 'Operations',
    items: [
      { to: '/admin/manufacturing', label: 'Manufacturing', roles: ['PRODUCTION','SUPER_ADMIN'] },
      { to: '/admin/shipping', label: 'Shipping', roles: ['SHIPPING','SUPER_ADMIN'] }
    ]
  },
  {
    label: 'Finance',
    items: [
      { to: '/admin/invoices', label: 'Invoices', roles: ['ACCOUNTS','SUPER_ADMIN'] }
    ]
  },
  {
    label: 'Catalogue',
    items: [
      { to: '/admin/catalog', label: 'Products & Specs', roles: ['SALES','SUPER_ADMIN'], end: true },
      { to: '/admin/applications', label: 'Applications', roles: ['SALES','SUPER_ADMIN'] },
      { to: '/admin/homepage', label: 'Homepage', roles: ['SALES','SUPER_ADMIN'] },
      { to: '/admin/offers', label: 'Offers', roles: ['SALES','SUPER_ADMIN'] }
    ]
  },
  {
    label: 'System',
    items: [
      { to: '/admin/settings', label: 'Staff & Settings', roles: ['SUPER_ADMIN'] },
      { to: '/admin/audit', label: 'Audit Logs', roles: ['SUPER_ADMIN'] }
    ]
  }
];

export default function AdminConsoleLayout() {
  const { user } = useAuth();
  const visibleGroups = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.roles.includes(user?.role)) }))
    .filter((group) => group.items.length);

  return <div className="admin-console-shell">
    <aside className="admin-sidebar" aria-label="Admin console navigation">
      <div className="admin-sidebar-brand">
        <span>SELCO CONTROL</span>
        <strong>{user?.role === 'SUPER_ADMIN' ? 'Admin Console' : `${roleLabel(user?.role)} Desk`}</strong>
      </div>

      <nav className="admin-sidebar-nav">
        {visibleGroups.map((group) => <div className="admin-nav-group" key={group.label}>
          <span className="admin-nav-group-label">{group.label}</span>
          {group.items.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => isActive ? 'active' : ''}>{item.label}</NavLink>)}
        </div>)}
      </nav>

      <div className="admin-sidebar-footer">
        <div><span>Signed in as</span><strong>{user?.name}</strong><small>{roleLabel(user?.role)}</small></div>
        <Link to="/account?tab=profile">Staff account</Link>
        <Link to="/products">View storefront</Link>
      </div>
    </aside>

    <main className="admin-console-main">
      <div className="admin-console-topbar">
        <AdminGlobalSearch />
        <div className="admin-console-role"><span>{roleLabel(user?.role)}</span><strong>{user?.name?.split(' ')[0]}</strong></div>
      </div>
      <Outlet />
    </main>
  </div>;
}
