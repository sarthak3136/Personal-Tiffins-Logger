import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, TOKEN_KEY } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    api('/api/auth/me')
      .then((data) => {
        if (!cancelled) setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    async signInWithGoogle(credential) {
      const data = await api('/api/auth/google', { method: 'POST', body: { credential } });
      localStorage.setItem(TOKEN_KEY, data.token);
      setUser(data.user);
    },
    async signInLocal({ name, email }) {
      const data = await api('/api/auth/dev', { method: 'POST', body: { name, email } });
      localStorage.setItem(TOKEN_KEY, data.token);
      setUser(data.user);
    },
    logout() {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
