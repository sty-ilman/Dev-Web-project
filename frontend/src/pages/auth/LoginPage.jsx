import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, LogIn, Mail, Lock, Sparkles } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractApiError } from '../../api/client';
import { getDefaultRouteForRole } from '../../constants/roles';
import { AlertBanner } from '../../components/AlertBanner';

const DEMO_ACCOUNTS = [
  { role: 'Adhérent', email: 'adherent1@club.dz', detail: 'Fitness & Yoga · 3 séances/sem.' },
  { role: 'Coach', email: 'coach1@club.dz', detail: 'Gestion des présences & séances' },
  { role: 'Gestionnaire', email: 'gestionnaire@club.dz', detail: 'Tableau de bord & catalogue' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectMessage = location.state?.message || '';
  const prefilledEmail = location.state?.registeredEmail || '';
  const fromPath = location.state?.from?.pathname;

  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function validateForm() {
    const errors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'L’adresse e-mail est requise.';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Veuillez saisir une adresse e-mail valide.';
    }

    if (!password) {
      errors.password = 'Le mot de passe est requis.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setApiError('');

    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const loggedUser = await login({
        email: email.trim().toLowerCase(),
        password,
      });

      const safeFrom =
        fromPath && fromPath !== '/login' && fromPath !== '/signup' ? fromPath : null;
      navigate(safeFrom || getDefaultRouteForRole(loggedUser?.role), { replace: true });
    } catch (error) {
      const parsed = extractApiError(error);
      if (parsed.status === 401) {
        setApiError(parsed.data?.message || 'Adresse e-mail ou mot de passe incorrect.');
      } else {
        setApiError(parsed.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleFillDemo(demoEmail) {
    setEmail(demoEmail);
    setPassword('Password123!');
    setFieldErrors({});
    setApiError('');
  }

  return (
    <div className="hero min-h-[calc(100vh-76px)] px-5 py-12 md:py-16">
      <div className="mx-auto grid max-w-5xl items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Formulaire principal */}
        <section className="glass p-6 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-300">
            Espace membre mʊv+
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl">
            Connexion
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Accédez à votre planning, vos réservations, votre abonnement ou votre espace de gestion.
          </p>

          {redirectMessage && (
            <AlertBanner variant="success" className="mt-5">
              {redirectMessage}
            </AlertBanner>
          )}

          {apiError && (
            <AlertBanner variant="error" className="mt-5">
              {apiError}
            </AlertBanner>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-blue-100">
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                  }}
                  placeholder="nom@club.dz"
                  className="field pl-10"
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-rose-300">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-blue-100"
              >
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                  placeholder="••••••••"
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

            <button
              type="submit"
              disabled={submitting}
              className="pill mt-2 w-full py-3 text-base disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connexion en cours…
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" />
                  Se connecter
                </>
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-blue-100">
            Pas encore de compte ?{' '}
            <Link
              to="/signup"
              className="font-semibold text-sky-300 underline decoration-sky-300/50 underline-offset-4 transition hover:text-white"
            >
              Créer un compte adhérent
            </Link>
          </p>
        </section>

        {/* Panneau comptes de test (seed backend) */}
        <aside className="glass p-6">
          <div className="flex items-center gap-2 text-sky-300">
            <Sparkles className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Comptes de démonstration
            </span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold text-white">Tester selon un rôle</h2>
          <p className="mt-1 text-sm text-blue-200">
            Comptes pré-remplis par le script de seed du backend (mot de passe :{' '}
            <code className="rounded bg-white/15 px-1.5 py-0.5 text-xs text-white">
              Password123!
            </code>
            ).
          </p>

          <div className="mt-5 space-y-2.5">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => handleFillDemo(account.email)}
                className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/10 p-3.5 text-left ring-1 ring-white/15 transition hover:bg-white/20"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white">{account.role}</span>
                    <span className="truncate text-xs text-sky-200">{account.email}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-blue-200">{account.detail}</p>
                </div>
                <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white">
                  Remplir
                </span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
