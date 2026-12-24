import { PagePlaceholder } from '../../components/PagePlaceholder';

export function PaiementsPage() {
  return (
    <PagePlaceholder
      ticket="FE-04"
      title="Mes paiements et reçus"
      route="/paiements"
      access="Adhérent"
      description="Historique de vos paiements avec statut, 4 derniers chiffres de carte et reçus numérotés (REC-YYYY-XXXXXX)."
      features={[
        'Liste paginée depuis GET /api/paiements/moi',
        'Affichage des statuts (réussi, refusé, erreur, remboursé)',
        'Consultation détaillée de chaque reçu de paiement',
      ]}
    />
  );
}
