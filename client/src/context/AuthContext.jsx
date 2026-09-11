import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { completeRegistration, getCurrentUser, loginUser, logoutUser } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const payload = await getCurrentUser();
      setUser(payload.data.user);
      return payload.data.user;
    } catch (error) {
      if (error.status !== 401) console.error(error);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refreshUser(); }, [refreshUser]);

  const login = async (credentials) => {
    const payload = await loginUser(credentials);
    setUser(payload.data.user);
    return payload.data.user;
  };

  const registerVerified = async (details) => {
    const payload = await completeRegistration(details);
    setUser(payload.data.user);
    return payload.data.user;
  };

  const logout = async () => {
    try { await logoutUser(); } finally { setUser(null); }
  };

  const value = useMemo(() => ({ user, setUser, loading, login, registerVerified, logout, refreshUser }), [user, loading, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
