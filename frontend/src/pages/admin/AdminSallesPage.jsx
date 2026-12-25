import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createRoomRequest,
  deleteRoomRequest,
  fetchAdminRoomsRequest,
  updateRoomRequest,
} from '../../api/admin';
import { AlertBanner } from '../../components/AlertBanner';

export function AdminSallesPage() {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [newName, setNewName] = useState('');
  const [newCapacity, setNewCapacity] = useState('20');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCapacity, setEditCapacity] = useState('');
  const [savingId, setSavingId] = useState(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [query, setQuery] = useState('');

  const loadRooms = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await fetchAdminRoomsRequest();
      const sorted = [...result.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      setRooms(sorted);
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
        const result = await fetchAdminRoomsRequest();
        if (cancelled) return;
        const sorted = [...result.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
        setRooms(sorted);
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
    const totalCapacity = rooms.reduce((sum, r) => sum + (r.capacite || 0), 0);
    const avgCapacity = rooms.length > 0 ? Math.round(totalCapacity / rooms.length) : 0;
    return { count: rooms.length, totalCapacity, avgCapacity };
  }, [rooms]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) => r.nom.toLowerCase().includes(q) || String(r.capacite).includes(q)
    );
  }, [rooms, query]);

  async function handleCreate(event) {
    event.preventDefault();
    const trimmed = newName.trim();
    const cap = Number(newCapacity);
    if (!trimmed || !Number.isInteger(cap) || cap <= 0) {
      setFeedback({
        variant: 'error',
        title: 'Données invalides',
        message: 'Le nom de la salle est requis et la capacité doit être un entier positif.',
      });
      return;
    }

    setFeedback(null);
    setCreating(true);
    try {
      await createRoomRequest({ nom: trimmed, capacite: cap });
      setNewName('');
      setNewCapacity('20');
      setFeedback({
        variant: 'success',
        title: 'Salle ajoutée',
        message: `« ${trimmed} » (${cap} places) a été créée.`,
      });
      await loadRooms();
    } catch (error) {
      const parsed = extractApiError(error);
      setFeedback({
        variant: 'error',
        title: parsed.status === 409 ? 'Nom de salle déjà existant (409)' : 'Création impossible',
        message: parsed.message,
      });
    } finally {
      setCreating(false);
    }
  }

  function startEdit(room) {
    setConfirmDeleteId(null);
    setEditingId(room.id);
    setEditName(room.nom);
    setEditCapacity(String(room.capacite));
    setFeedback(null);
  }

  async function handleUpdate(event, id) {
    event.preventDefault();
    const trimmed = editName.trim();
    const cap = Number(editCapacity);
    if (!trimmed || !Number.isInteger(cap) || cap <= 0) {
      setFeedback({
        variant: 'error',
        title: 'Données invalides',
        message: 'Saisissez un nom valide et une capacité entière supérieure à 0.',
      });
      return;
    }

    setFeedback(null);
    setSavingId(id);
    try {
      await updateRoomRequest(id, { nom: trimmed, capacite: cap });
      setEditingId(null);
      setFeedback({
        variant: 'success',
        title: 'Salle mise à jour',
        message: `« ${trimmed} » (${cap} places) a été enregistrée.`,
      });
      await loadRooms();
    } catch (error) {
      const parsed = extractApiError(error);
      setFeedback({
        variant: 'error',
        title: parsed.status === 409 ? 'Conflit détecté (409)' : 'Modification impossible',
        message: parsed.message,
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(room) {
    setFeedback(null);
    setDeletingId(room.id);
    try {
      await deleteRoomRequest(room.id);
      setConfirmDeleteId(null);
      setFeedback({
        variant: 'info',
        title: 'Salle supprimée',
        message: `« ${room.nom} » a été supprimée.`,
      });
      await loadRooms();
    } catch (error) {
      const parsed = extractApiError(error);
      setConfirmDeleteId(null);
      if (parsed.status === 409) {
        setFeedback({
          variant: 'warning',
          title: 'Suppression refusée (409)',
          message:
            parsed.data?.message ||
            `Impossible de supprimer « ${room.nom} » car elle est encore utilisée par des séances.`,
        });
      } else {
        setFeedback({
          variant: 'error',
          title: 'Suppression impossible',
          message: parsed.message,
        });
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Administration · Ressources
          </p>
          <h1 className="section-title mt-1">Salles</h1>
          <p className="sub mb-0">
            Configurez les espaces du club et leur capacité maximale (chaque séance ne peut pas
            dépasser la capacité de sa salle).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/disciplines" className="ghost-pill text-xs">
            Disciplines
          </Link>
          <Link to="/admin/coachs" className="ghost-pill text-xs">
            Coachs
          </Link>
          <button
            type="button"
            onClick={loadRooms}
            disabled={loading}
            className="ghost-pill text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Statistiques capacite */}
      {!loading && rooms.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Nombre de salles</span>
            <b className="mt-1 block text-2xl font-black text-white">{stats.count}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Capacité cumulée</span>
            <b className="mt-1 block text-2xl font-black text-sky-300">
              {stats.totalCapacity} places
            </b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Capacité moyenne</span>
            <b className="mt-1 block text-2xl font-black text-emerald-300">
              {stats.avgCapacity} places / salle
            </b>
          </div>
        </section>
      )}

      {/* Formulaire d'ajout */}
      <section className="glass p-5 sm:p-6">
        <h2 className="text-base font-extrabold text-white">Ajouter une salle</h2>
        <form onSubmit={handleCreate} className="mt-3 grid gap-3 sm:grid-cols-[1fr_160px_auto]">
          <input
            type="text"
            required
            maxLength={100}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nom de la salle (ex. Plateau Musculation, Studio Yoga…)"
            className="field"
          />
          <input
            type="number"
            required
            min={1}
            max={500}
            value={newCapacity}
            onChange={(e) => setNewCapacity(e.target.value)}
            placeholder="Capacité"
            aria-label="Capacité maximale"
            className="field"
          />
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="pill px-6 py-3 disabled:opacity-50"
          >
            {creating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Ajouter
          </button>
        </form>
      </section>

      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          {feedback.message}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les salles">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadRooms} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Liste */}
      <section className="glass p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-white/15 pb-4 sm:flex-row sm:items-center">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <MapPin className="h-5 w-5 text-sky-300" />
            Espaces configurés ({rooms.length})
          </h2>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer par nom ou capacité…"
              className="field py-2 pl-9 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2.5">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-14 animate-pulse rounded-xl bg-white/10" />
            ))}
          </div>
        ) : filtered.length === 0 && !loadError ? (
          <p className="py-10 text-center text-sm text-blue-200">
            {rooms.length === 0
              ? 'Aucune salle configurée pour le moment.'
              : 'Aucune salle ne correspond à votre filtre.'}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {filtered.map((room) => {
              const isEditing = editingId === room.id;
              const isConfirmingDelete = confirmDeleteId === room.id;
              const isSaving = savingId === room.id;
              const isDeleting = deletingId === room.id;

              return (
                <li
                  key={room.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleUpdate(e, room.id)}
                      className="flex flex-1 flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="field max-w-xs py-2 text-sm"
                        autoFocus
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        max={500}
                        value={editCapacity}
                        onChange={(e) => setEditCapacity(e.target.value)}
                        className="field w-28 py-2 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="pill px-4 py-2 text-xs disabled:opacity-50"
                      >
                        {isSaving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Enregistrer
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        disabled={isSaving}
                        className="ghost-pill px-3.5 py-2 text-xs"
                      >
                        <X className="h-3.5 w-3.5" />
                        Annuler
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-xs font-bold text-sky-200 ring-1 ring-sky-300/30">
                          #{room.id}
                        </span>
                        <span className="text-base font-bold text-white">{room.nom}</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-0.5 text-xs font-semibold text-sky-200 ring-1 ring-white/15">
                          <Users className="h-3.5 w-3.5" />
                          {room.capacite} place{room.capacite > 1 ? 's' : ''}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isConfirmingDelete ? (
                          <>
                            <span className="text-xs text-rose-200">Supprimer ?</span>
                            <button
                              type="button"
                              onClick={() => handleDelete(room)}
                              disabled={isDeleting}
                              className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                            >
                              {isDeleting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isDeleting}
                              className="ghost-pill px-3 py-1.5 text-xs"
                            >
                              Annuler
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(room)}
                              className="ghost-pill px-3.5 py-1.5 text-xs"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(room.id);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3.5 py-1.5 text-xs font-semibold text-rose-200 ring-1 ring-rose-400/35 transition hover:bg-rose-500/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Supprimer
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
