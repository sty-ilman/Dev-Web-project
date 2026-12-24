import apiClient, {
  generateIdempotencyKey,
  unwrapPaginated,
  withIdempotencyKey,
} from './client';
import { normalizeSubscription } from './subscriptions';

export const PAYMENT_STATUS_META = Object.freeze({
  reussi: {
    label: 'Réussi',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-inset ring-emerald-300/40',
  },
  refuse: {
    label: 'Refusé',
    badgeClass: 'bg-rose-400/20 text-rose-200 ring-1 ring-inset ring-rose-300/40',
  },
  erreur: {
    label: 'Erreur technique',
    badgeClass: 'bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-300/40',
  },
  rembourse: {
    label: 'Remboursé',
    badgeClass: 'bg-sky-400/20 text-sky-200 ring-1 ring-inset ring-sky-300/40',
  },
});

export const TEST_CARDS = Object.freeze([
  {
    label: 'Carte acceptée',
    badge: '200 · Succès',
    badgeClass: 'bg-emerald-400/20 text-emerald-200',
    number: '4242 4242 4242 4242',
    expiry: '12/29',
    cvc: '424',
    detail: 'Active l’abonnement et génère un reçu numéroté.',
  },
  {
    label: 'Carte refusée (0002)',
    badge: '402 · Refusé',
    badgeClass: 'bg-rose-400/20 text-rose-200',
    number: '4000 0000 0000 0002',
    expiry: '12/29',
    cvc: '123',
    detail: 'Fonds insuffisants — l’abonnement reste en attente.',
  },
  {
    label: 'Erreur technique (0119)',
    badge: '502 · Erreur',
    badgeClass: 'bg-amber-400/20 text-amber-200',
    number: '4000 0000 0000 0119',
    expiry: '12/29',
    cvc: '119',
    detail: 'Simule une panne passerelle (502) pour tester les reprises.',
  },
]);

export function stripCardDigits(raw = '') {
  return String(raw).replace(/\D/g, '').slice(0, 16);
}

export function formatCardNumberInput(raw = '') {
  const digits = stripCardDigits(raw);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatExpiryInput(raw = '') {
  const digits = String(raw).replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

/**
 * Verifie qu'un numero de carte contient 16 chiffres et respecte l'algorithme de Luhn.
 */
export function isValidLuhn(raw = '') {
  const digits = stripCardDigits(raw);
  if (digits.length !== 16) return false;

  let sum = 0;
  let shouldDouble = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }

  return sum % 10 === 0;
}

/**
 * Verifie une date d'expiration au format MM/AA (strictement future par rapport a la date courante).
 */
export function isFutureExpiry(raw = '', referenceDate = new Date()) {
  const match = String(raw).trim().match(/^(\d{2})\/(\d{2}|\d{4})$/);
  if (!match) return false;

  const month = Number(match[1]);
  const rawYear = Number(match[2]);
  if (month < 1 || month > 12) return false;

  const fullYear = match[2].length === 2 ? 2000 + rawYear : rawYear;
  // Fin du mois d'expiration
  const expiryEnd = new Date(fullYear, month, 0, 23, 59, 59, 999);
  return expiryEnd.getTime() >= referenceDate.getTime();
}

export function isValidCvc(raw = '') {
  return /^\d{3}$/.test(String(raw).trim());
}

export function formatFrenchDateTime(rawDate) {
  if (!rawDate) return '—';
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function normalizePayment(raw, subsById = null) {
  if (!raw || typeof raw !== 'object') return null;

  const abonnementId = raw.abonnementId ?? raw.abonnement_id ?? raw.abonnement?.id ?? null;
  const nestedSub = raw.abonnement ? normalizeSubscription(raw.abonnement) : null;
  const fallbackSub =
    !nestedSub && subsById && abonnementId != null ? subsById.get(abonnementId) : null;
  const resolvedSub = nestedSub || fallbackSub;

  const rawAmount = raw.montant ?? resolvedSub?.prixPaye;

  return {
    id: raw.id,
    abonnementId,
    formuleNom:
      raw.formuleNom ??
      raw.formule_nom ??
      resolvedSub?.formuleNom ??
      (abonnementId != null ? `Abonnement #${abonnementId}` : 'Abonnement mʊv+'),
    dateDebut: resolvedSub?.dateDebut ?? null,
    dateFin: resolvedSub?.dateFin ?? null,
    montant: rawAmount !== undefined && rawAmount !== null ? Number(rawAmount) : null,
    statut: raw.statut || 'reussi',
    motif: raw.motif || null,
    referenceTransaction: raw.referenceTransaction ?? raw.reference_transaction ?? null,
    quatreDerniersChiffres:
      raw.quatreDerniersChiffres ?? raw.quatre_derniers_chiffres ?? null,
    numeroRecu: raw.numeroRecu ?? raw.numero_recu ?? null,
    payeLe: raw.payeLe ?? raw.paye_le ?? null,
    rembourseLe: raw.rembourseLe ?? raw.rembourse_le ?? null,
    createdAt: raw.createdAt ?? raw.created_at ?? null,
  };
}

export async function paySubscriptionRequest(
  abonnementId,
  { numeroCarte, expiration, cvc },
  idempotencyKey = generateIdempotencyKey()
) {
  const { data } = await apiClient.post(
    `/abonnements/${abonnementId}/paiements`,
    {
      numeroCarte: stripCardDigits(numeroCarte),
      expiration: String(expiration).trim(),
      cvc: String(cvc).trim(),
    },
    withIdempotencyKey(idempotencyKey)
  );

  const rawPayment = data?.paiement || data;
  const rawSubscription = data?.abonnement || null;

  return {
    paiement: normalizePayment(rawPayment),
    abonnement: rawSubscription ? normalizeSubscription(rawSubscription) : null,
    raw: data,
  };
}

export async function fetchMyPaymentsRequest(params = {}) {
  const { data } = await apiClient.get('/paiements/moi', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees,
  };
}
