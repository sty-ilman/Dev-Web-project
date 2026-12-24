import { PagePlaceholder } from '../../components/PagePlaceholder';

export function NotificationsPage() {
  return (
    <PagePlaceholder
      ticket="FE-10"
      title="Notifications"
      route="/notifications"
      access="Tout utilisateur connecté"
      description="Liste des notifications (promotion liste d’attente, séance annulée, expiration dans 7 jours, remboursement) avec marquage comme lue."
      features={[
        'Chargement des notifications via GET /api/notifications',
        'Action « Marquer comme lue » via PATCH /api/notifications/:id/lue',
        'Mise à jour du compteur de non lues dans la barre de navigation',
      ]}
    />
  );
}
