import { PagePlaceholder } from '../../components/PagePlaceholder';

export function PlanningPage() {
  return (
    <PagePlaceholder
      ticket="FE-05"
      title="Planning hebdomadaire"
      route="/planning"
      access="Public (inscription / désinscription pour les adhérents)"
      description="Consultation des séances de la semaine filtrables par discipline, avec le nombre de places restantes."
      features={[
        'Navigation par semaine et filtre par discipline (GET /api/seances)',
        'Affichage du coach, de la salle, de l’horaire et des places restantes',
        'Actions S’inscrire / Rejoindre la liste d’attente / Se désinscrire pour les adhérents',
      ]}
    />
  );
}
