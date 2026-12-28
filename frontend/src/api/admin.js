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

/* ───────────────────────── Tableau de bord (BE-11) ───────────────────────── */

function normalizePercentValue(raw) {
  if (raw === null || raw === undefined || raw === '') return 0;
  const num = Number(raw);
  if (Number.isNaN(num)) return 0;
  // Supporte aussi bien un ratio (0..1) qu'un pourcentage deja multiplie par 100
  const scaled = num > 0 && num <= 1 ? num * 100 : num;
  return Math.max(0, Math.min(100, Math.round(scaled * 10) / 10));
}

function normalizeRateEntries(raw, labelKeys) {
  if (!raw) return [];

  if (Array.isArray(raw)) {
    return raw
      .map((item, idx) => {
        if (!item || typeof item !== 'object') return null;
        const label =
          labelKeys.map((k) => item[k]).find((v) => typeof v === 'string' && v.trim()) ||
          item.discipline?.nom ||
          `Élément ${idx + 1}`;
        const rawRate =
          item.taux ??
          item.tauxRemplissage ??
          item.taux_remplissage ??
          item.remplissage ??
          item.pourcentage ??
          item.value ??
          0;
        const count =
          item.nbSeances ?? item.nb_seances ?? item.seances ?? item.count ?? null;

        return {
          label,
          taux: normalizePercentValue(rawRate),
          count: count !== null && count !== undefined ? Number(count) : null,
        };
      })
      .filter(Boolean);
  }

  if (typeof raw === 'object') {
    return Object.entries(raw).map(([label, val]) => {
      if (val && typeof val === 'object') {
        const rawRate =
          val.taux ?? val.tauxRemplissage ?? val.taux_remplissage ?? val.pourcentage ?? 0;
        const count = val.nbSeances ?? val.nb_seances ?? val.count ?? null;
        return {
          label,
          taux: normalizePercentValue(rawRate),
          count: count !== null && count !== undefined ? Number(count) : null,
        };
      }
      return {
        label,
        taux: normalizePercentValue(val),
        count: null,
      };
    });
  }

  return [];
}

export function normalizeDashboard(raw, requestedMonth = '') {
  const src = raw?.tableauDeBord || raw?.dashboard || raw?.indicateurs || raw || {};

  const ca =
    src.chiffreAffaires ??
    src.chiffre_affaires ??
    src.ca ??
    src.revenuNet ??
    src.revenu_net ??
    0;

  const totalPaiements = src.totalPaiements ?? src.total_paiements ?? src.paiementsReussis ?? null;
  const totalRemboursements =
    src.totalRemboursements ?? src.total_remboursements ?? src.remboursements ?? null;

  const adherentsActifs =
    src.adherentsActifs ??
    src.adherents_actifs ??
    src.nombreAdherentsActifs ??
    src.nombre_adherents_actifs ??
    0;

  const nouveauxAbonnements =
    src.nouveauxAbonnements ?? src.nouveaux_abonnements ?? 0;

  const expirantDans30Jours =
    src.expirantDans30Jours ??
    src.expirant_dans_30_jours ??
    src.abonnementsExpirant30Jours ??
    src.abonnements_expirant_30_jours ??
    src.expirant30Jours ??
    src.expirant_30_jours ??
    0;

  const tauxAbsence = normalizePercentValue(
    src.tauxAbsence ?? src.taux_absence ?? 0
  );

  const remplissageParDiscipline = normalizeRateEntries(
    src.remplissageParDiscipline ??
      src.remplissage_par_discipline ??
      src.tauxRemplissageParDiscipline ??
      src.taux_remplissage_par_discipline ??
      src.parDiscipline ??
      src.par_discipline,
    ['discipline', 'disciplineNom', 'discipline_nom', 'nom', 'label']
  );

  const remplissageParCreneau = normalizeRateEntries(
    src.remplissageParCreneau ??
      src.remplissage_par_creneau ??
      src.tauxRemplissageParCreneau ??
      src.taux_remplissage_par_creneau ??
      src.parCreneau ??
      src.par_creneau,
    ['creneau', 'creneauHoraire', 'creneau_horaire', 'tranche', 'horaire', 'label']
  );

  return {
    mois: src.mois || requestedMonth,
    chiffreAffaires: Number(ca) || 0,
    totalPaiements:
      totalPaiements !== null && totalPaiements !== undefined ? Number(totalPaiements) : null,
    totalRemboursements:
      totalRemboursements !== null && totalRemboursements !== undefined
        ? Number(totalRemboursements)
        : null,
    adherentsActifs: Number(adherentsActifs) || 0,
    nouveauxAbonnements: Number(nouveauxAbonnements) || 0,
    expirantDans30Jours: Number(expirantDans30Jours) || 0,
    tauxAbsence,
    remplissageParDiscipline,
    remplissageParCreneau,
  };
}

export async function fetchDashboardStatsRequest(mois) {
  const { data } = await apiClient.get('/tableau-de-bord', {
    params: mois ? { mois } : {},
  });
  return normalizeDashboard(data, mois);
}
