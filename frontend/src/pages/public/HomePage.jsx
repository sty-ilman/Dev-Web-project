import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultRouteForRole, ROLE_LABELS } from '../../constants/roles';

const ACTIVITIES = [
  {
    title: 'Musculation',
    description: 'Force et technique sur le plateau.',
    image: '/images/musculation.jpg',
    objectPosition: '50% 20%',
  },
  {
    title: 'Fitness',
    description: 'Cardio en groupe et en rythme.',
    image: '/images/fitness.jpg',
    objectPosition: '50% 55%',
  },
  {
    title: 'Natation',
    description: 'Lignes d’eau et perfectionnement.',
    image: '/images/natation.jpg',
    objectPosition: '50% 20%',
  },
  {
    title: 'Arts martiaux',
    description: 'Discipline, réflexes et confiance.',
    image: '/images/arts-martiaux.jpg',
    objectPosition: '50% 20%',
  },
  {
    title: 'Yoga',
    description: 'Souplesse et respiration.',
    image: '/images/yoga.jpg',
    objectPosition: '50% 45%',
  },
];

const CONTACT_CARDS = [
  { label: 'Adresse', value: 'Azazga, Algérie' },
  { label: 'Horaires', value: 'Samedi au jeudi, 07:00 à 22:00' },
  { label: 'Téléphone', value: '0000 00 00 00' },
];

export function HomePage() {
  const { isAuthenticated, role } = useAuth();
  const { hash } = useLocation();
  const [heroImgUrl, setHeroImgUrl] = useState(null);

  useEffect(() => {
    return () => {
      if (heroImgUrl) URL.revokeObjectURL(heroImgUrl);
    };
  }, [heroImgUrl]);

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }, [hash]);

  function handleAthleteUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setHeroImgUrl(URL.createObjectURL(file));
  }

  return (
    <div id="accueil">
      {/* Hero signature mʊv+ */}
      <header className="hero relative min-h-[92vh] overflow-hidden">
        <h1 className="relative mt-2 text-center text-[13vw] font-black uppercase leading-[0.88] tracking-tight text-blue-50 lg:text-[9.5rem]">
          Plus forts
          <br />
          ensemble
        </h1>

        {/* Silhouette athlete transparente au premier plan devant le titre */}
        <label
          title="Cliquer pour remplacer la photo d’athlète"
          className="athlete absolute bottom-0 left-1/2 z-10 flex h-[76%] w-[92%] max-w-2xl -translate-x-1/2 cursor-pointer items-center justify-center pb-28"
        >
          <img
            src={heroImgUrl || '/images/hero-athlete.webp'}
            alt="Athlète en pompes"
            className="h-full max-h-[540px] w-full object-contain object-bottom drop-shadow-2xl"
          />
          <input
            type="file"
            accept="image/*"
            onChange={handleAthleteUpload}
            className="sr-only"
          />
        </label>

        {/* CTA droite */}
        <div className="relative z-20 mx-auto mt-[52vh] max-w-xs px-5 text-center lg:absolute lg:right-[7%] lg:top-[55%] lg:mt-0 lg:text-left">
          <p className="mb-4 text-sm text-blue-100">
            Musculation, fitness, natation, arts martiaux et yoga. Réservez votre place en un clic.
          </p>
          {isAuthenticated ? (
            <Link to={getDefaultRouteForRole(role)} className="pill px-7 py-3">
              Mon espace {ROLE_LABELS[role] || ''} ↗
            </Link>
          ) : (
            <Link to="/formules" className="pill px-7 py-3">
              Commencer ↗
            </Link>
          )}
        </div>

        {/* Lien planning gauche */}
        <Link
          to="/planning"
          className="absolute left-[6%] top-[62%] z-20 hidden items-center gap-3 text-xs transition hover:opacity-90 lg:flex"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sky-500 text-white">
            ▶
          </span>
          <span>
            <b className="block text-white">Voir le planning</b>
            <span className="text-blue-200">Les séances de la semaine</span>
          </span>
        </Link>

        {/* 3 cartes flottantes du bas */}
        <div className="relative z-20 mx-auto grid max-w-6xl items-end gap-3 px-5 py-5 md:grid-cols-[1fr_1.7fr_1.1fr] lg:absolute lg:inset-x-0 lg:bottom-6 lg:py-0">
          <div className="glass p-4">
            <b className="text-3xl font-extrabold">420+</b>
            <p className="mb-3 text-sm text-blue-100">Adhérents actifs</p>
            <div className="flex -space-x-2">
              <i className="av bg-sky-600">SA</i>
              <i className="av bg-indigo-500">YB</i>
              <i className="av bg-cyan-600">LK</i>
              <Link
                to="/signup"
                aria-label="Créer un compte"
                className="av bg-white text-blue-700 transition hover:scale-105"
              >
                +
              </Link>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-100 p-4 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between text-sm">
              <span>Mon assiduité</span>
              <b className="text-2xl font-extrabold">–</b>
            </div>
            <div className="my-2 h-2 rounded-full bg-slate-300">
              <div className="h-2 w-0 rounded-full bg-blue-600 transition-all" />
            </div>
            <div className="grid grid-cols-3 divide-x divide-slate-300 text-xs text-slate-500">
              <div className="px-2">
                Réservations
                <b className="block text-lg text-slate-900">0</b>
              </div>
              <div className="px-2">
                En attente
                <b className="block text-lg text-slate-900">0</b>
              </div>
              <div className="px-2">
                Présences
                <b className="block text-lg text-slate-900">0</b>
              </div>
            </div>
          </div>

          <div className="glass flex items-center gap-3 p-4">
            <i className="av h-16 w-16 bg-slate-800 text-lg text-white">AM</i>
            <div className="text-sm">
              <p className="text-xs text-blue-200">Votre coach</p>
              <b>Amine M.</b>
              <p className="text-xs text-blue-200">Préparation physique</p>
            </div>
          </div>
        </div>
      </header>

      {/* Sections Accueil : Activités (photos) & Contact */}
      <div className="mx-auto max-w-6xl space-y-20 px-5 py-16">
        <section id="activites">
          <h2 className="section-title">Nos activités</h2>
          <p className="sub">Cinq disciplines, un seul abonnement à choisir.</p>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-5">
            {ACTIVITIES.map((item) => (
              <Link
                key={item.title}
                to="/planning"
                className="glass block p-5 transition-colors hover:bg-white/20"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="h-52 w-full rounded-xl object-cover"
                  style={{ objectPosition: item.objectPosition }}
                />
                <b className="mt-3 block text-xl">{item.title}</b>
                <p className="text-sm text-blue-200">{item.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section id="contact">
          <h2 className="section-title">Nous contacter</h2>
          <p className="sub">Coordonnées du club mʊv+.</p>
          <div className="grid gap-4 md:grid-cols-3">
            {CONTACT_CARDS.map((card) => (
              <div key={card.label} className="glass p-5">
                <b>{card.label}</b>
                <p className="text-blue-100">{card.value}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
