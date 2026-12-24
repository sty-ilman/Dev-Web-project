import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  Check,
  CreditCard,
  Dumbbell,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { ROLES } from '../../constants/roles';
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
  isEligibleForEarlyRenewal,
  normalizeSubscription,
  RENEWAL_WINDOW_DAYS,
} from '../../api/subscriptions';
import { AlertBanner } from '../../components/AlertBanner';

const DURATION_FILTERS = [
  { value: 'all', label: 'Toutes durées' },
  { value: '1', label: '1 mois' },
  { value: '3', label: '3 mois' },
  { value: '6', label: '6 mois' },
  { value: '12', label: '12 mois' },
];

export function FormulesPage() {
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();

  const isAdherent = isAuthenticated && role === ROLES.ADHERENT;
  const isGestionnaire = isAuthenticated && role === ROLES.GESTIONNAIRE;

  const [plans, setPlans] = useState([]);
  const [mySubscriptions, setMySubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isConflictError, setIsConflictError] = useState(false);
  const [submittingPlanId, setSubmittingPlanId] = useState(null);

  const [selectedDiscipline, setSelectedDiscipline] = useState('all');
  const [selectedDuration, setSelectedDuration] = useState('all');
  const [now, setNow] = useState(() => Date.now());

  const loadPlansAndContext = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const plansResult = await fetchActivePlansRequest();
      const activePlans = plansResult.donnees.filter((plan) => plan.active !== false);
      setPlans(activePlans);

      if (isAdherent) {
        try {
          const subsResult = await fetchMySubscriptionsRequest();
          const plansById = new Map(activePlans.map((p) => [p.id, p]));
          setMySubscriptions(
            subsResult.donnees.map((raw) => normalizeSubscription(raw, plansById)).filter(Boolean)
          );
        } catch {
          // Ne bloque pas l'affichage public des formules si /abonnements/moi echoue
          setMySubscriptions([]);
        }
      } else {
        setMySubscriptions([]);
      }

      setNow(Date.now());
    } catch (error) {
      const parsed = extractApiError(error);
      setLoadError(parsed.message);
    } finally {
      setLoading(false);
    }
  }, [isAdherent]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setLoadError('');
      try {
        const plansResult = await fetchActivePlansRequest();
        if (cancelled) return;
        const activePlans = plansResult.donnees.filter((plan) => plan.active !== false);
        setPlans(activePlans);

        if (isAdherent) {
          try {
            const subsResult = await fetchMySubscriptionsRequest();
            if (cancelled) return;
            const plansById = new Map(activePlans.map((p) => [p.id, p]));
            setMySubscriptions(
              subsResult.donnees
                .map((raw) => normalizeSubscription(raw, plansById))
                .filter(Boolean)
            );
          } catch {
            if (!cancelled) setMySubscriptions([]);
          }
        } else {
          setMySubscriptions([]);
        }

        if (!cancelled) setNow(Date.now());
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
  }, [isAdherent]);

  const availableDisciplines = useMemo(() => {
    const unique = new Set();
    plans.forEach((plan) => {
      plan.disciplines.forEach((d) => {
        if (d.nom) unique.add(d.nom);
      });
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [plans]);

  const filteredPlans = useMemo(() => {
    return plans.filter((plan) => {
      const matchesDiscipline =
        selectedDiscipline === 'all' ||
        plan.disciplines.some((d) => d.nom === selectedDiscipline);
      const matchesDuration =
        selectedDuration === 'all' || String(plan.dureeMois) === selectedDuration;
      return matchesDiscipline && matchesDuration;
    });
  }, [plans, selectedDiscipline, selectedDuration]);

  const pendingSub = useMemo(
    () => mySubscriptions.find((sub) => sub.statut === 'en_attente_paiement') || null,
    [mySubscriptions]
  );

  const activeSub = useMemo(
    () => mySubscriptions.find((sub) => sub.statut === 'actif') || null,
    [mySubscriptions]
  );

  const activeDaysLeft = activeSub ? getDaysRemaining(activeSub.dateFin, now) : null;
  const canRenewNow = isEligibleForEarlyRenewal(activeSub, now);

  async function handleSubscribe(plan) {
    setActionError('');
    setIsConflictError(false);
    setSubmittingPlanId(plan.id);

    try {
      const created = await createSubscriptionRequest(plan.id);
      if (created?.id) {
        navigate(`/abonnements/${created.id}/paiement`, {
          state: { abonnement: created, formule: plan },
        });
      } else {
        navigate('/abonnements');
      }
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 409) {
        setIsConflictError(true);
        setActionError(
          parsed.data?.message ||
            'Vous avez déjà un abonnement actif qui expire dans plus de 15 jours.'
        );
      } else {
        setActionError(parsed.message);
      }
    } finally {
      setSubmittingPlanId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10 md:py-14">
      {/* En-tete */}
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Abonnements mʊv+
          </p>
          <h1 className="section-title mt-1">Formules d’abonnement</h1>
          <p className="sub mb-0">
            Choisissez la durée et les disciplines adaptées à votre rythme. Un abonnement devient
            actif immédiatement après paiement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdherent && (
            <Link to="/abonnements" className="ghost-pill">
              Mes abonnements
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
          {isGestionnaire && (
            <Link to="/admin/formules" className="pill">
              Gérer les formules
            </Link>
          )}
          <button
            type="button"
            onClick={loadPlansAndContext}
            disabled={loading}
            className="ghost-pill"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Bandeau contextuel adherent */}
      {isAdherent && pendingSub && (
        <AlertBanner variant="warning" title="Paiement en attente">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Votre souscription <strong>{pendingSub.formuleNom}</strong> est en attente de
              paiement. Sans règlement sous 24 heures, elle sera automatiquement annulée.
            </p>
            <Link
              to={`/abonnements/${pendingSub.id}/paiement`}
              className="pill shrink-0 self-start sm:self-center"
            >
              Payer maintenant
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </AlertBanner>
      )}

      {isAdherent && activeSub && !pendingSub && (
        <AlertBanner
          variant={canRenewNow ? 'success' : 'info'}
          title={
            canRenewNow
              ? 'Renouvellement anticipé disponible'
              : `Abonnement actif : ${activeSub.formuleNom}`
          }
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {canRenewNow ? (
              <p>
                Votre abonnement actuel se termine le{' '}
                <strong>{formatFrenchDate(activeSub.dateFin)}</strong> (
                {activeDaysLeft === 0
                  ? 'aujourd’hui'
                  : `dans ${activeDaysLeft} jour${activeDaysLeft > 1 ? 's' : ''}`}
                ). Toute nouvelle formule souscrite commencera le lendemain de cette date.
              </p>
            ) : (
              <p>
                Valable jusqu’au <strong>{formatFrenchDate(activeSub.dateFin)}</strong>. Le
                renouvellement anticipé sera ouvert dans les {RENEWAL_WINDOW_DAYS} derniers jours.
              </p>
            )}
            <Link to="/abonnements" className="ghost-pill shrink-0 self-start sm:self-center">
              Voir mon suivi
            </Link>
          </div>
        </AlertBanner>
      )}

      {/* Erreurs */}
      {actionError && (
        <AlertBanner variant="error" title="Souscription impossible">
          <p>{actionError}</p>
          {isConflictError && (
            <Link
              to="/abonnements"
              className="mt-1 inline-block font-semibold text-white underline underline-offset-4"
            >
              Consulter mes abonnements →
            </Link>
          )}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les formules">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadPlansAndContext} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Filtres discipline & duree */}
      {!loading && plans.length > 0 && (
        <section className="glass flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-sky-300">
                Discipline :
              </span>
              <button
                type="button"
                onClick={() => setSelectedDiscipline('all')}
                className={
                  selectedDiscipline === 'all'
                    ? 'pill px-3.5 py-1.5 text-xs'
                    : 'ghost-pill px-3.5 py-1.5 text-xs'
                }
              >
                Toutes
              </button>
              {availableDisciplines.map((disc) => (
                <button
                  key={disc}
                  type="button"
                  onClick={() => setSelectedDiscipline(disc)}
                  className={
                    selectedDiscipline === disc
                      ? 'pill px-3.5 py-1.5 text-xs'
                      : 'ghost-pill px-3.5 py-1.5 text-xs'
                  }
                >
                  {disc}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {DURATION_FILTERS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setSelectedDuration(item.value)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    selectedDuration === item.value
                      ? 'bg-white text-blue-950 font-semibold'
                      : 'bg-white/10 text-blue-100 hover:bg-white/20'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Liste des formules */}
      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="glass animate-pulse space-y-4 p-6">
              <div className="h-5 w-24 rounded-full bg-white/15" />
              <div className="h-7 w-2/3 rounded-lg bg-white/20" />
              <div className="h-10 w-1/2 rounded-lg bg-white/15" />
              <div className="space-y-2 pt-2">
                <div className="h-4 w-full rounded bg-white/10" />
                <div className="h-4 w-5/6 rounded bg-white/10" />
              </div>
              <div className="h-11 w-full rounded-full bg-white/20" />
            </div>
          ))}
        </div>
      ) : filteredPlans.length === 0 && !loadError ? (
        <div className="glass p-10 text-center">
          <Dumbbell className="mx-auto h-10 w-10 text-sky-300" />
          <h2 className="mt-3 text-xl font-bold text-white">Aucune formule trouvée</h2>
          <p className="mt-1 text-sm text-blue-200">
            {plans.length === 0
              ? 'Aucune formule active n’est disponible pour le moment.'
              : 'Essayez de modifier vos filtres de discipline ou de durée.'}
          </p>
          {(selectedDiscipline !== 'all' || selectedDuration !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedDiscipline('all');
                setSelectedDuration('all');
              }}
              className="pill mt-4"
            >
              Réinitialiser les filtres
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredPlans.map((plan) => {
            const isUnlimited = plan.seancesParSemaine === null;
            const isFeatured = isUnlimited && plan.dureeMois >= 12;
            const monthlyPrice =
              plan.dureeMois > 1 ? Math.round(plan.prix / plan.dureeMois) : null;
            const isSubmittingThis = submittingPlanId === plan.id;

            return (
              <article
                key={plan.id}
                className={`glass relative flex flex-col justify-between p-6 transition hover:bg-white/15 ${
                  isFeatured ? 'ring-2 ring-sky-300/70' : ''
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-blue-50">
                      {formatDuration(plan.dureeMois)}
                    </span>
                    {isFeatured ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-400/25 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-sky-300/40">
                        <Sparkles className="h-3.5 w-3.5" />
                        Accès complet
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-sky-200">
                        {formatQuota(plan.seancesParSemaine)}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 text-2xl font-black tracking-tight text-white">{plan.nom}</h2>

                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="text-4xl font-black text-white">{formatDinar(plan.prix)}</span>
                    <span className="text-sm text-blue-200">/ {formatDuration(plan.dureeMois)}</span>
                  </div>

                  {monthlyPrice !== null && (
                    <p className="mt-1 text-xs text-sky-200">
                      Soit environ {formatDinar(monthlyPrice)} / mois
                    </p>
                  )}

                  <div className="my-5 border-t border-white/15" />

                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
                    Inclus dans cette formule
                  </p>
                  <ul className="mt-3 space-y-2 text-sm text-blue-50">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-sky-300" />
                      <span>{formatQuota(plan.seancesParSemaine)}</span>
                    </li>
                    {plan.disciplines.length > 0 ? (
                      plan.disciplines.map((discipline) => (
                        <li key={discipline.id} className="flex items-center gap-2">
                          <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                          <span>{discipline.nom}</span>
                        </li>
                      ))
                    ) : (
                      <li className="flex items-center gap-2 text-blue-200">
                        <Check className="h-4 w-4 shrink-0 text-sky-300" />
                        <span>Disciplines du club incluses</span>
                      </li>
                    )}
                  </ul>
                </div>

                {/* Action selon le role */}
                <div className="mt-6 pt-2">
                  {isAdherent ? (
                    <button
                      type="button"
                      onClick={() => handleSubscribe(plan)}
                      disabled={submittingPlanId !== null}
                      className="pill w-full py-3 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSubmittingThis ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Création en cours…
                        </>
                      ) : (
                        <>
                          {canRenewNow ? 'Renouveler avec cette formule' : 'Souscrire'}
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  ) : !isAuthenticated ? (
                    <div className="space-y-2 text-center">
                      <Link to="/signup" className="pill w-full py-3">
                        Créer un compte pour souscrire
                      </Link>
                      <Link
                        to="/login"
                        className="inline-block text-xs text-blue-200 underline underline-offset-4 hover:text-white"
                      >
                        Déjà adhérent ? Se connecter
                      </Link>
                    </div>
                  ) : isGestionnaire ? (
                    <Link to="/admin/formules" className="ghost-pill w-full py-2.5">
                      Modifier dans l’administration
                    </Link>
                  ) : (
                    <p className="rounded-xl bg-white/5 px-3 py-2 text-center text-xs text-blue-200">
                      Souscription réservée aux comptes adhérents
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Rappel regles F2 / F3 */}
      <section className="grid gap-4 pt-2 md:grid-cols-3">
        <div className="glass flex items-start gap-3 p-5">
          <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
          <div className="text-sm">
            <b className="block text-white">Activation rapide</b>
            <p className="mt-1 text-blue-200">
              Votre abonnement démarre dès la confirmation du paiement (délai de 24 h pour régler).
            </p>
          </div>
        </div>
        <div className="glass flex items-start gap-3 p-5">
          <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
          <div className="text-sm">
            <b className="block text-white">Renouvellement anticipé</b>
            <p className="mt-1 text-blue-200">
              Possible dans les 15 derniers jours : la nouvelle période démarre le lendemain de la
              fin de l’actuelle.
            </p>
          </div>
        </div>
        <div className="glass flex items-start gap-3 p-5">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
          <div className="text-sm">
            <b className="block text-white">Reçu numéroté inclus</b>
            <p className="mt-1 text-blue-200">
              Chaque paiement réussi génère un reçu consultable à tout moment dans votre espace.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
