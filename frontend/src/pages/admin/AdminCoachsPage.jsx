import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createCoachRequest,
  fetchAdminCoachesRequest,
  updateCoachRequest,
} from '../../api/admin';
import { AlertBanner } from '../../components/AlertBanner';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const EMPTY_CREATE_FORM = {
  prenom: '',
  nom: '',
  email: '',
  tel: '',
  birthDate: '',
  password: '',
};

function getInitials(coach) {
  const first = coach?.prenom?.trim()?.[0] || '';
  const last = coach?.nom?.trim()?.[0] || '';
  if (first || last) return `${first}${last}`.toUpperCase();
  return (coach?.email?.[0] || 'C').toUpperCase();
}

export function AdminCoachsPage() {
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [createForm, setCreateForm] = useState(EMPTY_CREATE_FORM);
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_CREATE_FORM);
  const [savingId, setSavingId] = useState(null);

  const [query, setQuery] = useState('');

  const loadCoaches = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const result = await fetchAdminCoachesRequest();
      const sorted = [...result.donnees].sort((a, b) =>
        a.fullName.localeCompare(b.fullName, 'fr')
      );
      setCoaches(sorted);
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
        const result = await fetchAdminCoachesRequest();
        if (cancelled) return;
        const sorted = [...result.donnees].sort((a, b) =>
          a.fullName.localeCompare(b.fullName, 'fr')
        );
        setCoaches(sorted);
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
    if (!q) return coaches;
    return coaches.filter((c) =>
      [c.fullName, c.email, c.tel].filter(Boolean).join(' ').toLowerCase().includes(q)
    );
  }, [coaches, query]);

  async function handleCreate(event) {
    event.preventDefault();
    setFeedback(null);

    const prenom = createForm.prenom.trim();
    const nom = createForm.nom.trim();
    const email = createForm.email.trim().toLowerCase();

    if (!prenom || !nom || !EMAIL_PATTERN.test(email) || createForm.password.length < 8) {
      setFeedback({
        variant: 'error',
        title: 'Champs invalides',
        message:
          'Vérifiez le prénom, le nom, l’adresse e-mail et un mot de passe d’au moins 8 caractères.',
      });
      return;
    }

    const payload = {
      prenom,
      nom,
      email,
      password: createForm.password,
      ...(createForm.tel.trim() ? { tel: createForm.tel.trim() } : {}),
      ...(createForm.birthDate ? { birthDate: createForm.birthDate } : {}),
    };

    setCreating(true);
    try {
      await createCoachRequest(payload);
      setCreateForm(EMPTY_CREATE_FORM);
      setFeedback({
        variant: 'success',
        title: 'Coach créé',
        message: `Le compte coach de ${prenom} ${nom} (${email}) est prêt.`,
      });
      await loadCoaches();
    } catch (error) {
      const parsed = extractApiError(error);
      setFeedback({
        variant: 'error',
        title: parsed.status === 409 ? 'Adresse e-mail déjà utilisée (409)' : 'Création impossible',
        message: parsed.message,
      });
    } finally {
      setCreating(false);
    }
  }

  function startEdit(coach) {
    setFeedback(null);
    setEditingId(coach.id);
    setEditForm({
      prenom: coach.prenom || '',
      nom: coach.nom || '',
      email: coach.email || '',
      tel: coach.tel || '',
      birthDate: coach.birthDate || '',
      password: '',
    });
  }

  async function handleUpdate(event, id) {
    event.preventDefault();
    setFeedback(null);

    const prenom = editForm.prenom.trim();
    const nom = editForm.nom.trim();
    const email = editForm.email.trim().toLowerCase();

    if (!prenom || !nom || !EMAIL_PATTERN.test(email)) {
      setFeedback({
        variant: 'error',
        title: 'Données invalides',
        message: 'Le prénom, le nom et une adresse e-mail valide sont requis.',
      });
      return;
    }

    if (editForm.password && editForm.password.length < 8) {
      setFeedback({
        variant: 'error',
        title: 'Mot de passe trop court',
        message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.',
      });
      return;
    }

    const payload = {
      prenom,
      nom,
      email,
      tel: editForm.tel.trim() || null,
      birthDate: editForm.birthDate || null,
      ...(editForm.password ? { password: editForm.password } : {}),
    };

    setSavingId(id);
    try {
      await updateCoachRequest(id, payload);
      setEditingId(null);
      setFeedback({
        variant: 'success',
        title: 'Coach mis à jour',
        message: `Les informations de ${prenom} ${nom} ont été enregistrées.`,
      });
      await loadCoaches();
    } catch (error) {
      const parsed = extractApiError(error);
      setFeedback({
        variant: 'error',
        title: parsed.status === 409 ? 'Conflit d’adresse e-mail (409)' : 'Modification impossible',
        message: parsed.message,
      });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Administration · Ressources
          </p>
          <h1 className="section-title mt-1">Coachs</h1>
          <p className="sub mb-0">
            Créez et administrez les comptes coachs habilités à animer les séances et faire l’appel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/admin/disciplines" className="ghost-pill text-xs">
            Disciplines
          </Link>
          <Link to="/admin/salles" className="ghost-pill text-xs">
            Salles
          </Link>
          <button
            type="button"
            onClick={loadCoaches}
            disabled={loading}
            className="ghost-pill text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Formulaire creation coach */}
      <section className="glass p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-white">
          <UserPlus className="h-4 w-4 text-sky-300" />
          Ajouter un coach
        </h2>
        <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            type="text"
            required
            maxLength={100}
            value={createForm.prenom}
            onChange={(e) => setCreateForm((p) => ({ ...p, prenom: e.target.value }))}
            placeholder="Prénom *"
            className="field"
          />
          <input
            type="text"
            required
            maxLength={100}
            value={createForm.nom}
            onChange={(e) => setCreateForm((p) => ({ ...p, nom: e.target.value }))}
            placeholder="Nom *"
            className="field"
          />
          <input
            type="email"
            required
            maxLength={255}
            value={createForm.email}
            onChange={(e) => setCreateForm((p) => ({ ...p, email: e.target.value }))}
            placeholder="E-mail * (ex. coach3@club.dz)"
            className="field"
          />
          <input
            type="tel"
            maxLength={20}
            value={createForm.tel}
            onChange={(e) => setCreateForm((p) => ({ ...p, tel: e.target.value }))}
            placeholder="Téléphone (optionnel)"
            className="field"
          />
          <input
            type="date"
            value={createForm.birthDate}
            onChange={(e) => setCreateForm((p) => ({ ...p, birthDate: e.target.value }))}
            aria-label="Date de naissance"
            className="field"
          />
          <div className="relative">
            <input
              type={showCreatePassword ? 'text' : 'password'}
              required
              minLength={8}
              value={createForm.password}
              onChange={(e) => setCreateForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Mot de passe initial * (8 car. min.)"
              className="field pr-10"
            />
            <button
              type="button"
              onClick={() => setShowCreatePassword((v) => !v)}
              aria-label={showCreatePassword ? 'Masquer' : 'Afficher'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
            >
              {showCreatePassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={creating}
              className="pill px-6 py-2.5 disabled:opacity-50"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Créer le compte coach
            </button>
          </div>
        </form>
      </section>

      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          {feedback.message}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les coachs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadCoaches} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Liste des coachs */}
      <section className="glass p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-white/15 pb-4 sm:flex-row sm:items-center">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Users className="h-5 w-5 text-sky-300" />
            Équipe des coachs ({coaches.length})
          </h2>

          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher par nom ou e-mail…"
              className="field py-2 pl-9 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-20 animate-pulse rounded-xl bg-white/10" />
            ))}
          </div>
        ) : filtered.length === 0 && !loadError ? (
          <p className="py-10 text-center text-sm text-blue-200">
            {coaches.length === 0
              ? 'Aucun coach enregistré pour le moment.'
              : 'Aucun coach ne correspond à votre recherche.'}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-white/10">
            {filtered.map((coach) => {
              const isEditing = editingId === coach.id;
              const isSaving = savingId === coach.id;

              return (
                <li key={coach.id} className="py-4">
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleUpdate(e, coach.id)}
                      className="space-y-3 rounded-xl bg-white/5 p-4 ring-1 ring-white/15"
                    >
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={editForm.prenom}
                          onChange={(e) => setEditForm((p) => ({ ...p, prenom: e.target.value }))}
                          placeholder="Prénom"
                          className="field py-2 text-sm"
                        />
                        <input
                          type="text"
                          required
                          maxLength={100}
                          value={editForm.nom}
                          onChange={(e) => setEditForm((p) => ({ ...p, nom: e.target.value }))}
                          placeholder="Nom"
                          className="field py-2 text-sm"
                        />
                        <input
                          type="email"
                          required
                          maxLength={255}
                          value={editForm.email}
                          onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder="E-mail"
                          className="field py-2 text-sm"
                        />
                        <input
                          type="tel"
                          maxLength={20}
                          value={editForm.tel}
                          onChange={(e) => setEditForm((p) => ({ ...p, tel: e.target.value }))}
                          placeholder="Téléphone"
                          className="field py-2 text-sm"
                        />
                        <input
                          type="date"
                          value={editForm.birthDate}
                          onChange={(e) =>
                            setEditForm((p) => ({ ...p, birthDate: e.target.value }))
                          }
                          className="field py-2 text-sm"
                        />
                        <input
                          type="password"
                          minLength={8}
                          value={editForm.password}
                          onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
                          placeholder="Nouveau mot de passe (optionnel)"
                          className="field py-2 text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap gap-2">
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
                          className="ghost-pill px-4 py-2 text-xs"
                        >
                          <X className="h-3.5 w-3.5" />
                          Annuler
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3.5">
                        <div className="av h-11 w-11 bg-slate-800 text-sm text-white">
                          {getInitials(coach)}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="font-bold text-white">{coach.fullName}</p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-blue-200">
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3.5 w-3.5 text-sky-300" />
                              {coach.email}
                            </span>
                            {coach.tel && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="h-3.5 w-3.5 text-sky-300" />
                                {coach.tel}
                              </span>
                            )}
                            {coach.birthDate && (
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-sky-300" />
                                {coach.birthDate}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => startEdit(coach)}
                        className="ghost-pill self-start px-4 py-1.5 text-xs sm:self-center"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Modifier
                      </button>
                    </div>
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
