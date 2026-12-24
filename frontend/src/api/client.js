import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const TOKEN_STORAGE_KEY = 'club_sport_access_token';
export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired';

export function getStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors (e.g. restricted browsing mode)
  }
}

export function clearStoredToken() {
  setStoredToken(null);
}

/**
 * Genere une cle d'idempotence unique pour les requetes sensibles (ex. paiement).
 */
export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Retourne la config Axios contenant l'en-tete Idempotency-Key requis par POST /api/abonnements/:id/paiements.
 */
export function withIdempotencyKey(key = generateIdempotencyKey(), config = {}) {
  return {
    ...config,
    headers: {
      ...(config.headers || {}),
      'Idempotency-Key': key,
    },
  };
}

/**
 * Normalise une erreur Axios tout en conservant le statut et le corps complet
 * (utile pour 402 { statut, motif }, 403 date de blocage, 409 conflit de seance, 502 erreur technique).
 */
export function extractApiError(error) {
  const status = error?.response?.status ?? null;
  const data = error?.response?.data ?? null;

  if (!error?.response) {
    return {
      status: null,
      data: null,
      isNetworkError: true,
      message: 'Impossible de contacter le serveur. Vérifiez votre connexion ou démarrez le backend.',
    };
  }

  const serverMessage =
    data?.motif ||
    data?.message ||
    data?.error ||
    (Array.isArray(data?.errors) ? data.errors.map((e) => e.message || e).join(', ') : null);

  const fallbackByStatus = {
    400: 'Requête invalide. Vérifiez les informations saisies.',
    401: 'Session expirée ou authentification requise.',
    402: 'Paiement refusé.',
    403: 'Accès refusé pour cette action.',
    404: 'Ressource introuvable.',
    409: 'Conflit détecté avec les données existantes.',
    502: 'Erreur technique lors du traitement. Veuillez réessayer.',
  };

  return {
    status,
    data,
    isNetworkError: false,
    message: serverMessage || fallbackByStatus[status] || 'Une erreur inattendue est survenue.',
  };
}

/**
 * Extrait les elements d'une reponse paginee { total, page, limite, donnees } ou d'un tableau simple.
 */
export function unwrapPaginated(payload) {
  if (Array.isArray(payload)) {
    return {
      donnees: payload,
      total: payload.length,
      page: 1,
      limite: payload.length,
    };
  }

  return {
    donnees: Array.isArray(payload?.donnees) ? payload.donnees : [],
    total: typeof payload?.total === 'number' ? payload.total : 0,
    page: typeof payload?.page === 'number' ? payload.page : 1,
    limite: typeof payload?.limite === 'number' ? payload.limite : 20,
  };
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let pendingRequests = [];

function resolvePendingRequests(error, newToken = null) {
  pendingRequests.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(newToken);
    }
  });
  pendingRequests = [];
}

function isAuthEndpoint(url = '') {
  return (
    url.includes('/auth/login') ||
    url.includes('/auth/signup') ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout')
  );
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthEndpoint(originalRequest.url) ||
      !getStoredToken()
    ) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        pendingRequests.push({ resolve, reject });
      }).then((newToken) => {
        originalRequest._retry = true;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const { data } = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        {},
        { withCredentials: true }
      );

      const newToken = data?.token || data?.accessToken;
      if (!newToken) {
        throw new Error('Aucun jeton renvoyé par /auth/refresh');
      }

      setStoredToken(newToken);
      resolvePendingRequests(null, newToken);

      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return apiClient(originalRequest);
    } catch (refreshError) {
      clearStoredToken();
      resolvePendingRequests(refreshError, null);
      window.dispatchEvent(new CustomEvent(AUTH_SESSION_EXPIRED_EVENT));
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);

export default apiClient;
