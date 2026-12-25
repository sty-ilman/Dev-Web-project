import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Clock,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  Sparkles,
  UserMinus,
  Users,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  fetchMyRegistrationsRequest,
  formatShortDateTime,
  formatTimeRange,
  FREEZE_WINDOW_HOURS,
  hasSessionStarted,
  isWithinFreezeWindow,
  PRESENCE_META,
  REGISTRATION_STATUS_META,
  unregisterFromSessionRequest,
} from '../../api/planning';
import { AlertBanner } from '../../components/AlertBanner';

const VIEW_TABS = [
  { key: 'upcoming', label: 'À venir' },
  { key: 'past', label: 'Passées' },
  { key: 'all', label: 'Toutes' },
];

function RegistrationBadge({ statut, positionAttente }) {
  const meta = REGISTRATION_STATUS_META[statut] || {
    label: statut || 'Inconnu',
    badgeClass: 'bg-white/15 text-white',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
    >
      {statut === 'attente' && positionAttente
        ? `${meta.label} · #${positionAttente}`
        : meta.label}
    </span>
  );
}

function PresenceBadge({ presence }) {
  if (!presence) return null;
  const meta = PRESENCE_META[presence];
  if (!meta) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
    >
      {meta.label}
    </span>
  );
}

export function InscriptionsPage() {
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [busySessionId, setBusySessionId] = useState(null);
  const [activeTab, setActiveTab] = useState('upcoming');
  const [now, setNow] = useState(() => Date.now());

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const result = await fetchMyRegistrationsRequest();
      setRegistrations(result.donnees);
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
        const result = await fetchMyRegistrationsRequest();
        if (cancelled) return;
        setRegistrations(result.donnees);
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

  const categorized = useMemo(() => {
    const upcoming = [];
    const past = [];

    registrations.forEach((reg) => {
      const started = hasSessionStarted(reg.seance?.debut, now);
      const isCancelled = reg.seance?.statut === 'annulee';
      const isActiveReg = reg.statut === 'inscrit' || reg.statut === 'attente';

      if (isActiveReg && !started && !isCancelled) {
        upcoming.push(reg);
      } else {
        past.push(reg);
      }
    });

    upcoming.sort(
      (a, b) => new Date(a.seance?.debut || 0).getTime() - new Date(b.seance?.debut || 0).getTime()
    );
    past.sort(
      (a, b) => new Date(b.seance?.debut || 0).getTime() - new Date(a.seance?.debut || 0).getTime()
    );

    const all = [...upcoming, ...past];
    return { upcoming, past, all };
  }, [registrations, now]);

  const stats = useMemo(() => {
    const upcomingConfirmed = categorized.upcoming.filter((r) => r.statut === 'inscrit').length;
    const waitingCount = categorized.upcoming.filter((r) => r.statut === 'attente').length;
    const presents = registrations.filter((r) => r.presence === 'present').length;
    const absents = registrations.filter((r) => r.presence === 'absent').length;

    return { upcomingConfirmed, waitingCount, presents, absents };
  }, [categorized.upcoming, registrations]);

  const displayedItems = categorized[activeTab] || [];

  async function handleUnregister(reg) {
    if (!reg.seanceId) return;
    setFeedback(null);
    setBusySessionId(reg.seanceId);

    try {
      await unregisterFromSessionRequest(reg.seanceId);
      setFeedback({
        variant: 'info',
        title: 'Désinscription confirmée',
        message: `Vous êtes désinscrit de ${reg.seance.disciplineNom}. La place libérée a été attribuée au premier adhérent en attente s’il y en avait un.`,
      });
      await loadRegistrations();
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 409) {
        setFeedback({
          variant: 'warning',
          title: 'Désinscription impossible (< 2 h)',
          message:
            parsed.data?.message ||
            `La désinscription n’est plus autorisée moins de ${FREEZE_WINDOW_HOURS} heures avant la séance.`,
        });
      } else {
        setFeedback({
          variant: 'error',
          title: 'Erreur lors de la désinscription',
          message: parsed.message,
        });
      }
    } finally {
      setBusySessionId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Espace adhérent
          </p>
          <h1 className="section-title mt-1">Mes inscriptions</h1>
          <p className="sub mb-0">
            Suivez vos séances à venir, votre rang en liste d’attente et votre historique de
            présences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadRegistrations}
            disabled={loading}
            className="ghost-pill"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
          <Link to="/planning" className="pill">
            Réserver une séance
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Indicateurs */}
      {!loading && registrations.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Séances à venir</span>
            <b className="mt-1 block text-2xl font-black text-emerald-300">
              {stats.upcomingConfirmed}
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">En liste d’attente</span>
            <b className="mt-1 block text-2xl font-black text-amber-300">{stats.waitingCount}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Présences validées</span>
            <b className="mt-1 block text-2xl font-black text-sky-300">{stats.presents}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Absences enregistrées</span>
            <b className="mt-1 block text-2xl font-black text-rose-300">{stats.absents}</b>
          </div>
        </section>
      )}

      {stats.absents > 0 && (
        <AlertBanner variant="warning" title="Rappel assiduité">
          3 absences non excusées sur 30 jours glissants bloquent les nouvelles inscriptions pendant
          7 jours. Pensez à vous désinscrire au moins {FREEZE_WINDOW_HOURS} h avant le début si vous
          ne pouvez pas venir.
        </AlertBanner>
      )}

      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          {feedback.message}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger vos inscriptions">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadRegistrations} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Onglets */}
      {!loading && registrations.length > 0 && (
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
                  active ? 'pill px-4 py-2 text-sm' : 'ghost-pill px-4 py-2 text-sm'
                }
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Liste */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="glass h-24 animate-pulse p-5" />
          ))}
        </div>
      ) : registrations.length === 0 && !loadError ? (
        <section className="glass p-10 text-center">
          <Calendar className="mx-auto h-10 w-10 text-sky-300" />
          <h2 className="mt-3 text-xl font-extrabold text-white">Aucune inscription pour le moment</h2>
          <p className="mt-1 text-sm text-blue-200">
            Parcourez le planning de la semaine pour réserver votre prochaine séance.
          </p>
          <Link to="/planning" className="pill mt-5">
            Voir le planning
          </Link>
        </section>
      ) : displayedItems.length === 0 && !loadError ? (
        <div className="glass p-8 text-center text-sm text-blue-200">
          {activeTab === 'upcoming'
            ? 'Aucune séance à venir. Consultez le planning pour vous inscrire.'
            : 'Aucune séance dans cet onglet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {displayedItems.map((reg) => {
            const seance = reg.seance;
            const started = hasSessionStarted(seance?.debut, now);
            const frozen = isWithinFreezeWindow(seance?.debut, now);
            const isCancelled = seance?.statut === 'annulee';
            const canUnregister =
              (reg.statut === 'inscrit' || reg.statut === 'attente') && !started && !isCancelled;
            const isBusy = busySessionId === reg.seanceId;

            return (
              <article
                key={reg.id}
                className="glass flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-white">
                      {seance?.disciplineNom || 'Séance'}
                    </h2>
                    <RegistrationBadge
                      statut={reg.statut}
                      positionAttente={reg.positionAttente}
                    />
                    {isCancelled && (
                      <span className="rounded-full bg-rose-500/25 px-3 py-1 text-xs font-semibold text-rose-200">
                        Séance annulée
                      </span>
                    )}
                    <PresenceBadge presence={reg.presence} />
                    {reg.promuLe && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                        <Sparkles className="h-3 w-3" />
                        Promu depuis la liste d’attente
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-sky-300" />
                      {formatShortDateTime(seance?.debut)}
                    </span>
                    {seance?.fin && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-sky-300" />
                        {formatTimeRange(seance.debut, seance.fin)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-sky-300" />
                      {seance?.coachNom}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-sky-300" />
                      {seance?.salleNom}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canUnregister ? (
                    frozen ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/35">
                        <Lock className="h-3.5 w-3.5" />
                        Désinscription verrouillée (&lt; {FREEZE_WINDOW_HOURS} h)
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleUnregister(reg)}
                        disabled={busySessionId !== null}
                        className="ghost-pill text-rose-100 hover:bg-rose-500/20 disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <UserMinus className="h-4 w-4" />
                        )}
                        Se désinscrire
                      </button>
                    )
                  ) : (
                    started &&
                    !reg.presence &&
                    reg.statut === 'inscrit' &&
                    !isCancelled && (
                      <span className="text-xs text-blue-200/80">En attente de pointage coach</span>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
