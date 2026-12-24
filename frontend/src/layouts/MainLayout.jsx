import { Outlet } from 'react-router-dom';
import { Navbar } from '../components/Navbar';

export function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#06275c] text-white">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-white/10 py-8 text-center text-sm text-blue-200">
        <span className="font-black italic text-white">
          mʊv<span className="text-sky-300">+</span>
        </span>
        , club sportif · Musculation, Fitness, Natation, Arts martiaux &amp; Yoga
      </footer>
    </div>
  );
}
