import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminPaiementsPage() {
  return (
    <PagePlaceholder
      ticket="FE-08"
      title="Tous les paiements et remboursements"
      route="/admin/paiements"
      access="Gestionnaire"
      description="Suivi global des paiements du club et remboursement d’un paiement réussi (ce qui annule l’abonnement associé)."
      features={[
        'Liste paginée de tous les paiements via GET /api/paiements',
        'Action « Rembourser » via POST /api/paiements/:id/remboursement',
        'Gestion du conflit 409 si le paiement a déjà été remboursé',
      ]}
    />
  );
}
