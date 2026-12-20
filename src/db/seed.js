
import 'dotenv/config';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import bcrypt from 'bcrypt';
import * as schema from '../models/schema.js';

const client = postgres(process.env.DATABASE_URL);
const db = drizzle(client, { schema });

// date helper: X days from now at a given hour
const at = (days, hour) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
};

async function seed() {
  // 0. Clean everything (so the seed can be run many times)
  await db.execute(sql`
    TRUNCATE notifications, inscriptions, seances, paiements, abonnements,
             formules_disciplines, formules, salles, disciplines, utilisateurs
    RESTART IDENTITY CASCADE
  `);

  // 1. Users (same password for all demo accounts)
  const hash = await bcrypt.hash('Password123!', 10);

  const [gestionnaire, coach1, coach2, adherent1, adherent2, adherent3] = await db
    .insert(schema.utilisateurs)
    .values([
      { nom: 'Admin', prenom: 'Club', email: 'gestionnaire@club.dz', motDePasseHash: hash, role: 'gestionnaire' },
      { nom: 'Benali', prenom: 'Karim', email: 'coach1@club.dz', motDePasseHash: hash, role: 'coach' },
      { nom: 'Saidi', prenom: 'Lina', email: 'coach2@club.dz', motDePasseHash: hash, role: 'coach' },
      { nom: 'Amrani', prenom: 'Sofiane', email: 'adherent1@club.dz', motDePasseHash: hash, role: 'adherent' },
      { nom: 'Hadj', prenom: 'Yasmine', email: 'adherent2@club.dz', motDePasseHash: hash, role: 'adherent' },
      { nom: 'Mebarki', prenom: 'Nadir', email: 'adherent3@club.dz', motDePasseHash: hash, role: 'adherent' },
    ])
    .returning();

  // 2. Disciplines
  const [musculation, fitness, yoga, natation] = await db
    .insert(schema.disciplines)
    .values([{ nom: 'Musculation' }, { nom: 'Fitness' }, { nom: 'Yoga' }, { nom: 'Natation' }])
    .returning();

  // 3. Rooms
  const [salleA, salleB] = await db
    .insert(schema.salles)
    .values([
      { nom: 'Salle A', capacite: 20 },
      { nom: 'Salle B', capacite: 10 },
    ])
    .returning();

  // 4. Formulas
  const [formuleMensuelle, formuleTrimestrielle, formuleAnnuelle] = await db
    .insert(schema.formules)
    .values([
      { nom: 'Mensuelle Musculation', dureeMois: 1, prix: 3000, seancesParSemaine: null },
      { nom: 'Trimestrielle Fitness + Yoga', dureeMois: 3, prix: 8000, seancesParSemaine: 3 },
      { nom: 'Annuelle Tout inclus', dureeMois: 12, prix: 25000, seancesParSemaine: null },
    ])
    .returning();

  // 5. Formulas <-> disciplines
  await db.insert(schema.formulesDisciplines).values([
    { formuleId: formuleMensuelle.id, disciplineId: musculation.id },
    { formuleId: formuleTrimestrielle.id, disciplineId: fitness.id },
    { formuleId: formuleTrimestrielle.id, disciplineId: yoga.id },
    { formuleId: formuleAnnuelle.id, disciplineId: musculation.id },
    { formuleId: formuleAnnuelle.id, disciplineId: fitness.id },
    { formuleId: formuleAnnuelle.id, disciplineId: yoga.id },
    { formuleId: formuleAnnuelle.id, disciplineId: natation.id },
  ]);

  // 6. Active subscriptions for adherent1 and adherent2
  const [abo1, abo2] = await db
    .insert(schema.abonnements)
    .values([
      {
        adherentId: adherent1.id,
        formuleId: formuleTrimestrielle.id,
        dateDebut: at(-10, 0),
        dateFin: at(80, 0),
        statut: 'actif',
        prixPaye: 8000,
      },
      {
        adherentId: adherent2.id,
        formuleId: formuleAnnuelle.id,
        dateDebut: at(-5, 0),
        dateFin: at(360, 0),
        statut: 'actif',
        prixPaye: 25000,
      },
    ])
    .returning();

  // 7. Paid payments with receipts
  await db.insert(schema.paiements).values([
    {
      abonnementId: abo1.id,
      montant: 8000,
      statut: 'reussi',
      referenceTransaction: 'TXN-SEED-0001',
      cleIdempotence: 'seed-key-0001',
      quatreDerniersChiffres: '4242',
      numeroRecu: 'REC-2026-000001',
      payeLe: at(-10, 10),
    },
    {
      abonnementId: abo2.id,
      montant: 25000,
      statut: 'reussi',
      referenceTransaction: 'TXN-SEED-0002',
      cleIdempotence: 'seed-key-0002',
      quatreDerniersChiffres: '4242',
      numeroRecu: 'REC-2026-000002',
      payeLe: at(-5, 10),
    },
  ]);

  // 8. Upcoming sessions (no overlap for the same coach or room)
  await db.insert(schema.seances).values([
    { disciplineId: fitness.id, coachId: coach1.id, salleId: salleA.id, debut: at(1, 18), fin: at(1, 19), capacite: 15 },
    { disciplineId: yoga.id, coachId: coach2.id, salleId: salleB.id, debut: at(1, 18), fin: at(1, 19), capacite: 2 }, // small capacity: waiting list test
    { disciplineId: musculation.id, coachId: coach1.id, salleId: salleA.id, debut: at(2, 17), fin: at(2, 18), capacite: 20 },
    { disciplineId: natation.id, coachId: coach2.id, salleId: salleB.id, debut: at(3, 9), fin: at(3, 10), capacite: 10 },
    { disciplineId: yoga.id, coachId: coach2.id, salleId: salleB.id, debut: at(4, 18), fin: at(4, 19), capacite: 10 },
  ]);

  console.log('Seed done.');
  console.log('Accounts (password: Password123!):');
  console.log('  gestionnaire@club.dz');
  console.log('  coach1@club.dz, coach2@club.dz');
  console.log('  adherent1@club.dz (Fitness + Yoga, 3 sessions/week)');
  console.log('  adherent2@club.dz (all disciplines)');
  console.log('  adherent3@club.dz (no subscription)');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => client.end());