import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthProvider';
import { ALL_AUTHENTICATED_ROLES, ROLES } from './constants/roles';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { GuestOnlyRoute } from './components/GuestOnlyRoute';

// Public
import { HomePage } from './pages/public/HomePage';
import { FormulesPage } from './pages/public/FormulesPage';
import { PlanningPage } from './pages/public/PlanningPage';

// Auth
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';

// Compte (tout utilisateur connecte)
import { ProfilPage } from './pages/account/ProfilPage';
import { NotificationsPage } from './pages/account/NotificationsPage';

// Adherent
import { AbonnementsPage } from './pages/adherent/AbonnementsPage';
import { PaiementPage } from './pages/adherent/PaiementPage';
import { PaiementsPage } from './pages/adherent/PaiementsPage';
import { InscriptionsPage } from './pages/adherent/InscriptionsPage';

// Coach
import { CoachSeancesPage } from './pages/coach/CoachSeancesPage';
import { CoachSeanceDetailPage } from './pages/coach/CoachSeanceDetailPage';

// Gestionnaire
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminDisciplinesPage } from './pages/admin/AdminDisciplinesPage';
import { AdminSallesPage } from './pages/admin/AdminSallesPage';
import { AdminCoachsPage } from './pages/admin/AdminCoachsPage';
import { AdminFormulesPage } from './pages/admin/AdminFormulesPage';
import { AdminSeancesPage } from './pages/admin/AdminSeancesPage';
import { AdminSeanceDetailPage } from './pages/admin/AdminSeanceDetailPage';
import { AdminPaiementsPage } from './pages/admin/AdminPaiementsPage';

// Erreurs
import { ForbiddenPage } from './pages/errors/ForbiddenPage';
import { NotFoundPage } from './pages/errors/NotFoundPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            {/* Routes publiques */}
            <Route path="/" element={<HomePage />} />
            <Route path="/formules" element={<FormulesPage />} />
            <Route path="/planning" element={<PlanningPage />} />

            {/* Routes reservees aux visiteurs */}
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
            </Route>

            {/* Routes pour tout utilisateur authentifie */}
            <Route element={<ProtectedRoute allowedRoles={ALL_AUTHENTICATED_ROLES} />}>
              <Route path="/profil" element={<ProfilPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
            </Route>

            {/* Routes Adherent */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.ADHERENT]} />}>
              <Route path="/abonnements" element={<AbonnementsPage />} />
              <Route path="/abonnements/:id/paiement" element={<PaiementPage />} />
              <Route path="/paiements" element={<PaiementsPage />} />
              <Route path="/inscriptions" element={<InscriptionsPage />} />
            </Route>

            {/* Routes Coach */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.COACH]} />}>
              <Route path="/coach/seances" element={<CoachSeancesPage />} />
              <Route path="/coach/seances/:id" element={<CoachSeanceDetailPage />} />
            </Route>

            {/* Routes Gestionnaire */}
            <Route element={<ProtectedRoute allowedRoles={[ROLES.GESTIONNAIRE]} />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/disciplines" element={<AdminDisciplinesPage />} />
              <Route path="/admin/salles" element={<AdminSallesPage />} />
              <Route path="/admin/coachs" element={<AdminCoachsPage />} />
              <Route path="/admin/formules" element={<AdminFormulesPage />} />
              <Route path="/admin/seances" element={<AdminSeancesPage />} />
              <Route path="/admin/seances/:id" element={<AdminSeanceDetailPage />} />
              <Route path="/admin/paiements" element={<AdminPaiementsPage />} />
            </Route>

            {/* Pages d'erreur */}
            <Route path="/acces-refuse" element={<ForbiddenPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
