import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

/**
 * Protege une route selon l'authentification et, si fourni, la liste des roles autorises.
 */
export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-blue-100">
        <Loader2 className="h-7 w-7 animate-spin text-sky-300" />
        <p className="text-sm font-medium">Vérification de votre session…</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return (
      <Navigate
        to="/acces-refuse"
        replace
        state={{ from: location, requiredRoles: allowedRoles }}
      />
    );
  }

  return children ?? <Outlet />;
}
