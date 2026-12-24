import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ClipboardCheck,
  Clock,
  MapPin,
  RefreshCw,
  Users,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import { fetchCoachSessionsRequest } from '../../api/coach';
import {
  formatShortDateTime,
  formatTimeRange,
  hasSessionStarted,
} from '../../api/planning';
import { AlertBanner } from '../../components/AlertBanner';

const VIEW_TABS = [
  { key: 'upcoming', label: 'À venir & en cours' },
  { key: 'ongoing', label: 'Appel ouvert' },
  { key: 'past', label: 'Passées & annulées' },
  { key: 'all', label: 'Toutes' },
];

function isSessionOngoing(session, nowMs) {
  if (!session || session.statut === 'annulee') return false;
  const start = new Date(session.debut || 0).getTime();
  const end = new Date(session.fin || 0).getTime();
  if (Number.isNaN(start)) return false;
  if (Number.isNaN(end) || end <= start) return start <= nowMs;
  return start <= nowMs && nowMs <= end;
}

function isSessionEnded(session, nowMs) {
  if (!session) return false;
  const end = new Date(session.fin || session.debut || 0).getTime();
  if (Number.isNaN(end)) return false;
  return end < nowMs;
}

export function CoachSeancesPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('upcoming');
  const [selectedDiscipline, setSelectedDiscipline] = useState('all');
  const [now, setNow] = useState(() => Date.now());

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await fetchCoachSessionsRequest();
      setSessions(result.donnees);
      setNow(Date.now());
    } catch (error) {
      setLoadError(extractApiError(error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setLoadError('');
      try {
        const result = await fetchCoachSessionsRequest();
        if (cancelled) return;
        setSessions(result.donnees);
        setNow(Date.now());
      } catch (error) {
        if (!cancelled) {
          setLoadError(extractApiError(error).message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const disciplines = useMemo(() => {
    const unique = new Set();
    sessions.forEach((s) => {
      if (s.disciplineNom) unique.add(s.disciplineNom);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [sessions]);

  const disciplineFiltered = useMemo(() => {
    if (selectedDiscipline === 'all') return sessions;
    return sessions.filter((s) => s.disciplineNom === selectedDiscipline);
  }, [sessions, selectedDiscipline]);

  const categorized = useMemo(() => {
    const upcoming = [];
    const ongoing = [];
    const past = [];

    disciplineFiltered.forEach((session) => {
      const cancelled = session.statut === 'annulee';
      const ended = isSessionEnded(session, now);
      const started = hasSessionStarted(session.debut, now);

      if (!cancelled && started) {
        ongoing.push(session);
      }

      if (cancelled || ended) {
        past.push(session);
      } else {
        upcoming.push(session);
      }
    });

    upcoming.sort((a, b) => new Date(a.debut || 0).getTime() - new Date(b.debut || 0).getTime());
    ongoing.sort((a, b) => new Date(b.debut || 0).getTime() - new Date(a.debut || 0).getTime());
    past.sort((a, b) => new Date(b.debut || 0).getTime() - new Date(a.debut || 0).getTime());

    return {
      upcoming,
      ongoing,
      past,
      all: [...upcoming, ...past],
    };
  }, [disciplineFiltered, now]);

  const stats = useMemo(() => {
    const total = sessions.length;
    const cancelled = sessions.filter((s) => s.statut === 'annulee').length;
    const openRoll = sessions.filter(
      (s) => s.statut !== 'annulee' && hasSessionStarted(s.debut, now)
    ).length;
    const upcomingOnly = sessions.filter(
      (s) => s.statut !== 'annulee' && !hasSessionStarted(s.debut, now)
    ).length;

    return { total, upcomingOnly, openRoll, cancelled };
  }, [sessions, now]);

  const displayedSessions = categorized[activeTab] || [];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Espace coach mʊv+
          </p>
          <h1 className="section-title mt-1">Mes séances</h1>
          <p className="sub mb-0">
            Consultez vos cours, accédez à la liste des inscrits et pointez les présences dès le
            début de chaque séance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/planning" className="ghost-pill">
            Planning public
          </Link>
          <button
            type="button"
            onClick={loadSessions}
            disabled={loading}
            className="ghost-pill"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Statistiques rapides */}
      {!loading && sessions.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Total mes séances</span>
            <b className="mt-1 block text-2xl font-black text-white">{stats.total}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">À venir</span>
            <b className="mt-1 block text-2xl font-black text-sky-300">{stats.upcomingOnly}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Appel ouvert (commencées)</span>
            <b className="mt-1 block text-2xl font-black text-emerald-300">{stats.openRoll}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Annulées</span>
            <b className="mt-1 block text-2xl font-black text-rose-300">{stats.cancelled}</b>
          </div>
        </section>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger vos séances">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadSessions} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Onglets & filtre discipline */}
      {!loading && sessions.length > 0 && (
        <section className="glass flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            {VIEW_TABS.map((tab) => {
              const count = categorized[tab.key]?.length || 0;
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={
                    active ? 'pill px-3.5 py-1.5 text-xs' : 'ghost-pill px-3.5 py-1.5 text-xs'
                  }
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          {disciplines.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedDiscipline('all')}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedDiscipline === 'all'
                    ? 'bg-white font-semibold text-blue-950'
                    : 'bg-white/10 text-blue-100 hover:bg-white/20'
                }`}
              >
                Toutes disciplines
              </button>
              {disciplines.map((disc) => (
                <button
                  key={disc}
                  type="button"
                  onClick={() => setSelectedDiscipline(disc)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    selectedDiscipline === disc
                      ? 'bg-white font-semibold text-blue-950'
                      : 'bg-white/10 text-blue-100 hover:bg-white/20'
                  }`}
                >
                  {disc}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Liste des seances */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="glass h-44 animate-pulse p-5" />
          ))}
        </div>
      ) : sessions.length === 0 && !loadError ? (
        <section className="glass p-10 text-center">
          <Calendar className="mx-auto h-10 w-10 text-sky-300" />
          <h2 className="mt-3 text-xl font-extrabold text-white">
            Aucune séance ne vous est assignée
          </h2>
          <p className="mt-1 text-sm text-blue-200">
            Les séances programmées par le gestionnaire sur votre compte coach apparaîtront ici.
          </p>
        </section>
      ) : displayedSessions.length === 0 && !loadError ? (
        <div className="glass p-8 text-center text-sm text-blue-200">
          Aucune séance dans cette vue.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedSessions.map((session) => {
            const cancelled = session.statut === 'annulee';
            const started = hasSessionStarted(session.debut, now);
            const ongoing = isSessionOngoing(session, now);
            const ended = isSessionEnded(session, now);
            const fillRatio =
              session.capacite > 0
                ? Math.min(100, Math.round((session.inscritsCount / session.capacite) * 100))
                : 0;

            return (
              <article
                key={session.id}
                className={`glass flex flex-col justify-between p-5 transition ${
                  cancelled ? 'opacity-65' : 'hover:bg-white/15'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatShortDateTime(session.debut)}
                    </span>

                    {cancelled ? (
                      <span className="rounded-full bg-rose-500/25 px-3 py-1 text-xs font-semibold text-rose-200 ring-1 ring-rose-300/40">
                        Annulée
                      </span>
                    ) : ongoing ? (
                      <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/40">
                        En cours · Appel ouvert
                      </span>
                    ) : ended ? (
                      <span className="rounded-full bg-sky-400/20 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-sky-300/40">
                        Terminée · Pointage ouvert
                      </span>
                    ) : (
                      <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-100">
                        Programmée
                      </span>
                    )}
                  </div>

                  <h2 className="mt-3 text-xl font-black text-white">{session.disciplineNom}</h2>

                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-sky-300" />
                      {formatTimeRange(session.debut, session.fin)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-sky-300" />
                      {session.salleNom}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-sky-300" />
                      {session.inscritsCount} / {session.capacite} inscrits
                      {session.attenteCount > 0 ? ` · ${session.attenteCount} en attente` : ''}
                    </span>
                  </div>

                  {!cancelled && session.capacite > 0 && (
                    <div className="mt-3.5 h-1.5 rounded-full bg-white/15">
                      <div
                        className="h-1.5 rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all"
                        style={{ width: `${fillRatio}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/15 pt-4">
                  <span className="text-xs text-blue-200">
                    {cancelled
                      ? 'Séance annulée'
                      : started
                        ? 'Feuille de présence active'
                        : 'Appel disponible au début du cours'}
                  </span>

                  <Link
                    to={`/coach/seances/${session.id}`}
                    state={{ session }}
                    className={started && !cancelled ? 'pill text-xs' : 'ghost-pill text-xs'}
                  >
                    <ClipboardCheck className="h-4 w-4" />
                    {started && !cancelled ? 'Faire l’appel' : 'Gérer la séance'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
