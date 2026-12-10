-- ============================================================================
-- COMPTA+ (SYSCOHADA révisé & SYSCEBNL) — Schéma PostgreSQL / Supabase
-- À exécuter dans : Supabase > SQL Editor > New query (idempotent).
--
-- Principe de sécurité : le logiciel passe par son serveur (connexion Postgres
-- directe via DATABASE_URL). Les tables sont protégées par Row Level Security
-- SANS politique pour les rôles anon / authenticated : l'API publique de
-- Supabase (clé publishable) ne peut donc lire ni écrire aucune donnée.
-- Les clés de partie double et les identifiants restent des TEXT afin de
-- correspondre aux identifiants générés par le serveur.
-- ============================================================================


DO $$ BEGIN CREATE TYPE public.referentiel_type AS ENUM ('syscohada', 'syscebnl'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.regime_fiscal AS ENUM ('normal', 'allege', 'smt'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.type_dossier AS ENUM ('entreprise', 'association', 'projet'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.profil_connexion AS ENUM ('admin', 'collab', 'inspection'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.statut_exercice AS ENUM ('ouvert', 'clos'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.statut_ecriture AS ENUM ('brouillon', 'soumise', 'validee'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.type_journal AS ENUM ('achats', 'ventes', 'banque', 'caisse', 'od', 'a_nouveaux'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.mode_budget AS ENUM ('aucun', 'conventionnel', 'flexible'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.role_membre AS ENUM ('admin', 'valideur', 'saisie', 'lecture', 'inspection'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.origine_ecriture AS ENUM ('manuelle', 'import', 'amortissement', 'cloture'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.sens_normal AS ENUM ('debiteur', 'crediteur'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.statut_immo AS ENUM ('en_cours', 'totalement_amortie', 'cedee'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.mode_amortissement AS ENUM ('lineaire', 'degressif'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.statut_projet AS ENUM ('actif', 'clos'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE public.type_tresorerie AS ENUM ('banque', 'caisse'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Comptes utilisateurs (administration, collaboration, inspection)
CREATE TABLE IF NOT EXISTS public.utilisateurs (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  nom text NOT NULL,
  structure_nom text NOT NULL,
  profil public.profil_connexion NOT NULL DEFAULT 'admin',
  role_defaut public.role_membre NOT NULL DEFAULT 'admin',
  actif boolean NOT NULL DEFAULT true,
  expire_le date,
  owner_admin_id text,
  password_hash text,
  preferences jsonb NOT NULL DEFAULT '{"alertTva": true, "alertBrouillons": true, "alertCloture": false}'::jsonb,
  cgu_acceptees text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.utilisateurs ADD COLUMN IF NOT EXISTS cgu_acceptees text;

CREATE TABLE IF NOT EXISTS public.password_resets (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES public.utilisateurs(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  email text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

-- Abonnement et factures (une ligne par compte propriétaire)
CREATE TABLE IF NOT EXISTS public.abonnements (
  owner_user_id text PRIMARY KEY REFERENCES public.utilisateurs(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dossiers (
  id text PRIMARY KEY,
  nom text NOT NULL,
  type public.type_dossier NOT NULL DEFAULT 'entreprise',
  referentiel public.referentiel_type NOT NULL DEFAULT 'syscohada',
  regime public.regime_fiscal NOT NULL DEFAULT 'normal',
  pays text NOT NULL DEFAULT 'BJ',
  devise_code text NOT NULL DEFAULT 'XOF',
  devise_decimales smallint NOT NULL DEFAULT 0 CHECK (devise_decimales BETWEEN 0 AND 4),
  nif text,
  identite jsonb NOT NULL DEFAULT '{}'::jsonb,
  mode_budget public.mode_budget NOT NULL DEFAULT 'aucun',
  intangibilite_apres_validation boolean NOT NULL DEFAULT true,
  owner_user_id text REFERENCES public.utilisateurs(id) ON DELETE SET NULL DEFERRABLE INITIALLY DEFERRED,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.dossiers ADD COLUMN IF NOT EXISTS identite jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.exercices (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  libelle text NOT NULL,
  debut date NOT NULL,
  fin date NOT NULL,
  statut public.statut_exercice NOT NULL DEFAULT 'ouvert',
  reports_verrouilles_le timestamptz,
  cloture_le timestamptz,
  CONSTRAINT exercices_dates_valides CHECK (fin > debut)
);

CREATE TABLE IF NOT EXISTS public.comptes (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  numero text NOT NULL,
  libelle text NOT NULL,
  classe smallint NOT NULL CHECK (classe BETWEEN 1 AND 9),
  sens_normal public.sens_normal NOT NULL DEFAULT 'debiteur',
  lettrable boolean NOT NULL DEFAULT false,
  personnalise boolean NOT NULL DEFAULT false,
  actif boolean NOT NULL DEFAULT true,
  UNIQUE (dossier_id, numero)
);

CREATE TABLE IF NOT EXISTS public.journaux (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  code text NOT NULL,
  libelle text NOT NULL,
  type public.type_journal NOT NULL,
  actif boolean NOT NULL DEFAULT true,
  UNIQUE (dossier_id, code)
);

CREATE TABLE IF NOT EXISTS public.ecritures (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  exercice_id text NOT NULL REFERENCES public.exercices(id) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED,
  journal_id text NOT NULL REFERENCES public.journaux(id) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED,
  numero integer,
  date_piece date NOT NULL,
  libelle text NOT NULL,
  reference text,
  statut public.statut_ecriture NOT NULL DEFAULT 'brouillon',
  origine public.origine_ecriture NOT NULL DEFAULT 'manuelle',
  cree_par text NOT NULL,
  valide_par text,
  valide_le timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lignes_ecriture (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  ecriture_id text NOT NULL REFERENCES public.ecritures(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  compte_id text NOT NULL REFERENCES public.comptes(id) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED,
  tiers_nom text,
  libelle text,
  debit bigint NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit bigint NOT NULL DEFAULT 0 CHECK (credit >= 0),
  lettrage_code text,
  lettrage_date date,
  pointee boolean NOT NULL DEFAULT false,
  pointee_le timestamptz,
  echeance date,
  CONSTRAINT ligne_pas_double_sens CHECK (NOT (debit > 0 AND credit > 0))
);

CREATE TABLE IF NOT EXISTS public.pieces_jointes (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  ecriture_id text NOT NULL REFERENCES public.ecritures(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  nom_fichier text NOT NULL,
  type_mime text NOT NULL,
  taille_octets bigint NOT NULL CHECK (taille_octets >= 0),
  contenu_base64 text,
  cree_par text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.immobilisations (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  categorie text NOT NULL,
  designation text NOT NULL,
  date_acquisition date NOT NULL,
  valeur_origine bigint NOT NULL CHECK (valeur_origine > 0),
  valeur_residuelle bigint NOT NULL DEFAULT 0 CHECK (valeur_residuelle >= 0),
  duree_annees integer NOT NULL CHECK (duree_annees >= 1),
  mode public.mode_amortissement NOT NULL DEFAULT 'lineaire',
  coeff_degressif numeric(4,2) NOT NULL DEFAULT 1.5,
  compte_immo_id text NOT NULL,
  compte_amort_id text NOT NULL,
  compte_dotation_id text NOT NULL,
  statut public.statut_immo NOT NULL DEFAULT 'en_cours',
  date_cession date,
  prix_cession bigint
);

CREATE TABLE IF NOT EXISTS public.projets (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  code text NOT NULL,
  nom text NOT NULL,
  bailleur text NOT NULL,
  debut date NOT NULL,
  fin date NOT NULL,
  statut public.statut_projet NOT NULL DEFAULT 'actif',
  UNIQUE (dossier_id, code)
);

CREATE TABLE IF NOT EXISTS public.financements (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  projet_id text NOT NULL,
  bailleur text NOT NULL,
  reference text NOT NULL,
  montant_accorde bigint NOT NULL CHECK (montant_accorde >= 0)
);

CREATE TABLE IF NOT EXISTS public.sections (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  projet_id text,
  code text NOT NULL,
  libelle text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.ventilations (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  ligne_id text NOT NULL,
  section_id text NOT NULL,
  montant bigint NOT NULL CHECK (montant > 0)
);

CREATE TABLE IF NOT EXISTS public.budgets (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  exercice_id text NOT NULL,
  projet_id text,
  compte_id text NOT NULL,
  montant bigint NOT NULL CHECK (montant >= 0)
);

CREATE TABLE IF NOT EXISTS public.comptes_tresorerie (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  compte_id text NOT NULL,
  journal_id text NOT NULL,
  type public.type_tresorerie NOT NULL,
  nom text NOT NULL,
  reference_iban text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.lignes_releve (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  compte_tresorerie_id text NOT NULL,
  date_operation date NOT NULL,
  libelle text NOT NULL,
  montant bigint NOT NULL,
  empreinte text NOT NULL,
  rapprochee_ligne_id text
);

CREATE TABLE IF NOT EXISTS public.membres_acces (
  id text PRIMARY KEY,
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  email text NOT NULL,
  nom text NOT NULL,
  role public.role_membre NOT NULL DEFAULT 'saisie',
  expire_le date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dossier_id, email)
);

-- Piste d'audit : insertion seule (jamais modifiée ni supprimée par le logiciel)
CREATE TABLE IF NOT EXISTS public.audit_events (
  id text PRIMARY KEY,
  dossier_id text NOT NULL,
  utilisateur text NOT NULL,
  action text NOT NULL,
  objet text NOT NULL,
  detail text NOT NULL,
  date timestamptz NOT NULL DEFAULT now()
);

-- Index de performance
CREATE INDEX IF NOT EXISTS idx_ecritures_dossier ON public.ecritures (dossier_id, exercice_id, journal_id);
CREATE INDEX IF NOT EXISTS idx_lignes_ecriture ON public.lignes_ecriture (ecriture_id);
CREATE INDEX IF NOT EXISTS idx_lignes_compte ON public.lignes_ecriture (compte_id);
CREATE INDEX IF NOT EXISTS idx_comptes_dossier ON public.comptes (dossier_id);
CREATE INDEX IF NOT EXISTS idx_audit_dossier ON public.audit_events (dossier_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_membres_email ON public.membres_acces (email);

-- Sécurité : RLS activée, aucune politique => l'API publique ne voit rien.
-- (Le serveur COMPTA+ se connecte avec le rôle postgres via DATABASE_URL.)
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename IN (
    'utilisateurs','password_resets','abonnements','dossiers','exercices','comptes','journaux','ecritures',
    'lignes_ecriture','pieces_jointes','immobilisations','projets','financements','sections','ventilations',
    'budgets','comptes_tresorerie','lignes_releve','membres_acces','audit_events')
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
