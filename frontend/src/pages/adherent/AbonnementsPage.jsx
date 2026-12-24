import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AbonnementsPage() {
  return (
    <PagePlaceholder
      ticket="FE-03"
      title="Mes abonnements"
      route="/abonnements"
      access="Adhérent"
      description="Suivi de vos abonnements (en attente de paiement, actif, expiré, annulé) et renouvellement anticipé dans les 15 derniers jours."
      features={[
        'Liste des abonnements via GET /api/abonnements/moi',
        'Lien direct vers le paiement si le statut est en_attente_paiement',
        'Bouton de renouvellement anticipé disponible dans les 15 derniers jours',
      ]}
    />
  );
}
