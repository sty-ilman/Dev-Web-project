import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminSallesPage() {
  return (
    <PagePlaceholder
      ticket="FE-07"
      title="Gestion des salles"
      route="/admin/salles"
      access="Gestionnaire"
      description="Administration des salles du club et de leur capacité maximale."
      features={[
        'Liste complète via GET /api/salles',
        'Ajout (POST /api/salles) et édition du nom/capacité (PATCH /api/salles/:id)',
        'Suppression (DELETE /api/salles/:id) avec gestion du conflit 409 si utilisée',
      ]}
    />
  );
}
