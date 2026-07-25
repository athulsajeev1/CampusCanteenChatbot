import React, { createContext, useState, useEffect } from 'react';
import apiClient from '../services/api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if token exists in localStorage on startup
    const token = localStorage.getItem('access_token');
    const name = localStorage.getItem('user_name');
    const role = localStorage.getItem('user_role');

    if (token && name && role) {
      setUser({ name, role, token });
    }
    setLoading(false);
  }, []);

  const login = async (email, password) => {
    try {
      // Create urlencoded body for OAuth2 Password Flow compatibility
      const params = new URLSearchParams();
      params.append('username', email);
      params.append('password', password);

      const response = await apiClient.post('/auth/login', params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      const { access_token, role, name } = response.data;
      
      localStorage.setItem('access_token', access_token);
      localStorage.setItem('user_name', name);
      localStorage.setItem('user_role', role);

      setUser({ name, role, token: access_token });
      return { success: true };
    } catch (error) {
      console.error('Login request failed:', error);
      const message = error.response?.data?.detail || 'Invalid email or password.';
      return { success: false, error: message };
    }
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user_name');
    localStorage.removeItem('user_role');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
