import { Navigate, Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getDefaultRouteForRole } from '../constants/roles';

/**
 * Reserve les pages /login et /signup aux visiteurs non connectes.
 */
export function GuestOnlyRoute({ children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-blue-100">
        <Loader2 className="h-7 w-7 animate-spin text-sky-300" />
        <p className="text-sm font-medium">Chargement…</p>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForRole(user?.role)} replace />;
  }

  return children ?? <Outlet />;
}
