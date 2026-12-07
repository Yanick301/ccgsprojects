-- ============================================================================
-- COMPTA+ — File d'envoi des e-mails (à exécuter après schema.sql)
-- Supabase > SQL Editor > New query. Idempotent.
--
-- Le serveur écrit chaque e-mail (bienvenue, code de réinitialisation, accès
-- sous-compte, accès dossier) dans cette table, puis l'envoie par SMTP
-- (variables SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM).
-- En cas d'échec, l'e-mail reste en file et est retenté (5 essais maximum).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.mail_outbox (
  id text PRIMARY KEY,
  destinataire text NOT NULL,
  modele text NOT NULL,
  sujet text NOT NULL,
  html text NOT NULL,
  texte text NOT NULL,
  statut text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'envoye', 'echec')),
  essais integer NOT NULL DEFAULT 0,
  derniere_erreur text,
  cree_le timestamptz NOT NULL DEFAULT now(),
  envoye_le timestamptz
);

CREATE INDEX IF NOT EXISTS idx_mail_outbox_statut ON public.mail_outbox (statut, cree_le);

-- Aucune lecture publique : seule la connexion serveur (DATABASE_URL) y accède.
ALTER TABLE public.mail_outbox ENABLE ROW LEVEL SECURITY;
