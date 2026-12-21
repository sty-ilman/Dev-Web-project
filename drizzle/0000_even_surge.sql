CREATE TYPE "public"."presence" AS ENUM('present', 'absent');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('adherent', 'coach', 'gestionnaire');--> statement-breakpoint
CREATE TYPE "public"."statut_abonnement" AS ENUM('en_attente_paiement', 'actif', 'expire', 'annule');--> statement-breakpoint
CREATE TYPE "public"."statut_inscription" AS ENUM('inscrit', 'attente', 'desinscrit');--> statement-breakpoint
CREATE TYPE "public"."statut_paiement" AS ENUM('reussi', 'refuse', 'erreur', 'rembourse');--> statement-breakpoint
CREATE TYPE "public"."statut_seance" AS ENUM('programmee', 'annulee');--> statement-breakpoint
CREATE TYPE "public"."type_notification" AS ENUM('promotion_attente', 'seance_annulee', 'abonnement_expire_bientot', 'paiement_rembourse');--> statement-breakpoint
CREATE TABLE "abonnements" (
	"id" serial PRIMARY KEY NOT NULL,
	"adherent_id" uuid NOT NULL,
	"formule_id" integer NOT NULL,
	"date_debut" timestamp with time zone NOT NULL,
	"date_fin" timestamp with time zone NOT NULL,
	"statut" "statut_abonnement" DEFAULT 'en_attente_paiement' NOT NULL,
	"prix_paye" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "abonnements_dates_valides" CHECK ("abonnements"."date_fin" > "abonnements"."date_debut")
);
--> statement-breakpoint
CREATE TABLE "disciplines" (
	"id" serial PRIMARY KEY NOT NULL,
	"nom" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "disciplines_nom_unique" UNIQUE("nom")
);
--> statement-breakpoint
CREATE TABLE "formules" (
	"id" serial PRIMARY KEY NOT NULL,
	"nom" varchar(100) NOT NULL,
	"duree_mois" integer NOT NULL,
	"prix" integer NOT NULL,
	"seances_par_semaine" integer,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "formules_prix_positif" CHECK ("formules"."prix" > 0),
	CONSTRAINT "formules_duree_valide" CHECK ("formules"."duree_mois" in (1, 3, 6, 12)),
	CONSTRAINT "formules_quota_positif" CHECK ("formules"."seances_par_semaine" is null or "formules"."seances_par_semaine" > 0)
);
--> statement-breakpoint
CREATE TABLE "formules_disciplines" (
	"formule_id" integer NOT NULL,
	"discipline_id" integer NOT NULL,
	CONSTRAINT "formules_disciplines_formule_id_discipline_id_pk" PRIMARY KEY("formule_id","discipline_id")
);
--> statement-breakpoint
CREATE TABLE "inscriptions" (
	"id" serial PRIMARY KEY NOT NULL,
	"seance_id" integer NOT NULL,
	"adherent_id" uuid NOT NULL,
	"statut" "statut_inscription" DEFAULT 'inscrit' NOT NULL,
	"position_attente" integer,
	"promu_le" timestamp with time zone,
	"presence" "presence",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inscriptions_seance_adherent_unique" UNIQUE("seance_id","adherent_id")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"utilisateur_id" uuid NOT NULL,
	"type" "type_notification" NOT NULL,
	"message" text NOT NULL,
	"lue" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "paiements" (
	"id" serial PRIMARY KEY NOT NULL,
	"abonnement_id" integer NOT NULL,
	"montant" integer NOT NULL,
	"statut" "statut_paiement" NOT NULL,
	"reference_transaction" varchar(100) NOT NULL,
	"cle_idempotence" varchar(100) NOT NULL,
	"quatre_derniers_chiffres" varchar(4) NOT NULL,
	"numero_recu" varchar(30),
	"paye_le" timestamp with time zone,
	"rembourse_le" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "paiements_reference_transaction_unique" UNIQUE("reference_transaction"),
	CONSTRAINT "paiements_cle_idempotence_unique" UNIQUE("cle_idempotence"),
	CONSTRAINT "paiements_numero_recu_unique" UNIQUE("numero_recu"),
	CONSTRAINT "paiements_montant_positif" CHECK ("paiements"."montant" > 0)
);
--> statement-breakpoint
CREATE TABLE "salles" (
	"id" serial PRIMARY KEY NOT NULL,
	"nom" varchar(100) NOT NULL,
	"capacite" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "salles_nom_unique" UNIQUE("nom"),
	CONSTRAINT "salles_capacite_positive" CHECK ("salles"."capacite" > 0)
);
--> statement-breakpoint
CREATE TABLE "seances" (
	"id" serial PRIMARY KEY NOT NULL,
	"discipline_id" integer NOT NULL,
	"coach_id" uuid NOT NULL,
	"salle_id" integer NOT NULL,
	"debut" timestamp with time zone NOT NULL,
	"fin" timestamp with time zone NOT NULL,
	"capacite" integer NOT NULL,
	"statut" "statut_seance" DEFAULT 'programmee' NOT NULL,
	"serie_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seances_fin_apres_debut" CHECK ("seances"."fin" > "seances"."debut"),
	CONSTRAINT "seances_capacite_positive" CHECK ("seances"."capacite" > 0)
);
--> statement-breakpoint
CREATE TABLE "utilisateurs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nom" varchar(100) NOT NULL,
	"prenom" varchar(100) NOT NULL,
	"email" varchar(255) NOT NULL,
	"tel" varchar(20),
	"birth_date" date,
	"pwd_hash" varchar(255) NOT NULL,
	"role" "role" DEFAULT 'adherent' NOT NULL,
	"bloque_jusqu_au" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "utilisateurs_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_adherent_id_utilisateurs_id_fk" FOREIGN KEY ("adherent_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "abonnements" ADD CONSTRAINT "abonnements_formule_id_formules_id_fk" FOREIGN KEY ("formule_id") REFERENCES "public"."formules"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formules_disciplines" ADD CONSTRAINT "formules_disciplines_formule_id_formules_id_fk" FOREIGN KEY ("formule_id") REFERENCES "public"."formules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "formules_disciplines" ADD CONSTRAINT "formules_disciplines_discipline_id_disciplines_id_fk" FOREIGN KEY ("discipline_id") REFERENCES "public"."disciplines"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inscriptions" ADD CONSTRAINT "inscriptions_seance_id_seances_id_fk" FOREIGN KEY ("seance_id") REFERENCES "public"."seances"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inscriptions" ADD CONSTRAINT "inscriptions_adherent_id_utilisateurs_id_fk" FOREIGN KEY ("adherent_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_utilisateur_id_utilisateurs_id_fk" FOREIGN KEY ("utilisateur_id") REFERENCES "public"."utilisateurs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paiements" ADD CONSTRAINT "paiements_abonnement_id_abonnements_id_fk" FOREIGN KEY ("abonnement_id") REFERENCES "public"."abonnements"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seances" ADD CONSTRAINT "seances_discipline_id_disciplines_id_fk" FOREIGN KEY ("discipline_id") REFERENCES "public"."disciplines"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seances" ADD CONSTRAINT "seances_coach_id_utilisateurs_id_fk" FOREIGN KEY ("coach_id") REFERENCES "public"."utilisateurs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seances" ADD CONSTRAINT "seances_salle_id_salles_id_fk" FOREIGN KEY ("salle_id") REFERENCES "public"."salles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "abonnements_adherent_statut_idx" ON "abonnements" USING btree ("adherent_id","statut");--> statement-breakpoint
CREATE INDEX "inscriptions_adherent_idx" ON "inscriptions" USING btree ("adherent_id");--> statement-breakpoint
CREATE INDEX "notifications_utilisateur_lue_idx" ON "notifications" USING btree ("utilisateur_id","lue");--> statement-breakpoint
CREATE INDEX "paiements_abonnement_idx" ON "paiements" USING btree ("abonnement_id");--> statement-breakpoint
CREATE INDEX "seances_salle_debut_idx" ON "seances" USING btree ("salle_id","debut");--> statement-breakpoint
CREATE INDEX "seances_coach_debut_idx" ON "seances" USING btree ("coach_id","debut");