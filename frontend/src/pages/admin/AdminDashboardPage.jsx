import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminDashboardPage() {
  return (
    <PagePlaceholder
      ticket="FE-10"
      title="Tableau de bord"
      route="/admin/dashboard"
      access="Gestionnaire"
      description="Indicateurs mensuels du club : chiffre d’affaires, adhérents actifs, renouvellements, taux de remplissage et d’absence."
      features={[
        'Sélecteur de mois relié à GET /api/tableau-de-bord?mois=YYYY-MM',
        'Cartes KPI : chiffre d’affaires (paiements - remboursements), adhérents actifs, nouveaux abonnements, expirations sous 30 jours',
        'Taux de remplissage moyen par discipline et par créneau horaire, taux d’absence',
      ]}
    />
  );
}
