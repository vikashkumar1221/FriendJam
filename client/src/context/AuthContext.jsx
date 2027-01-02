import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('musiccollab_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => {
    const hash = window.location.hash || '';
    const match = hash.match(/oauth_token=([^&]+)/);
    if (match) {
      const oauthToken = decodeURIComponent(match[1]);
      localStorage.setItem('musiccollab_token', oauthToken);
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
      return oauthToken;
    }
    return localStorage.getItem('musiccollab_token') || null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (token) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => {
          if (!res.ok) throw new Error('Token expired');
          return res.json();
        })
        .then(data => {
          setUser(data.user);
          localStorage.setItem('musiccollab_user', JSON.stringify(data.user));
        })
        .catch(() => {
          logout();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token]);

  const login = async (loginId, password) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login: loginId, password })
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('musiccollab_token', data.token);
    localStorage.setItem('musiccollab_user', JSON.stringify(data.user));
    return data.user;
  };

  const register = async (userData) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Registration failed');
    }

    setToken(data.token);
    setUser(data.user);
    localStorage.setItem('musiccollab_token', data.token);
    localStorage.setItem('musiccollab_user', JSON.stringify(data.user));
    return data.user;
  };

  const persistAuth = (nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    localStorage.setItem('musiccollab_token', nextToken);
    localStorage.setItem('musiccollab_user', JSON.stringify(nextUser));
    return nextUser;
  };

  const loginWithGoogle = async ({ idToken, accessToken }) => {
    const res = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, accessToken })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Google sign-in failed');
    return persistAuth(data.token, data.user);
  };

  const loginWithApple = async ({ idToken, user: appleUser }) => {
    const res = await fetch('/api/auth/apple', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, user: appleUser })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Apple sign-in failed');
    return persistAuth(data.token, data.user);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('musiccollab_token');
    localStorage.removeItem('musiccollab_user');
  };

  // Helper to switch between seeded musicians in 1 click
  const switchDemoAccount = async (username) => {
    return login(username, 'Password123!');
  };

  const updateUser = (nextUser) => {
    setUser(nextUser);
    localStorage.setItem('musiccollab_user', JSON.stringify(nextUser));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, loginWithGoogle, loginWithApple, logout, switchDemoAccount, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
