import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Dumbbell,
  MapPin,
  RefreshCw,
  Tag,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import { fetchDashboardStatsRequest } from '../../api/admin';
import { formatDinar } from '../../api/subscriptions';
import { AlertBanner } from '../../components/AlertBanner';

const ADMIN_SHORTCUTS = [
  { to: '/admin/seances', label: 'Séances', desc: 'Programmer & annuler', icon: Calendar },
  { to: '/admin/formules', label: 'Formules', desc: 'Offres & tarifs DA', icon: Tag },
  { to: '/admin/paiements', label: 'Paiements', desc: 'Suivi & remboursements', icon: CreditCard },
  { to: '/admin/disciplines', label: 'Disciplines', desc: 'Catalogue activités', icon: Dumbbell },
  { to: '/admin/salles', label: 'Salles', desc: 'Espaces & capacités', icon: MapPin },
  { to: '/admin/coachs', label: 'Coachs', desc: 'Comptes animateurs', icon: Users },
];

function getCurrentMonthValue(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function shiftMonthValue(monthValue, delta) {
  const [y, m] = monthValue.split('-').map(Number);
  if (!y || !m) return getCurrentMonthValue();
  const shifted = new Date(y, m - 1 + delta, 1);
  return getCurrentMonthValue(shifted);
}

function formatMonthTitle(monthValue) {
  const [y, m] = monthValue.split('-').map(Number);
  if (!y || !m) return monthValue;
  const dt = new Date(y, m - 1, 1);
  const label = dt.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function RateBarChart({ title, subtitle, icon, entries, emptyText }) {
  const Icon = icon;
  const sorted = useMemo(
    () => [...entries].sort((a, b) => b.taux - a.taux),
    [entries]
  );

  return (
    <section className="glass p-6">
      <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Icon className="h-5 w-5 text-sky-300" />
            {title}
          </h2>
          <p className="mt-1 text-xs text-blue-200">{subtitle}</p>
        </div>
        {sorted.length > 0 && (
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-sky-200">
            {sorted.length}
          </span>
        )}
      </div>

      {sorted.length === 0 ? (
        <p className="py-8 text-center text-sm text-blue-200">{emptyText}</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {sorted.map((entry) => {
            const barColor =
              entry.taux >= 80
                ? 'from-emerald-400 to-sky-400'
                : entry.taux >= 50
                  ? 'from-sky-400 to-blue-500'
                  : 'from-amber-400 to-orange-500';

            return (
              <li key={entry.label} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-bold text-white">{entry.label}</span>
                    {entry.count !== null && (
                      <span className="shrink-0 text-xs text-blue-200">
                        ({entry.count} séance{entry.count > 1 ? 's' : ''})
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-mono font-extrabold text-sky-200">
                    {entry.taux}%
                  </span>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-500`}
                    style={{ width: `${Math.max(entry.taux, entry.taux > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function AdminDashboardPage() {
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthValue());
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const loadDashboard = useCallback(async (monthValue = selectedMonth) => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await fetchDashboardStatsRequest(monthValue);
      setStats(data);
    } catch (error) {
      setLoadError(extractApiError(error).message);
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setLoadError('');
      try {
        const data = await fetchDashboardStatsRequest(selectedMonth);
        if (!cancelled) setStats(data);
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
  }, [selectedMonth]);

  const absenceBadge = useMemo(() => {
    const rate = stats?.tauxAbsence ?? 0;
    if (rate <= 15) {
      return {
        label: 'Maîtrisé',
        badgeClass: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40',
        barClass: 'bg-emerald-400',
      };
    }
    if (rate <= 30) {
      return {
        label: 'À surveiller',
        badgeClass: 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/40',
        barClass: 'bg-amber-400',
      };
    }
    return {
      label: 'Élevé',
      badgeClass: 'bg-rose-400/20 text-rose-200 ring-1 ring-rose-300/40',
      barClass: 'bg-rose-400',
    };
  }, [stats?.tauxAbsence]);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10 md:py-14">
      {/* En-tete & selecteur de mois */}
      <header className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Administration · Pilotage mʊv+
          </p>
          <h1 className="section-title mt-1">Tableau de bord</h1>
          <p className="sub mb-0">
            Indicateurs mensuels du club : chiffre d’affaires net, abonnements, remplissage et
            assiduité ({formatMonthTitle(selectedMonth)}).
          </p>
        </div>

        <div className="glass flex flex-wrap items-center gap-2 p-2.5">
          <button
            type="button"
            onClick={() => setSelectedMonth((prev) => shiftMonthValue(prev, -1))}
            aria-label="Mois précédent"
            className="ghost-pill px-2.5 py-2"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            aria-label="Choisir le mois"
            className="rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-900 focus:outline-2 focus:outline-sky-400"
          />

          <button
            type="button"
            onClick={() => setSelectedMonth((prev) => shiftMonthValue(prev, 1))}
            aria-label="Mois suivant"
            className="ghost-pill px-2.5 py-2"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setSelectedMonth(getCurrentMonthValue())}
            className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
          >
            Ce mois
          </button>

          <button
            type="button"
            onClick={() => loadDashboard(selectedMonth)}
            disabled={loading}
            className="ghost-pill px-3 py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les statistiques">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button
              type="button"
              onClick={() => loadDashboard(selectedMonth)}
              className="ghost-pill shrink-0"
            >
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Cartes KPI F8 */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="glass h-36 animate-pulse p-5" />
          ))}
        </div>
      ) : (
        stats && (
          <>
            <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {/* Chiffre d'affaires (carte contraste signature muv+) */}
              <article className="rounded-2xl bg-slate-100 p-5 text-slate-900 shadow-2xl">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <span>Chiffre d’affaires net</span>
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                </div>
                <b className="mt-2 block text-3xl font-black text-[#06275c]">
                  {formatDinar(stats.chiffreAffaires)}
                </b>
                <p className="mt-2 text-xs text-slate-600">
                  {stats.totalPaiements !== null && stats.totalRemboursements !== null
                    ? `${formatDinar(stats.totalPaiements)} encaissés − ${formatDinar(
                        stats.totalRemboursements
                      )} remboursés`
                    : 'Paiements réussis moins remboursements'}
                </p>
              </article>

              {/* Adherents actifs */}
              <article className="glass p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-blue-200">
                  <span>Adhérents actifs</span>
                  <UserCheck className="h-4 w-4 text-emerald-300" />
                </div>
                <b className="mt-2 block text-3xl font-black text-emerald-300">
                  {stats.adherentsActifs.toLocaleString('fr-FR')}
                </b>
                <p className="mt-2 text-xs text-blue-200">
                  Membres disposant d’un abonnement en cours
                </p>
              </article>

              {/* Nouveaux abonnements */}
              <article className="glass p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-blue-200">
                  <span>Nouveaux abonnements</span>
                  <UserPlus className="h-4 w-4 text-sky-300" />
                </div>
                <b className="mt-2 block text-3xl font-black text-sky-300">
                  {stats.nouveauxAbonnements.toLocaleString('fr-FR')}
                </b>
                <p className="mt-2 text-xs text-blue-200">
                  Souscriptions activées en {formatMonthTitle(selectedMonth)}
                </p>
              </article>

              {/* Expirant sous 30 jours */}
              <article className="glass p-5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-blue-200">
                  <span>Expirent sous 30 jours</span>
                  <AlertTriangle
                    className={`h-4 w-4 ${
                      stats.expirantDans30Jours > 0 ? 'text-amber-300' : 'text-blue-200'
                    }`}
                  />
                </div>
                <b
                  className={`mt-2 block text-3xl font-black ${
                    stats.expirantDans30Jours > 0 ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {stats.expirantDans30Jours.toLocaleString('fr-FR')}
                </b>
                <p className="mt-2 text-xs text-blue-200">
                  Abonnements à renouveler prochainement
                </p>
              </article>
            </section>

            {/* Taux d'absence */}
            <section className="glass p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
                    <Activity className="h-5 w-5 text-sky-300" />
                    Taux d’absence global
                  </h2>
                  <p className="mt-0.5 text-xs text-blue-200">
                    Proportion d’inscrits marqués absents sur les séances pointées du mois.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${absenceBadge.badgeClass}`}
                  >
                    {absenceBadge.label}
                  </span>
                  <b className="font-mono text-3xl font-black text-white">{stats.tauxAbsence}%</b>
                </div>
              </div>

              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full rounded-full ${absenceBadge.barClass} transition-all duration-500`}
                  style={{ width: `${Math.max(stats.tauxAbsence, stats.tauxAbsence > 0 ? 3 : 0)}%` }}
                />
              </div>
            </section>

            {/* Graphiques de remplissage (F8) */}
            <div className="grid gap-6 lg:grid-cols-2">
              <RateBarChart
                title="Remplissage par discipline"
                subtitle="Taux de remplissage moyen des séances par activité"
                icon={BarChart3}
                entries={stats.remplissageParDiscipline}
                emptyText="Aucune donnée de remplissage par discipline pour ce mois."
              />

              <RateBarChart
                title="Remplissage par créneau horaire"
                subtitle="Fréquentation moyenne selon les tranches horaires"
                icon={Clock}
                entries={stats.remplissageParCreneau}
                emptyText="Aucune donnée de remplissage par créneau horaire pour ce mois."
              />
            </div>
          </>
        )
      )}

      {/* Raccourcis d'administration */}
      <section className="space-y-3 pt-2">
        <h2 className="text-lg font-extrabold text-white">Accès rapide gestionnaire</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="glass group flex items-center justify-between gap-3 p-4 transition hover:bg-white/20"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-300/30">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <b className="block text-sm text-white">{item.label}</b>
                    <span className="text-xs text-blue-200">{item.desc}</span>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-blue-200 transition group-hover:translate-x-0.5 group-hover:text-white" />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
