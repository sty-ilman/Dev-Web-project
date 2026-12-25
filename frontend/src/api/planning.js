import apiClient, { unwrapPaginated } from './client';

export const MS_PER_HOUR = 60 * 60 * 1000;
export const FREEZE_WINDOW_HOURS = 2;

export const REGISTRATION_STATUS_META = Object.freeze({
  inscrit: {
    label: 'Inscrit',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-inset ring-emerald-300/40',
  },
  attente: {
    label: 'Liste d’attente',
    badgeClass: 'bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-300/40',
  },
  desinscrit: {
    label: 'Désinscrit',
    badgeClass: 'bg-slate-400/20 text-slate-200 ring-1 ring-inset ring-slate-300/35',
  },
});

export const PRESENCE_META = Object.freeze({
  present: {
    label: 'Présent',
    badgeClass: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-inset ring-emerald-300/40',
  },
  absent: {
    label: 'Absent',
    badgeClass: 'bg-rose-400/20 text-rose-200 ring-1 ring-inset ring-rose-300/40',
  },
});

/**
 * Retourne le lundi 00:00:00 (heure locale) de la semaine contenant `date`.
 */
export function getMondayOfWeek(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = dimanche, 1 = lundi...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

export function getSundayOfWeek(monday) {
  const d = new Date(monday);
  d.setDate(d.getDate() + 6);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function addWeeks(monday, deltaWeeks) {
  const d = new Date(monday);
  d.setDate(d.getDate() + deltaWeeks * 7);
  return d;
}

/**
 * Retourne la semaine ISO au format YYYY-WW (ex: 2026-32), aligne sur GET /seances?week=2026-32.
 */
export function formatIsoWeekParam(date) {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target - yearStart) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-${String(weekNo).padStart(2, '0')}`;
}

export function formatWeekRangeLabel(monday) {
  const sunday = getSundayOfWeek(monday);
  const startLabel = monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const endLabel = sunday.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return `${startLabel} – ${endLabel}`;
}

export function getLocalDayKey(rawDate) {
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return 'unknown';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDayHeading(rawDate) {
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return 'Date inconnue';
  const formatted = d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatTimeRange(debut, fin) {
  const start = debut ? new Date(debut) : null;
  const end = fin ? new Date(fin) : null;
  if (!start || Number.isNaN(start.getTime())) return '—';
  const fmt = (d) =>
    d.toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  if (!end || Number.isNaN(end.getTime())) return fmt(start);
  return `${fmt(start)} – ${fmt(end)}`;
}

export function formatShortDateTime(rawDate) {
  if (!rawDate) return '—';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function hasSessionStarted(debut, nowMs) {
  if (!debut) return false;
  const startMs = new Date(debut).getTime();
  if (Number.isNaN(startMs)) return false;
  return startMs <= nowMs;
}

export function isWithinFreezeWindow(debut, nowMs) {
  if (!debut) return false;
  const startMs = new Date(debut).getTime();
  if (Number.isNaN(startMs)) return false;
  const diff = startMs - nowMs;
  return diff > 0 && diff < FREEZE_WINDOW_HOURS * MS_PER_HOUR;
}

function resolveCoachName(rawCoach, fallbackName) {
  if (typeof rawCoach === 'string') return rawCoach;
  if (rawCoach && typeof rawCoach === 'object') {
    const full = [rawCoach.prenom, rawCoach.nom].filter(Boolean).join(' ').trim();
    if (full) return full;
    if (rawCoach.email) return rawCoach.email;
  }
  return fallbackName || 'Coach à confirmer';
}

function resolveDisciplineName(rawDiscipline, fallbackName) {
  if (typeof rawDiscipline === 'string') return rawDiscipline;
  if (rawDiscipline && typeof rawDiscipline === 'object') {
    return rawDiscipline.nom || rawDiscipline.name || fallbackName || 'Discipline';
  }
  return fallbackName || 'Discipline';
}

function resolveRoomName(rawSalle, fallbackName) {
  if (typeof rawSalle === 'string') return rawSalle;
  if (rawSalle && typeof rawSalle === 'object') {
    return rawSalle.nom || rawSalle.name || fallbackName || 'Salle';
  }
  return fallbackName || 'Salle';
}

export function normalizeSession(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const capacite = Number(raw.capacite ?? raw.salle?.capacite ?? 0);
  const rawRemaining =
    raw.placesRestantes ?? raw.places_restantes ?? raw.remainingPlaces ?? null;
  const rawInscrits =
    raw.inscritsCount ?? raw.nbInscrits ?? raw.nb_inscrits ?? raw.inscrits_count ?? null;
  const rawAttente =
    raw.attenteCount ?? raw.nbAttente ?? raw.nb_attente ?? raw.attente_count ?? 0;

  let placesRestantes;
  let inscritsCount;

  if (rawRemaining !== null && rawRemaining !== undefined) {
    placesRestantes = Math.max(0, Number(rawRemaining));
    inscritsCount =
      rawInscrits !== null && rawInscrits !== undefined
        ? Number(rawInscrits)
        : Math.max(0, capacite - placesRestantes);
  } else if (rawInscrits !== null && rawInscrits !== undefined) {
    inscritsCount = Number(rawInscrits);
    placesRestantes = Math.max(0, capacite - inscritsCount);
  } else {
    inscritsCount = 0;
    placesRestantes = capacite;
  }

  return {
    id: raw.id,
    disciplineId: raw.disciplineId ?? raw.discipline_id ?? raw.discipline?.id ?? null,
    disciplineNom: resolveDisciplineName(
      raw.discipline,
      raw.disciplineNom ?? raw.discipline_nom
    ),
    coachId: raw.coachId ?? raw.coach_id ?? raw.coach?.id ?? null,
    coachNom: resolveCoachName(raw.coach, raw.coachNom ?? raw.coach_nom),
    salleId: raw.salleId ?? raw.salle_id ?? raw.salle?.id ?? null,
    salleNom: resolveRoomName(raw.salle, raw.salleNom ?? raw.salle_nom),
    debut: raw.debut,
    fin: raw.fin,
    capacite,
    inscritsCount,
    placesRestantes,
    attenteCount: Number(rawAttente || 0),
    statut: raw.statut || 'programmee',
    serieId: raw.serieId ?? raw.serie_id ?? null,
  };
}

export function normalizeRegistration(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const rawSession = raw.seance || raw.session || null;
  const seance = rawSession ? normalizeSession(rawSession) : null;
  const seanceId = raw.seanceId ?? raw.seance_id ?? seance?.id ?? null;

  const rawPos = raw.positionAttente ?? raw.position_attente ?? raw.position;
  const positionAttente =
    rawPos !== null && rawPos !== undefined && rawPos !== '' ? Number(rawPos) : null;

  return {
    id: raw.id ?? `${seanceId}-${raw.statut || 'reg'}`,
    seanceId,
    statut: raw.statut || 'inscrit',
    positionAttente,
    promuLe: raw.promuLe ?? raw.promu_le ?? null,
    presence: raw.presence ?? null,
    createdAt: raw.createdAt ?? raw.created_at ?? null,
    seance:
      seance || {
        id: seanceId,
        disciplineNom: raw.disciplineNom ?? raw.discipline_nom ?? `Séance #${seanceId ?? ''}`,
        coachNom: raw.coachNom ?? raw.coach_nom ?? 'Coach',
        salleNom: raw.salleNom ?? raw.salle_nom ?? 'Salle',
        debut: raw.debut ?? null,
        fin: raw.fin ?? null,
        capacite: Number(raw.capacite ?? 0),
        placesRestantes: Number(raw.placesRestantes ?? raw.places_restantes ?? 0),
        statut: raw.seanceStatut ?? raw.seance_statut ?? 'programmee',
      },
  };
}

export async function fetchWeeklySessionsRequest({ monday, discipline } = {}) {
  const start = monday ? getMondayOfWeek(monday) : getMondayOfWeek(new Date());
  const end = getSundayOfWeek(start);

  const params = {
    week: formatIsoWeekParam(start),
    du: start.toISOString(),
    au: end.toISOString(),
  };

  if (discipline && discipline !== 'all') {
    params.discipline = discipline;
  }

  const { data } = await apiClient.get('/seances', { params });
  const paginated = unwrapPaginated(data);

  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeSession).filter(Boolean),
  };
}

export async function fetchDisciplinesRequest() {
  const { data } = await apiClient.get('/disciplines');
  const paginated = unwrapPaginated(data);
  return paginated.donnees
    .map((d) => (typeof d === 'string' ? { id: d, nom: d } : { id: d.id, nom: d.nom || d.name }))
    .filter((d) => Boolean(d.nom));
}

export async function fetchMyRegistrationsRequest(params = {}) {
  const { data } = await apiClient.get('/inscriptions/moi', { params });
  const paginated = unwrapPaginated(data);
  return {
    ...paginated,
    donnees: paginated.donnees.map(normalizeRegistration).filter(Boolean),
  };
}

export async function registerForSessionRequest(seanceId) {
  const { data } = await apiClient.post(`/seances/${seanceId}/inscriptions`);
  const payload = data?.inscription || data;
  return {
    statut: payload?.statut || 'inscrit',
    position: payload?.position ?? payload?.positionAttente ?? payload?.position_attente ?? null,
    raw: data,
  };
}

export async function unregisterFromSessionRequest(seanceId) {
  const { data } = await apiClient.delete(`/seances/${seanceId}/inscriptions/moi`);
  return data;
}
