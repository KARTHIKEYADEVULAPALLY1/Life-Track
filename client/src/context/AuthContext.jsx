import { createContext, useContext, useEffect, useState } from 'react';

import { setSessionExpiredHandler } from '../api/client.js';
import { fetchCurrentUser, logIn, logOut, registerAccount } from '../api/auth.js';

// Holds who is signed in, for the whole app.
// status: 'loading' while the first check runs, 'error' if the server could not
// be reached, otherwise 'ready'. user is null when nobody is signed in.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  // The session cookie cannot be read by scripts, so the only way to learn
  // whether a session exists is to ask the server.
  async function loadCurrentUser() {
    setStatus('loading');
    try {
      setUser(await fetchCurrentUser());
      setStatus('ready');
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
        setStatus('ready');
      } else {
        setStatus('error');
      }
    }
  }

  useEffect(() => {
    loadCurrentUser();

    // If any later request is answered with 401, the session has ended.
    setSessionExpiredHandler(() => {
      setUser(null);
      setSessionExpired(true);
    });
    return () => setSessionExpiredHandler(null);
  }, []);

  async function register(details) {
    setUser(await registerAccount(details));
    setSessionExpired(false);
  }

  async function login(credentials) {
    setUser(await logIn(credentials));
    setSessionExpired(false);
  }

  async function logout() {
    await logOut();
    setUser(null);
  }

  const value = {
    status,
    user,
    sessionExpired,
    register,
    login,
    logout,
    // Pages that change the user (onboarding, settings) store the server's new copy here.
    setUser,
    retry: loadCurrentUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return value;
}
