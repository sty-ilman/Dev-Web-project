import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CreditCard,
  Loader2,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  User,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import { fetchAllPaymentsAdminRequest, refundPaymentRequest } from '../../api/admin';
import { formatDinar } from '../../api/subscriptions';
import { formatFrenchDateTime, PAYMENT_STATUS_META } from '../../api/payments';
import { AlertBanner } from '../../components/AlertBanner';

const STATUS_FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'reussi', label: 'Réussis' },
  { key: 'rembourse', label: 'Remboursés' },
  { key: 'refuse', label: 'Refusés' },
  { key: 'erreur', label: 'Erreurs' },
];

function StatusPill({ statut }) {
  const meta = PAYMENT_STATUS_META[statut] || {
    label: statut || 'Inconnu',
    badgeClass: 'bg-white/15 text-white',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}>
      {meta.label}
    </span>
  );
}

export function AdminPaiementsPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [confirmRefundId, setConfirmRefundId] = useState(null);
  const [refundingId, setRefundingId] = useState(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await fetchAllPaymentsAdminRequest();
      const sorted = [...result.donnees].sort((a, b) => {
        const da = new Date(a.payeLe || a.createdAt || 0).getTime();
        const db = new Date(b.payeLe || b.createdAt || 0).getTime();
        return db - da;
      });
      setPayments(sorted);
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
        const result = await fetchAllPaymentsAdminRequest();
        if (cancelled) return;
        const sorted = [...result.donnees].sort((a, b) => {
          const da = new Date(a.payeLe || a.createdAt || 0).getTime();
          const db = new Date(b.payeLe || b.createdAt || 0).getTime();
          return db - da;
        });
        setPayments(sorted);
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
  }, []);

  const stats = useMemo(() => {
    const succeeded = payments.filter((p) => p.statut === 'reussi');
    const refunded = payments.filter((p) => p.statut === 'rembourse');
    const failed = payments.filter((p) => p.statut === 'refuse' || p.statut === 'erreur');

    const totalRevenue = succeeded.reduce((sum, p) => sum + (p.montant || 0), 0);
    const totalRefunded = refunded.reduce((sum, p) => sum + (p.montant || 0), 0);

    return {
      totalRevenue,
      totalRefunded,
      succeededCount: succeeded.length,
      failedCount: failed.length,
    };
  }, [payments]);

  const countByStatus = useMemo(() => {
    const counts = { all: payments.length };
    payments.forEach((p) => {
      counts[p.statut] = (counts[p.statut] || 0) + 1;
    });
    return counts;
  }, [payments]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.statut !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        p.adherentFullName,
        p.adherentEmail,
        p.formuleNom,
        p.numeroRecu,
        p.referenceTransaction,
        p.quatreDerniersChiffres,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [payments, statusFilter, query]);

  async function handleRefund(payment) {
    setFeedback(null);
    setRefundingId(payment.id);
    try {
      const res = await refundPaymentRequest(payment.id);
      setConfirmRefundId(null);
      setFeedback({
        variant: 'info',
        title: 'Paiement remboursé',
        message:
          res?.message ||
          `Le paiement de ${formatDinar(payment.montant)} (${payment.adherentFullName}) a été remboursé. L’abonnement associé a été annulé et l’adhérent notifié.`,
      });
      await loadPayments();
    } catch (error) {
      const parsed = extractApiError(error);
      setConfirmRefundId(null);
      if (parsed.status === 409) {
        setFeedback({
          variant: 'warning',
          title: 'Déjà remboursé (409)',
          message:
            parsed.data?.message || 'Ce paiement a déjà fait l’objet d’un remboursement.',
        });
      } else {
        setFeedback({
          variant: 'error',
          title: 'Remboursement impossible',
          message: parsed.message,
        });
      }
    } finally {
      setRefundingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Administration · Finances
          </p>
          <h1 className="section-title mt-1">Paiements &amp; remboursements</h1>
          <p className="sub mb-0">
            Suivez l’ensemble des transactions du club et effectuez un remboursement si nécessaire
            (annule automatiquement l’abonnement associé).
          </p>
        </div>

        <button
          type="button"
          onClick={loadPayments}
          disabled={loading}
          className="ghost-pill self-start md:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </header>

      {/* Statistiques */}
      {!loading && payments.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Encaissé net (réussis)</span>
            <b className="mt-1 block text-2xl font-black text-emerald-300">
              {formatDinar(stats.totalRevenue)}
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Total remboursé</span>
            <b className="mt-1 block text-2xl font-black text-sky-300">
              {formatDinar(stats.totalRefunded)}
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Transactions réussies</span>
            <b className="mt-1 block text-2xl font-black text-white">{stats.succeededCount}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Refusés / Erreurs</span>
            <b className="mt-1 block text-2xl font-black text-rose-300">{stats.failedCount}</b>
          </div>
        </section>
      )}

      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          {feedback.message}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les paiements">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadPayments} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Filtres & recherche */}
      {!loading && payments.length > 0 && (
        <section className="glass flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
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

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Adhérent, reçu, référence, carte…"
              className="field py-2 pl-9 text-sm"
            />
          </div>
        </section>
      )}

      {/* Liste */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="glass h-24 animate-pulse p-5" />
          ))}
        </div>
      ) : payments.length === 0 && !loadError ? (
        <section className="glass p-10 text-center">
          <Receipt className="mx-auto h-10 w-10 text-sky-300" />
          <h2 className="mt-3 text-xl font-extrabold text-white">Aucun paiement enregistré</h2>
          <p className="mt-1 text-sm text-blue-200">
            Les paiements d’abonnements des adhérents apparaîtront ici en temps réel.
          </p>
        </section>
      ) : filtered.length === 0 && !loadError ? (
        <div className="glass p-8 text-center text-sm text-blue-200">
          Aucun paiement ne correspond à vos filtres.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((payment) => {
            const canRefund = payment.statut === 'reussi';
            const isConfirming = confirmRefundId === payment.id;
            const isRefunding = refundingId === payment.id;

            return (
              <article
                key={payment.id}
                className="glass flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-extrabold text-white">{payment.formuleNom}</h2>
                    <StatusPill statut={payment.statut} />
                    {payment.numeroRecu && (
                      <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-sky-200">
                        {payment.numeroRecu}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-100">
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5 text-sky-300" />
                      <strong className="text-white">{payment.adherentFullName}</strong>
                      {payment.adherentEmail && (
                        <span className="text-blue-200">({payment.adherentEmail})</span>
                      )}
                    </span>
                    {payment.quatreDerniersChiffres && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <CreditCard className="h-3.5 w-3.5 text-sky-300" />
                        •••• {payment.quatreDerniersChiffres}
                      </span>
                    )}
                    {payment.referenceTransaction && (
                      <span className="font-mono text-blue-200">
                        Réf. {payment.referenceTransaction}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-blue-200">
                    {formatFrenchDateTime(payment.payeLe || payment.createdAt)}
                    {payment.rembourseLe && (
                      <span className="ml-2 text-sky-200">
                        · Remboursé le {formatFrenchDateTime(payment.rembourseLe)}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xl font-black text-white">
                    {formatDinar(payment.montant)}
                  </span>

                  {canRefund &&
                    (isConfirming ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1 text-rose-100">
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-300" />
                          Annule l’abonnement ?
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRefund(payment)}
                          disabled={isRefunding}
                          className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                        >
                          {isRefunding ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RotateCcw className="h-3.5 w-3.5" />
                          )}
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRefundId(null)}
                          disabled={isRefunding}
                          className="ghost-pill px-2.5 py-1 text-xs"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRefundId(payment.id)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-4 py-1.5 text-xs font-semibold text-rose-100 ring-1 ring-rose-400/35 transition hover:bg-rose-500/30"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Rembourser
                      </button>
                    ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
