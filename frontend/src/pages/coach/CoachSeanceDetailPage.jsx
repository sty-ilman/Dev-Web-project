import { useParams } from 'react-router-dom';
import { PagePlaceholder } from '../../components/PagePlaceholder';

export function CoachSeanceDetailPage() {
  const { id } = useParams();

  return (
    <PagePlaceholder
      ticket="FE-06"
      title={`Gestion de la séance #${id}`}
      route="/coach/seances/:id"
      access="Coach"
      description="Liste des inscrits et de la liste d’attente, pointage des présences/absences et annulation de la séance."
      features={[
        'Affichage des inscrits et de la liste d’attente via GET /api/seances/:id/inscrits',
        'Marquage présent / absent à partir du début de la séance via PUT /api/seances/:id/presences (409 avant le début)',
        'Bouton d’annulation de la séance avec notification automatique via POST /api/seances/:id/annulation',
      ]}
    />
  );
}
