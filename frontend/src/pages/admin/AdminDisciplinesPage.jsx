import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminDisciplinesPage() {
  return (
    <PagePlaceholder
      ticket="FE-07"
      title="Gestion des disciplines"
      route="/admin/disciplines"
      access="Gestionnaire"
      description="Création, modification et suppression des disciplines sportives proposées par le club."
      features={[
        'Liste complète via GET /api/disciplines',
        'Ajout (POST /api/disciplines) et édition (PATCH /api/disciplines/:id)',
        'Suppression (DELETE /api/disciplines/:id) avec gestion du conflit 409 si encore utilisée',
      ]}
    />
  );
}
