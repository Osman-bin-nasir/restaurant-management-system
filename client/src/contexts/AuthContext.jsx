import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import axios from '../api/axios.js';
import { sessionCache } from '../utils/sessionCache.js';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const cachedUser = sessionCache.get('auth:user');
  const [user, setUserState] = useState(cachedUser);
  const [loading, setLoading] = useState(!cachedUser);

  const setUser = useCallback((nextUser) => {
    if (nextUser) {
      const { token: _token, ...safeUser } = nextUser;
      setUserState(safeUser);
      sessionCache.set('auth:user', safeUser, 7 * 24 * 60 * 60 * 1000);
    } else {
      setUserState(null);
      sessionCache.remove('auth:user');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const checkAuth = async () => {
      try {
        const res = await axios.get('/auth/isAuthenticated', {
          withCredentials: true,
          cacheTtl: 0,
        });
        if (active && res.data?.success) {
          setUser(res.data.user);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    checkAuth();
    return () => {
      active = false;
    };
  }, [setUser]);

  const login = useCallback(async (email, password) => {
    const res = await axios.post('/auth/login', { email, password }, { withCredentials: true });
    if (res.data?.success) {
      if (res.data.user) {
        setUser(res.data.user);
      } else {
        const authRes = await axios.get('/auth/isAuthenticated', {
          withCredentials: true,
          cacheTtl: 0,
        });
        setUser(authRes.data.user);
      }
    }
  }, [setUser]);

  const register = useCallback(async (name, email, password) => {
    const res = await axios.post('/auth/register', { name, email, password }, { withCredentials: true });
    if (res.data?.success) {
      setUser(res.data.user);
    }
  }, [setUser]);

  const logout = useCallback(async () => {
    try {
      await axios.post('/auth/logout', {}, { withCredentials: true });
    } finally {
      setUser(null);
      sessionCache.removeByPrefix('http:');
    }
  }, [setUser]);

  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

// Keeping the hook beside its provider avoids a breaking import migration.
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
