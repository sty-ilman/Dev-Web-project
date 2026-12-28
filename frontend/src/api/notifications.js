import apiClient, { unwrapPaginated } from './client';

export const NOTIFICATION_TYPE_META = Object.freeze({
  promotion_attente: {
    label: 'Promotion liste d’attente',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-inset ring-emerald-300/40',
    ctaLabel: 'Voir mes inscriptions',
    ctaTo: '/inscriptions',
  },
  seance_annulee: {
    label: 'Séance annulée',
    badgeClass: 'bg-rose-400/20 text-rose-200 ring-1 ring-inset ring-rose-300/40',
    ctaLabel: 'Voir le planning',
    ctaTo: '/planning',
  },
  abonnement_expire_bientot: {
    label: 'Abonnement bientôt expiré',
    badgeClass: 'bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-300/40',
    ctaLabel: 'Renouveler mon abonnement',
    ctaTo: '/abonnements',
  },
  paiement_rembourse: {
    label: 'Paiement remboursé',
    badgeClass: 'bg-sky-400/20 text-sky-200 ring-1 ring-inset ring-sky-300/40',
    ctaLabel: 'Voir mes paiements',
    ctaTo: '/paiements',
  },
});

export function normalizeNotification(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: raw.id,
    type: raw.type || 'info',
    message: raw.message || '',
    lue: Boolean(raw.lue),
    createdAt: raw.createdAt ?? raw.created_at ?? null,
  };
}

export async function fetchNotificationsRequest(params = {}) {
  const { data } = await apiClient.get('/notifications', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeNotification).filter(Boolean),
  };
}

export async function markNotificationReadRequest(id) {
  const { data } = await apiClient.patch(`/notifications/${id}/lue`);
  return data;
}
