import apiClient, { unwrapPaginated } from './client';

export const MS_PER_HOUR = 60 * 60 * 1000;
export const MS_PER_DAY = 24 * MS_PER_HOUR;
export const RENEWAL_WINDOW_DAYS = 15;
export const UNPAID_EXPIRY_HOURS = 24;

export const SUBSCRIPTION_STATUS_META = Object.freeze({
  actif: {
    label: 'Actif',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-inset ring-emerald-300/40',
  },
  en_attente_paiement: {
    label: 'En attente de paiement',
    badgeClass: 'bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-300/40',
  },
  expire: {
    label: 'Expiré',
    badgeClass: 'bg-slate-400/20 text-slate-200 ring-1 ring-inset ring-slate-300/35',
  },
  annule: {
    label: 'Annulé',
    badgeClass: 'bg-rose-400/20 text-rose-200 ring-1 ring-inset ring-rose-300/40',
  },
});

export function formatDinar(amount) {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return '—';
  return `${amount.toLocaleString('fr-FR')} DA`;
}

export function formatDuration(dureeMois) {
  if (!dureeMois) return '—';
  return `${dureeMois} mois`;
}

export function formatQuota(seancesParSemaine) {
  if (seancesParSemaine === null || seancesParSemaine === undefined) {
    return 'Séances illimitées';
  }
  const count = Number(seancesParSemaine);
  if (Number.isNaN(count)) return 'Séances illimitées';
  return `${count} séance${count > 1 ? 's' : ''} / semaine`;
}

export function formatFrenchDate(rawDate) {
  if (!rawDate) return '—';
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function extractDisciplines(rawDisciplines) {
  if (!Array.isArray(rawDisciplines)) return [];

  return rawDisciplines
    .map((item, index) => {
      if (typeof item === 'string') {
        return { id: item, nom: item };
      }
      const target = item?.discipline || item;
      const nom = target?.nom || target?.name || '';
      if (!nom) return null;
      return { id: target?.id ?? `${nom}-${index}`, nom };
    })
    .filter(Boolean);
}

export function normalizePlan(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const dureeMois = Number(raw.dureeMois ?? raw.duree_mois ?? 0);
  const prix = Number(raw.prix ?? 0);
  const rawQuota = raw.seancesParSemaine ?? raw.seances_par_semaine;
  const seancesParSemaine =
    rawQuota === null || rawQuota === undefined || rawQuota === '' ? null : Number(rawQuota);

  const disciplines = extractDisciplines(
    raw.disciplines ?? raw.formulesDisciplines ?? raw.formules_disciplines
  );

  return {
    id: raw.id,
    nom: raw.nom || 'Formule sans nom',
    dureeMois,
    prix,
    seancesParSemaine,
    active: raw.active !== false,
    disciplines,
  };
}

export function normalizeSubscription(raw, plansById = null) {
  if (!raw || typeof raw !== 'object') return null;

  const formuleId = raw.formuleId ?? raw.formule_id ?? raw.formule?.id ?? null;
  const nestedPlan = raw.formule ? normalizePlan(raw.formule) : null;
  const fallbackPlan = !nestedPlan && plansById && formuleId != null ? plansById.get(formuleId) : null;
  const resolvedPlan = nestedPlan || fallbackPlan;

  const disciplines =
    extractDisciplines(raw.disciplines).length > 0
      ? extractDisciplines(raw.disciplines)
      : resolvedPlan?.disciplines || [];

  const rawPrix = raw.prixPaye ?? raw.prix_paye ?? resolvedPlan?.prix;

  return {
    id: raw.id,
    formuleId,
    formuleNom: raw.formuleNom ?? raw.formule_nom ?? resolvedPlan?.nom ?? `Formule #${formuleId ?? ''}`,
    dureeMois: raw.dureeMois ?? raw.duree_mois ?? resolvedPlan?.dureeMois ?? null,
    seancesParSemaine:
      raw.seancesParSemaine !== undefined
        ? raw.seancesParSemaine
        : raw.seances_par_semaine !== undefined
          ? raw.seances_par_semaine
          : (resolvedPlan?.seancesParSemaine ?? null),
    disciplines,
    dateDebut: raw.dateDebut ?? raw.date_debut ?? null,
    dateFin: raw.dateFin ?? raw.date_fin ?? null,
    statut: raw.statut || 'en_attente_paiement',
    prixPaye: rawPrix !== undefined && rawPrix !== null ? Number(rawPrix) : null,
    createdAt: raw.createdAt ?? raw.created_at ?? null,
  };
}

export function getDaysRemaining(dateFin, nowMs) {
  if (!dateFin) return null;
  const endMs = new Date(dateFin).getTime();
  if (Number.isNaN(endMs)) return null;
  return Math.ceil((endMs - nowMs) / MS_PER_DAY);
}

export function isEligibleForEarlyRenewal(subscription, nowMs) {
  if (!subscription || subscription.statut !== 'actif') return false;
  const daysLeft = getDaysRemaining(subscription.dateFin, nowMs);
  return daysLeft !== null && daysLeft >= 0 && daysLeft <= RENEWAL_WINDOW_DAYS;
}

export function getRenewalOpenDate(dateFin) {
  if (!dateFin) return null;
  const endMs = new Date(dateFin).getTime();
  if (Number.isNaN(endMs)) return null;
  return new Date(endMs - RENEWAL_WINDOW_DAYS * MS_PER_DAY);
}

export function getNextDayAfter(dateFin) {
  if (!dateFin) return null;
  const endMs = new Date(dateFin).getTime();
  if (Number.isNaN(endMs)) return null;
  return new Date(endMs + MS_PER_DAY);
}

export function getPendingHoursLeft(createdAt, nowMs) {
  if (!createdAt) return null;
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) return null;
  const deadlineMs = createdMs + UNPAID_EXPIRY_HOURS * MS_PER_HOUR;
  const remaining = Math.ceil((deadlineMs - nowMs) / MS_PER_HOUR);
  return Math.max(0, remaining);
}

export async function fetchActivePlansRequest(params = {}) {
  const { data } = await apiClient.get('/formules', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizePlan).filter(Boolean),
  };
}

export async function fetchMySubscriptionsRequest(params = {}) {
  const { data } = await apiClient.get('/abonnements/moi', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees,
  };
}

export async function createSubscriptionRequest(formuleId) {
  const { data } = await apiClient.post('/abonnements', { formuleId });
  const rawSub = data?.abonnement || data;
  return normalizeSubscription(rawSub);
}
