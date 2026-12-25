import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Loader2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Tag,
  X,
} from 'lucide-react';
import { extractApiError } from '../../api/client';
import {
  createPlanRequest,
  fetchAdminDisciplinesRequest,
  fetchAllPlansAdminRequest,
  updatePlanRequest,
} from '../../api/admin';
import { formatDinar, formatDuration, formatQuota } from '../../api/subscriptions';
import { AlertBanner } from '../../components/AlertBanner';

const ALLOWED_DURATIONS = [1, 3, 6, 12];

const STATUS_TABS = [
  { key: 'all', label: 'Toutes' },
  { key: 'active', label: 'Actives' },
  { key: 'inactive', label: 'Désactivées' },
];

const EMPTY_PLAN_FORM = {
  nom: '',
  dureeMois: '1',
  prix: '',
  unlimited: true,
  seancesParSemaine: '3',
  disciplineIds: [],
};

function PlanFormFields({
  values,
  onChange,
  disciplines,
  submitLabel,
  submitting,
  onCancel,
}) {
  function toggleDiscipline(disciplineId) {
    const exists = values.disciplineIds.includes(disciplineId);
    const next = exists
      ? values.disciplineIds.filter((id) => id !== disciplineId)
      : [...values.disciplineIds, disciplineId];
    onChange({ ...values, disciplineIds: next });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-blue-100">
            Nom de la formule *
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={values.nom}
            onChange={(e) => onChange({ ...values, nom: e.target.value })}
            placeholder="Ex. Trimestrielle Fitness + Yoga"
            className="field py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-blue-100">Durée *</label>
          <select
            value={values.dureeMois}
            onChange={(e) => onChange({ ...values, dureeMois: e.target.value })}
            className="field py-2.5 text-sm"
          >
            {ALLOWED_DURATIONS.map((m) => (
              <option key={m} value={String(m)}>
                {m} mois
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-blue-100">Prix (DA) *</label>
          <input
            type="number"
            required
            min={1}
            step={1}
            value={values.prix}
            onChange={(e) => onChange({ ...values, prix: e.target.value })}
            placeholder="Ex. 8000"
            className="field py-2.5 text-sm"
          />
        </div>
      </div>

      {/* Quota hebdomadaire */}
      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-blue-100">
          <input
            type="checkbox"
            checked={values.unlimited}
            onChange={(e) => onChange({ ...values, unlimited: e.target.checked })}
            className="h-4 w-4 rounded accent-sky-400"
          />
          Séances illimitées par semaine
        </label>

        {!values.unlimited && (
          <div className="flex items-center gap-2">
            <label className="text-xs text-blue-200">Limite :</label>
            <input
              type="number"
              required
              min={1}
              max={30}
              value={values.seancesParSemaine}
              onChange={(e) => onChange({ ...values, seancesParSemaine: e.target.value })}
              className="field w-24 py-1.5 text-sm"
            />
            <span className="text-xs text-blue-200">séances / semaine</span>
          </div>
        )}
      </div>

      {/* Disciplines incluses */}
      <div>
        <p className="mb-2 text-xs font-medium text-blue-100">
          Disciplines incluses * ({values.disciplineIds.length} sélectionnée
          {values.disciplineIds.length > 1 ? 's' : ''})
        </p>

        {disciplines.length === 0 ? (
          <p className="text-xs text-amber-200">
            Aucune discipline disponible.{' '}
            <Link to="/admin/disciplines" className="underline">
              Créer des disciplines d’abord →
            </Link>
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {disciplines.map((disc) => {
              const selected = values.disciplineIds.includes(disc.id);
              return (
                <button
                  key={disc.id}
                  type="button"
                  onClick={() => toggleDiscipline(disc.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'bg-sky-500 text-white shadow-sm'
                      : 'bg-white/10 text-blue-100 ring-1 ring-white/20 hover:bg-white/20'
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                  {disc.nom}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="pill px-5 py-2.5 text-sm disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : onCancel ? (
            <Check className="h-4 w-4" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {submitLabel}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="ghost-pill px-4 py-2.5 text-sm"
          >
            <X className="h-4 w-4" />
            Annuler
          </button>
        )}
      </div>
    </div>
  );
}

export function AdminFormulesPage() {
  const [plans, setPlans] = useState([]);
  const [disciplines, setDisciplines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [createForm, setCreateForm] = useState(EMPTY_PLAN_FORM);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_PLAN_FORM);
  const [savingId, setSavingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const [statusTab, setStatusTab] = useState('all');

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [plansRes, discRes] = await Promise.allSettled([
        fetchAllPlansAdminRequest(),
        fetchAdminDisciplinesRequest(),
      ]);

      if (plansRes.status === 'rejected') {
        throw plansRes.reason;
      }

      setPlans(plansRes.value.donnees);

      if (discRes.status === 'fulfilled') {
        setDisciplines(
          [...discRes.value.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
        );
      }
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
        const [plansRes, discRes] = await Promise.allSettled([
          fetchAllPlansAdminRequest(),
          fetchAdminDisciplinesRequest(),
        ]);

        if (cancelled) return;
        if (plansRes.status === 'rejected') {
          throw plansRes.reason;
        }

        setPlans(plansRes.value.donnees);

        if (discRes.status === 'fulfilled') {
          setDisciplines(
            [...discRes.value.donnees].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
          );
        }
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

  const counts = useMemo(() => {
    const active = plans.filter((p) => p.active !== false).length;
    return { all: plans.length, active, inactive: plans.length - active };
  }, [plans]);

  const filteredPlans = useMemo(() => {
    if (statusTab === 'active') return plans.filter((p) => p.active !== false);
    if (statusTab === 'inactive') return plans.filter((p) => p.active === false);
    return plans;
  }, [plans, statusTab]);

  function buildPayload(formValues) {
    const nom = formValues.nom.trim();
    const dureeMois = Number(formValues.dureeMois);
    const prix = Number(formValues.prix);
    const quota = formValues.unlimited ? null : Number(formValues.seancesParSemaine);

    if (!nom) return { error: 'Le nom de la formule est requis.' };
    if (!ALLOWED_DURATIONS.includes(dureeMois)) {
      return { error: 'La durée doit être 1, 3, 6 ou 12 mois.' };
    }
    if (!Number.isFinite(prix) || prix <= 0) {
      return { error: 'Le prix en DA doit être strictement supérieur à 0.' };
    }
    if (quota !== null && (!Number.isInteger(quota) || quota <= 0)) {
      return { error: 'Le quota hebdomadaire doit être un entier positif.' };
    }
    if (formValues.disciplineIds.length === 0) {
      return { error: 'Sélectionnez au moins une discipline incluse dans la formule.' };
    }

    return {
      payload: {
        nom,
        dureeMois,
        prix: Math.round(prix),
        seancesParSemaine: quota,
        disciplineIds: formValues.disciplineIds,
      },
    };
  }

  async function handleCreate(event) {
    event.preventDefault();
    setFeedback(null);

    const { payload, error } = buildPayload(createForm);
    if (error) {
      setFeedback({ variant: 'error', title: 'Formulaire incomplet', message: error });
      return;
    }

    setCreating(true);
    try {
      await createPlanRequest(payload);
      setCreateForm(EMPTY_PLAN_FORM);
      setFeedback({
        variant: 'success',
        title: 'Formule créée',
        message: `La formule « ${payload.nom} » (${formatDinar(payload.prix)}) est maintenant active.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Création impossible',
        message: extractApiError(err).message,
      });
    } finally {
      setCreating(false);
    }
  }

  function startEdit(plan) {
    setFeedback(null);
    setEditingId(plan.id);
    const matchedIds = plan.disciplines
      .map((d) => {
        if (typeof d.id === 'number') return d.id;
        const found = disciplines.find(
          (cat) => cat.nom.toLowerCase() === (d.nom || '').toLowerCase()
        );
        return found ? found.id : d.id;
      })
      .filter((id) => id !== undefined && id !== null);

    setEditForm({
      nom: plan.nom || '',
      dureeMois: String(ALLOWED_DURATIONS.includes(plan.dureeMois) ? plan.dureeMois : 1),
      prix: String(plan.prix || ''),
      unlimited: plan.seancesParSemaine === null,
      seancesParSemaine: String(plan.seancesParSemaine || 3),
      disciplineIds: matchedIds,
    });
  }

  async function handleUpdate(event, id) {
    event.preventDefault();
    setFeedback(null);

    const { payload, error } = buildPayload(editForm);
    if (error) {
      setFeedback({ variant: 'error', title: 'Formulaire invalide', message: error });
      return;
    }

    setSavingId(id);
    try {
      await updatePlanRequest(id, payload);
      setEditingId(null);
      setFeedback({
        variant: 'success',
        title: 'Formule mise à jour',
        message: `« ${payload.nom} » a été enregistrée.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Modification impossible',
        message: extractApiError(err).message,
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggleActive(plan) {
    setFeedback(null);
    setTogglingId(plan.id);
    const nextActive = plan.active === false;

    try {
      await updatePlanRequest(plan.id, { active: nextActive });
      setFeedback({
        variant: 'info',
        title: nextActive ? 'Formule réactivée' : 'Formule désactivée',
        message: nextActive
          ? `« ${plan.nom} » est de nouveau proposée aux adhérents.`
          : `« ${plan.nom} » est masquée des nouvelles souscriptions (les abonnements existants restent valides).`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        variant: 'error',
        title: 'Action impossible',
        message: extractApiError(err).message,
      });
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-5 py-10 md:py-14">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Administration · Catalogue
          </p>
          <h1 className="section-title mt-1">Formules d’abonnement</h1>
          <p className="sub mb-0">
            Créez, modifiez ou désactivez les formules. Conformément à la règle F1, une formule
            n’est jamais supprimée afin de préserver l’historique des abonnements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/formules" className="ghost-pill text-xs">
            Vue publique
          </Link>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="ghost-pill text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>
      </header>

      {/* Compteurs */}
      {!loading && plans.length > 0 && (
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Total formules</span>
            <b className="mt-1 block text-2xl font-black text-white">{counts.all}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Actives (visibles)</span>
            <b className="mt-1 block text-2xl font-black text-emerald-300">{counts.active}</b>
          </div>
          <div className="glass p-5">
            <span className="text-xs text-blue-200">Désactivées</span>
            <b className="mt-1 block text-2xl font-black text-slate-300">{counts.inactive}</b>
          </div>
        </section>
      )}

      {/* Creation */}
      <section className="glass p-5 sm:p-6">
        <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-white">
          <Plus className="h-4 w-4 text-sky-300" />
          Nouvelle formule
        </h2>
        <form onSubmit={handleCreate}>
          <PlanFormFields
            values={createForm}
            onChange={setCreateForm}
            disciplines={disciplines}
            submitLabel="Créer la formule"
            submitting={creating}
          />
        </form>
      </section>

      {feedback && (
        <AlertBanner variant={feedback.variant} title={feedback.title}>
          {feedback.message}
        </AlertBanner>
      )}

      {loadError && (
        <AlertBanner variant="error" title="Impossible de charger les formules">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{loadError}</p>
            <button type="button" onClick={loadData} className="ghost-pill shrink-0">
              Réessayer
            </button>
          </div>
        </AlertBanner>
      )}

      {/* Liste */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Tag className="h-5 w-5 text-sky-300" />
            Toutes les formules ({plans.length})
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = statusTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusTab(tab.key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-white font-semibold text-blue-950'
                      : 'bg-white/10 text-blue-100 hover:bg-white/20'
                  }`}
                >
                  {tab.label} ({counts[tab.key] || 0})
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="glass h-28 animate-pulse p-5" />
            ))}
          </div>
        ) : filteredPlans.length === 0 && !loadError ? (
          <div className="glass p-8 text-center text-sm text-blue-200">
            Aucune formule dans cette catégorie.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPlans.map((plan) => {
              const isActive = plan.active !== false;
              const isEditing = editingId === plan.id;
              const isSaving = savingId === plan.id;
              const isToggling = togglingId === plan.id;

              return (
                <article
                  key={plan.id}
                  className={`glass p-5 ${!isActive ? 'opacity-75' : ''}`}
                >
                  {isEditing ? (
                    <form onSubmit={(e) => handleUpdate(e, plan.id)}>
                      <PlanFormFields
                        values={editForm}
                        onChange={setEditForm}
                        disciplines={disciplines}
                        submitLabel="Enregistrer"
                        submitting={isSaving}
                        onCancel={() => setEditingId(null)}
                      />
                    </form>
                  ) : (
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-xl font-extrabold text-white">{plan.nom}</h3>
                          <span
                            className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                              isActive
                                ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/40'
                                : 'bg-slate-400/20 text-slate-200 ring-1 ring-slate-300/35'
                            }`}
                          >
                            {isActive ? 'Active' : 'Désactivée'}
                          </span>
                          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-sky-200">
                            {formatDuration(plan.dureeMois)}
                          </span>
                          <span className="text-xs text-blue-200">
                            {formatQuota(plan.seancesParSemaine)}
                          </span>
                        </div>

                        {plan.disciplines.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {plan.disciplines.map((d) => (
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

                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-2xl font-black text-white">
                          {formatDinar(plan.prix)}
                        </span>

                        <button
                          type="button"
                          onClick={() => startEdit(plan)}
                          className="ghost-pill px-3.5 py-1.5 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Modifier
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleActive(plan)}
                          disabled={isToggling}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            isActive
                              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-300/40 hover:bg-amber-500/30'
                              : 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-300/40 hover:bg-emerald-500/30'
                          }`}
                        >
                          {isToggling ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Power className="h-3.5 w-3.5" />
                          )}
                          {isActive ? 'Désactiver' : 'Réactiver'}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
