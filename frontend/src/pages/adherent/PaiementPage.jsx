import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Loader2,
  Lock,
  Printer,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError, generateIdempotencyKey } from '../../api/client';
import {
  fetchActivePlansRequest,
  fetchMySubscriptionsRequest,
  formatDinar,
  formatDuration,
  formatFrenchDate,
  normalizeSubscription,
} from '../../api/subscriptions';
import {
  formatCardNumberInput,
  formatExpiryInput,
  formatFrenchDateTime,
  isFutureExpiry,
  isValidCvc,
  isValidLuhn,
  paySubscriptionRequest,
  stripCardDigits,
  TEST_CARDS,
} from '../../api/payments';
import { AlertBanner } from '../../components/AlertBanner';

export function PaiementPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();

  const initialSubFromState = location.state?.abonnement || null;
  const initialPlanFromState = location.state?.formule || null;

  const [subscription, setSubscription] = useState(initialSubFromState);
  const [loadingSub, setLoadingSub] = useState(!initialSubFromState);

  const [cardNumber, setCardNumber] = useState('');
  const [expiration, setExpiration] = useState('');
  const [cvc, setCvc] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());
  const [shouldRotateKeyOnEdit, setShouldRotateKeyOnEdit] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState(null); // { variant, title, message }
  const [completedPayment, setCompletedPayment] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadSubscriptionDetails() {
      if (!initialSubFromState) setLoadingSub(true);
      try {
        const [subsRes, plansRes] = await Promise.allSettled([
          fetchMySubscriptionsRequest(),
          fetchActivePlansRequest(),
        ]);

        if (cancelled) return;
        if (subsRes.status === 'fulfilled') {
          const plansList = plansRes.status === 'fulfilled' ? plansRes.value.donnees : [];
          const plansById = new Map(plansList.map((p) => [p.id, p]));
          const match = subsRes.value.donnees
            .map((raw) => normalizeSubscription(raw, plansById))
            .find((sub) => sub && String(sub.id) === String(id));

          if (match) {
            setSubscription(match);
          }
        }
      } catch {
        // Garde les infos transmises via location.state si disponibles
      } finally {
        if (!cancelled) setLoadingSub(false);
      }
    }

    loadSubscriptionDetails();
    return () => {
      cancelled = true;
    };
  }, [id, initialSubFromState]);

  function maybeRotateIdempotencyKey() {
    if (shouldRotateKeyOnEdit) {
      setIdempotencyKey(generateIdempotencyKey());
      setShouldRotateKeyOnEdit(false);
    }
  }

  function handleCardNumberChange(event) {
    maybeRotateIdempotencyKey();
    setCardNumber(formatCardNumberInput(event.target.value));
    if (fieldErrors.cardNumber) {
      setFieldErrors((prev) => ({ ...prev, cardNumber: '' }));
    }
  }

  function handleExpiryChange(event) {
    maybeRotateIdempotencyKey();
    setExpiration(formatExpiryInput(event.target.value));
    if (fieldErrors.expiration) {
      setFieldErrors((prev) => ({ ...prev, expiration: '' }));
    }
  }

  function handleCvcChange(event) {
    maybeRotateIdempotencyKey();
    const digits = event.target.value.replace(/\D/g, '').slice(0, 3);
    setCvc(digits);
    if (fieldErrors.cvc) {
      setFieldErrors((prev) => ({ ...prev, cvc: '' }));
    }
  }

  function handleApplyTestCard(card) {
    setCardNumber(card.number);
    setExpiration(card.expiry);
    setCvc(card.cvc);
    setFieldErrors({});
    setPaymentFeedback(null);
    setIdempotencyKey(generateIdempotencyKey());
    setShouldRotateKeyOnEdit(false);
  }

  function validateForm() {
    const errors = {};
    const digits = stripCardDigits(cardNumber);

    if (!digits) {
      errors.cardNumber = 'Le numéro de carte est requis.';
    } else if (digits.length !== 16) {
      errors.cardNumber = 'Le numéro de carte doit comporter exactement 16 chiffres.';
    } else if (!isValidLuhn(digits)) {
      errors.cardNumber = 'Numéro de carte invalide (échec de la vérification Luhn).';
    }

    if (!expiration.trim()) {
      errors.expiration = 'La date d’expiration est requise (MM/AA).';
    } else if (!isFutureExpiry(expiration, new Date())) {
      errors.expiration = 'La date d’expiration doit être valide et future (MM/AA).';
    }

    if (!cvc.trim()) {
      errors.cvc = 'Le code CVC est requis.';
    } else if (!isValidCvc(cvc)) {
      errors.cvc = 'Le CVC doit comporter exactement 3 chiffres.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setPaymentFeedback(null);

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const result = await paySubscriptionRequest(
        id,
        {
          numeroCarte: cardNumber,
          expiration,
          cvc,
        },
        idempotencyKey
      );

      // Regle F3 : effacer immediatement les donnees de carte de la memoire locale
      const last4 =
        result.paiement?.quatreDerniersChiffres || stripCardDigits(cardNumber).slice(-4);
      setCardNumber('');
      setExpiration('');
      setCvc('');

      if (result.abonnement) {
        setSubscription(result.abonnement);
      }

      setCompletedPayment({
        ...result.paiement,
        quatreDerniersChiffres: last4,
      });
    } catch (error) {
      const parsed = extractApiError(error);

      if (parsed.status === 402) {
        const motif = parsed.data?.motif || parsed.message || 'Fonds insuffisants.';
        setShouldRotateKeyOnEdit(true);
        setPaymentFeedback({
          variant: 'error',
          title: 'Paiement refusé (402)',
          message: `${motif} Votre abonnement reste en attente de paiement : vous pouvez réessayer avec une autre carte.`,
        });
      } else if (parsed.status === 502) {
        setPaymentFeedback({
          variant: 'warning',
          title: 'Erreur technique lors du paiement (502)',
          message:
            parsed.data?.message ||
            'La passerelle simulée a renvoyé une erreur technique. Vous pouvez réessayer en toute sécurité : la même clé d’idempotence protège contre tout double prélèvement.',
        });
      } else if (parsed.status === 400) {
        setShouldRotateKeyOnEdit(true);
        setPaymentFeedback({
          variant: 'error',
          title: 'Données de paiement invalides (400)',
          message: parsed.message,
        });
      } else {
        setPaymentFeedback({
          variant: 'error',
          title: 'Impossible de finaliser le paiement',
          message: parsed.message,
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  const rawDigits = stripCardDigits(cardNumber);
  const luhnValid = rawDigits.length === 16 && isValidLuhn(rawDigits);
  const maskedPreview =
    rawDigits.length >= 4
      ? `•••• •••• •••• ${rawDigits.slice(-4)}`
      : '•••• •••• •••• ••••';

  const planName =
    subscription?.formuleNom || initialPlanFromState?.nom || `Abonnement #${id}`;
  const amountDue = subscription?.prixPaye ?? initialPlanFromState?.prix ?? null;
  const durationMonths = subscription?.dureeMois ?? initialPlanFromState?.dureeMois ?? null;

  const isAlreadySettled =
    !completedPayment &&
    subscription &&
    subscription.statut &&
    subscription.statut !== 'en_attente_paiement';

  const memberName = [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.email || 'Adhérent';

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-10 md:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/abonnements" className="ghost-pill">
          <ArrowLeft className="h-4 w-4" />
          Retour à mes abonnements
        </Link>
        <span className="inline-flex items-center gap-1.5 text-xs text-sky-200">
          <Lock className="h-3.5 w-3.5" />
          Paiement simulé sécurisé · Idempotency-Key actif
        </span>
      </div>

      {/* Etat : paiement confirme + recu */}
      {completedPayment ? (
        <section className="space-y-6">
          <AlertBanner variant="success" title="Paiement accepté !">
            Votre abonnement <strong>{planName}</strong> est désormais <strong>actif</strong>. Vous
            pouvez réserver vos séances dès maintenant.
          </AlertBanner>

          <div className="rounded-2xl bg-slate-100 p-6 text-slate-900 shadow-2xl sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-300 pb-5">
              <div>
                <p className="text-2xl font-black italic text-[#06275c]">
                  mʊv<span className="text-sky-500">+</span>
                </p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Reçu de paiement officiel
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Payé
                </span>
                {completedPayment.numeroRecu && (
                  <p className="mt-1.5 font-mono text-sm font-bold text-slate-900">
                    {completedPayment.numeroRecu}
                  </p>
                )}
              </div>
            </div>

            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Titulaire</dt>
                <dd className="font-semibold text-slate-900">{memberName}</dd>
                <dd className="text-xs text-slate-600">{user?.email}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Formule souscrite</dt>
                <dd className="font-semibold text-slate-900">{planName}</dd>
                {subscription?.dateFin && (
                  <dd className="text-xs text-slate-600">
                    Valable jusqu’au {formatFrenchDate(subscription.dateFin)}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-xs text-slate-500">Référence de transaction</dt>
                <dd className="font-mono text-xs font-semibold text-slate-800">
                  {completedPayment.referenceTransaction || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Carte utilisée</dt>
                <dd className="font-mono font-semibold text-slate-900">
                  •••• •••• •••• {completedPayment.quatreDerniersChiffres || '••••'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Date du paiement</dt>
                <dd className="font-medium text-slate-900">
                  {formatFrenchDateTime(completedPayment.payeLe || completedPayment.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Montant réglé</dt>
                <dd className="text-2xl font-black text-[#06275c]">
                  {formatDinar(completedPayment.montant ?? amountDue)}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-300 pt-5 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                <Printer className="h-4 w-4" />
                Imprimer le reçu
              </button>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/paiements"
                  className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700"
                >
                  <Receipt className="h-4 w-4" />
                  Tous mes reçus
                </Link>
                <Link to="/planning" className="pill">
                  Réserver une séance
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : isAlreadySettled ? (
        <section className="glass p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-300" />
          <h1 className="mt-3 text-2xl font-black text-white">
            Cet abonnement n’est plus en attente de paiement
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Statut actuel de <strong>{planName}</strong> :{' '}
            <code className="rounded bg-white/15 px-2 py-0.5 text-white">{subscription.statut}</code>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/abonnements" className="pill">
              Mes abonnements
            </Link>
            <Link to="/paiements" className="ghost-pill">
              Mes paiements et reçus
            </Link>
          </div>
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          {/* Formulaire de paiement carte */}
          <section className="glass p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
                  Paiement simulé · Abonnement #{id}
                </p>
                <h1 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">
                  {loadingSub ? 'Chargement…' : planName}
                </h1>
                {durationMonths && (
                  <p className="mt-1 text-sm text-blue-200">
                    Durée : {formatDuration(durationMonths)}
                  </p>
                )}
              </div>

              {amountDue !== null && (
                <div className="rounded-2xl bg-white/10 px-4 py-2.5 text-right ring-1 ring-white/20">
                  <span className="block text-[11px] uppercase tracking-wider text-blue-200">
                    Total à payer
                  </span>
                  <b className="text-2xl font-black text-white">{formatDinar(amountDue)}</b>
                </div>
              )}
            </div>

            {/* Apercu masque de carte */}
            <div className="mt-5 rounded-2xl bg-gradient-to-br from-sky-500/30 via-blue-700/40 to-[#04183d]/90 p-5 ring-1 ring-white/25">
              <div className="flex items-center justify-between">
                <span className="text-lg font-black italic text-white">
                  mʊv<span className="text-sky-300">+</span>
                </span>
                <CreditCard className="h-6 w-6 text-sky-200" />
              </div>
              <p className="mt-5 font-mono text-lg tracking-widest text-white sm:text-xl">
                {maskedPreview}
              </p>
              <div className="mt-4 flex items-center justify-between text-xs text-blue-100">
                <span className="truncate uppercase">{memberName}</span>
                <span className="font-mono">{expiration || 'MM/AA'}</span>
              </div>
            </div>

            {paymentFeedback && (
              <AlertBanner
                variant={paymentFeedback.variant}
                title={paymentFeedback.title}
                className="mt-5"
              >
                {paymentFeedback.message}
              </AlertBanner>
            )}

            <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="pay-card" className="text-sm font-medium text-blue-100">
                    Numéro de carte (16 chiffres)
                  </label>
                  {rawDigits.length === 16 && (
                    <span
                      className={`text-xs font-semibold ${
                        luhnValid ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {luhnValid ? '✓ Luhn valide' : '✗ Luhn invalide'}
                    </span>
                  )}
                </div>
                <input
                  id="pay-card"
                  name="numeroCarte"
                  type="text"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  required
                  value={cardNumber}
                  onChange={handleCardNumberChange}
                  placeholder="4242 4242 4242 4242"
                  className="field font-mono tracking-wider"
                />
                {fieldErrors.cardNumber && (
                  <p className="mt-1 text-xs font-medium text-rose-300">
                    {fieldErrors.cardNumber}
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pay-exp" className="mb-1.5 block text-sm font-medium text-blue-100">
                    Expiration (MM/AA)
                  </label>
                  <input
                    id="pay-exp"
                    name="expiration"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-exp"
                    required
                    maxLength={5}
                    value={expiration}
                    onChange={handleExpiryChange}
                    placeholder="12/29"
                    className="field font-mono"
                  />
                  {fieldErrors.expiration && (
                    <p className="mt-1 text-xs font-medium text-rose-300">
                      {fieldErrors.expiration}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="pay-cvc" className="mb-1.5 block text-sm font-medium text-blue-100">
                    Code CVC (3 chiffres)
                  </label>
                  <input
                    id="pay-cvc"
                    name="cvc"
                    type="text"
                    inputMode="numeric"
                    autoComplete="cc-csc"
                    required
                    maxLength={3}
                    value={cvc}
                    onChange={handleCvcChange}
                    placeholder="123"
                    className="field font-mono"
                  />
                  {fieldErrors.cvc && (
                    <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.cvc}</p>
                  )}
                </div>
              </div>

              {/* Cle d'idempotence active */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/5 px-3.5 py-2.5 text-xs text-blue-200 ring-1 ring-white/10">
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <KeyRound className="h-3.5 w-3.5 text-sky-300" />
                  Idempotency-Key : {idempotencyKey.slice(0, 18)}…
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIdempotencyKey(generateIdempotencyKey());
                    setShouldRotateKeyOnEdit(false);
                  }}
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-white"
                  title="Générer une nouvelle clé pour simuler une nouvelle tentative distincte"
                >
                  <RefreshCw className="h-3 w-3" />
                  Nouvelle clé
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="pill mt-2 w-full py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Traitement du paiement…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    {amountDue !== null
                      ? `Payer ${formatDinar(amountDue)} (simulation)`
                      : 'Confirmer le paiement (simulation)'}
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Panneau cartes de test officielles (regle F3) */}
          <aside className="space-y-4">
            <div className="glass p-6">
              <div className="flex items-center gap-2 text-sky-300">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Cartes de test (F3)
                </span>
              </div>
              <h2 className="mt-2 text-lg font-extrabold text-white">
                Scénarios de paiement simulé
              </h2>
              <p className="mt-1 text-xs text-blue-200">
                Aucun vrai prestataire n’est appelé. Cliquez sur une carte pour remplir le
                formulaire et tester chaque réponse HTTP.
              </p>

              <div className="mt-4 space-y-2.5">
                {TEST_CARDS.map((card) => (
                  <button
                    key={card.number}
                    type="button"
                    onClick={() => handleApplyTestCard(card)}
                    className="w-full rounded-xl bg-white/10 p-3.5 text-left ring-1 ring-white/15 transition hover:bg-white/20"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white">{card.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${card.badgeClass}`}
                      >
                        {card.badge}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-sky-200">{card.number}</p>
                    <p className="mt-1 text-xs text-blue-200">{card.detail}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="glass p-5 text-xs text-blue-200 space-y-1.5">
              <p className="font-semibold text-white">Confidentialité &amp; sécurité</p>
              <p>
                Le numéro de carte complet n’est jamais stocké ni renvoyé par l’API : seuls les{' '}
                <strong className="text-white">4 derniers chiffres</strong> et une référence de
                transaction unique sont conservés.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
