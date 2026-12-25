import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  cancelSessionRequest,
  fetchSessionParticipantsRequest,
} from '../../api/coach';
import {
  formatShortDateTime,
  formatTimeRange,
  FREEZE_WINDOW_HOURS,
  isWithinFreezeWindow,
  PRESENCE_META,
} from '../../api/planning';
import { AlertBanner } from '../../components/AlertBanner';

export function AdminSeanceDetailPage() {
  const { id } = useParams();
  const location = useLocation();

  const initialSession = location.state?.session || null;

  const [session, setSession] = useState(initialSession);
  const [inscrits, setInscrits] = useState([]);
  const [attente, setAttente] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const { seance, inscrits: regList, attente: waitList } =
        await fetchSessionParticipantsRequest(id);
      setInscrits(regList);
      setAttente(waitList);
      if (seance) setSession(seance);
      setNow(Date.now());
    } catch (error) {
      setLoadError(extractApiError(error).message);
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
        const { seance, inscrits: regList, attente: waitList } =
          await fetchSessionParticipantsRequest(id);
        if (cancelled) return;
        setInscrits(regList);
        setAttente(waitList);
        if (seance) setSession(seance);
        setNow(Date.now());
      } catch (error) {
        if (!cancelled) setLoadError(extractApiError(error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const attendanceStats = useMemo(() => {
    const presents = inscrits.filter((p) => p.presence === 'present').length;
    const absents = inscrits.filter((p) => p.presence === 'absent').length;
    return { presents, absents };
  }, [inscrits]);

  async function handleCancelSession() {
    setFeedback(null);
    setCancelling(true);
    try {
      await cancelSessionRequest(id);
      setConfirmingCancel(false);
      setSession((prev) => (prev ? { ...prev, statut: 'annulee' } : prev));
      setFeedback({
        variant: 'info',
        title: 'Séance annulée',
        message:
          'La séance a été annulée et tous les inscrits ainsi que les personnes en liste d’attente ont reçu une notification.',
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
  const waitlistFrozen = session?.debut ? isWithinFreezeWindow(session.debut, now) : false;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-5 py-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/seances" className="ghost-pill">
          <ArrowLeft className="h-4 w-4" />
          Retour aux séances
        </Link>

        <button type="button" onClick={loadDetail} disabled={loading} className="ghost-pill">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      {/* En-tete */}
      <header className="glass p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold uppercase tracking-widest text-sky-300">
                Administration · Séance #{id}
              </span>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                  isCancelled
                    ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-300/40'
                    : 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40'
                }`}
              >
                {isCancelled ? 'Annulée' : 'Programmée'}
              </span>
            </div>

            <h1 className="text-3xl font-black tracking-tight text-white">
              {session?.disciplineNom || `Inscrits de la séance #${id}`}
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
                  <Users className="h-4 w-4 text-sky-300" />
                  Coach : <strong className="text-white">{session.coachNom}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-sky-300" />
                  {session.salleNom}
                </span>
              </div>
            )}
          </div>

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
                    Les {inscrits.length} inscrit{inscrits.length > 1 ? 's' : ''} et{' '}
                    {attente.length} personne{attente.length > 1 ? 's' : ''} en attente seront
                    notifiés.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCancelSession}
                      disabled={cancelling}
                      className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                    >
                      {cancelling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Confirmer
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingCancel(false)}
                      disabled={cancelling}
                      className="ghost-pill px-3.5 py-1.5 text-xs"
                    >
                      Garder
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Compteurs */}
      {!loading && !loadError && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Inscrits</span>
            <b className="mt-1 block text-2xl font-black text-white">
              {inscrits.length}
              {session?.capacite ? ` / ${session.capacite}` : ''}
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Liste d’attente</span>
            <b className="mt-1 block text-2xl font-black text-amber-300">{attente.length}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Présents pointés</span>
            <b className="mt-1 block text-2xl font-black text-emerald-300">
              {attendanceStats.presents}
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Absents pointés</span>
            <b className="mt-1 block text-2xl font-black text-rose-300">
              {attendanceStats.absents}
            </b>
          </div>
        </section>
      )}

      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          {feedback.message}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les participants">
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
          <div className="glass h-64 animate-pulse p-6" />
          <div className="glass h-64 animate-pulse p-6" />
        </div>
      ) : (
        !loadError && (
          <div className="grid items-start gap-6 lg:grid-cols-[1.35fr_0.65fr]">
            {/* Inscrits */}
            <section className="glass p-6">
              <h2 className="flex items-center gap-2 border-b border-white/15 pb-4 text-xl font-extrabold text-white">
                <UserCheck className="h-5 w-5 text-sky-300" />
                Adhérents inscrits ({inscrits.length})
              </h2>

              {inscrits.length === 0 ? (
                <p className="py-8 text-center text-sm text-blue-200">
                  Aucun adhérent inscrit sur cette séance.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-white/10">
                  {inscrits.map((person) => {
                    const presenceMeta = person.presence ? PRESENCE_META[person.presence] : null;
                    return (
                      <li
                        key={person.id}
                        className="flex flex-col justify-between gap-2 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-white">{person.fullName}</span>
                            {person.promuLe && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                                <Sparkles className="h-3 w-3" />
                                Promu
                              </span>
                            )}
                          </div>
                          {person.email && (
                            <p className="truncate text-xs text-blue-200">{person.email}</p>
                          )}
                        </div>

                        {presenceMeta ? (
                          <span
                            className={`self-start rounded-full px-3 py-1 text-xs font-semibold sm:self-center ${presenceMeta.badgeClass}`}
                          >
                            {presenceMeta.label}
                          </span>
                        ) : (
                          <span className="text-xs text-blue-200/80">Non pointé</span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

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
            </aside>
          </div>
        )
      )}
    </div>
  );
}
