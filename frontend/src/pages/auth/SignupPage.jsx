import { PagePlaceholder } from '../../components/PagePlaceholder';

export function SignupPage() {
  return (
    <PagePlaceholder
      ticket="FE-02"
      title="Créer un compte"
      route="/signup"
      access="Visiteur uniquement"
      description="Formulaire d’inscription d’un nouvel adhérent relié à POST /api/auth/signup."
      features={[
        'Champs nom, prénom, e-mail, téléphone (optionnel), date de naissance (optionnel) et mot de passe',
        'Gestion du conflit 409 si l’adresse e-mail existe déjà',
        'Redirection vers la connexion ou l’espace adhérent après inscription',
      ]}
    />
  );
}
