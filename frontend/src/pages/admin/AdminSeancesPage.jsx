import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminSeancesPage() {
  return (
    <PagePlaceholder
      ticket="FE-09"
      title="Gestion des séances"
      route="/admin/seances"
      access="Gestionnaire"
      description="Création de séances ponctuelles ou hebdomadaires récurrentes, détection des conflits coach/salle et annulation."
      features={[
        'Création ponctuelle ou récurrente (recurrence: { jusquAu }) via POST /api/seances',
        'Affichage précis de la séance en conflit en cas de réponse 409 (coach ou salle occupé)',
        'Annulation d’une séance via POST /api/seances/:id/annulation et accès aux inscrits',
      ]}
    />
  );
}
