import { PagePlaceholder } from '../../components/PagePlaceholder';

export function ProfilPage() {
  return (
    <PagePlaceholder
      ticket="FE-02"
      title="Mon profil"
      route="/profil"
      access="Tout utilisateur connecté"
      description="Consultation et modification des informations personnelles ainsi que du mot de passe."
      features={[
        'Affichage des données actuelles depuis GET /api/auth/moi',
        'Édition du profil (nom, prénom, téléphone, date de naissance) via PATCH /api/auth/moi',
        'Changement sécurisé du mot de passe',
      ]}
    />
  );
}
