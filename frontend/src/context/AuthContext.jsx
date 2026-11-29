import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, jsonBody } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('dtr_user') || 'null'); }
    catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('dtr_token')));

  useEffect(() => {
    const token = localStorage.getItem('dtr_token');
    if (!token) { setLoading(false); return; }
    api('/auth/me')
      .then(({ user: currentUser }) => {
        setUser(currentUser);
        localStorage.setItem('dtr_user', JSON.stringify(currentUser));
      })
      .catch(() => {
        localStorage.removeItem('dtr_token');
        localStorage.removeItem('dtr_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const result = await api('/auth/login', { method: 'POST', body: jsonBody({ email, password }) });
    saveSession(result);
    return result.user;
  }

  async function register(name, email, password) {
    const result = await api('/auth/register', { method: 'POST', body: jsonBody({ name, email, password }) });
    saveSession(result);
    return result.user;
  }

  function saveSession(result) {
    localStorage.setItem('dtr_token', result.token);
    localStorage.setItem('dtr_user', JSON.stringify(result.user));
    setUser(result.user);
  }

  function logout() {
    localStorage.removeItem('dtr_token');
    localStorage.removeItem('dtr_user');
    setUser(null);
  }

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
