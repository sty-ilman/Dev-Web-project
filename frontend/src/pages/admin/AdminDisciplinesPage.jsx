import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Dumbbell,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createDisciplineRequest,
  deleteDisciplineRequest,
  fetchAdminDisciplinesRequest,
  updateDisciplineRequest,
} from '../../api/admin';
import { AlertBanner } from '../../components/AlertBanner';

export function AdminDisciplinesPage() {
  const [disciplines, setDisciplines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [savingId, setSavingId] = useState(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [query, setQuery] = useState('');

  const loadDisciplines = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await fetchAdminDisciplinesRequest();
      const sorted = [...result.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      setDisciplines(sorted);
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
        const result = await fetchAdminDisciplinesRequest();
        if (cancelled) return;
        const sorted = [...result.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
        setDisciplines(sorted);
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return disciplines;
    return disciplines.filter((d) => d.nom.toLowerCase().includes(q));
  }, [disciplines, query]);

  async function handleCreate(event) {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;

    setFeedback(null);
    setCreating(true);
    try {
      await createDisciplineRequest({ nom: trimmed });
      setNewName('');
      setFeedback({
        variant: 'success',
        title: 'Discipline ajoutée',
        message: `La discipline « ${trimmed} » a été créée.`,
      });
      await loadDisciplines();
    } catch (error) {
      const parsed = extractApiError(error);
      setFeedback({
        variant: 'error',
        title: parsed.status === 409 ? 'Nom déjà utilisé (409)' : 'Création impossible',
        message:
          parsed.status === 409
            ? parsed.data?.message || `Une discipline nommée « ${trimmed} » existe déjà.`
            : parsed.message,
      });
    } finally {
      setCreating(false);
    }
  }

  function startEdit(discipline) {
    setConfirmDeleteId(null);
    setEditingId(discipline.id);
    setEditName(discipline.nom);
    setFeedback(null);
  }

  async function handleUpdate(event, id) {
    event.preventDefault();
    const trimmed = editName.trim();
    if (!trimmed) return;

    setFeedback(null);
    setSavingId(id);
    try {
      await updateDisciplineRequest(id, { nom: trimmed });
      setEditingId(null);
      setEditName('');
      setFeedback({
        variant: 'success',
        title: 'Discipline mise à jour',
        message: `Le nom a été modifié en « ${trimmed} ».`,
      });
      await loadDisciplines();
    } catch (error) {
      const parsed = extractApiError(error);
      setFeedback({
        variant: 'error',
        title: parsed.status === 409 ? 'Conflit de nom (409)' : 'Modification impossible',
        message: parsed.message,
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(discipline) {
    setFeedback(null);
    setDeletingId(discipline.id);
    try {
      await deleteDisciplineRequest(discipline.id);
      setConfirmDeleteId(null);
      setFeedback({
        variant: 'info',
        title: 'Discipline supprimée',
        message: `« ${discipline.nom} » a été retirée du catalogue.`,
      });
      await loadDisciplines();
    } catch (error) {
      const parsed = extractApiError(error);
      setConfirmDeleteId(null);
      if (parsed.status === 409) {
        setFeedback({
          variant: 'warning',
          title: 'Suppression refusée (409)',
          message:
            parsed.data?.message ||
            `Impossible de supprimer « ${discipline.nom} » car elle est encore associée à une formule ou à des séances.`,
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
          <h1 className="section-title mt-1">Disciplines</h1>
          <p className="sub mb-0">
            Gérez les activités sportives du club (nom unique, suppression bloquée si encore
            proposée).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/salles" className="ghost-pill text-xs">
            Salles
          </Link>
          <Link to="/admin/coachs" className="ghost-pill text-xs">
            Coachs
          </Link>
          <button
            type="button"
            onClick={loadDisciplines}
            disabled={loading}
            className="ghost-pill text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Formulaire d'ajout */}
      <section className="glass p-5 sm:p-6">
        <h2 className="text-base font-extrabold text-white">Ajouter une discipline</h2>
        <form onSubmit={handleCreate} className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            maxLength={100}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ex. Musculation, Yoga, Natation, Boxe…"
            className="field flex-1"
          />
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="pill shrink-0 px-6 py-3 disabled:opacity-50"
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
        <AlertBanner variant="error" title="Impossible de charger les disciplines">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadDisciplines} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Liste + recherche */}
      <section className="glass p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-white/15 pb-4 sm:flex-row sm:items-center">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Dumbbell className="h-5 w-5 text-sky-300" />
            Catalogue ({disciplines.length})
          </h2>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher une discipline…"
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
            {disciplines.length === 0
              ? 'Aucune discipline enregistrée. Ajoutez la première ci-dessus.'
              : 'Aucune discipline ne correspond à votre recherche.'}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {filtered.map((discipline) => {
              const isEditing = editingId === discipline.id;
              const isConfirmingDelete = confirmDeleteId === discipline.id;
              const isSaving = savingId === discipline.id;
              const isDeleting = deletingId === discipline.id;

              return (
                <li
                  key={discipline.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleUpdate(e, discipline.id)}
                      className="flex flex-1 flex-wrap items-center gap-2"
                    >
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="field max-w-sm py-2 text-sm"
                        autoFocus
                      />
                      <button
                        type="submit"
                        disabled={isSaving || !editName.trim()}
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
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/20 text-xs font-bold text-sky-200 ring-1 ring-sky-300/30">
                          #{discipline.id}
                        </span>
                        <span className="text-base font-bold text-white">{discipline.nom}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isConfirmingDelete ? (
                          <>
                            <span className="text-xs text-rose-200">Supprimer ?</span>
                            <button
                              type="button"
                              onClick={() => handleDelete(discipline)}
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
                              onClick={() => startEdit(discipline)}
                              className="ghost-pill px-3.5 py-1.5 text-xs"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setConfirmDeleteId(discipline.id);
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
