import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Clock,
  CreditCard,
  Loader2,
  Receipt,
  RefreshCw,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createSubscriptionRequest,
  fetchActivePlansRequest,
  fetchMySubscriptionsRequest,
  formatDinar,
  formatDuration,
  formatFrenchDate,
  formatQuota,
  getDaysRemaining,
  getNextDayAfter,
  getPendingHoursLeft,
  getRenewalOpenDate,
  isEligibleForEarlyRenewal,
  normalizeSubscription,
  RENEWAL_WINDOW_DAYS,
  SUBSCRIPTION_STATUS_META,
} from '../../api/subscriptions';
import { AlertBanner } from '../../components/AlertBanner';

const STATUS_FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'actif', label: 'Actifs' },
  { key: 'en_attente_paiement', label: 'En attente' },
  { key: 'expire', label: 'Expirés' },
  { key: 'annule', label: 'Annulés' },
];

function StatusBadge({ statut }) {
  const meta = SUBSCRIPTION_STATUS_META[statut] || {
    label: statut || 'Inconnu',
    badgeClass: 'bg-white/15 text-white',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}>
      {meta.label}
    </span>
  );
}

function getProgressPercent(dateDebut, dateFin, nowMs) {
  if (!dateDebut || !dateFin) return 0;
  const start = new Date(dateDebut).getTime();
  const end = new Date(dateFin).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  const elapsed = Math.min(Math.max(nowMs - start, 0), end - start);
  return Math.round((elapsed / (end - start)) * 100);
}

export function AbonnementsPage() {
  const navigate = useNavigate();

  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [renewingId, setRenewingId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [now, setNow] = useState(() => Date.now());

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const [subsResult, plansResult] = await Promise.allSettled([
        fetchMySubscriptionsRequest(),
        fetchActivePlansRequest(),
      ]);

      if (subsResult.status === 'rejected') {
        throw subsResult.reason;
      }

      const plansList = plansResult.status === 'fulfilled' ? plansResult.value.donnees : [];
      const plansById = new Map(plansList.map((plan) => [plan.id, plan]));

      const normalized = subsResult.value.donnees
        .map((raw) => normalizeSubscription(raw, plansById))
        .filter(Boolean)
        .sort((a, b) => {
          const da = new Date(a.dateDebut || a.createdAt || 0).getTime();
          const db = new Date(b.dateDebut || b.createdAt || 0).getTime();
          return db - da;
        });

      setSubscriptions(normalized);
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
        const [subsResult, plansResult] = await Promise.allSettled([
          fetchMySubscriptionsRequest(),
          fetchActivePlansRequest(),
        ]);

        if (cancelled) return;
        if (subsResult.status === 'rejected') {
          throw subsResult.reason;
        }

        const plansList = plansResult.status === 'fulfilled' ? plansResult.value.donnees : [];
        const plansById = new Map(plansList.map((plan) => [plan.id, plan]));

        const normalized = subsResult.value.donnees
          .map((raw) => normalizeSubscription(raw, plansById))
          .filter(Boolean)
          .sort((a, b) => {
            const da = new Date(a.dateDebut || a.createdAt || 0).getTime();
            const db = new Date(b.dateDebut || b.createdAt || 0).getTime();
            return db - da;
          });

        setSubscriptions(normalized);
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

  const pendingSubscriptions = useMemo(
    () => subscriptions.filter((s) => s.statut === 'en_attente_paiement'),
    [subscriptions]
  );

  const activeSubscriptions = useMemo(
    () => subscriptions.filter((s) => s.statut === 'actif'),
    [subscriptions]
  );

  // Abonnement actif en cours (celui dont dateDebut <= now, sinon le premier actif)
  const currentActive = useMemo(() => {
    if (activeSubscriptions.length === 0) return null;
    return (
      activeSubscriptions.find((s) => {
        const start = new Date(s.dateDebut || 0).getTime();
        return start <= now;
      }) || activeSubscriptions[0]
    );
  }, [activeSubscriptions, now]);

  // Verifie si un renouvellement futur est deja actif ou en attente de paiement
  const hasUpcomingRenewal = useMemo(() => {
    if (pendingSubscriptions.length > 0) return true;
    if (!currentActive) return false;
    const currentEnd = new Date(currentActive.dateFin || 0).getTime();
    return activeSubscriptions.some(
      (s) => s.id !== currentActive.id && new Date(s.dateFin || 0).getTime() > currentEnd
    );
  }, [activeSubscriptions, currentActive, pendingSubscriptions]);

  const filteredSubscriptions = useMemo(() => {
    if (statusFilter === 'all') return subscriptions;
    return subscriptions.filter((s) => s.statut === statusFilter);
  }, [subscriptions, statusFilter]);

  const countByStatus = useMemo(() => {
    const counts = { all: subscriptions.length };
    subscriptions.forEach((s) => {
      counts[s.statut] = (counts[s.statut] || 0) + 1;
    });
    return counts;
  }, [subscriptions]);

  async function handleRenew(subscription) {
    if (!subscription?.formuleId) {
      navigate('/formules');
      return;
    }

    setActionError('');
    setRenewingId(subscription.id);
    try {
      const created = await createSubscriptionRequest(subscription.formuleId);
      if (created?.id) {
        navigate(`/abonnements/${created.id}/paiement`, {
          state: { abonnement: created },
        });
      } else {
        await loadSubscriptions();
      }
    } catch (error) {
      setActionError(extractApiError(error).message);
    } finally {
      setRenewingId(null);
    }
  }

  const currentDaysLeft = currentActive ? getDaysRemaining(currentActive.dateFin, now) : null;
  const currentCanRenew =
    !hasUpcomingRenewal && isEligibleForEarlyRenewal(currentActive, now);
  const currentProgress = currentActive
    ? getProgressPercent(currentActive.dateDebut, currentActive.dateFin, now)
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10 md:py-14">
      {/* En-tete */}
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Espace adhérent
          </p>
          <h1 className="section-title mt-1">Mes abonnements</h1>
          <p className="sub mb-0">
            Suivez votre formule active, finalisez un paiement en attente ou renouvelez dans les{' '}
            {RENEWAL_WINDOW_DAYS} derniers jours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/paiements" className="ghost-pill">
            <Receipt className="h-4 w-4" />
            Mes reçus
          </Link>
          <button
            type="button"
            onClick={loadSubscriptions}
            disabled={loading}
            className="ghost-pill"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
          <Link to="/formules" className="pill">
            Voir les formules
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {actionError && (
        <AlertBanner variant="error" title="Renouvellement impossible">
          {actionError}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger vos abonnements">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadSubscriptions} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="glass h-52 animate-pulse p-6" />
          <div className="glass h-52 animate-pulse p-6" />
        </div>
      ) : (
        <>
          {/* Abonnements en attente de paiement */}
          {pendingSubscriptions.map((pending) => {
            const hoursLeft = getPendingHoursLeft(pending.createdAt, now);
            return (
              <section
                key={pending.id}
                className="glass border border-amber-400/40 bg-amber-500/10 p-6"
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge statut={pending.statut} />
                      {hoursLeft !== null && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-200">
                          <Clock className="h-3.5 w-3.5" />
                          {hoursLeft > 0
                            ? `Expire dans ~${hoursLeft} h si non payé`
                            : 'Délai de 24 h bientôt dépassé'}
                        </span>
                      )}
                    </div>
                    <h2 className="text-2xl font-black text-white">{pending.formuleNom}</h2>
                    <p className="text-sm text-blue-100">
                      Montant à régler : <strong>{formatDinar(pending.prixPaye)}</strong>
                      {pending.dureeMois ? ` · Durée : ${formatDuration(pending.dureeMois)}` : ''}
                    </p>
                  </div>

                  <Link
                    to={`/abonnements/${pending.id}/paiement`}
                    state={{ abonnement: pending }}
                    className="pill shrink-0 px-6 py-3"
                  >
                    <CreditCard className="h-4 w-4" />
                    Procéder au paiement
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </section>
            );
          })}

          {/* Abonnement actif mis en avant */}
          {currentActive ? (
            <section className="glass p-6 sm:p-7">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusBadge statut={currentActive.statut} />
                    <span className="text-xs font-medium text-sky-200">
                      {formatQuota(currentActive.seancesParSemaine)}
                    </span>
                  </div>
                  <h2 className="text-2xl font-black text-white sm:text-3xl">
                    {currentActive.formuleNom}
                  </h2>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-blue-100">
                    <Calendar className="h-4 w-4 text-sky-300" />
                    <span>
                      Du <strong>{formatFrenchDate(currentActive.dateDebut)}</strong> au{' '}
                      <strong>{formatFrenchDate(currentActive.dateFin)}</strong>
                    </span>
                  </p>
                  {currentActive.disciplines.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {currentActive.disciplines.map((disc) => (
                        <span
                          key={disc.id}
                          className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-50 ring-1 ring-white/15"
                        >
                          {disc.nom}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="w-full max-w-sm rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-blue-200">Temps restant</span>
                    <b className="text-lg font-extrabold text-white">
                      {currentDaysLeft !== null
                        ? currentDaysLeft <= 0
                          ? 'Dernier jour'
                          : `${currentDaysLeft} jour${currentDaysLeft > 1 ? 's' : ''}`
                        : '—'}
                    </b>
                  </div>
                  <div className="my-2.5 h-2 rounded-full bg-white/15">
                    <div
                      className="h-2 rounded-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all"
                      style={{ width: `${currentProgress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-blue-200">
                    <span>Montant payé : {formatDinar(currentActive.prixPaye)}</span>
                    <span>{currentProgress}% écoulé</span>
                  </div>
                </div>
              </div>

              {/* Zone renouvellement anticipe (regle des 15 derniers jours) */}
              <div className="mt-6 border-t border-white/15 pt-5">
                {currentCanRenew ? (
                  <div className="flex flex-col justify-between gap-4 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1 text-sm">
                      <p className="flex items-center gap-1.5 font-bold text-white">
                        <Sparkles className="h-4 w-4 text-emerald-300" />
                        Renouvellement anticipé ouvert
                      </p>
                      <p className="text-emerald-100">
                        Votre nouvel abonnement commencera automatiquement le{' '}
                        <strong>{formatFrenchDate(getNextDayAfter(currentActive.dateFin))}</strong>{' '}
                        (lendemain de la fin de l’actuel).
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRenew(currentActive)}
                        disabled={renewingId !== null}
                        className="pill shrink-0 disabled:opacity-60"
                      >
                        {renewingId === currentActive.id ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Préparation…
                          </>
                        ) : (
                          <>
                            <RotateCw className="h-4 w-4" />
                            Renouveler cette formule
                          </>
                        )}
                      </button>
                      <Link to="/formules" className="ghost-pill shrink-0">
                        Changer de formule
                      </Link>
                    </div>
                  </div>
                ) : hasUpcomingRenewal ? (
                  <p className="text-sm text-sky-200">
                    Un renouvellement est déjà enregistré ou en attente de paiement sur votre compte.
                  </p>
                ) : (
                  <p className="text-sm text-blue-200">
                    Le renouvellement anticipé sera disponible à partir du{' '}
                    <strong className="text-white">
                      {formatFrenchDate(getRenewalOpenDate(currentActive.dateFin))}
                    </strong>{' '}
                    ({RENEWAL_WINDOW_DAYS} jours avant la fin de votre abonnement).
                  </p>
                )}
              </div>
            </section>
          ) : (
            pendingSubscriptions.length === 0 &&
            !loadError && (
              <section className="glass p-8 text-center">
                <Sparkles className="mx-auto h-9 w-9 text-sky-300" />
                <h2 className="mt-3 text-xl font-extrabold text-white">
                  Aucun abonnement actif pour le moment
                </h2>
                <p className="mx-auto mt-1 max-w-md text-sm text-blue-200">
                  Choisissez une formule d’abonnement pour débloquer l’inscription aux séances
                  collectives du club.
                </p>
                <Link to="/formules" className="pill mt-5 px-6 py-3">
                  Choisir une formule ↗
                </Link>
              </section>
            )
          )}

          {/* Historique complet des abonnements */}
          {subscriptions.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h2 className="text-xl font-extrabold text-white">Historique de mes abonnements</h2>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_FILTERS.map((item) => {
                    const count = countByStatus[item.key] || 0;
                    const active = statusFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setStatusFilter(item.key)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'bg-white font-semibold text-blue-950'
                            : 'bg-white/10 text-blue-100 hover:bg-white/20'
                        }`}
                      >
                        {item.label} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredSubscriptions.length === 0 ? (
                <div className="glass p-6 text-center text-sm text-blue-200">
                  Aucun abonnement dans cette catégorie.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSubscriptions.map((sub) => {
                    const canRenewRow =
                      !hasUpcomingRenewal && isEligibleForEarlyRenewal(sub, now);

                    return (
                      <article
                        key={sub.id}
                        className="glass flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="text-lg font-bold text-white">{sub.formuleNom}</h3>
                            <StatusBadge statut={sub.statut} />
                          </div>
                          <p className="text-sm text-blue-100">
                            Du {formatFrenchDate(sub.dateDebut)} au {formatFrenchDate(sub.dateFin)}
                            {' · '}
                            <strong className="text-white">{formatDinar(sub.prixPaye)}</strong>
                          </p>
                          {sub.disciplines.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {sub.disciplines.map((d) => (
                                <span
                                  key={d.id}
                                  className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-blue-100"
                                >
                                  {d.nom}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {sub.statut === 'en_attente_paiement' && (
                            <Link
                              to={`/abonnements/${sub.id}/paiement`}
                              state={{ abonnement: sub }}
                              className="pill"
                            >
                              <CreditCard className="h-4 w-4" />
                              Payer
                            </Link>
                          )}

                          {canRenewRow && (
                            <button
                              type="button"
                              onClick={() => handleRenew(sub)}
                              disabled={renewingId !== null}
                              className="pill disabled:opacity-60"
                            >
                              {renewingId === sub.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <RotateCw className="h-4 w-4" />
                              )}
                              Renouveler
                            </button>
                          )}

                          {(sub.statut === 'actif' || sub.statut === 'expire') && (
                            <Link to="/paiements" className="ghost-pill">
                              <Receipt className="h-4 w-4" />
                              Reçus
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
