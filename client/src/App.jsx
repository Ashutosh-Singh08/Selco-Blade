import { BrowserRouter, Routes, Route } from 'react-router-dom';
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
import Cart from './pages/Cart';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Account from './pages/Account';
import QuoteDetail from './pages/QuoteDetail';
import AdminQuotes from './pages/AdminQuotes';
import Checkout from './pages/Checkout';
import OrderDetail from './pages/OrderDetail';
import AdminOrders from './pages/AdminOrders';
import AdminManufacturing from './pages/AdminManufacturing';
import AdminShipping from './pages/AdminShipping';
import AdminInvoices from './pages/AdminInvoices';
import AdminConsoleLayout from './components/AdminConsoleLayout';
import AdminDashboard from './pages/AdminDashboard';
import AdminCatalog from './pages/AdminCatalog';
import AdminCustomers from './pages/AdminCustomers';
import AdminOffers from './pages/AdminOffers';
import AdminSettings from './pages/AdminSettings';
import AdminAudit from './pages/AdminAudit';
import AdminHomepage from './pages/AdminHomepage';
import NotFound from './pages/NotFound';

export default function App() {
  return <BrowserRouter><Routes><Route element={<Layout />}>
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
  </Route></Routes></BrowserRouter>;
}
