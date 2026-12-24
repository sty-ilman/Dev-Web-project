export const ROLES = Object.freeze({
  ADHERENT: 'adherent',
  COACH: 'coach',
  GESTIONNAIRE: 'gestionnaire',
});

export const ALL_AUTHENTICATED_ROLES = Object.freeze([
  ROLES.ADHERENT,
  ROLES.COACH,
  ROLES.GESTIONNAIRE,
]);

export const ROLE_LABELS = Object.freeze({
  [ROLES.ADHERENT]: 'Adhérent',
  [ROLES.COACH]: 'Coach',
  [ROLES.GESTIONNAIRE]: 'Gestionnaire',
});

export const ROLE_BADGE_CLASSES = Object.freeze({
  [ROLES.ADHERENT]: 'bg-sky-400/20 text-sky-200 ring-1 ring-inset ring-sky-300/40',
  [ROLES.COACH]: 'bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-300/40',
  [ROLES.GESTIONNAIRE]: 'bg-indigo-400/25 text-indigo-100 ring-1 ring-inset ring-indigo-300/40',
});

export function getDefaultRouteForRole(role) {
  switch (role) {
    case ROLES.GESTIONNAIRE:
      return '/admin/dashboard';
    case ROLES.COACH:
      return '/coach/seances';
    case ROLES.ADHERENT:
      return '/planning';
    default:
      return '/';
  }
}
