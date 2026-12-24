import { PagePlaceholder } from '../../components/PagePlaceholder';

export function FormulesPage() {
  return (
    <PagePlaceholder
      ticket="FE-03"
      title="Formules d’abonnement"
      route="/formules"
      access="Public (bouton Souscrire pour les adhérents)"
      description="Catalogue des formules actives avec durée (1, 3, 6 ou 12 mois), prix en DA, quota hebdomadaire et disciplines incluses."
      features={[
        'Afficher les formules actives récupérées depuis GET /api/formules',
        'Afficher les disciplines incluses, la durée, le prix (DA) et la limite hebdomadaire ou illimitée',
        'Bouton « Souscrire » visible pour les adhérents (POST /api/abonnements)',
      ]}
    />
  );
}
