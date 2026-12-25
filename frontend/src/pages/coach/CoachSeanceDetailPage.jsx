import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCheck,
  Clock,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  Save,
  Sparkles,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  cancelSessionRequest,
  fetchCoachSessionsRequest,
  fetchSessionParticipantsRequest,
  saveSessionAttendanceRequest,
} from '../../api/coach';
import {
  formatShortDateTime,
  formatTimeRange,
  FREEZE_WINDOW_HOURS,
  hasSessionStarted,
  isWithinFreezeWindow,
} from '../../api/planning';
import { AlertBanner } from '../../components/AlertBanner';

function AttendanceBoard({
  inscrits,
  canMarkAttendance,
  isCancelled,
  saving,
  onSave,
}) {
  const initialMap = useMemo(() => {
    const map = {};
    inscrits.forEach((p) => {
      map[p.adherentId] = p.presence || null;
    });
    return map;
  }, [inscrits]);

  const [draft, setDraft] = useState(initialMap);

  const hasChanges = useMemo(() => {
    return inscrits.some((p) => (draft[p.adherentId] || null) !== (initialMap[p.adherentId] || null));
  }, [draft, initialMap, inscrits]);

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    inscrits.forEach((p) => {
      const value = draft[p.adherentId];
      if (value === 'present') present += 1;
      else if (value === 'absent') absent += 1;
      else unmarked += 1;
    });
    return { present, absent, unmarked };
  }, [draft, inscrits]);

  function setStatus(adherentId, value) {
    if (!canMarkAttendance) return;
    setDraft((prev) => ({
      ...prev,
      [adherentId]: value,
    }));
  }

  function handleMarkAllPresent() {
    if (!canMarkAttendance) return;
    const next = {};
    inscrits.forEach((p) => {
      next[p.adherentId] = 'present';
    });
    setDraft(next);
  }

  function handleSubmit() {
    const records = inscrits
      .filter((p) => draft[p.adherentId] === 'present' || draft[p.adherentId] === 'absent')
      .map((p) => ({
        adherentId: p.adherentId,
        presence: draft[p.adherentId],
      }));

    if (records.length === 0) return;
    onSave(records);
  }

  const markedCount = summary.present + summary.absent;

  return (
    <section className="glass p-6">
      <div className="flex flex-col justify-between gap-4 border-b border-white/15 pb-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-white">
            <UserCheck className="h-5 w-5 text-sky-300" />
            Inscrits ({inscrits.length})
          </h2>
          <p className="mt-1 text-xs text-blue-200">
            {summary.present} présent{summary.present > 1 ? 's' : ''} · {summary.absent} absent
            {summary.absent > 1 ? 's' : ''} · {summary.unmarked} non pointé
            {summary.unmarked > 1 ? 's' : ''}
          </p>
        </div>

        {inscrits.length > 0 && canMarkAttendance && !isCancelled && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              disabled={saving}
              className="ghost-pill text-xs"
            >
              <CheckCheck className="h-4 w-4 text-emerald-300" />
              Tous présents
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || markedCount === 0 || !hasChanges}
              className="pill text-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Enregistrement…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Enregistrer l’appel
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {!isCancelled && !canMarkAttendance && inscrits.length > 0 && (
        <AlertBanner variant="info" className="mt-4">
          L’appel s’ouvrira automatiquement à l’heure de début de la séance (règle F6 — le serveur
          refuse le pointage en <code>409</code> avant le début).
        </AlertBanner>
      )}

      {inscrits.length === 0 ? (
        <p className="py-8 text-center text-sm text-blue-200">
          Aucun adhérent inscrit pour cette séance pour le moment.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-white/10">
          {inscrits.map((participant) => {
            const current = draft[participant.adherentId] || null;
            return (
              <li
                key={participant.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{participant.fullName}</span>
                    {participant.promuLe && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                        <Sparkles className="h-3 w-3" />
                        Promu
                      </span>
                    )}
                  </div>
                  {participant.email && (
                    <p className="truncate text-xs text-blue-200">{participant.email}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={!canMarkAttendance || isCancelled || saving}
                    onClick={() => setStatus(participant.adherentId, 'present')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      current === 'present'
                        ? 'bg-emerald-500 text-white shadow-md'
                        : 'bg-white/10 text-blue-100 ring-1 ring-white/20 hover:bg-emerald-500/25'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Présent
                  </button>

                  <button
                    type="button"
                    disabled={!canMarkAttendance || isCancelled || saving}
                    onClick={() => setStatus(participant.adherentId, 'absent')}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                      current === 'absent'
                        ? 'bg-rose-500 text-white shadow-md'
                        : 'bg-white/10 text-blue-100 ring-1 ring-white/20 hover:bg-rose-500/25'
                    }`}
                  >
                    <X className="h-3.5 w-3.5" />
                    Absent
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canMarkAttendance && !isCancelled && inscrits.length > 0 && (
        <p className="mt-4 border-t border-white/10 pt-3 text-xs text-blue-200/85">
          Règle F6 : 3 absences non excusées sur 30 jours glissants bloquent automatiquement les
          nouvelles inscriptions de l’adhérent pendant 7 jours.
        </p>
      )}
    </section>
  );
}

export function CoachSeanceDetailPage() {
  const { id } = useParams();
  const location = useLocation();

  const initialSession = location.state?.session || null;

  const [session, setSession] = useState(initialSession);
  const [inscrits, setInscrits] = useState([]);
  const [attente, setAttente] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [savingAttendance, setSavingAttendance] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const [participantsRes, coachSessionsRes] = await Promise.allSettled([
        fetchSessionParticipantsRequest(id),
        fetchCoachSessionsRequest(),
      ]);

      if (participantsRes.status === 'rejected') {
        throw participantsRes.reason;
      }

      const { seance, inscrits: regList, attente: waitList } = participantsRes.value;
      setInscrits(regList);
      setAttente(waitList);

      if (seance) {
        setSession(seance);
      } else if (coachSessionsRes.status === 'fulfilled') {
        const matched = coachSessionsRes.value.donnees.find(
          (item) => String(item.id) === String(id)
        );
        if (matched) setSession(matched);
      }

      setNow(Date.now());
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 403) {
        setLoadError('Vous ne pouvez consulter que les séances que vous animez.');
      } else {
        setLoadError(parsed.message);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setLoadError('');

      try {
        const [participantsRes, coachSessionsRes] = await Promise.allSettled([
          fetchSessionParticipantsRequest(id),
          fetchCoachSessionsRequest(),
        ]);

        if (cancelled) return;
        if (participantsRes.status === 'rejected') {
          throw participantsRes.reason;
        }

        const { seance, inscrits: regList, attente: waitList } = participantsRes.value;
        setInscrits(regList);
        setAttente(waitList);

        if (seance) {
          setSession(seance);
        } else if (coachSessionsRes.status === 'fulfilled') {
          const matched = coachSessionsRes.value.donnees.find(
            (item) => String(item.id) === String(id)
          );
          if (matched) setSession(matched);
        }

        setNow(Date.now());
      } catch (error) {
        if (!cancelled) {
          const parsed = extractApiError(error);
          if (parsed.status === 403) {
            setLoadError('Vous ne pouvez consulter que les séances que vous animez.');
          } else {
            setLoadError(parsed.message);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSaveAttendance(records) {
    setFeedback(null);
    setSavingAttendance(true);

    try {
      const res = await saveSessionAttendanceRequest(id, records);
      setFeedback({
        variant: 'success',
        title: 'Feuille de présence enregistrée',
        message:
          res?.message ||
          `${records.length} présence${records.length > 1 ? 's' : ''} mise${
            records.length > 1 ? 's' : ''
          } à jour avec succès.`,
      });
      await loadDetail();
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 409) {
        setFeedback({
          variant: 'warning',
          title: 'Pointage non encore ouvert (409)',
          message:
            parsed.data?.message ||
            'Les présences ne peuvent être enregistrées qu’à partir du début de la séance.',
        });
      } else {
        setFeedback({
          variant: 'error',
          title: 'Erreur lors de l’enregistrement',
          message: parsed.message,
        });
      }
    } finally {
      setSavingAttendance(false);
    }
  }

  async function handleCancelSession() {
    setFeedback(null);
    setCancelling(true);

    try {
      const res = await cancelSessionRequest(id);
      setConfirmingCancel(false);
      setSession((prev) => (prev ? { ...prev, statut: 'annulee' } : prev));
      setFeedback({
        variant: 'info',
        title: 'Séance annulée',
        message:
          res?.message ||
          'La séance a été annulée et tous les inscrits ainsi que les personnes en liste d’attente ont été notifiés.',
      });
      await loadDetail();
    } catch (error) {
      setFeedback({
        variant: 'error',
        title: 'Annulation impossible',
        message: extractApiError(error).message,
      });
    } finally {
      setCancelling(false);
    }
  }

  const isCancelled = session?.statut === 'annulee';
  const started = session?.debut ? hasSessionStarted(session.debut, now) : true;
  const waitlistFrozen = session?.debut ? isWithinFreezeWindow(session.debut, now) : false;

  const boardKey = inscrits
    .map((p) => `${p.adherentId}:${p.presence || ''}`)
    .join('|');

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-5 py-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/coach/seances" className="ghost-pill">
          <ArrowLeft className="h-4 w-4" />
          Retour à mes séances
        </Link>

        <button type="button" onClick={loadDetail} disabled={loading} className="ghost-pill">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      {/* En-tete seance */}
      <header className="glass p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-widest text-sky-300">
                Séance #{id}
              </span>
              {isCancelled ? (
                <span className="rounded-full bg-rose-500/25 px-3 py-1 text-xs font-semibold text-rose-200 ring-1 ring-rose-300/40">
                  Annulée
                </span>
              ) : started ? (
                <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/40">
                  Appel ouvert
                </span>
              ) : (
                <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
                  Programmée
                </span>
              )}
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white">
              {session?.disciplineNom || `Gestion de la séance #${id}`}
            </h1>

            {session && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-blue-100">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-sky-300" />
                  {formatShortDateTime(session.debut)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-sky-300" />
                  {formatTimeRange(session.debut, session.fin)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-sky-300" />
                  {session.salleNom}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-sky-300" />
                  {inscrits.length} / {session.capacite || '—'} inscrits
                </span>
              </div>
            )}
          </div>

          {/* Bouton annulation en 2 etapes */}
          {!isCancelled && !loading && !loadError && (
            <div className="shrink-0">
              {!confirmingCancel ? (
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-rose-400/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/30"
                >
                  <XCircle className="h-4 w-4" />
                  Annuler la séance
                </button>
              ) : (
                <div className="max-w-sm rounded-2xl border border-rose-400/45 bg-rose-500/15 p-4 text-sm">
                  <p className="flex items-center gap-1.5 font-bold text-white">
                    <AlertTriangle className="h-4 w-4 text-rose-300" />
                    Confirmer l’annulation ?
                  </p>
                  <p className="mt-1 text-xs text-rose-100">
                    Tous les inscrits ({inscrits.length}) et personnes en attente ({attente.length})
                    recevront automatiquement une notification.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCancelSession}
                      disabled={cancelling}
                      className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
                    >
                      {cancelling ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      Confirmer l’annulation
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingCancel(false)}
                      disabled={cancelling}
                      className="ghost-pill px-3.5 py-1.5 text-xs"
                    >
                      Garder la séance
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          {feedback.message}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger la séance">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadDetail} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="glass h-72 animate-pulse p-6" />
          <div className="glass h-72 animate-pulse p-6" />
        </div>
      ) : (
        !loadError && (
          <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.65fr]">
            {/* Feuille d'appel des inscrits */}
            <AttendanceBoard
              key={boardKey}
              inscrits={inscrits}
              canMarkAttendance={started}
              isCancelled={isCancelled}
              saving={savingAttendance}
              onSave={handleSaveAttendance}
            />

            {/* Liste d'attente FIFO */}
            <aside className="glass p-6">
              <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-4">
                <h2 className="text-lg font-extrabold text-white">
                  Liste d’attente ({attente.length})
                </h2>
                {waitlistFrozen && !isCancelled && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                    <Lock className="h-3 w-3" />
                    Figée (&lt; {FREEZE_WINDOW_HOURS} h)
                  </span>
                )}
              </div>

              {attente.length === 0 ? (
                <p className="py-6 text-center text-sm text-blue-200">
                  Personne en liste d’attente.
                </p>
              ) : (
                <ol className="mt-4 space-y-2.5">
                  {attente.map((person, index) => (
                    <li
                      key={person.id}
                      className="flex items-center gap-3 rounded-xl bg-white/10 p-3 ring-1 ring-white/15"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400/20 font-mono text-xs font-bold text-amber-200 ring-1 ring-amber-300/40">
                        #{person.positionAttente ?? index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-white">{person.fullName}</p>
                        {person.email && (
                          <p className="truncate text-xs text-blue-200">{person.email}</p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              <p className="mt-4 text-xs text-blue-200/80">
                Ordre FIFO : si un inscrit se désinscrit au moins {FREEZE_WINDOW_HOURS} h avant le
                début, le premier adhérent éligible est promu automatiquement.
              </p>
            </aside>
          </div>
        )
      )}
    </div>
  );
}
