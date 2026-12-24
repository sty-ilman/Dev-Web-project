import { Link } from 'react-router-dom';
import { ArrowLeft, Wrench } from 'lucide-react';

export function PagePlaceholder({
  ticket,
  title,
  route,
  access,
  description,
  features = [],
}) {
  return (
    <section className="mx-auto max-w-4xl px-5 py-14">
      <div className="glass p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3 py-1 text-xs font-semibold text-sky-200 ring-1 ring-inset ring-sky-300/35">
            <Wrench className="h-3.5 w-3.5" />
            {ticket}
          </span>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-100 ring-1 ring-white/20">
            Accès : {access}
          </span>
          <code className="rounded-full bg-black/25 px-3 py-1 text-xs text-sky-200">
            {route}
          </code>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-blue-100">
          {description}
        </p>

        {features.length > 0 && (
          <div className="mt-6 rounded-2xl bg-black/20 p-5 ring-1 ring-white/15">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-sky-300">
              Fonctionnalités prévues pour ce ticket
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-blue-50">
              {features.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-300" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6">
          <Link to="/" className="ghost-pill">
            <ArrowLeft className="h-4 w-4" />
            Retour à l’accueil
          </Link>
        </div>
      </div>
    </section>
  );
}
