import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Repeat,
  Users,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createSessionRequest,
  fetchAdminCoachesRequest,
  fetchAdminDisciplinesRequest,
  fetchAdminRoomsRequest,
} from '../../api/admin';
import { cancelSessionRequest } from '../../api/coach';
import {
  addWeeks,
  fetchWeeklySessionsRequest,
  formatDayHeading,
  formatIsoWeekParam,
  formatShortDateTime,
  formatTimeRange,
  formatWeekRangeLabel,
  getLocalDayKey,
  getMondayOfWeek,
  normalizeSession,
} from '../../api/planning';
import { AlertBanner } from '../../components/AlertBanner';

const STATUS_FILTERS = [
  { key: 'all', label: 'Toutes' },
  { key: 'programmee', label: 'Programmées' },
  { key: 'annulee', label: 'Annulées' },
];

function toLocalDateInput(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysToDateInput(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d + days);
  return toLocalDateInput(dt);
}

function countWeeklyOccurrences(startDateStr, untilDateStr) {
  if (!startDateStr || !untilDateStr) return 0;
  const start = new Date(`${startDateStr}T00:00:00`).getTime();
  const end = new Date(`${untilDateStr}T23:59:59`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return Math.floor((end - start) / (7 * 24 * 60 * 60 * 1000)) + 1;
}

export function AdminSeancesPage() {
  const [disciplines, setDisciplines] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [coaches, setCoaches] = useState([]);

  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek(new Date()));
  const [selectedDiscipline, setSelectedDiscipline] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sessions, setSessions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null); // { variant, title, message, conflict? }

  const [form, setForm] = useState(() => {
    const today = toLocalDateInput(new Date());
    return {
      disciplineId: '',
      coachId: '',
      salleId: '',
      date: today,
      startTime: '18:00',
      endTime: '19:00',
      capacite: '15',
      isRecurrent: false,
      jusquAu: addDaysToDateInput(today, 28),
    };
  });
  const [creating, setCreating] = useState(false);

  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const loadCatalogs = useCallback(async () => {
    const [discRes, roomRes, coachRes] = await Promise.allSettled([
      fetchAdminDisciplinesRequest(),
      fetchAdminRoomsRequest(),
      fetchAdminCoachesRequest(),
    ]);

    if (discRes.status === 'fulfilled') {
      setDisciplines([...discRes.value.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
    }
    if (roomRes.status === 'fulfilled') {
      setRooms([...roomRes.value.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
    }
    if (coachRes.status === 'fulfilled') {
      setCoaches(
        [...coachRes.value.donnees].sort((a, b) => a.fullName.localeCompare(b.fullName, 'fr'))
      );
    }
  }, []);

  const loadSessions = useCallback(
    async (targetWeek = weekStart, targetDiscipline = selectedDiscipline) => {
      setLoading(true);
      setLoadError('');
      try {
        const result = await fetchWeeklySessionsRequest({
          monday: targetWeek,
          discipline: targetDiscipline,
        });
        setSessions(result.donnees);
      } catch (error) {
        setLoadError(extractApiError(error).message);
      } finally {
        setLoading(false);
      }
    },
    [selectedDiscipline, weekStart]
  );

  useEffect(() => {
    let cancelled = false;

    async function initCatalogs() {
      const [discRes, roomRes, coachRes] = await Promise.allSettled([
        fetchAdminDisciplinesRequest(),
        fetchAdminRoomsRequest(),
        fetchAdminCoachesRequest(),
      ]);
      if (cancelled) return;

      if (discRes.status === 'fulfilled') {
        setDisciplines([...discRes.value.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
      }
      if (roomRes.status === 'fulfilled') {
        setRooms([...roomRes.value.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')));
      }
      if (coachRes.status === 'fulfilled') {
        setCoaches(
          [...coachRes.value.donnees].sort((a, b) => a.fullName.localeCompare(b.fullName, 'fr'))
        );
      }
    }

    initCatalogs();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initWeek() {
      setLoading(true);
      setLoadError('');
      try {
        const result = await fetchWeeklySessionsRequest({
          monday: weekStart,
          discipline: selectedDiscipline,
        });
        if (!cancelled) setSessions(result.donnees);
      } catch (error) {
        if (!cancelled) setLoadError(extractApiError(error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    initWeek();
    return () => {
      cancelled = true;
    };
  }, [selectedDiscipline, weekStart]);

  const selectedRoom = useMemo(
    () => rooms.find((r) => String(r.id) === String(form.salleId)) || null,
    [rooms, form.salleId]
  );

  const occurrencePreview = useMemo(() => {
    if (!form.isRecurrent) return 1;
    return countWeeklyOccurrences(form.date, form.jusquAu);
  }, [form.date, form.isRecurrent, form.jusquAu]);

  const visibleSessions = useMemo(() => {
    return sessions
      .filter((s) => {
        if (statusFilter !== 'all' && s.statut !== statusFilter) return false;
        if (
          selectedDiscipline !== 'all' &&
          s.disciplineNom.toLowerCase() !== selectedDiscipline.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.debut || 0).getTime() - new Date(b.debut || 0).getTime());
  }, [sessions, statusFilter, selectedDiscipline]);

  const groupedByDay = useMemo(() => {
    const groups = [];
    const indexByKey = new Map();
    visibleSessions.forEach((s) => {
      const key = getLocalDayKey(s.debut);
      if (!indexByKey.has(key)) {
        indexByKey.set(key, groups.length);
        groups.push({ key, label: formatDayHeading(s.debut), items: [] });
      }
      groups[indexByKey.get(key)].items.push(s);
    });
    return groups;
  }, [visibleSessions]);

  function handleRoomSelect(roomId) {
    const room = rooms.find((r) => String(r.id) === String(roomId));
    setForm((prev) => ({
      ...prev,
      salleId: roomId,
      capacite: room ? String(room.capacite) : prev.capacite,
    }));
  }

  async function handleCreate(event) {
    event.preventDefault();
    setFeedback(null);

    if (!form.disciplineId || !form.coachId || !form.salleId) {
      setFeedback({
        variant: 'error',
        title: 'Sélections manquantes',
        message: 'Choisissez une discipline, un coach et une salle.',
      });
      return;
    }

    const startDate = new Date(`${form.date}T${form.startTime}:00`);
    const endDate = new Date(`${form.date}T${form.endTime}:00`);
    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate.getTime() <= startDate.getTime()
    ) {
      setFeedback({
        variant: 'error',
        title: 'Horaire invalide',
        message: 'L’heure de fin doit être strictement postérieure à l’heure de début.',
      });
      return;
    }

    const cap = Number(form.capacite);
    if (!Number.isInteger(cap) || cap <= 0) {
      setFeedback({
        variant: 'error',
        title: 'Capacité invalide',
        message: 'La capacité doit être un entier positif.',
      });
      return;
    }

    if (selectedRoom && cap > selectedRoom.capacite) {
      setFeedback({
        variant: 'error',
        title: 'Capacité dépassée',
        message: `La salle « ${selectedRoom.nom} » accueille au maximum ${selectedRoom.capacite} personnes (règle F4).`,
      });
      return;
    }

    if (form.isRecurrent && (!form.jusquAu || form.jusquAu < form.date)) {
      setFeedback({
        variant: 'error',
        title: 'Date de fin de série invalide',
        message: 'La date « Jusqu’au » doit être égale ou postérieure à la date de début.',
      });
      return;
    }

    const payload = {
      disciplineId: Number(form.disciplineId) || form.disciplineId,
      coachId: form.coachId,
      salleId: Number(form.salleId) || form.salleId,
      debut: startDate.toISOString(),
      fin: endDate.toISOString(),
      capacite: cap,
      ...(form.isRecurrent ? { recurrence: { jusquAu: form.jusquAu } } : {}),
    };

    setCreating(true);
    try {
      const res = await createSessionRequest(payload);
      const createdCount = Array.isArray(res)
        ? res.length
        : Array.isArray(res?.seances)
          ? res.seances.length
          : 1;

      setFeedback({
        variant: 'success',
        title: createdCount > 1 ? `${createdCount} séances créées` : 'Séance créée',
        message:
          createdCount > 1
            ? `La série hebdomadaire (${createdCount} occurrences) a été ajoutée au planning.`
            : 'La séance a été ajoutée au planning.',
      });

      const createdWeek = getMondayOfWeek(startDate);
      setWeekStart(createdWeek);
      await loadSessions(createdWeek, selectedDiscipline);
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 409) {
        const rawConflict =
          parsed.data?.conflit ||
          parsed.data?.seanceEnConflit ||
          parsed.data?.seance_en_conflit ||
          parsed.data?.seance ||
          null;
        const normalizedConflict = rawConflict ? normalizeSession(rawConflict) : null;

        setFeedback({
          variant: 'warning',
          title: 'Conflit de coach ou de salle (409)',
          message:
            parsed.data?.message ||
            'Un coach ne peut pas animer deux séances simultanément et une salle ne peut accueillir qu’une seule séance à la fois.',
          conflict: normalizedConflict,
        });
      } else {
        setFeedback({
          variant: 'error',
          title: 'Création impossible',
          message: parsed.message,
        });
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleCancel(session) {
    setFeedback(null);
    setCancellingId(session.id);
    try {
      await cancelSessionRequest(session.id);
      setConfirmCancelId(null);
      setFeedback({
        variant: 'info',
        title: 'Séance annulée',
        message: `La séance ${session.disciplineNom} (${formatShortDateTime(
          session.debut
        )}) a été annulée et tous les participants ont été notifiés.`,
      });
      await loadSessions(weekStart, selectedDiscipline);
    } catch (error) {
      setConfirmCancelId(null);
      setFeedback({
        variant: 'error',
        title: 'Annulation impossible',
        message: extractApiError(error).message,
      });
    } finally {
      setCancellingId(null);
    }
  }

  const missingCatalogs = disciplines.length === 0 || rooms.length === 0 || coaches.length === 0;

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Administration · Planning
          </p>
          <h1 className="section-title mt-1">Gestion des séances</h1>
          <p className="sub mb-0">
            Programmez des séances ponctuelles ou des séries hebdomadaires (détection automatique
            des conflits coach/salle).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/planning" className="ghost-pill text-xs">
            Planning public
          </Link>
          <button
            type="button"
            onClick={() => {
              loadCatalogs();
              loadSessions(weekStart, selectedDiscipline);
            }}
            disabled={loading}
            className="ghost-pill text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Formulaire de creation de seance */}
      <section className="glass p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Plus className="h-5 w-5 text-sky-300" />
            Programmer une séance
          </h2>
          {missingCatalogs && (
            <div className="flex flex-wrap gap-2 text-xs text-amber-200">
              <span>Ressources requises :</span>
              <Link to="/admin/disciplines" className="underline">
                Disciplines
              </Link>
              <Link to="/admin/salles" className="underline">
                Salles
              </Link>
              <Link to="/admin/coachs" className="underline">
                Coachs
              </Link>
            </div>
          )}
        </div>

        <form onSubmit={handleCreate} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-blue-100">Discipline *</label>
              <select
                required
                value={form.disciplineId}
                onChange={(e) => setForm((p) => ({ ...p, disciplineId: e.target.value }))}
                className="field py-2.5 text-sm"
              >
                <option value="">Choisir une discipline…</option>
                {disciplines.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.nom}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-blue-100">Coach *</label>
              <select
                required
                value={form.coachId}
                onChange={(e) => setForm((p) => ({ ...p, coachId: e.target.value }))}
                className="field py-2.5 text-sm"
              >
                <option value="">Choisir un coach…</option>
                {coaches.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-blue-100">Salle *</label>
              <select
                required
                value={form.salleId}
                onChange={(e) => handleRoomSelect(e.target.value)}
                className="field py-2.5 text-sm"
              >
                <option value="">Choisir une salle…</option>
                {rooms.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.nom} (max {r.capacite} pl.)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-blue-100">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    date: e.target.value,
                    jusquAu:
                      p.jusquAu < e.target.value ? addDaysToDateInput(e.target.value, 28) : p.jusquAu,
                  }))
                }
                className="field py-2.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-blue-100">Début *</label>
                <input
                  type="time"
                  required
                  value={form.startTime}
                  onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
                  className="field py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-blue-100">Fin *</label>
                <input
                  type="time"
                  required
                  value={form.endTime}
                  onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
                  className="field py-2.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-blue-100">
                Capacité * {selectedRoom ? `(max ${selectedRoom.capacite})` : ''}
              </label>
              <input
                type="number"
                required
                min={1}
                max={selectedRoom?.capacite || 500}
                value={form.capacite}
                onChange={(e) => setForm((p) => ({ ...p, capacite: e.target.value }))}
                className="field py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Option recurrence hebdomadaire */}
          <div className="flex flex-col gap-3 rounded-xl bg-white/5 p-4 ring-1 ring-white/15 sm:flex-row sm:items-center sm:justify-between">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-white">
              <input
                type="checkbox"
                checked={form.isRecurrent}
                onChange={(e) => setForm((p) => ({ ...p, isRecurrent: e.target.checked }))}
                className="h-4 w-4 rounded accent-sky-400"
              />
              <Repeat className="h-4 w-4 text-sky-300" />
              Répéter chaque semaine (série hebdomadaire)
            </label>

            {form.isRecurrent && (
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="text-xs text-blue-100">Jusqu’au :</label>
                <input
                  type="date"
                  required
                  min={form.date}
                  value={form.jusquAu}
                  onChange={(e) => setForm((p) => ({ ...p, jusquAu: e.target.value }))}
                  className="field w-44 py-1.5 text-sm"
                />
                {occurrencePreview > 0 && (
                  <span className="rounded-full bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-200">
                    {occurrencePreview} occurrence{occurrencePreview > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={creating}
            className="pill px-6 py-2.5 disabled:opacity-50"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {form.isRecurrent && occurrencePreview > 1
              ? `Créer la série (${occurrencePreview} séances)`
              : 'Créer la séance'}
          </button>
        </form>
      </section>

      {/* Feedback & detail conflit 409 */}
      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          <p>{feedback.message}</p>
          {feedback.conflict && (
            <div className="mt-2 rounded-lg bg-black/25 px-3 py-2 text-xs text-white">
              <p className="font-semibold">Séance en conflit :</p>
              <p className="mt-0.5 text-blue-100">
                {feedback.conflict.disciplineNom} · {formatShortDateTime(feedback.conflict.debut)} (
                {formatTimeRange(feedback.conflict.debut, feedback.conflict.fin)}) · Coach :{' '}
                {feedback.conflict.coachNom} · {feedback.conflict.salleNom}
              </p>
            </div>
          )}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les séances">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => loadSessions(weekStart, selectedDiscipline)}
              className="ghost-pill shrink-0"
            >
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Navigation semaine + filtres */}
      <section className="glass space-y-4 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekStart((prev) => addWeeks(prev, -1))}
              className="ghost-pill px-3 py-2"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Précédente</span>
            </button>
            <button
              type="button"
              onClick={() => setWeekStart(getMondayOfWeek(new Date()))}
              className="rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25"
            >
              Cette semaine
            </button>
            <button
              type="button"
              onClick={() => setWeekStart((prev) => addWeeks(prev, 1))}
              className="ghost-pill px-3 py-2"
            >
              <span className="hidden sm:inline">Suivante</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-white">
              <Calendar className="h-4 w-4 text-sky-300" />
              {formatWeekRangeLabel(weekStart)}
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs text-sky-200">
              {formatIsoWeekParam(weekStart)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDiscipline('all')}
              className={
                selectedDiscipline === 'all'
                  ? 'pill px-3 py-1 text-xs'
                  : 'ghost-pill px-3 py-1 text-xs'
              }
            >
              Toutes disciplines
            </button>
            {disciplines.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDiscipline(d.nom)}
                className={
                  selectedDiscipline.toLowerCase() === d.nom.toLowerCase()
                    ? 'pill px-3 py-1 text-xs'
                    : 'ghost-pill px-3 py-1 text-xs'
                }
              >
                {d.nom}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  statusFilter === item.key
                    ? 'bg-white font-semibold text-blue-950'
                    : 'bg-white/10 text-blue-100 hover:bg-white/20'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Liste par jour */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="glass h-40 animate-pulse p-5" />
          ))}
        </div>
      ) : groupedByDay.length === 0 && !loadError ? (
        <section className="glass p-10 text-center">
          <Calendar className="mx-auto h-10 w-10 text-sky-300" />
          <h2 className="mt-3 text-xl font-extrabold text-white">
            Aucune séance sur cette semaine
          </h2>
          <p className="mt-1 text-sm text-blue-200">
            Programmez une séance ci-dessus ou changez de semaine.
          </p>
        </section>
      ) : (
        <div className="space-y-7">
          {groupedByDay.map((group) => (
            <section key={group.key} className="space-y-3">
              <h3 className="text-lg font-extrabold text-white">{group.label}</h3>
              <div className="grid gap-4 md:grid-cols-2">
                {group.items.map((session) => {
                  const isCancelled = session.statut === 'annulee';
                  const isConfirming = confirmCancelId === session.id;
                  const isCancelling = cancellingId === session.id;

                  return (
                    <article
                      key={session.id}
                      className={`glass flex flex-col justify-between p-5 ${
                        isCancelled ? 'opacity-65' : ''
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-bold text-sky-200">
                            <Clock className="h-3.5 w-3.5" />
                            {formatTimeRange(session.debut, session.fin)}
                          </span>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {session.serieId && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-blue-100">
                                <Repeat className="h-3 w-3 text-sky-300" />
                                Série
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isCancelled
                                  ? 'bg-rose-500/25 text-rose-200'
                                  : 'bg-emerald-400/20 text-emerald-200'
                              }`}
                            >
                              {isCancelled ? 'Annulée' : 'Programmée'}
                            </span>
                          </div>
                        </div>

                        <h4 className="mt-3 text-xl font-black text-white">
                          {session.disciplineNom}
                        </h4>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-sky-300" />
                            Coach : <strong className="text-white">{session.coachNom}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-sky-300" />
                            {session.salleNom}
                          </span>
                          <span>
                            {session.inscritsCount} / {session.capacite} inscrits
                            {session.attenteCount > 0 ? ` · ${session.attenteCount} en attente` : ''}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3.5">
                        <Link
                          to={`/admin/seances/${session.id}`}
                          state={{ session }}
                          className="ghost-pill px-3.5 py-1.5 text-xs"
                        >
                          Inscrits &amp; attente
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>

                        {!isCancelled &&
                          (isConfirming ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-xs text-rose-200">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                Notifier ?
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCancel(session)}
                                disabled={isCancelling}
                                className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                              >
                                {isCancelling && <Loader2 className="h-3 w-3 animate-spin" />}
                                Confirmer
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                disabled={isCancelling}
                                className="ghost-pill px-2.5 py-1 text-xs"
                              >
                                Non
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(session.id)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/35 transition hover:bg-rose-500/30"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Annuler
                            </button>
                          ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
