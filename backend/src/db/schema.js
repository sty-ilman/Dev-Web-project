// models/schema.js
import { sql, relations } from 'drizzle-orm';
import {
    pgEnum,
    pgTable,
    serial,
    integer,
    varchar,
    text,
    boolean,
    timestamp,
    date,
    uuid,
    primaryKey,
    unique,
    index,
    check,
} from 'drizzle-orm/pg-core';

/* ───────────────────────── Enums ───────────────────────── */

export const roleEnum = pgEnum('role', ['adherent', 'coach', 'gestionnaire']);

export const statutAbonnementEnum = pgEnum('statut_abonnement', [
    'en_attente_paiement',
    'actif',
    'expire',
    'annule',
]);

export const statutPaiementEnum = pgEnum('statut_paiement', [
    'reussi',
    'refuse',
    'erreur',
    'rembourse',
]);

export const statutSeanceEnum = pgEnum('statut_seance', ['programmee', 'annulee']);

export const statutInscriptionEnum = pgEnum('statut_inscription', [
    'inscrit',
    'attente',
    'desinscrit',
]);

export const presenceEnum = pgEnum('presence', ['present', 'absent']);


export const typeNotificationEnum = pgEnum('type_notification', [
    'promotion_attente',
    'seance_annulee',
    'abonnement_expire_bientot',
    'paiement_rembourse',
]);

/* ───────────────────── Helpers timestamps ───────────────────── */

const timestamps = {
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
        .defaultNow()
        .notNull()
        .$onUpdate(() => new Date()),
};

/* ───────────────────────── Tables ───────────────────────── */

export const utilisateurs = pgTable('utilisateurs', {
    id: uuid('id').primaryKey().defaultRandom(),
    nom: varchar('nom', { length: 100 }).notNull(),
    prenom: varchar('prenom', { length: 100 }).notNull(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    tel: varchar('tel', { length: 20 }),
    birthDate: date('birth_date'),
    pwdHash: varchar('pwd_hash', { length: 255 }).notNull(),
    role: roleEnum('role').notNull().default('adherent'),
    bloqueJusquAu: timestamp('bloque_jusqu_au', { withTimezone: true }),
    refreshToken: text("refresh_token"),
    ...timestamps,
});

export const disciplines = pgTable('disciplines', {
    id: serial('id').primaryKey(),
    nom: varchar('nom', { length: 100 }).notNull().unique(),
    ...timestamps,
});

export const salles = pgTable('salles', {
        id: serial('id').primaryKey(),
        nom: varchar('nom', { length: 100 }).notNull().unique(),
        capacite: integer('capacite').notNull(),
        ...timestamps,
    },
    (t) => [check('salles_capacite_positive', sql`${t.capacite} > 0`)]
);

export const formules = pgTable('formules', {
        id: serial('id').primaryKey(),
        nom: varchar('nom', { length: 100 }).notNull(),
        dureeMois: integer('duree_mois').notNull(),
        prix: integer('prix').notNull(),
        seancesParSemaine: integer('seances_par_semaine'),
        active: boolean('active').notNull().default(true),
        ...timestamps,
    },
    (t) => [
        check('formules_prix_positif', sql`${t.prix} > 0`),
        check('formules_duree_valide', sql`${t.dureeMois} in (1, 3, 6, 12)`),
        check(
            'formules_quota_positif',
            sql`${t.seancesParSemaine} is null or ${t.seancesParSemaine} > 0`
        ),
    ]
);

export const formulesDisciplines = pgTable('formules_disciplines', {
        formuleId: integer('formule_id')
            .notNull()
            .references(() => formules.id, { onDelete: 'cascade' }),
        disciplineId: integer('discipline_id')
            .notNull()
            .references(() => disciplines.id, { onDelete: 'restrict' }),
    },
    (t) => [primaryKey({ columns: [t.formuleId, t.disciplineId] })]
);

export const abonnements = pgTable('abonnements', {
        id: serial('id').primaryKey(),
        adherentId: uuid('adherent_id')
            .notNull()
            .references(() => utilisateurs.id),
        formuleId: integer('formule_id')
            .notNull()
            .references(() => formules.id),
        dateDebut: timestamp('date_debut', { withTimezone: true }).notNull(),
        dateFin: timestamp('date_fin', { withTimezone: true }).notNull(),
        statut: statutAbonnementEnum('statut').notNull().default('en_attente_paiement'),
        prixPaye: integer('prix_paye').notNull(),
        ...timestamps,
    },
    (t) => [
        index('abonnements_adherent_statut_idx').on(t.adherentId, t.statut),
        check('abonnements_dates_valides', sql`${t.dateFin} > ${t.dateDebut}`),
    ]
);

export const paiements = pgTable('paiements', {
        id: serial('id').primaryKey(),
        abonnementId: integer('abonnement_id')
            .notNull()
            .references(() => abonnements.id),
        montant: integer('montant').notNull(), // in DA
        statut: statutPaiementEnum('statut').notNull(),
        referenceTransaction: varchar('reference_transaction', { length: 100 }).notNull().unique(),
        cleIdempotence: varchar('cle_idempotence', { length: 100 }).notNull().unique(),
        quatreDerniersChiffres: varchar('quatre_derniers_chiffres', { length: 4 }).notNull(),
        numeroRecu: varchar('numero_recu', { length: 30 }).unique(),
        payeLe: timestamp('paye_le', { withTimezone: true }),
        rembourseLe: timestamp('rembourse_le', { withTimezone: true }),
        ...timestamps,
    },
    (t) => [
        index('paiements_abonnement_idx').on(t.abonnementId),
        check('paiements_montant_positif', sql`${t.montant} > 0`),
    ]
);

export const seances = pgTable('seances', {
        id: serial('id').primaryKey(),
        disciplineId: integer('discipline_id')
            .notNull()
            .references(() => disciplines.id),
        coachId: uuid('coach_id')
            .notNull()
            .references(() => utilisateurs.id),
        salleId: integer('salle_id')
            .notNull()
            .references(() => salles.id),
        debut: timestamp('debut', { withTimezone: true }).notNull(),
        fin: timestamp('fin', { withTimezone: true }).notNull(),
        capacite: integer('capacite').notNull(),
        statut: statutSeanceEnum('statut').notNull().default('programmee'),
        serieId: uuid('serie_id'),
        ...timestamps,
    },
    (t) => [
        index('seances_salle_debut_idx').on(t.salleId, t.debut),
        index('seances_coach_debut_idx').on(t.coachId, t.debut),
        check('seances_fin_apres_debut', sql`${t.fin} > ${t.debut}`),
        check('seances_capacite_positive', sql`${t.capacite} > 0`),
    ]
);

export const inscriptions = pgTable('inscriptions', {
        id: serial('id').primaryKey(),
        seanceId: integer('seance_id')
            .notNull()
            .references(() => seances.id),
        adherentId: uuid('adherent_id')
            .notNull()
            .references(() => utilisateurs.id),
        statut: statutInscriptionEnum('statut').notNull().default('inscrit'),
        positionAttente: integer('position_attente'),
        promuLe: timestamp('promu_le', { withTimezone: true }),
        presence: presenceEnum('presence'),
    ...timestamps,
    },
    (t) => [
        unique('inscriptions_seance_adherent_unique').on(t.seanceId, t.adherentId),
        index('inscriptions_adherent_idx').on(t.adherentId),
    ]
);

export const notifications = pgTable('notifications', {
        id: serial('id').primaryKey(),
        utilisateurId: uuid('utilisateur_id')
            .notNull()
            .references(() => utilisateurs.id, { onDelete: 'cascade' }),
        type: typeNotificationEnum('type').notNull(),
        message: text('message').notNull(),
        lue: boolean('lue').notNull().default(false),
        ...timestamps,
    },
    (t) => [index('notifications_utilisateur_lue_idx').on(t.utilisateurId, t.lue)]
);

/* ───────────────────────── Relations ───────────────────────── */

export const utilisateursRelations = relations(utilisateurs, ({ many }) => ({
    abonnements: many(abonnements),
    seancesAnimees: many(seances),
    inscriptions: many(inscriptions),
    notifications: many(notifications),
}));

export const disciplinesRelations = relations(disciplines, ({ many }) => ({
    formulesDisciplines: many(formulesDisciplines),
    seances: many(seances),
}));

export const sallesRelations = relations(salles, ({ many }) => ({
    seances: many(seances),
}));

export const formulesRelations = relations(formules, ({ many }) => ({
    formulesDisciplines: many(formulesDisciplines),
    abonnements: many(abonnements),
}));

export const formulesDisciplinesRelations = relations(formulesDisciplines, ({ one }) => ({
    formule: one(formules, {
        fields: [formulesDisciplines.formuleId],
        references: [formules.id],
    }),
    discipline: one(disciplines, {
        fields: [formulesDisciplines.disciplineId],
        references: [disciplines.id],
    }),
}));

export const abonnementsRelations = relations(abonnements, ({ one, many }) => ({
    adherent: one(utilisateurs, {
        fields: [abonnements.adherentId],
        references: [utilisateurs.id],
    }),
    formule: one(formules, {
        fields: [abonnements.formuleId],
        references: [formules.id],
    }),
    paiements: many(paiements),
}));

export const paiementsRelations = relations(paiements, ({ one }) => ({
    abonnement: one(abonnements, {
        fields: [paiements.abonnementId],
        references: [abonnements.id],
    }),
}));

export const seancesRelations = relations(seances, ({ one, many }) => ({
    discipline: one(disciplines, {
        fields: [seances.disciplineId],
        references: [disciplines.id],
    }),
    coach: one(utilisateurs, {
        fields: [seances.coachId],
        references: [utilisateurs.id],
    }),
    salle: one(salles, {
        fields: [seances.salleId],
        references: [salles.id],
    }),
    inscriptions: many(inscriptions),
}));

export const inscriptionsRelations = relations(inscriptions, ({ one }) => ({
    seance: one(seances, {
        fields: [inscriptions.seanceId],
        references: [seances.id],
    }),
    adherent: one(utilisateurs, {
        fields: [inscriptions.adherentId],
        references: [utilisateurs.id],
    }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
    utilisateur: one(utilisateurs, {
        fields: [notifications.utilisateurId],
        references: [utilisateurs.id],
    }),
}));