import apiClient, { unwrapPaginated } from './client';
import { normalizeSession } from './planning';

export function normalizeParticipant(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const adherentObj = raw.adherent || raw.utilisateur || raw.user || null;
  const adherentId =
    raw.adherentId ?? raw.adherent_id ?? adherentObj?.id ?? raw.utilisateurId ?? raw.id;

  const prenom = adherentObj?.prenom ?? raw.prenom ?? '';
  const nom = adherentObj?.nom ?? raw.nom ?? '';
  const email = adherentObj?.email ?? raw.email ?? '';
  const tel = adherentObj?.tel ?? adherentObj?.telephone ?? raw.tel ?? '';
  const fullName = [prenom, nom].filter(Boolean).join(' ').trim() || email || `Adhérent #${adherentId}`;

  const rawPos = raw.positionAttente ?? raw.position_attente ?? raw.position;
  const positionAttente =
    rawPos !== null && rawPos !== undefined && rawPos !== '' ? Number(rawPos) : null;

  return {
    id: raw.id ?? `${adherentId}-${raw.statut || 'part'}`,
    adherentId,
    prenom,
    nom,
    fullName,
    email,
    tel,
    statut: raw.statut || 'inscrit',
    positionAttente,
    promuLe: raw.promuLe ?? raw.promu_le ?? null,
    presence: raw.presence ?? null,
    bloqueJusquAu:
      adherentObj?.bloqueJusquAu ??
      adherentObj?.bloque_jusqu_au ??
      raw.bloqueJusquAu ??
      raw.bloque_jusqu_au ??
      null,
  };
}

export async function fetchCoachSessionsRequest(params = {}) {
  const { data } = await apiClient.get('/seances/moi', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeSession).filter(Boolean),
  };
}

/**
 * Recupere les inscrits et la liste d'attente d'une seance (GET /api/seances/:id/inscrits).
 * Supporte aussi bien { seance, inscrits, attente } qu'une liste plate/paginee d'inscriptions.
 */
export async function fetchSessionParticipantsRequest(seanceId) {
  const { data } = await apiClient.get(`/seances/${seanceId}/inscrits`);

  const rawSession = data?.seance || data?.session || null;
  const seance = rawSession ? normalizeSession(rawSession) : null;

  const rawRegistered = data?.inscrits ?? data?.registered ?? null;
  const rawWaitlist = data?.attente ?? data?.listeAttente ?? data?.liste_attente ?? data?.waitlist ?? null;

  let inscrits;
  let attente;

  if (Array.isArray(rawRegistered) || Array.isArray(rawWaitlist)) {
    inscrits = (Array.isArray(rawRegistered) ? rawRegistered : [])
      .map((item) => normalizeParticipant({ statut: 'inscrit', ...item }))
      .filter(Boolean);

    attente = (Array.isArray(rawWaitlist) ? rawWaitlist : [])
      .map((item) => normalizeParticipant({ statut: 'attente', ...item }))
      .filter(Boolean);
  } else {
    const { donnees } = unwrapPaginated(data);
    const all = donnees.map(normalizeParticipant).filter(Boolean);
    inscrits = all.filter((p) => p.statut === 'inscrit');
    attente = all.filter((p) => p.statut === 'attente');
  }

  attente.sort((a, b) => (a.positionAttente ?? 9999) - (b.positionAttente ?? 9999));

  return {
    seance,
    inscrits,
    attente,
  };
}

/**
 * Enregistre les presences d'une seance (PUT /api/seances/:id/presences).
 * Payload conforme au cahier des charges : [{ adherentId, presence }].
 */
export async function saveSessionAttendanceRequest(seanceId, records) {
  const { data } = await apiClient.put(`/seances/${seanceId}/presences`, records);
  return data;
}

/**
 * Annule une seance et declenche la notification automatique de tous les inscrits et en attente.
 */
export async function cancelSessionRequest(seanceId) {
  const { data } = await apiClient.post(`/seances/${seanceId}/annulation`);
  return data;
}
