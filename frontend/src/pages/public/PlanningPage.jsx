import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Lock,
  MapPin,
  RefreshCw,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
import { extractApiError } from '../../api/client';
import {
  addWeeks,
  fetchDisciplinesRequest,
  fetchMyRegistrationsRequest,
  fetchWeeklySessionsRequest,
  formatDayHeading,
  formatIsoWeekParam,
  formatTimeRange,
  formatWeekRangeLabel,
  FREEZE_WINDOW_HOURS,
  getLocalDayKey,
  getMondayOfWeek,
  hasSessionStarted,
  isWithinFreezeWindow,
  registerForSessionRequest,
  unregisterFromSessionRequest,
} from '../../api/planning';
import { AlertBanner } from '../../components/AlertBanner';

export function PlanningPage() {
  const { isAuthenticated, role } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const isAdherent = isAuthenticated && role === ROLES.ADHERENT;
  const isCoach = isAuthenticated && role === ROLES.COACH;
  const isGestionnaire = isAuthenticated && role === ROLES.GESTIONNAIRE;

  const initialDiscipline = searchParams.get('discipline') || 'all';

  const [weekStart, setWeekStart] = useState(() => getMondayOfWeek(new Date()));
  const [selectedDiscipline, setSelectedDiscipline] = useState(initialDiscipline);
  const [hideCancelled, setHideCancelled] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [disciplinesCatalog, setDisciplinesCatalog] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null); // { variant, title, message, showPlansLink? }
  const [busySessionId, setBusySessionId] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const loadPlanning = useCallback(
    async (targetWeek = weekStart, targetDiscipline = selectedDiscipline) => {
      setLoading(true);
      setLoadError('');

      try {
        const requests = [
          fetchWeeklySessionsRequest({
            monday: targetWeek,
            discipline: targetDiscipline,
          }),
          fetchDisciplinesRequest(),
        ];

        if (isAdherent) {
          requests.push(fetchMyRegistrationsRequest());
        }

        const [sessionsRes, disciplinesRes, regsRes] = await Promise.allSettled(requests);

        if (sessionsRes.status === 'rejected') {
          throw sessionsRes.reason;
        }

        setSessions(sessionsRes.value.donnees);

        if (disciplinesRes.status === 'fulfilled') {
          setDisciplinesCatalog(disciplinesRes.value);
        }

        if (isAdherent && regsRes && regsRes.status === 'fulfilled') {
          setMyRegistrations(regsRes.value.donnees);
        } else if (!isAdherent) {
          setMyRegistrations([]);
        }

        setNow(Date.now());
      } catch (error) {
        setLoadError(extractApiError(error).message);
      } finally {
        setLoading(false);
      }
    },
    [isAdherent, selectedDiscipline, weekStart]
  );

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setLoadError('');

      try {
        const requests = [
          fetchWeeklySessionsRequest({
            monday: weekStart,
            discipline: selectedDiscipline,
          }),
          fetchDisciplinesRequest(),
        ];

        if (isAdherent) {
          requests.push(fetchMyRegistrationsRequest());
        }

        const [sessionsRes, disciplinesRes, regsRes] = await Promise.allSettled(requests);
        if (cancelled) return;

        if (sessionsRes.status === 'rejected') {
          throw sessionsRes.reason;
        }

        setSessions(sessionsRes.value.donnees);

        if (disciplinesRes.status === 'fulfilled') {
          setDisciplinesCatalog(disciplinesRes.value);
        }

        if (isAdherent && regsRes && regsRes.status === 'fulfilled') {
          setMyRegistrations(regsRes.value.donnees);
        } else if (!isAdherent) {
          setMyRegistrations([]);
        }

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
  }, [isAdherent, selectedDiscipline, weekStart]);

  const disciplineOptions = useMemo(() => {
    const map = new Map();
    disciplinesCatalog.forEach((d) => {
      if (d.nom) map.set(d.nom.toLowerCase(), d.nom);
    });
    sessions.forEach((s) => {
      if (s.disciplineNom) map.set(s.disciplineNom.toLowerCase(), s.disciplineNom);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [disciplinesCatalog, sessions]);

  const activeRegistrationBySessionId = useMemo(() => {
    const map = new Map();
    myRegistrations.forEach((reg) => {
      if (reg.statut === 'inscrit' || reg.statut === 'attente') {
        map.set(String(reg.seanceId), reg);
      }
    });
    return map;
  }, [myRegistrations]);

  const visibleSessions = useMemo(() => {
    return sessions
      .filter((s) => {
        if (hideCancelled && s.statut === 'annulee') return false;
        if (
          selectedDiscipline !== 'all' &&
          s.disciplineNom.toLowerCase() !== selectedDiscipline.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(a.debut || 0).getTime() - new Date(b.debut || 0).getTime());
  }, [sessions, hideCancelled, selectedDiscipline]);

  const groupedByDay = useMemo(() => {
    const groups = [];
    const indexByKey = new Map();

    visibleSessions.forEach((session) => {
      const key = getLocalDayKey(session.debut);
      if (!indexByKey.has(key)) {
        indexByKey.set(key, groups.length);
        groups.push({
          key,
          label: formatDayHeading(session.debut),
          items: [],
        });
      }
      groups[indexByKey.get(key)].items.push(session);
    });

    return groups;
  }, [visibleSessions]);

  function handleSelectDiscipline(discipline) {
    setSelectedDiscipline(discipline);
    if (discipline === 'all') {
      searchParams.delete('discipline');
    } else {
      searchParams.set('discipline', discipline);
    }
    setSearchParams(searchParams, { replace: true });
  }

  async function handleRegister(session) {
    setFeedback(null);
    setBusySessionId(session.id);

    try {
      const result = await registerForSessionRequest(session.id);
      if (result.statut === 'attente') {
        setFeedback({
          variant: 'warning',
          title: 'Placé en liste d’attente',
          message: `La séance ${session.disciplineNom} est complète. Vous êtes en position #${
            result.position ?? '?'
          } et serez promu automatiquement si une place se libère (jusqu’à 2 h avant le début).`,
        });
      } else {
        setFeedback({
          variant: 'success',
          title: 'Inscription confirmée !',
          message: `Votre place en ${session.disciplineNom} (${formatTimeRange(
            session.debut,
            session.fin
          )}) est réservée.`,
        });
      }
      await loadPlanning(weekStart, selectedDiscipline);
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 403) {
        const msg = parsed.message;
        const mentionsSub = /abonnement|formule|discipline/i.test(msg);
        setFeedback({
          variant: 'error',
          title: 'Inscription refusée (403)',
          message: msg,
          showPlansLink: mentionsSub,
        });
      } else if (parsed.status === 409) {
        setFeedback({
          variant: 'warning',
          title: 'Action impossible (409)',
          message: parsed.message,
        });
      } else {
        setFeedback({
          variant: 'error',
          title: 'Erreur lors de l’inscription',
          message: parsed.message,
        });
      }
    } finally {
      setBusySessionId(null);
    }
  }

  async function handleUnregister(session) {
    setFeedback(null);
    setBusySessionId(session.id);

    try {
      await unregisterFromSessionRequest(session.id);
      setFeedback({
        variant: 'info',
        title: 'Désinscription enregistrée',
        message: `Votre place en ${session.disciplineNom} a été libérée. Si un adhérent éligible attendait, il a été promu automatiquement.`,
      });
      await loadPlanning(weekStart, selectedDiscipline);
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 409) {
        setFeedback({
          variant: 'warning',
          title: 'Désinscription verrouillée (409)',
          message:
            parsed.data?.message ||
            `Impossible de se désinscrire moins de ${FREEZE_WINDOW_HOURS} heures avant le début de la séance.`,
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

  const isoWeekCode = formatIsoWeekParam(weekStart);

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-10 md:py-14">
      {/* En-tete */}
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Séances collectives mʊv+
          </p>
          <h1 className="section-title mt-1">Planning de la semaine</h1>
          <p className="sub mb-0">
            Consultez les places restantes en temps réel. Désinscription possible jusqu’à{' '}
            {FREEZE_WINDOW_HOURS} h avant le début avec promotion automatique de la liste d’attente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdherent && (
            <Link to="/inscriptions" className="ghost-pill">
              <UserCheck className="h-4 w-4" />
              Mes inscriptions
            </Link>
          )}
          {isCoach && (
            <Link to="/coach/seances" className="pill">
              Mes séances à animer
            </Link>
          )}
          {isGestionnaire && (
            <Link to="/admin/seances" className="pill">
              Gérer les séances
            </Link>
          )}
          <button
            type="button"
            onClick={() => loadPlanning(weekStart, selectedDiscipline)}
            disabled={loading}
            className="ghost-pill"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Barre de navigation semaine + filtres */}
      <section className="glass space-y-4 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWeekStart((prev) => addWeeks(prev, -1))}
              className="ghost-pill px-3 py-2"
              aria-label="Semaine précédente"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Précédente</span>
            </button>

            <button
              type="button"
              onClick={() => setWeekStart(getMondayOfWeek(new Date()))}
              className="rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
            >
              Cette semaine
            </button>

            <button
              type="button"
              onClick={() => setWeekStart((prev) => addWeeks(prev, 1))}
              className="ghost-pill px-3 py-2"
              aria-label="Semaine suivante"
            >
              <span className="hidden sm:inline">Suivante</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
              <Calendar className="h-4 w-4 text-sky-300" />
              {formatWeekRangeLabel(weekStart)}
            </span>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs text-sky-200">
              {isoWeekCode}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
              Discipline :
            </span>
            <button
              type="button"
              onClick={() => handleSelectDiscipline('all')}
              className={
                selectedDiscipline === 'all'
                  ? 'pill px-3.5 py-1.5 text-xs'
                  : 'ghost-pill px-3.5 py-1.5 text-xs'
              }
            >
              Toutes
            </button>
            {disciplineOptions.map((disc) => (
              <button
                key={disc}
                type="button"
                onClick={() => handleSelectDiscipline(disc)}
                className={
                  selectedDiscipline.toLowerCase() === disc.toLowerCase()
                    ? 'pill px-3.5 py-1.5 text-xs'
                    : 'ghost-pill px-3.5 py-1.5 text-xs'
                }
              >
                {disc}
              </button>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-blue-100">
            <input
              type="checkbox"
              checked={hideCancelled}
              onChange={(e) => setHideCancelled(e.target.checked)}
              className="h-4 w-4 rounded accent-sky-400"
            />
            Masquer les séances annulées
          </label>
        </div>
      </section>

      {/* Retours d'actions & erreurs */}
      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          <p>{feedback.message}</p>
          {feedback.showPlansLink && (
            <div className="mt-2 flex flex-wrap gap-3">
              <Link
                to="/formules"
                className="font-semibold text-white underline underline-offset-4"
              >
                Voir les formules →
              </Link>
              <Link
                to="/abonnements"
                className="font-semibold text-white underline underline-offset-4"
              >
                Mes abonnements →
              </Link>
            </div>
          )}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger le planning">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => loadPlanning(weekStart, selectedDiscipline)}
              className="ghost-pill shrink-0"
            >
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Contenu planning */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="glass h-44 animate-pulse p-5" />
          ))}
        </div>
      ) : groupedByDay.length === 0 && !loadError ? (
        <section className="glass p-10 text-center">
          <Calendar className="mx-auto h-10 w-10 text-sky-300" />
          <h2 className="mt-3 text-xl font-extrabold text-white">
            Aucune séance programmée sur cette semaine
          </h2>
          <p className="mt-1 text-sm text-blue-200">
            Essayez de parcourir la semaine suivante ou de réinitialiser le filtre de discipline.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {selectedDiscipline !== 'all' && (
              <button
                type="button"
                onClick={() => handleSelectDiscipline('all')}
                className="ghost-pill"
              >
                Afficher toutes les disciplines
              </button>
            )}
            <button
              type="button"
              onClick={() => setWeekStart((prev) => addWeeks(prev, 1))}
              className="pill"
            >
              Semaine suivante
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-8">
          {groupedByDay.map((dayGroup) => (
            <section key={dayGroup.key} className="space-y-3.5">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-extrabold text-white">{dayGroup.label}</h2>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-blue-200">
                  {dayGroup.items.length} séance{dayGroup.items.length > 1 ? 's' : ''}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {dayGroup.items.map((session) => {
                  const isCancelled = session.statut === 'annulee';
                  const started = hasSessionStarted(session.debut, now);
                  const frozen = isWithinFreezeWindow(session.debut, now);
                  const isFull = session.placesRestantes <= 0;
                  const myReg = activeRegistrationBySessionId.get(String(session.id)) || null;
                  const isBusy = busySessionId === session.id;

                  const fillRatio =
                    session.capacite > 0
                      ? Math.min(100, Math.round((session.inscritsCount / session.capacite) * 100))
                      : 0;

                  return (
                    <article
                      key={session.id}
                      className={`glass flex flex-col justify-between p-5 transition ${
                        isCancelled ? 'opacity-65' : 'hover:bg-white/15'
                      }`}
                    >
                      <div>
                        {/* Ligne horaire + badges */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-bold text-sky-200 ring-1 ring-sky-300/35">
                            <Clock className="h-3.5 w-3.5" />
                            {formatTimeRange(session.debut, session.fin)}
                          </span>

                          {isCancelled ? (
                            <span className="rounded-full bg-rose-500/25 px-3 py-1 text-xs font-semibold text-rose-200 ring-1 ring-rose-300/40">
                              Séance annulée
                            </span>
                          ) : started ? (
                            <span className="rounded-full bg-slate-400/20 px-3 py-1 text-xs font-semibold text-slate-200">
                              Commencée / terminée
                            </span>
                          ) : isFull ? (
                            <span className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-semibold text-amber-200 ring-1 ring-amber-300/40">
                              Complet · Liste d’attente
                              {session.attenteCount > 0 ? ` (${session.attenteCount})` : ''}
                            </span>
                          ) : (
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                session.placesRestantes <= 3
                                  ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40'
                                  : 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40'
                              }`}
                            >
                              {session.placesRestantes} place
                              {session.placesRestantes > 1 ? 's' : ''} restante
                              {session.placesRestantes > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>

                        {/* Discipline & details */}
                        <h3 className="mt-3 text-xl font-black text-white">
                          {session.disciplineNom}
                        </h3>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-sky-300" />
                            Coach : <strong className="text-white">{session.coachNom}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-sky-300" />
                            {session.salleNom}
                          </span>
                        </div>

                        {/* Jauge capacite */}
                        {!isCancelled && session.capacite > 0 && (
                          <div className="mt-3.5">
                            <div className="flex justify-between text-[11px] text-blue-200">
                              <span>
                                Remplissage : {session.inscritsCount} / {session.capacite}
                              </span>
                              <span>{fillRatio}%</span>
                            </div>
                            <div className="mt-1 h-1.5 rounded-full bg-white/15">
                              <div
                                className={`h-1.5 rounded-full transition-all ${
                                  isFull
                                    ? 'bg-amber-400'
                                    : fillRatio >= 75
                                      ? 'bg-sky-400'
                                      : 'bg-emerald-400'
                                }`}
                                style={{ width: `${fillRatio}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Pied de carte : statut inscription + action */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/15 pt-3.5">
                        {isAdherent ? (
                          myReg ? (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                                    myReg.statut === 'inscrit'
                                      ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40'
                                      : 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40'
                                  }`}
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  {myReg.statut === 'inscrit'
                                    ? 'Vous êtes inscrit'
                                    : `En attente${
                                        myReg.positionAttente ? ` (#${myReg.positionAttente})` : ''
                                      }`}
                                </span>
                                {myReg.promuLe && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                                    <Sparkles className="h-3 w-3" />
                                    Promu
                                  </span>
                                )}
                              </div>

                              {!isCancelled && !started && (
                                frozen ? (
                                  <span className="inline-flex items-center gap-1 text-xs text-amber-200">
                                    <Lock className="h-3.5 w-3.5" />
                                    Figée (&lt; {FREEZE_WINDOW_HOURS} h)
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleUnregister(session)}
                                    disabled={busySessionId !== null}
                                    className="ghost-pill border-rose-300/40 text-rose-100 hover:bg-rose-500/20 disabled:opacity-50"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      <UserMinus className="h-4 w-4" />
                                    )}
                                    Se désinscrire
                                  </button>
                                )
                              )}
                            </>
                          ) : !isCancelled && !started ? (
                            <>
                              <span className="text-xs text-blue-200">
                                {isFull
                                  ? 'Promotion automatique si une place se libère'
                                  : 'Place disponible immédiatement'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRegister(session)}
                                disabled={busySessionId !== null}
                                className="pill disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <UserPlus className="h-4 w-4" />
                                )}
                                {isFull ? 'Rejoindre la liste d’attente' : 'S’inscrire'}
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-blue-200/80">
                              {isCancelled ? 'Séance annulée' : 'Inscriptions closes'}
                            </span>
                          )
                        ) : !isAuthenticated ? (
                          <>
                            <span className="text-xs text-blue-200">
                              Connectez-vous pour réserver une place
                            </span>
                            <Link to="/login" className="ghost-pill text-xs">
                              Se connecter
                            </Link>
                          </>
                        ) : isCoach ? (
                          <Link
                            to={`/coach/seances/${session.id}`}
                            className="ghost-pill ml-auto text-xs"
                          >
                            Voir les inscrits / présences
                          </Link>
                        ) : (
                          <Link
                            to={`/admin/seances/${session.id}`}
                            className="ghost-pill ml-auto text-xs"
                          >
                            Détail de la séance
                          </Link>
                        )}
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
