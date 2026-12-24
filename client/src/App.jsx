import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import Resources from './pages/Resources';
import BladeFinder from './pages/BladeFinder';
import Catalogue from './pages/Catalogue';
import Manufacturing from './pages/Manufacturing';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import RoleRoute from './components/RoleRoute';
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Quote from './pages/Quote';
import Applications from './pages/Applications';
import ApplicationDetail from './pages/ApplicationDetail';
import About from './pages/About';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';

const Cart = lazy(() => import('./pages/Cart'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Account = lazy(() => import('./pages/Account'));
const QuoteDetail = lazy(() => import('./pages/QuoteDetail'));

const Checkout = lazy(() => import('./pages/Checkout'));
const OrderDetail = lazy(() => import('./pages/OrderDetail'));
const AdminQuotes = lazy(() => import('./pages/AdminQuotes'));
const AdminConsoleLayout = lazy(() => import('./components/AdminConsoleLayout'));
const AdminOrders = lazy(() => import('./pages/AdminOrders'));
const AdminManufacturing = lazy(() => import('./pages/AdminManufacturing'));
const AdminShipping = lazy(() => import('./pages/AdminShipping'));
const AdminInvoices = lazy(() => import('./pages/AdminInvoices'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminCatalog = lazy(() => import('./pages/AdminCatalog'));
const AdminCustomers = lazy(() => import('./pages/AdminCustomers'));
const AdminOffers = lazy(() => import('./pages/AdminOffers'));
const AdminSettings = lazy(() => import('./pages/AdminSettings'));
const AdminAudit = lazy(() => import('./pages/AdminAudit'));
const AdminHomepage = lazy(() => import('./pages/AdminHomepage'));

export default function App() {
  return <Suspense fallback={<p className="shell section" role="status">Loading…</p>}><Routes><Route element={<Layout />}>
    <Route path="/catalogue" element={<Catalogue />} />
    <Route path="/blade-finder" element={<BladeFinder />} />
    <Route path="/categories/:slug" element={<Products />} />
    <Route path="/manufacturing" element={<Manufacturing />} />
    <Route path="/resources" element={<Resources />} />
    <Route path="/resources/:slug" element={<Resources />} />
    <Route path="/" element={<Home />} />
    <Route path="/products" element={<Products />} />
    <Route path="/products/:id" element={<ProductDetail />} />
    <Route path="/quote" element={<Quote />} />
    <Route path="/applications" element={<Applications />} />
    <Route path="/applications/:slug" element={<ApplicationDetail />} />
    <Route path="/about" element={<About />} />
    <Route path="/contact" element={<Contact />} />
    <Route path="/cart" element={<Cart />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
    <Route path="/checkout" element={<RoleRoute roles={['CUSTOMER']}><Checkout /></RoleRoute>} />
    <Route path="/orders/:identifier" element={<RoleRoute roles={['CUSTOMER']}><OrderDetail /></RoleRoute>} />
    <Route path="/quotes/:identifier" element={<RoleRoute roles={['CUSTOMER']}><QuoteDetail /></RoleRoute>} />
    <Route path="/admin" element={<RoleRoute roles={['SALES','PRODUCTION','ACCOUNTS','SHIPPING','SUPER_ADMIN']}><AdminConsoleLayout /></RoleRoute>}>
      <Route index element={<AdminDashboard />} />
      <Route path="catalog" element={<RoleRoute roles={['SALES', 'SUPER_ADMIN']}><AdminCatalog initialTab="products" /></RoleRoute>} />
      <Route path="applications" element={<RoleRoute roles={['SALES', 'SUPER_ADMIN']}><AdminCatalog initialTab="applications" /></RoleRoute>} />
      <Route path="homepage" element={<RoleRoute roles={['SALES', 'SUPER_ADMIN']}><AdminHomepage /></RoleRoute>} />
      <Route path="quotes" element={<RoleRoute roles={['SALES', 'SUPER_ADMIN']}><AdminQuotes /></RoleRoute>} />
      <Route path="orders" element={<RoleRoute roles={['SALES', 'SUPER_ADMIN']}><AdminOrders /></RoleRoute>} />
      <Route path="customers" element={<RoleRoute roles={['SALES', 'SUPER_ADMIN']}><AdminCustomers /></RoleRoute>} />
      <Route path="manufacturing" element={<RoleRoute roles={['PRODUCTION', 'SUPER_ADMIN']}><AdminManufacturing /></RoleRoute>} />
      <Route path="shipping" element={<RoleRoute roles={['SHIPPING', 'SUPER_ADMIN']}><AdminShipping /></RoleRoute>} />
      <Route path="invoices" element={<RoleRoute roles={['ACCOUNTS', 'SUPER_ADMIN']}><AdminInvoices /></RoleRoute>} />
      <Route path="offers" element={<RoleRoute roles={['SALES', 'SUPER_ADMIN']}><AdminOffers /></RoleRoute>} />
      <Route path="settings" element={<RoleRoute roles={['SUPER_ADMIN']}><AdminSettings /></RoleRoute>} />
      <Route path="audit" element={<RoleRoute roles={['SUPER_ADMIN']}><AdminAudit /></RoleRoute>} />
    </Route>
    <Route path="*" element={<NotFound />} />
  </Route></Routes></Suspense>;
}
