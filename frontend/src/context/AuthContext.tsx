import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

interface FlatInfo {
  id: string;
  flat_number: string;
  block_name: string | null;
}

interface UserInfo {
  id: string;
  full_name: string;
  email: string | null;
  phone_number: string | null;
  role: string;
  avatar_url: string | null;
}

interface AuthState {
  user: UserInfo | null;
  flat: FlatInfo | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextType extends AuthState {
  communityName: string;
  login: (token: string, user: UserInfo, flat: FlatInfo | null) => void;
  logout: () => void;
  refreshMe: () => Promise<void>;
  updateCommunityName: (name: string) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [communityName, setCommunityName] = useState<string>('ApartConnect');
  const [state, setState] = useState<AuthState>({
    user: null,
    flat: null,
    token: null,
    isAuthenticated: false,
    isLoading: true,
  });

  useEffect(() => {
    const token = localStorage.getItem('apt_token');
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      api.get('/auth/me')
        .then(res => {
          setState({
            user: res.data,
            flat: res.data.flat,
            token,
            isAuthenticated: true,
            isLoading: false,
          });
        })
        .catch(() => {
          localStorage.removeItem('apt_token');
          setState(s => ({ ...s, isLoading: false }));
        });
    } else {
      setState(s => ({ ...s, isLoading: false }));
    }
  }, []);

  useEffect(() => {
    api.get('/system/settings')
      .then(res => {
        if (res.data && res.data.name) {
          setCommunityName(res.data.name);
        }
      })
      .catch(() => {});
  }, []);

  const login = (token: string, user: UserInfo, flat: FlatInfo | null) => {
    localStorage.setItem('apt_token', token);
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setState({ user, flat, token, isAuthenticated: true, isLoading: false });
    
    // Fetch and sync settings immediately upon login
    api.get('/system/settings')
      .then(res => {
        if (res.data && res.data.name) {
          setCommunityName(res.data.name);
        }
      })
      .catch(() => {});
  };

  const logout = () => {
    api.post('/auth/logout').catch(() => {});
    localStorage.removeItem('apt_token');
    delete api.defaults.headers.common['Authorization'];
    setState({ user: null, flat: null, token: null, isAuthenticated: false, isLoading: false });
  };

  const refreshMe = async () => {
    try {
      const res = await api.get('/auth/me');
      setState(s => ({ ...s, user: res.data, flat: res.data.flat }));
    } catch { /* ignore */ }
  };

  return (
    <AuthContext.Provider value={{ ...state, communityName, login, logout, refreshMe, updateCommunityName: setCommunityName }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be inside AuthProvider');
  return ctx;
}
