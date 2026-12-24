import { useParams } from 'react-router-dom';
import { PagePlaceholder } from '../../components/PagePlaceholder';

export function PaiementPage() {
  const { id } = useParams();

  return (
    <PagePlaceholder
      ticket="FE-04"
      title={`Paiement de l’abonnement #${id}`}
      route="/abonnements/:id/paiement"
      access="Adhérent"
      description="Formulaire de paiement simulé par carte bancaire avec validation Luhn et en-tête Idempotency-Key."
      features={[
        'Champs numéro de carte (16 chiffres, Luhn), date d’expiration future et CVC (3 chiffres)',
        'Envoi de l’en-tête Idempotency-Key via withIdempotencyKey() pour éviter tout double paiement',
        'Gestion explicite des réponses 402 (refusé + motif), 502 (erreur technique) et affichage du reçu en cas de succès',
      ]}
    />
  );
}
