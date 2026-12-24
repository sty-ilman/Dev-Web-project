import { useEffect, useState } from 'react';
import {
  Calendar,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError } from '../../api/client';
import { ROLE_BADGE_CLASSES, ROLE_LABELS } from '../../constants/roles';
import { AlertBanner } from '../../components/AlertBanner';

const PHONE_PATTERN = /^[0-9+\s().-]{8,20}$/;

function getTodayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

function toDateInputValue(rawDate) {
  if (!rawDate) return '';
  if (typeof rawDate === 'string') {
    return rawDate.slice(0, 10);
  }
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function formatFrenchDate(rawDate) {
  if (!rawDate) return '';
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getInitials(user) {
  const first = user?.prenom?.trim()?.[0] || '';
  const last = user?.nom?.trim()?.[0] || '';
  if (first || last) return `${first}${last}`.toUpperCase();
  return (user?.email?.[0] || 'U').toUpperCase();
}

function ProfileDetailsForm({ user, onSave }) {
  const initialPrenom = user?.prenom ?? '';
  const initialNom = user?.nom ?? '';
  const initialTel = user?.tel ?? user?.telephone ?? '';
  const initialBirthDate = toDateInputValue(
    user?.birthDate ?? user?.birth_date ?? user?.dateNaissance
  );

  const [prenom, setPrenom] = useState(initialPrenom);
  const [nom, setNom] = useState(initialNom);
  const [tel, setTel] = useState(initialTel);
  const [birthDate, setBirthDate] = useState(initialBirthDate);
  const [fieldErrors, setFieldErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  const todayIso = getTodayIsoDate();

  const hasChanges =
    prenom.trim() !== initialPrenom ||
    nom.trim() !== initialNom ||
    tel.trim() !== initialTel ||
    birthDate !== initialBirthDate;

  function validate() {
    const errors = {};
    if (!prenom.trim()) errors.prenom = 'Le prénom est requis.';
    if (!nom.trim()) errors.nom = 'Le nom est requis.';
    if (tel.trim() && !PHONE_PATTERN.test(tel.trim())) {
      errors.tel = 'Format de téléphone invalide (8 à 20 caractères).';
    }
    if (birthDate && birthDate > todayIso) {
      errors.birthDate = 'La date de naissance ne peut pas être dans le futur.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  function handleReset() {
    setPrenom(initialPrenom);
    setNom(initialNom);
    setTel(initialTel);
    setBirthDate(initialBirthDate);
    setFieldErrors({});
    setStatusMessage({ type: '', text: '' });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStatusMessage({ type: '', text: '' });
    if (!validate()) return;

    setSaving(true);
    try {
      await onSave({
        prenom: prenom.trim(),
        nom: nom.trim(),
        tel: tel.trim() || null,
        birthDate: birthDate || null,
      });
      setStatusMessage({
        type: 'success',
        text: 'Vos informations personnelles ont été mises à jour.',
      });
    } catch (error) {
      const parsed = extractApiError(error);
      setStatusMessage({ type: 'error', text: parsed.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="glass p-6 sm:p-7">
      <div className="flex items-center gap-2.5">
        <User className="h-5 w-5 text-sky-300" />
        <h2 className="text-xl font-extrabold text-white">Informations personnelles</h2>
      </div>
      <p className="mt-1 text-sm text-blue-200">
        Modifiez vos coordonnées reliées à votre compte mʊv+.
      </p>

      {statusMessage.text && (
        <AlertBanner variant={statusMessage.type} className="mt-4">
          {statusMessage.text}
        </AlertBanner>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="profil-prenom"
              className="mb-1.5 block text-sm font-medium text-blue-100"
            >
              Prénom
            </label>
            <input
              id="profil-prenom"
              type="text"
              required
              maxLength={100}
              value={prenom}
              onChange={(e) => {
                setPrenom(e.target.value);
                if (fieldErrors.prenom) setFieldErrors((prev) => ({ ...prev, prenom: '' }));
              }}
              className="field"
            />
            {fieldErrors.prenom && (
              <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.prenom}</p>
            )}
          </div>

          <div>
            <label htmlFor="profil-nom" className="mb-1.5 block text-sm font-medium text-blue-100">
              Nom
            </label>
            <input
              id="profil-nom"
              type="text"
              required
              maxLength={100}
              value={nom}
              onChange={(e) => {
                setNom(e.target.value);
                if (fieldErrors.nom) setFieldErrors((prev) => ({ ...prev, nom: '' }));
              }}
              className="field"
            />
            {fieldErrors.nom && (
              <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.nom}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="profil-email" className="mb-1.5 block text-sm font-medium text-blue-100">
            Adresse e-mail
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="profil-email"
              type="email"
              value={user?.email || ''}
              disabled
              className="field cursor-not-allowed bg-slate-200/90 pl-10 text-slate-600"
            />
          </div>
          <p className="mt-1 text-xs text-blue-200/80">
            L’adresse e-mail identifie votre compte et ne peut pas être modifiée ici.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profil-tel" className="mb-1.5 block text-sm font-medium text-blue-100">
              Téléphone
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="profil-tel"
                type="tel"
                maxLength={20}
                value={tel}
                onChange={(e) => {
                  setTel(e.target.value);
                  if (fieldErrors.tel) setFieldErrors((prev) => ({ ...prev, tel: '' }));
                }}
                placeholder="0550 00 00 00"
                className="field pl-10"
              />
            </div>
            {fieldErrors.tel && (
              <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.tel}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="profil-birthDate"
              className="mb-1.5 block text-sm font-medium text-blue-100"
            >
              Date de naissance
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="profil-birthDate"
                type="date"
                max={todayIso}
                value={birthDate}
                onChange={(e) => {
                  setBirthDate(e.target.value);
                  if (fieldErrors.birthDate) {
                    setFieldErrors((prev) => ({ ...prev, birthDate: '' }));
                  }
                }}
                className="field pl-10"
              />
            </div>
            {fieldErrors.birthDate && (
              <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.birthDate}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={saving || !hasChanges}
            className="pill px-6 py-2.5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Enregistrement…
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Enregistrer
              </>
            )}
          </button>

          {hasChanges && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="ghost-pill px-4 py-2.5"
            >
              Annuler
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function PasswordChangeForm({ onSave }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [visibility, setVisibility] = useState({
    current: false,
    next: false,
    confirm: false,
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  function validate() {
    const errors = {};
    if (!currentPassword) {
      errors.currentPassword = 'Saisissez votre mot de passe actuel.';
    }
    if (!newPassword) {
      errors.newPassword = 'Saisissez un nouveau mot de passe.';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Au moins 8 caractères requis.';
    } else if (newPassword === currentPassword) {
      errors.newPassword = 'Le nouveau mot de passe doit être différent de l’actuel.';
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Confirmez le nouveau mot de passe.';
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'Les mots de passe ne correspondent pas.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStatusMessage({ type: '', text: '' });
    if (!validate()) return;

    setSaving(true);
    try {
      await onSave({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFieldErrors({});
      setStatusMessage({
        type: 'success',
        text: 'Votre mot de passe a été modifié avec succès.',
      });
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 400 || parsed.status === 401 || parsed.status === 403) {
        setStatusMessage({
          type: 'error',
          text: parsed.data?.message || 'Mot de passe actuel incorrect ou invalide.',
        });
      } else {
        setStatusMessage({ type: 'error', text: parsed.message });
      }
    } finally {
      setSaving(false);
    }
  }

  function toggleVisibility(key) {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <section className="glass p-6 sm:p-7">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="h-5 w-5 text-sky-300" />
        <h2 className="text-xl font-extrabold text-white">Sécurité &amp; mot de passe</h2>
      </div>
      <p className="mt-1 text-sm text-blue-200">
        Choisissez un mot de passe robuste d’au moins 8 caractères.
      </p>

      {statusMessage.text && (
        <AlertBanner variant={statusMessage.type} className="mt-4">
          {statusMessage.text}
        </AlertBanner>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="profil-current-pwd"
            className="mb-1.5 block text-sm font-medium text-blue-100"
          >
            Mot de passe actuel
          </label>
          <div className="relative">
            <input
              id="profil-current-pwd"
              type={visibility.current ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => {
                setCurrentPassword(e.target.value);
                if (fieldErrors.currentPassword) {
                  setFieldErrors((prev) => ({ ...prev, currentPassword: '' }));
                }
              }}
              placeholder="••••••••"
              className="field pr-11"
            />
            <button
              type="button"
              onClick={() => toggleVisibility('current')}
              aria-label={visibility.current ? 'Masquer' : 'Afficher'}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:text-slate-800"
            >
              {visibility.current ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.currentPassword && (
            <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.currentPassword}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="profil-new-pwd"
            className="mb-1.5 block text-sm font-medium text-blue-100"
          >
            Nouveau mot de passe
          </label>
          <div className="relative">
            <input
              id="profil-new-pwd"
              type={visibility.next ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: '' }));
                }
              }}
              placeholder="8 caractères minimum"
              className="field pr-11"
            />
            <button
              type="button"
              onClick={() => toggleVisibility('next')}
              aria-label={visibility.next ? 'Masquer' : 'Afficher'}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:text-slate-800"
            >
              {visibility.next ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.newPassword && (
            <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.newPassword}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="profil-confirm-pwd"
            className="mb-1.5 block text-sm font-medium text-blue-100"
          >
            Confirmer le nouveau mot de passe
          </label>
          <div className="relative">
            <input
              id="profil-confirm-pwd"
              type={visibility.confirm ? 'text' : 'password'}
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }
              }}
              placeholder="Répétez le nouveau mot de passe"
              className="field pr-11"
            />
            <button
              type="button"
              onClick={() => toggleVisibility('confirm')}
              aria-label={visibility.confirm ? 'Masquer' : 'Afficher'}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:text-slate-800"
            >
              {visibility.confirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.confirmPassword}</p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="pill px-6 py-2.5 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Mise à jour…
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" />
                Mettre à jour le mot de passe
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}

export function ProfilPage() {
  const { user, role, refreshUser, updateProfile } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshUser();
      setNow(Date.now());
    } finally {
      setRefreshing(false);
    }
  }

  const blockedUntilRaw = user?.bloqueJusquAu ?? user?.bloque_jusqu_au ?? null;
  const isBlocked = blockedUntilRaw && new Date(blockedUntilRaw).getTime() > now;
  const createdAtRaw = user?.createdAt ?? user?.created_at ?? null;
  const fullName = [user?.prenom, user?.nom].filter(Boolean).join(' ') || user?.email || 'Membre';

  const profileFormKey = [
    user?.id || '',
    user?.updatedAt || user?.updated_at || '',
    user?.prenom || '',
    user?.nom || '',
    user?.tel || user?.telephone || '',
    toDateInputValue(user?.birthDate ?? user?.birth_date ?? user?.dateNaissance),
  ].join('|');

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-10 md:py-12">
      {/* Carte identite */}
      <header className="glass flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-7">
        <div className="flex items-center gap-4">
          <div className="av h-16 w-16 bg-gradient-to-br from-sky-500 to-blue-600 text-xl font-black text-white">
            {getInitials(user)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                {fullName}
              </h1>
              {role && (
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                    ROLE_BADGE_CLASSES[role] || 'bg-white/15 text-white'
                  }`}
                >
                  {ROLE_LABELS[role] || role}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-blue-100">{user?.email}</p>
            {createdAtRaw && (
              <p className="mt-0.5 text-xs text-blue-200/80">
                Membre depuis le {formatFrenchDate(createdAtRaw)}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="ghost-pill self-start sm:self-center"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </header>

      {/* Alerte blocage 7 jours (regle F6 : 3 absences / 30 jours) */}
      {isBlocked && (
        <AlertBanner variant="warning" title="Inscriptions temporairement suspendues">
          Suite à 3 absences non excusées sur 30 jours, les nouvelles inscriptions aux séances sont
          bloquées jusqu’au <strong>{formatFrenchDate(blockedUntilRaw)}</strong>.
        </AlertBanner>
      )}

      {/* Formulaires profil & mot de passe */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <ProfileDetailsForm key={profileFormKey} user={user} onSave={updateProfile} />
        <PasswordChangeForm onSave={updateProfile} />
      </div>
    </div>
  );
}
