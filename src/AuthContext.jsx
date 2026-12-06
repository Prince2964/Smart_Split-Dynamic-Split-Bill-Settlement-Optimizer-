import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, errorMessage, TOKEN_KEY } from '../lib/api';

const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY); setToken(null); setUser(null); setStatus('anonymous'); setError('');
  }, []);
  useEffect(() => {
    window.addEventListener('splitsmart:session-expired', logout);
    const sync = event => { if (event.key === TOKEN_KEY || event.key === null) { setUser(null); setToken(localStorage.getItem(TOKEN_KEY)); } };
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('splitsmart:session-expired', logout); window.removeEventListener('storage', sync); };
  }, [logout]);
  useEffect(() => {
    if (!token) { setUser(null); setStatus('anonymous'); return; }
    const controller = new AbortController();
    setStatus('loading'); setError('');
    api.get('/auth/me', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) { setUser(data.user); setStatus('authenticated'); }
    }).catch(error => {
      if (controller.signal.aborted) return;
      if ([401,404].includes(error.response?.status)) logout();
      else { setError(errorMessage(error)); setStatus('error'); }
    });
    return () => controller.abort();
  }, [token, attempt, logout]);
  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email: email.trim().toLowerCase(), password });
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user); setToken(data.token); setStatus('authenticated');
  }, []);
  const value = useMemo(() => ({ user, status, error, login, logout, retry: () => setAttempt(n => n+1) }), [user,status,error,login,logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
