import { PagePlaceholder } from '../../components/PagePlaceholder';

export function LoginPage() {
  return (
    <PagePlaceholder
      ticket="FE-02"
      title="Connexion"
      route="/login"
      access="Visiteur uniquement"
      description="Formulaire de connexion par e-mail et mot de passe relié à POST /api/auth/login."
      features={[
        'Validation des champs e-mail et mot de passe',
        'Stockage du JWT via useAuth().login() et redirection selon le rôle',
        'Affichage clair des erreurs d’identifiants invalides',
      ]}
    />
  );
}
