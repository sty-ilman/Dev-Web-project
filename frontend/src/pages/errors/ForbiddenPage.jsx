import { Link, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultRouteForRole, ROLE_LABELS } from '../../constants/roles';

export function ForbiddenPage() {
  const { role, isAuthenticated } = useAuth();
  const location = useLocation();
  const requiredRoles = location.state?.requiredRoles || [];

  return (
    <section className="mx-auto max-w-lg px-5 py-16 text-center">
      <div className="glass p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300 ring-1 ring-rose-400/35">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-rose-300">
          Erreur 403
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-white">Accès refusé</h1>
        <p className="mt-2 text-sm text-blue-100">
          Vous n’avez pas les droits nécessaires pour accéder à cette page.
        </p>

        {requiredRoles.length > 0 && (
          <p className="mt-3 text-xs text-blue-200">
            Rôle requis :{' '}
            <span className="font-semibold text-white">
              {requiredRoles.map((r) => ROLE_LABELS[r] || r).join(', ')}
            </span>
          </p>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to={isAuthenticated ? getDefaultRouteForRole(role) : '/'}
            className="pill"
          >
            Retour à mon espace
          </Link>
          <Link to="/" className="ghost-pill">
            Accueil
          </Link>
        </div>
      </div>
    </section>
  );
}
