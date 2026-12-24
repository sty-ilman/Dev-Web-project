import { PagePlaceholder } from '../../components/PagePlaceholder';

export function CoachSeancesPage() {
  return (
    <PagePlaceholder
      ticket="FE-06"
      title="Mes séances (Coach)"
      route="/coach/seances"
      access="Coach"
      description="Liste des séances animées par le coach avec accès rapide à la feuille de présence et à l’annulation."
      features={[
        'Liste des séances du coach via GET /api/seances/moi',
        'Statut de chaque séance (programmée / annulée) et nombre d’inscrits',
        'Lien direct vers /coach/seances/:id pour gérer les présences ou annuler',
      ]}
    />
  );
}
