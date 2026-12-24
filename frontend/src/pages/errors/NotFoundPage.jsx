import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-lg px-5 py-16 text-center">
      <div className="glass p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-300/35">
          <Compass className="h-6 w-6" />
        </div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-sky-300">
          Erreur 404
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-white">Page introuvable</h1>
        <p className="mt-2 text-sm text-blue-100">
          La page que vous recherchez n’existe pas ou a été déplacée.
        </p>
        <div className="mt-6">
          <Link to="/" className="pill">
            Retour à l’accueil
          </Link>
        </div>
      </div>
    </section>
  );
}
