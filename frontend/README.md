# Frontend — mʊv+ (React + Vite + Tailwind CSS)

Interface Web du club sportif **mʊv+** (React 19, Vite 8, React Router, Axios, Tailwind CSS v4).

## Démarrage rapide

```bash
cd frontend
npm install
npm run dev
```

L'application démarre sur `http://localhost:5173`.

Par défaut, toutes les requêtes vers `/api` sont relayées par le proxy Vite vers `http://localhost:3000` (configurable en copiant `.env.example` vers `.env`).

## Scripts disponibles

- `npm run dev` : serveur de développement avec HMR
- `npm run lint` : vérification ESLint
- `npm run build` : compilation de production (`dist/`)
- `npm run preview` : prévisualisation du build de production

## Architecture (`src/`)

- `api/client.js` : instance Axios (`/api`), injection du JWT `Bearer`, rafraîchissement automatique sur `401` (`POST /api/auth/refresh`), helper `withIdempotencyKey()`, normalisation d'erreur `extractApiError()` (préserve `402`, `403`, `409`, `502`) et `unwrapPaginated()` (`{ total, page, limite, donnees }`)
- `api/auth.js` : appels `/auth/signup`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/moi`
- `constants/roles.js` : rôles (`adherent`, `coach`, `gestionnaire`), libellés et routes par défaut
- `context/AuthProvider.jsx` & `hooks/useAuth.js` : état de session global et compteur de notifications non lues
- `components/ProtectedRoute.jsx` & `GuestOnlyRoute.jsx` : protection des routes par authentification et rôle
- `components/Navbar.jsx` & `layouts/MainLayout.jsx` : mise en page et navigation adaptées au rôle
- `pages/` : pages organisées par espace (`public/`, `auth/`, `account/`, `adherent/`, `coach/`, `admin/`, `errors/`)
