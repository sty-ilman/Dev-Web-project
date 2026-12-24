import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError } from '../../api/client';
import {
  fetchMySubscriptionsRequest,
  formatDinar,
  formatFrenchDate,
  normalizeSubscription,
} from '../../api/subscriptions';
import {
  fetchMyPaymentsRequest,
  formatFrenchDateTime,
  normalizePayment,
  PAYMENT_STATUS_META,
} from '../../api/payments';
import { AlertBanner } from '../../components/AlertBanner';

const STATUS_FILTERS = [
  { key: 'all', label: 'Tous' },
  { key: 'reussi', label: 'Réussis' },
  { key: 'rembourse', label: 'Remboursés' },
  { key: 'refuse', label: 'Refusés' },
  { key: 'erreur', label: 'Erreurs' },
];

function PaymentStatusBadge({ statut }) {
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

function ReceiptModal({ payment, user, onClose }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const memberName = [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.email || 'Adhérent';
  const isRefunded = payment.statut === 'rembourse';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#031333]/80 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-slate-100 p-6 text-slate-900 shadow-2xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-300 pb-4">
          <div>
            <p className="text-2xl font-black italic text-[#06275c]">
              mʊv<span className="text-sky-500">+</span>
            </p>
            <h2 id="receipt-modal-title" className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Reçu de paiement
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le reçu"
            className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 print:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-base font-extrabold text-slate-900">
            {payment.numeroRecu || 'Sans numéro de reçu'}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              isRefunded
                ? 'bg-sky-100 text-sky-800'
                : 'bg-emerald-100 text-emerald-800'
            }`}
          >
            {isRefunded ? 'Remboursé' : 'Payé'}
          </span>
        </div>

        <dl className="mt-5 grid gap-3.5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Adhérent</dt>
            <dd className="font-semibold text-slate-900">{memberName}</dd>
            <dd className="text-xs text-slate-600">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Abonnement</dt>
            <dd className="font-semibold text-slate-900">{payment.formuleNom}</dd>
            {payment.dateDebut && payment.dateFin && (
              <dd className="text-xs text-slate-600">
                Du {formatFrenchDate(payment.dateDebut)} au {formatFrenchDate(payment.dateFin)}
              </dd>
            )}
          </div>
          <div>
            <dt className="text-xs text-slate-500">Référence transaction</dt>
            <dd className="font-mono text-xs font-semibold text-slate-800">
              {payment.referenceTransaction || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Carte bancaire</dt>
            <dd className="font-mono font-semibold text-slate-900">
              •••• •••• •••• {payment.quatreDerniersChiffres || '••••'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Payé le</dt>
            <dd className="font-medium text-slate-900">
              {formatFrenchDateTime(payment.payeLe || payment.createdAt)}
            </dd>
          </div>
          {payment.rembourseLe && (
            <div>
              <dt className="text-xs text-slate-500">Remboursé le</dt>
              <dd className="font-medium text-sky-700">
                {formatFrenchDateTime(payment.rembourseLe)}
              </dd>
            </div>
          )}
        </dl>

        <div className="mt-5 flex items-center justify-between rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <span className="text-sm font-medium text-slate-600">Montant total</span>
          <span className="text-2xl font-black text-[#06275c]">
            {formatDinar(payment.montant)}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Imprimer / PDF
          </button>
          <button type="button" onClick={onClose} className="pill">
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

export function PaiementsPage() {
  const { user } = useAuth();

  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setLoadError('');

    try {
      const [paymentsRes, subsRes] = await Promise.allSettled([
        fetchMyPaymentsRequest(),
        fetchMySubscriptionsRequest(),
      ]);

      if (paymentsRes.status === 'rejected') {
        throw paymentsRes.reason;
      }

      const subsList =
        subsRes.status === 'fulfilled'
          ? subsRes.value.donnees.map((raw) => normalizeSubscription(raw)).filter(Boolean)
          : [];
      const subsById = new Map(subsList.map((s) => [s.id, s]));

      const normalized = paymentsRes.value.donnees
        .map((raw) => normalizePayment(raw, subsById))
        .filter(Boolean)
        .sort((a, b) => {
          const da = new Date(a.payeLe || a.createdAt || 0).getTime();
          const db = new Date(b.payeLe || b.createdAt || 0).getTime();
          return db - da;
        });

      setPayments(normalized);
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
        const [paymentsRes, subsRes] = await Promise.allSettled([
          fetchMyPaymentsRequest(),
          fetchMySubscriptionsRequest(),
        ]);

        if (cancelled) return;
        if (paymentsRes.status === 'rejected') {
          throw paymentsRes.reason;
        }

        const subsList =
          subsRes.status === 'fulfilled'
            ? subsRes.value.donnees.map((raw) => normalizeSubscription(raw)).filter(Boolean)
            : [];
        const subsById = new Map(subsList.map((s) => [s.id, s]));

        const normalized = paymentsRes.value.donnees
          .map((raw) => normalizePayment(raw, subsById))
          .filter(Boolean)
          .sort((a, b) => {
            const da = new Date(a.payeLe || a.createdAt || 0).getTime();
            const db = new Date(b.payeLe || b.createdAt || 0).getTime();
            return db - da;
          });

        setPayments(normalized);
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

  const stats = useMemo(() => {
    const succeeded = payments.filter((p) => p.statut === 'reussi');
    const refunded = payments.filter((p) => p.statut === 'rembourse');
    const withReceipt = payments.filter((p) => Boolean(p.numeroRecu));
    const totalPaid = succeeded.reduce((sum, p) => sum + (p.montant || 0), 0);

    return {
      totalPaid,
      succeededCount: succeeded.length,
      receiptsCount: withReceipt.length,
      refundedCount: refunded.length,
    };
  }, [payments]);

  const countByStatus = useMemo(() => {
    const counts = { all: payments.length };
    payments.forEach((p) => {
      counts[p.statut] = (counts[p.statut] || 0) + 1;
    });
    return counts;
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const q = query.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.statut !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        p.numeroRecu,
        p.referenceTransaction,
        p.formuleNom,
        p.quatreDerniersChiffres,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [payments, statusFilter, query]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Espace adhérent
          </p>
          <h1 className="section-title mt-1">Mes paiements &amp; reçus</h1>
          <p className="sub mb-0">
            Consultez l’historique de vos transactions et téléchargez vos reçus numérotés.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/abonnements" className="ghost-pill">
            Mes abonnements
          </Link>
          <button
            type="button"
            onClick={loadPayments}
            disabled={loading}
            className="ghost-pill"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger vos paiements">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadPayments} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Indicateurs cles */}
      {!loading && payments.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Total réglé (actifs)</span>
            <b className="mt-1 block text-2xl font-black text-white">
              {formatDinar(stats.totalPaid)}
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Paiements réussis</span>
            <b className="mt-1 block text-2xl font-black text-emerald-300">
              {stats.succeededCount}
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Reçus disponibles</span>
            <b className="mt-1 block text-2xl font-black text-sky-300">{stats.receiptsCount}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Remboursements</span>
            <b className="mt-1 block text-2xl font-black text-blue-100">{stats.refundedCount}</b>
          </div>
        </section>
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
              placeholder="Reçu (REC-…), référence, carte…"
              className="field py-2 pl-9 text-sm"
            />
          </div>
        </section>
      )}

      {/* Liste des paiements */}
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
            Vos paiements d’abonnements et vos reçus numérotés apparaîtront ici.
          </p>
          <Link to="/formules" className="pill mt-5">
            Découvrir les formules
          </Link>
        </section>
      ) : filteredPayments.length === 0 && !loadError ? (
        <div className="glass p-8 text-center text-sm text-blue-200">
          Aucun paiement ne correspond à vos critères de recherche.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPayments.map((payment) => (
            <article
              key={payment.id}
              className="glass flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-bold text-white">{payment.formuleNom}</h2>
                  <PaymentStatusBadge statut={payment.statut} />
                  {payment.numeroRecu && (
                    <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs text-sky-200">
                      {payment.numeroRecu}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-200">
                  <span>
                    {formatFrenchDateTime(payment.payeLe || payment.createdAt)}
                  </span>
                  {payment.quatreDerniersChiffres && (
                    <span className="inline-flex items-center gap-1 font-mono text-blue-100">
                      <CreditCard className="h-3.5 w-3.5 text-sky-300" />
                      •••• {payment.quatreDerniersChiffres}
                    </span>
                  )}
                  {payment.referenceTransaction && (
                    <span className="font-mono">Réf. {payment.referenceTransaction}</span>
                  )}
                </div>

                {payment.rembourseLe && (
                  <p className="text-xs text-sky-200">
                    Remboursé le {formatFrenchDateTime(payment.rembourseLe)}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xl font-black text-white">
                  {formatDinar(payment.montant)}
                </span>

                {payment.numeroRecu && (
                  <button
                    type="button"
                    onClick={() => setSelectedReceipt(payment)}
                    className="pill"
                  >
                    <Receipt className="h-4 w-4" />
                    Voir le reçu
                  </button>
                )}

                {(payment.statut === 'refuse' || payment.statut === 'erreur') &&
                  payment.abonnementId != null && (
                    <Link
                      to={`/abonnements/${payment.abonnementId}/paiement`}
                      className="ghost-pill"
                    >
                      Réessayer
                    </Link>
                  )}
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedReceipt && (
        <ReceiptModal
          payment={selectedReceipt}
          user={user}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
}
