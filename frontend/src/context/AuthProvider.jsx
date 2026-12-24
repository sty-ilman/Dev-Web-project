import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  apiClient,
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  unwrapPaginated,
} from '../api/client';
import {
  fetchCurrentUserRequest,
  loginRequest,
  logoutRequest,
  signupRequest,
  updateProfileRequest,
} from '../api/auth';
import { AuthContext } from './authContext';

function normalizeUserPayload(data) {
  if (!data) return null;
  const candidate = data.utilisateur || data.user || data;
  if (!candidate || typeof candidate !== 'object') return null;
  if (!candidate.id && !candidate.email && !candidate.role) return null;
  return candidate;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshUnreadNotifications = useCallback(async () => {
    if (!getStoredToken()) {
      setUnreadNotifications(0);
      return 0;
    }

    try {
      const { data } = await apiClient.get('/notifications');
      const { donnees } = unwrapPaginated(data);
      const count = donnees.filter((item) => item && item.lue === false).length;
      setUnreadNotifications(count);
      return count;
    } catch {
      // Backend ou route /notifications pas encore disponible
      return 0;
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      setToken(null);
      setUnreadNotifications(0);
      setLoading(false);
      return null;
    }

    try {
      const profileData = await fetchCurrentUserRequest();
      const normalized = normalizeUserPayload(profileData);
      setUser(normalized);
      setToken(getStoredToken());
      refreshUnreadNotifications();
      return normalized;
    } catch {
      clearStoredToken();
      setUser(null);
      setToken(null);
      setUnreadNotifications(0);
      return null;
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadNotifications]);

  useEffect(() => {
    if (!getStoredToken()) {
      return undefined;
    }

    let cancelled = false;

    async function bootstrapSession() {
      try {
        const profileData = await fetchCurrentUserRequest();
        if (cancelled) return;
        const normalized = normalizeUserPayload(profileData);
        setUser(normalized);
        setToken(getStoredToken());
        refreshUnreadNotifications();
      } catch {
        if (cancelled) return;
        clearStoredToken();
        setUser(null);
        setToken(null);
        setUnreadNotifications(0);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    bootstrapSession();

    return () => {
      cancelled = true;
    };
  }, [refreshUnreadNotifications]);

  useEffect(() => {
    const handleSessionExpired = () => {
      clearStoredToken();
      setUser(null);
      setToken(null);
      setUnreadNotifications(0);
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => {
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    };
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await loginRequest(credentials);
      const receivedToken = data?.token || data?.accessToken;

      if (!receivedToken) {
        throw new Error("La réponse de connexion ne contient pas de jeton d'accès.");
      }

      setStoredToken(receivedToken);
      setToken(receivedToken);

      const inlineUser = normalizeUserPayload(data?.utilisateur || data?.user);
      if (inlineUser) {
        setUser(inlineUser);
        refreshUnreadNotifications();
        return inlineUser;
      }

      return refreshUser();
    },
    [refreshUnreadNotifications, refreshUser]
  );

  const signup = useCallback(
    async (payload) => {
      const data = await signupRequest(payload);
      const receivedToken = data?.token || data?.accessToken;

      if (receivedToken) {
        setStoredToken(receivedToken);
        setToken(receivedToken);
        const inlineUser = normalizeUserPayload(data?.utilisateur || data?.user);
        if (inlineUser) {
          setUser(inlineUser);
          refreshUnreadNotifications();
        } else {
          await refreshUser();
        }
      }

      return data;
    },
    [refreshUnreadNotifications, refreshUser]
  );

  const updateProfile = useCallback(
    async (payload) => {
      const data = await updateProfileRequest(payload);
      const updatedUser = normalizeUserPayload(data);

      if (updatedUser) {
        setUser((prev) => ({ ...(prev || {}), ...updatedUser }));
        return updatedUser;
      }

      await refreshUser();
      return data;
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await logoutRequest();
      }
    } catch {
      // On nettoie la session locale meme si le serveur est injoignable
    } finally {
      clearStoredToken();
      setUser(null);
      setToken(null);
      setUnreadNotifications(0);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role ?? null,
      isAuthenticated: Boolean(user && token),
      loading,
      unreadNotifications,
      setUnreadNotifications,
      refreshUnreadNotifications,
      login,
      signup,
      updateProfile,
      logout,
      refreshUser,
      setUser,
    }),
    [
      user,
      token,
      loading,
      unreadNotifications,
      refreshUnreadNotifications,
      login,
      signup,
      updateProfile,
      logout,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
