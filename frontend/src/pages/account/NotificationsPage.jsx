import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CalendarX,
  Check,
  CheckCheck,
  Clock,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError } from '../../api/client';
import {
  fetchNotificationsRequest,
  markNotificationReadRequest,
  NOTIFICATION_TYPE_META,
} from '../../api/notifications';
import { formatFrenchDateTime } from '../../api/payments';
import { AlertBanner } from '../../components/AlertBanner';

const READ_TABS = [
  { key: 'all', label: 'Toutes' },
  { key: 'unread', label: 'Non lues' },
  { key: 'read', label: 'Lues' },
];

const TYPE_ICONS = {
  promotion_attente: Sparkles,
  seance_annulee: CalendarX,
  abonnement_expire_bientot: Clock,
  paiement_rembourse: RotateCcw,
};

export function NotificationsPage() {
  const { setUnreadNotifications } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  const [readTab, setReadTab] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [markingId, setMarkingId] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const syncUnreadCounter = useCallback(
    (list) => {
      const unread = list.filter((n) => !n.lue).length;
      setUnreadNotifications(unread);
    },
    [setUnreadNotifications]
  );

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    setActionError('');
    try {
      const result = await fetchNotificationsRequest();
      const sorted = [...result.donnees].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
      setNotifications(sorted);
      syncUnreadCounter(sorted);
    } catch (error) {
      setLoadError(extractApiError(error).message);
    } finally {
      setLoading(false);
    }
  }, [syncUnreadCounter]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setLoadError('');
      try {
        const result = await fetchNotificationsRequest();
        if (cancelled) return;
        const sorted = [...result.donnees].sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
        setNotifications(sorted);
        syncUnreadCounter(sorted);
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
  }, [syncUnreadCounter]);

  const counts = useMemo(() => {
    const unread = notifications.filter((n) => !n.lue).length;
    return {
      all: notifications.length,
      unread,
      read: notifications.length - unread,
    };
  }, [notifications]);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (readTab === 'unread' && n.lue) return false;
      if (readTab === 'read' && !n.lue) return false;
      if (typeFilter !== 'all' && n.type !== typeFilter) return false;
      return true;
    });
  }, [notifications, readTab, typeFilter]);

  async function handleMarkRead(notification) {
    if (notification.lue) return;
    setActionError('');
    setMarkingId(notification.id);

    try {
      await markNotificationReadRequest(notification.id);
      setNotifications((prev) => {
        const next = prev.map((item) =>
          item.id === notification.id ? { ...item, lue: true } : item
        );
        syncUnreadCounter(next);
        return next;
      });
    } catch (error) {
      setActionError(extractApiError(error).message);
    } finally {
      setMarkingId(null);
    }
  }

  async function handleMarkAllRead() {
    const unreadItems = notifications.filter((n) => !n.lue);
    if (unreadItems.length === 0) return;

    setActionError('');
    setMarkingAll(true);
    try {
      const results = await Promise.allSettled(
        unreadItems.map((item) => markNotificationReadRequest(item.id))
      );

      const succeededIds = new Set();
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          succeededIds.add(unreadItems[idx].id);
        }
      });

      setNotifications((prev) => {
        const next = prev.map((item) =>
          succeededIds.has(item.id) ? { ...item, lue: true } : item
        );
        syncUnreadCounter(next);
        return next;
      });

      if (succeededIds.size < unreadItems.length) {
        setActionError('Certaines notifications n’ont pas pu être marquées comme lues.');
      }
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-7 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Mon compte mʊv+
          </p>
          <h1 className="section-title mt-1 flex items-center gap-3">
            Notifications
            {counts.unread > 0 && (
              <span className="rounded-full bg-rose-500 px-3 py-1 text-sm font-bold text-white">
                {counts.unread} non lue{counts.unread > 1 ? 's' : ''}
              </span>
            )}
          </h1>
          <p className="sub mb-0">
            Promotions depuis la liste d’attente, séances annulées, rappels d’expiration et
            remboursements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {counts.unread > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={markingAll}
              className="pill text-xs disabled:opacity-50"
            >
              {markingAll ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCheck className="h-4 w-4" />
              )}
              Tout marquer comme lu
            </button>
          )}
          <button
            type="button"
            onClick={loadNotifications}
            disabled={loading}
            className="ghost-pill text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {actionError && (
        <AlertBanner variant="error" title="Erreur">
          {actionError}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger vos notifications">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadNotifications} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Filtres */}
      {!loading && notifications.length > 0 && (
        <section className="glass flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            {READ_TABS.map((tab) => {
              const active = readTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setReadTab(tab.key)}
                  className={
                    active ? 'pill px-3.5 py-1.5 text-xs' : 'ghost-pill px-3.5 py-1.5 text-xs'
                  }
                >
                  {tab.label} ({counts[tab.key] || 0})
                </button>
              );
            })}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filtrer par type"
            className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/25 focus:outline-2 focus:outline-sky-400"
          >
            <option value="all" className="text-slate-900">
              Tous les types
            </option>
            {Object.entries(NOTIFICATION_TYPE_META).map(([key, meta]) => (
              <option key={key} value={key} className="text-slate-900">
                {meta.label}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* Liste */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((item) => (
            <div key={item} className="glass h-24 animate-pulse p-5" />
          ))}
        </div>
      ) : notifications.length === 0 && !loadError ? (
        <section className="glass p-10 text-center">
          <Bell className="mx-auto h-10 w-10 text-sky-300" />
          <h2 className="mt-3 text-xl font-extrabold text-white">Aucune notification</h2>
          <p className="mt-1 text-sm text-blue-200">
            Vous êtes à jour ! Les alertes importantes du club apparaîtront ici automatiquement.
          </p>
        </section>
      ) : filtered.length === 0 && !loadError ? (
        <div className="glass p-8 text-center text-sm text-blue-200">
          Aucune notification ne correspond à vos filtres.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const meta = NOTIFICATION_TYPE_META[item.type] || {
              label: 'Information',
              badgeClass: 'bg-white/15 text-blue-100',
              ctaLabel: null,
              ctaTo: null,
            };
            const Icon = TYPE_ICONS[item.type] || Info;
            const isMarking = markingId === item.id;

            return (
              <article
                key={item.id}
                className={`glass flex flex-col justify-between gap-4 p-5 transition sm:flex-row sm:items-center ${
                  item.lue
                    ? 'opacity-75'
                    : 'border-l-4 border-sky-400 bg-white/15 ring-1 ring-sky-300/35'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      item.lue ? 'bg-white/10 text-blue-200' : 'bg-sky-500/25 text-sky-200'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {!item.lue && (
                        <span className="h-2 w-2 rounded-full bg-sky-300" aria-label="Non lue" />
                      )}
                      {item.createdAt && (
                        <span className="text-xs text-blue-200">
                          {formatFrenchDateTime(item.createdAt)}
                        </span>
                      )}
                    </div>

                    <p className={`text-sm ${item.lue ? 'text-blue-100' : 'font-semibold text-white'}`}>
                      {item.message}
                    </p>

                    {meta.ctaTo && meta.ctaLabel && (
                      <Link
                        to={meta.ctaTo}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-white"
                      >
                        {meta.ctaLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>

                <div className="shrink-0 self-end sm:self-center">
                  {item.lue ? (
                    <span className="inline-flex items-center gap-1 text-xs text-blue-200/80">
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      Lue
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(item)}
                      disabled={isMarking || markingAll}
                      className="ghost-pill px-3.5 py-1.5 text-xs disabled:opacity-50"
                    >
                      {isMarking ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5 text-sky-300" />
                      )}
                      Marquer comme lue
                    </button>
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
