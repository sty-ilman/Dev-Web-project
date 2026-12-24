import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LogOut, Menu, User, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ROLES, ROLE_BADGE_CLASSES, ROLE_LABELS } from '../constants/roles';

const NAV_LINKS_BY_ROLE = {
  visitor: [
    { to: '/', label: 'Accueil', end: true },
    { to: '/#activites', label: 'Activités', hash: '#activites' },
    { to: '/formules', label: 'Formules' },
    { to: '/planning', label: 'Planning' },
    { to: '/#contact', label: 'Contact', hash: '#contact' },
  ],
  [ROLES.ADHERENT]: [
    { to: '/', label: 'Accueil', end: true },
    { to: '/formules', label: 'Formules' },
    { to: '/planning', label: 'Planning' },
    { to: '/abonnements', label: 'Abonnements' },
    { to: '/inscriptions', label: 'Inscriptions' },
    { to: '/paiements', label: 'Paiements' },
  ],
  [ROLES.COACH]: [
    { to: '/', label: 'Accueil', end: true },
    { to: '/coach/seances', label: 'Présences' },
    { to: '/planning', label: 'Planning' },
  ],
  [ROLES.GESTIONNAIRE]: [
    { to: '/admin/dashboard', label: 'Tableau de bord' },
    { to: '/admin/seances', label: 'Séances' },
    { to: '/admin/formules', label: 'Formules' },
    { to: '/admin/paiements', label: 'Paiements' },
  ],
};

const ADMIN_CATALOG_LINKS = [
  { to: '/admin/disciplines', label: 'Disciplines' },
  { to: '/admin/salles', label: 'Salles' },
  { to: '/admin/coachs', label: 'Coachs' },
];

function linkStyle(isActive) {
  return [
    'py-1 text-sm transition-colors whitespace-nowrap',
    isActive ? 'font-bold text-white' : 'text-blue-100 hover:text-white',
  ].join(' ');
}

export function Navbar() {
  const { user, role, isAuthenticated, unreadNotifications, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const adminMenuRef = useRef(null);

  const primaryLinks = isAuthenticated
    ? NAV_LINKS_BY_ROLE[role] || NAV_LINKS_BY_ROLE.visitor
    : NAV_LINKS_BY_ROLE.visitor;

  const isGestionnaire = isAuthenticated && role === ROLES.GESTIONNAIRE;

  useEffect(() => {
    function handleOutsideClick(event) {
      if (adminMenuRef.current && !adminMenuRef.current.contains(event.target)) {
        setAdminMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  async function handleLogout() {
    setMobileOpen(false);
    setAdminMenuOpen(false);
    await logout();
    navigate('/login');
  }

  function renderNavItem(item, onClick) {
    if (item.hash) {
      const active = location.pathname === '/' && location.hash === item.hash;
      return (
        <Link
          key={item.to}
          to={item.to}
          onClick={onClick}
          className={linkStyle(active)}
        >
          {item.label}
        </Link>
      );
    }

    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={Boolean(item.end)}
        onClick={onClick}
        className={({ isActive }) => {
          const homeHashActive =
            item.to === '/' && location.pathname === '/' && Boolean(location.hash);
          return linkStyle(isActive && !homeHashActive);
        }}
      >
        {item.label}
      </NavLink>
    );
  }

  const displayName = user
    ? [user.prenom, user.nom].filter(Boolean).join(' ') || user.email
    : '';

  return (
    <nav className="sticky top-0 z-40 bg-[#06275c] px-5 py-4">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        {/* Marque mʊv+ */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="text-3xl font-black italic tracking-tight text-white"
        >
          mʊv<span className="text-sky-300">+</span>
        </Link>

        {/* Navigation desktop */}
        <div className="hidden items-center gap-5 md:flex" aria-label="Navigation principale">
          {primaryLinks.map((item) => renderNavItem(item))}

          {isGestionnaire && (
            <div className="relative" ref={adminMenuRef}>
              <button
                type="button"
                onClick={() => setAdminMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 py-1 text-sm text-blue-100 transition-colors hover:text-white"
                aria-expanded={adminMenuOpen}
                aria-haspopup="menu"
              >
                Ressources
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${adminMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {adminMenuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 mt-2 w-44 rounded-2xl border border-white/20 bg-[#083276] p-1.5 shadow-2xl backdrop-blur-md"
                >
                  {ADMIN_CATALOG_LINKS.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setAdminMenuOpen(false)}
                      className={({ isActive }) =>
                        [
                          'block rounded-xl px-3 py-2 text-sm transition-colors',
                          isActive
                            ? 'bg-white/20 font-semibold text-white'
                            : 'text-blue-100 hover:bg-white/10 hover:text-white',
                        ].join(' ')
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions utilisateur desktop */}
        <div className="hidden items-center gap-2.5 md:flex">
          {isAuthenticated ? (
            <>
              <NavLink
                to="/notifications"
                aria-label="Notifications"
                className={({ isActive }) =>
                  [
                    'relative inline-flex h-10 w-10 items-center justify-center rounded-full ring-1 transition-colors',
                    isActive
                      ? 'bg-white/20 text-white ring-white/40'
                      : 'bg-white/10 text-blue-100 ring-white/20 hover:bg-white/20 hover:text-white',
                  ].join(' ')
                }
              >
                <Bell className="h-4 w-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white ring-2 ring-[#06275c]">
                    {unreadNotifications > 99 ? '99+' : unreadNotifications}
                  </span>
                )}
              </NavLink>

              <NavLink
                to="/profil"
                className={({ isActive }) =>
                  [
                    'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm ring-1 transition-colors',
                    isActive
                      ? 'bg-white/20 text-white ring-white/40'
                      : 'bg-white/10 text-blue-50 ring-white/20 hover:bg-white/15',
                  ].join(' ')
                }
              >
                <User className="h-4 w-4 text-sky-300" />
                <span className="max-w-[130px] truncate font-medium">{displayName}</span>
                {role && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      ROLE_BADGE_CLASSES[role] || 'bg-white/15 text-white'
                    }`}
                  >
                    {ROLE_LABELS[role] || role}
                  </span>
                )}
              </NavLink>

              <button
                type="button"
                onClick={handleLogout}
                className="pill"
              >
                <LogOut className="h-4 w-4" />
                Déconnexion
              </button>
            </>
          ) : (
            <Link to="/login" className="pill">
              Connexion
            </Link>
          )}
        </div>

        {/* Bouton menu mobile */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20 md:hidden"
          aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Menu mobile */}
      {mobileOpen && (
        <div className="mx-auto mt-4 max-w-6xl border-t border-white/15 pt-4 md:hidden">
          <div className="flex flex-col gap-2">
            {primaryLinks.map((item) => renderNavItem(item, () => setMobileOpen(false)))}

            {isGestionnaire && (
              <>
                <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                  Ressources
                </p>
                {ADMIN_CATALOG_LINKS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => linkStyle(isActive)}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </>
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-white/15 pt-4">
            {isAuthenticated ? (
              <>
                <NavLink
                  to="/notifications"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-2 py-1 text-sm text-blue-100 hover:text-white"
                >
                  <Bell className="h-4 w-4" />
                  Notifications
                  {unreadNotifications > 0 && (
                    <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">
                      {unreadNotifications}
                    </span>
                  )}
                </NavLink>
                <NavLink
                  to="/profil"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-2 py-1 text-sm text-blue-100 hover:text-white"
                >
                  <User className="h-4 w-4" />
                  {displayName} ({ROLE_LABELS[role] || role})
                </NavLink>
                <button type="button" onClick={handleLogout} className="pill mt-2 w-full">
                  Déconnexion
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="pill w-full text-center"
              >
                Connexion
              </Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
