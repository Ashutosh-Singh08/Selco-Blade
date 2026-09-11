import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={user.role === 'CUSTOMER' ? '/account' : '/admin'} replace />;

  const submit = async (event) => {
    event.preventDefault(); setError(''); setSubmitting(true);
    try {
      const nextUser = await login(form);
      navigate(location.state?.from || (nextUser.role === 'CUSTOMER' ? '/account' : '/admin'), { replace: true });
    } catch (err) { setError(err.message); } finally { setSubmitting(false); }
  };

  return <section className="auth-page"><div className="shell auth-shell">
    <aside className="auth-aside"><span className="eyebrow">SELCO ACCOUNT</span><h1>Sign in to continue your orders and quotations.</h1><p>Customers use their registered email and password. Staff accounts use the same secure sign-in page and are routed to the Admin Console.</p><div className="auth-aside-grid"><div><strong>01</strong><span>Customer order history</span></div><div><strong>02</strong><span>Quotation tracking</span></div><div><strong>03</strong><span>Invoices and delivery progress</span></div></div></aside>
    <div className="auth-card"><div className="auth-card-head"><span className="micro-label">ACCOUNT ACCESS</span><h2>Sign in</h2><p>Use the email associated with your Selco account.</p></div>{error&&<div className="form-alert error">{error}</div>}<form className="auth-form" onSubmit={submit}><label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Password<input type="password" autoComplete="current-password" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label><div className="auth-inline-link"><Link to="/forgot-password">Forgot password?</Link></div><button className="primary-action full" disabled={submitting}>{submitting?'Signing in…':'Sign in'}</button></form><p className="auth-switch">New to Selco? <Link to="/register">Create an account</Link></p></div>
  </div></section>;
}
