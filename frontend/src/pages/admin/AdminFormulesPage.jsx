import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminFormulesPage() {
  return (
    <PagePlaceholder
      ticket="FE-08"
      title="Gestion des formules"
      route="/admin/formules"
      access="Gestionnaire"
      description="Création, édition et désactivation des formules d’abonnement (une formule souscrite est désactivée, jamais supprimée)."
      features={[
        'Affichage de toutes les formules (actives et inactives) via GET /api/formules/toutes',
        'Création (POST /api/formules) avec durée 1/3/6/12 mois, prix en DA, quota et disciplines',
        'Édition et désactivation via PATCH /api/formules/:id',
      ]}
    />
  );
}
