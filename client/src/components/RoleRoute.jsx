import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isStaffUser } from '../lib/roles';

export default function RoleRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <section className="auth-state"><div className="account-loader" /><p>Checking permissions…</p></section>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) return <Navigate to={isStaffUser(user) ? '/admin' : '/'} replace />;
  return children;
}
