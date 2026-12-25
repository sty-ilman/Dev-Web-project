import apiClient, { unwrapPaginated } from './client';
import { normalizePlan } from './subscriptions';
import { normalizePayment } from './payments';

export function normalizeDiscipline(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: raw.id,
    nom: raw.nom || raw.name || '',
    createdAt: raw.createdAt ?? raw.created_at ?? null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? null,
  };
}

export function normalizeRoom(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: raw.id,
    nom: raw.nom || raw.name || '',
    capacite: Number(raw.capacite ?? 0),
    createdAt: raw.createdAt ?? raw.created_at ?? null,
    updatedAt: raw.updatedAt ?? raw.updated_at ?? null,
  };
}

export function normalizeCoach(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const prenom = raw.prenom ?? '';
  const nom = raw.nom ?? '';
  const email = raw.email ?? '';
  const birthDate = raw.birthDate ?? raw.birth_date ?? raw.dateNaissance ?? '';

  return {
    id: raw.id,
    prenom,
    nom,
    fullName: [prenom, nom].filter(Boolean).join(' ').trim() || email || `Coach #${raw.id}`,
    email,
    tel: raw.tel ?? raw.telephone ?? '',
    birthDate: typeof birthDate === 'string' ? birthDate.slice(0, 10) : '',
    role: raw.role || 'coach',
    createdAt: raw.createdAt ?? raw.created_at ?? null,
  };
}

/* ───────────────────────── Disciplines (BE-02) ───────────────────────── */

export async function fetchAdminDisciplinesRequest(params = {}) {
  const { data } = await apiClient.get('/disciplines', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeDiscipline).filter(Boolean),
  };
}

export async function createDisciplineRequest({ nom }) {
  const { data } = await apiClient.post('/disciplines', { nom });
  return normalizeDiscipline(data?.discipline || data);
}

export async function updateDisciplineRequest(id, { nom }) {
  const { data } = await apiClient.patch(`/disciplines/${id}`, { nom });
  return normalizeDiscipline(data?.discipline || data);
}

export async function deleteDisciplineRequest(id) {
  const { data } = await apiClient.delete(`/disciplines/${id}`);
  return data;
}

/* ───────────────────────── Salles (BE-02) ───────────────────────── */

export async function fetchAdminRoomsRequest(params = {}) {
  const { data } = await apiClient.get('/salles', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeRoom).filter(Boolean),
  };
}

export async function createRoomRequest({ nom, capacite }) {
  const { data } = await apiClient.post('/salles', { nom, capacite: Number(capacite) });
  return normalizeRoom(data?.salle || data);
}

export async function updateRoomRequest(id, { nom, capacite }) {
  const { data } = await apiClient.patch(`/salles/${id}`, {
    nom,
    capacite: Number(capacite),
  });
  return normalizeRoom(data?.salle || data);
}

export async function deleteRoomRequest(id) {
  const { data } = await apiClient.delete(`/salles/${id}`);
  return data;
}

/* ───────────────────────── Coachs (BE-03) ───────────────────────── */

export async function fetchAdminCoachesRequest(params = {}) {
  const { data } = await apiClient.get('/coachs', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeCoach).filter(Boolean),
  };
}

export async function createCoachRequest(payload) {
  const { data } = await apiClient.post('/coachs', payload);
  return normalizeCoach(data?.coach || data?.utilisateur || data);
}

export async function updateCoachRequest(id, payload) {
  const { data } = await apiClient.patch(`/coachs/${id}`, payload);
  return normalizeCoach(data?.coach || data?.utilisateur || data);
}

/* ───────────────────────── Formules (BE-04) ───────────────────────── */

export async function fetchAllPlansAdminRequest(params = {}) {
  const { data } = await apiClient.get('/formules/toutes', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizePlan).filter(Boolean),
  };
}

export async function createPlanRequest(payload) {
  const { data } = await apiClient.post('/formules', payload);
  return normalizePlan(data?.formule || data);
}

export async function updatePlanRequest(id, payload) {
  const { data } = await apiClient.patch(`/formules/${id}`, payload);
  return normalizePlan(data?.formule || data);
}

/* ───────────────────────── Paiements & Remboursements (BE-09) ───────────────────────── */

export function normalizeAdminPayment(raw) {
  const base = normalizePayment(raw);
  if (!base) return null;

  const adherentObj =
    raw.adherent || raw.utilisateur || raw.user || raw.abonnement?.adherent || null;
  const prenom = adherentObj?.prenom ?? raw.adherentPrenom ?? raw.adherent_prenom ?? '';
  const nom = adherentObj?.nom ?? raw.adherentNom ?? raw.adherent_nom ?? '';
  const email = adherentObj?.email ?? raw.adherentEmail ?? raw.adherent_email ?? '';
  const adherentFullName =
    [prenom, nom].filter(Boolean).join(' ').trim() || email || 'Adhérent';

  return {
    ...base,
    adherentFullName,
    adherentEmail: email,
  };
}

export async function fetchAllPaymentsAdminRequest(params = {}) {
  const { data } = await apiClient.get('/paiements', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeAdminPayment).filter(Boolean),
  };
}

export async function refundPaymentRequest(id) {
  const { data } = await apiClient.post(`/paiements/${id}/remboursement`);
  return data;
}

/* ───────────────────────── Seances Admin (BE-05) ───────────────────────── */

export async function createSessionRequest(payload) {
  const { data } = await apiClient.post('/seances', payload);
  return data;
}
