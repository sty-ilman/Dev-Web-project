import { useParams } from 'react-router-dom';
import { PagePlaceholder } from '../../components/PagePlaceholder';

export function AdminSeanceDetailPage() {
  const { id } = useParams();

  return (
    <PagePlaceholder
      ticket="FE-09"
      title={`Inscrits de la séance #${id}`}
      route="/admin/seances/:id"
      access="Gestionnaire"
      description="Consultation de la liste des adhérents inscrits et de la liste d’attente pour n’importe quelle séance."
      features={[
        'Chargement des inscrits et de la file d’attente via GET /api/seances/:id/inscrits',
        'Affichage des statuts, positions d’attente et présences',
        'Possibilité d’annuler la séance avec notification des participants',
      ]}
    />
  );
}
