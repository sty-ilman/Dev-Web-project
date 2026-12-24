import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
  UserPlus,
  Check,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError } from '../../api/client';
import { getDefaultRouteForRole } from '../../constants/roles';
import { AlertBanner } from '../../components/AlertBanner';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+\s().-]{8,20}$/;

function getTodayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    prenom: '',
    nom: '',
    email: '',
    tel: '',
    birthDate: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isEmailConflict, setIsEmailConflict] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const todayIso = getTodayIsoDate();

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (name === 'email' && isEmailConflict) {
      setIsEmailConflict(false);
    }
  }

  function validateForm() {
    const errors = {};
    const prenom = form.prenom.trim();
    const nom = form.nom.trim();
    const email = form.email.trim();
    const tel = form.tel.trim();

    if (!prenom) {
      errors.prenom = 'Le prénom est requis.';
    } else if (prenom.length > 100) {
      errors.prenom = '100 caractères maximum.';
    }

    if (!nom) {
      errors.nom = 'Le nom est requis.';
    } else if (nom.length > 100) {
      errors.nom = '100 caractères maximum.';
    }

    if (!email) {
      errors.email = 'L’adresse e-mail est requise.';
    } else if (!EMAIL_PATTERN.test(email)) {
      errors.email = 'Veuillez saisir une adresse e-mail valide.';
    }

    if (tel && !PHONE_PATTERN.test(tel)) {
      errors.tel = 'Format de téléphone invalide (8 à 20 caractères).';
    }

    if (form.birthDate && form.birthDate > todayIso) {
      errors.birthDate = 'La date de naissance ne peut pas être dans le futur.';
    }

    if (!form.password) {
      errors.password = 'Le mot de passe est requis.';
    } else if (form.password.length < 8) {
      errors.password = 'Le mot de passe doit contenir au moins 8 caractères.';
    }

    if (!form.confirmPassword) {
      errors.confirmPassword = 'Veuillez confirmer votre mot de passe.';
    } else if (form.confirmPassword !== form.password) {
      errors.confirmPassword = 'Les deux mots de passe ne correspondent pas.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setApiError('');
    setIsEmailConflict(false);

    if (!validateForm()) return;

    const payload = {
      nom: form.nom.trim(),
      prenom: form.prenom.trim(),
      email: form.email.trim().toLowerCase(),
      password: form.password,
    };

    if (form.tel.trim()) {
      payload.tel = form.tel.trim();
    }
    if (form.birthDate) {
      payload.birthDate = form.birthDate;
    }

    setSubmitting(true);
    try {
      const response = await signup(payload);
      const receivedToken = response?.token || response?.accessToken;

      if (receivedToken) {
        const userRole = response?.utilisateur?.role || response?.user?.role || 'adherent';
        navigate(getDefaultRouteForRole(userRole), { replace: true });
      } else {
        navigate('/login', {
          replace: true,
          state: {
            registeredEmail: payload.email,
            message: 'Compte adhérent créé avec succès ! Vous pouvez maintenant vous connecter.',
          },
        });
      }
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 409) {
        setIsEmailConflict(true);
        setFieldErrors((prev) => ({
          ...prev,
          email: 'Un compte existe déjà avec cette adresse e-mail.',
        }));
        setApiError(
          parsed.data?.message || 'Cette adresse e-mail est déjà enregistrée chez mʊv+.'
        );
      } else {
        setApiError(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const hasMinLength = form.password.length >= 8;
  const passwordsMatch =
    form.confirmPassword.length > 0 && form.password === form.confirmPassword;

  return (
    <div className="hero min-h-[calc(100vh-76px)] px-5 py-12 md:py-16">
      <div className="mx-auto max-w-2xl">
        <section className="glass p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Rejoindre le club mʊv+
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">
            Créer un compte adhérent
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Inscrivez-vous pour choisir une formule d’abonnement et réserver vos séances en ligne.
          </p>

          {apiError && (
            <AlertBanner variant="error" className="mt-5">
              <p>{apiError}</p>
              {isEmailConflict && (
                <Link
                  to="/login"
                  state={{ registeredEmail: form.email.trim().toLowerCase() }}
                  className="mt-1 inline-block font-semibold text-white underline underline-offset-4"
                >
                  Se connecter avec cette adresse →
                </Link>
              )}
            </AlertBanner>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="signup-prenom"
                  className="mb-1.5 block text-sm font-medium text-blue-100"
                >
                  Prénom <span className="text-sky-300">*</span>
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-prenom"
                    name="prenom"
                    type="text"
                    autoComplete="given-name"
                    required
                    maxLength={100}
                    value={form.prenom}
                    onChange={handleChange}
                    placeholder="Sofiane"
                    className="field pl-10"
                  />
                </div>
                {fieldErrors.prenom && (
                  <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.prenom}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="signup-nom"
                  className="mb-1.5 block text-sm font-medium text-blue-100"
                >
                  Nom <span className="text-sky-300">*</span>
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-nom"
                    name="nom"
                    type="text"
                    autoComplete="family-name"
                    required
                    maxLength={100}
                    value={form.nom}
                    onChange={handleChange}
                    placeholder="Amrani"
                    className="field pl-10"
                  />
                </div>
                {fieldErrors.nom && (
                  <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.nom}</p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="mb-1.5 block text-sm font-medium text-blue-100"
              >
                Adresse e-mail <span className="text-sky-300">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={255}
                  value={form.email}
                  onChange={handleChange}
                  placeholder="sofiane.amrani@exemple.dz"
                  className="field pl-10"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.email}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="signup-tel"
                  className="mb-1.5 block text-sm font-medium text-blue-100"
                >
                  Téléphone <span className="text-xs text-blue-200/80">(optionnel)</span>
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-tel"
                    name="tel"
                    type="tel"
                    autoComplete="tel"
                    maxLength={20}
                    value={form.tel}
                    onChange={handleChange}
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
                  htmlFor="signup-birthDate"
                  className="mb-1.5 block text-sm font-medium text-blue-100"
                >
                  Date de naissance <span className="text-xs text-blue-200/80">(optionnel)</span>
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-birthDate"
                    name="birthDate"
                    type="date"
                    max={todayIso}
                    value={form.birthDate}
                    onChange={handleChange}
                    className="field pl-10"
                  />
                </div>
                {fieldErrors.birthDate && (
                  <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.birthDate}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="signup-password"
                  className="mb-1.5 block text-sm font-medium text-blue-100"
                >
                  Mot de passe <span className="text-sky-300">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={form.password}
                    onChange={handleChange}
                    placeholder="8 caractères minimum"
                    className="field pl-10 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:text-slate-800"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="signup-confirmPassword"
                  className="mb-1.5 block text-sm font-medium text-blue-100"
                >
                  Confirmer le mot de passe <span className="text-sky-300">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="signup-confirmPassword"
                    name="confirmPassword"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={form.confirmPassword}
                    onChange={handleChange}
                    placeholder="Répétez le mot de passe"
                    className="field pl-10 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm ? 'Masquer la confirmation' : 'Afficher la confirmation'
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 transition hover:text-slate-800"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs font-medium text-rose-300">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
            </div>

            {/* Indicateurs mot de passe */}
            <div className="flex flex-wrap gap-4 text-xs text-blue-200">
              <span
                className={`inline-flex items-center gap-1.5 ${
                  hasMinLength ? 'text-emerald-300' : 'text-blue-200/80'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                Au moins 8 caractères
              </span>
              <span
                className={`inline-flex items-center gap-1.5 ${
                  passwordsMatch ? 'text-emerald-300' : 'text-blue-200/80'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
                Confirmation identique
              </span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="pill mt-2 w-full py-3 text-base disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Création du compte…
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Créer mon compte
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-blue-100">
            Vous avez déjà un compte ?{' '}
            <Link
              to="/login"
              className="font-semibold text-sky-300 underline decoration-sky-300/50 underline-offset-4 transition hover:text-white"
            >
              Se connecter
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
