import { PagePlaceholder } from '../../components/PagePlaceholder';

export function InscriptionsPage() {
  return (
    <PagePlaceholder
      ticket="FE-05"
      title="Mes inscriptions"
      route="/inscriptions"
      access="Adhérent"
      description="Liste de vos séances à venir et passées, position en liste d’attente et désinscription (jusqu’à 2 h avant le début)."
      features={[
        'Séparation entre inscriptions à venir et historique passé (GET /api/inscriptions/moi)',
        'Affichage du statut (inscrit, en attente + position, désinscrit) et de la présence',
        'Bouton « Se désinscrire » avec gestion du blocage 409 à moins de 2 heures',
      ]}
    />
  );
}
