import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminCoachsPage() {
  return (
    <PagePlaceholder
      ticket="FE-07"
      title="Gestion des coachs"
      route="/admin/coachs"
      access="Gestionnaire"
      description="Liste, création et modification des comptes coachs du club."
      features={[
        'Liste des coachs via GET /api/coachs',
        'Création d’un coach via POST /api/coachs',
        'Modification des informations d’un coach via PATCH /api/coachs/:id',
      ]}
    />
  );
}
