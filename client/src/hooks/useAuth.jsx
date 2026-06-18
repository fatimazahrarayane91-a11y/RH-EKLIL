import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../utils/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('hr_token');
    if (!token) { setLoading(false); return; }
    api.me().then(u => { setUser(u); setLoading(false); }).catch(() => {
      localStorage.removeItem('hr_token');
      setLoading(false);
    });
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await api.login({ username, password });
    localStorage.setItem('hr_token', res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('hr_token');
    setUser(null);
  }, []);

  const can = useCallback((perm) => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return (user.perms || []).includes(perm);
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
