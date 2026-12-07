import crypto from 'node:crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import { getSqlClient } from './store';

/** Modèles d'e-mails COMPTA+ (charte CCGS). */
export type ModeleMail = 'bienvenue' | 'code_reinitialisation' | 'acces_sous_compte' | 'acces_dossier';

interface Rendu {
  sujet: string;
  html: string;
  texte: string;
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function cadre(titre: string, corps: string, bouton?: { label: string; url: string }) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#eef3f8;font-family:Inter,Segoe UI,Arial,sans-serif;color:#082b4f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:24px;overflow:hidden;border:1px solid #d5e0ea">
<tr><td style="background:#082b4f;padding:24px 32px"><span style="font-size:20px;font-weight:800;color:#fff;letter-spacing:-.01em">COMPTA<span style="color:#42c6ae">+</span></span></td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.2;font-weight:800">${esc(titre)}</h1>
<div style="font-size:15px;line-height:1.6;color:#3d566e">${corps}</div>
${bouton ? `<p style="margin:28px 0 0"><a href="${esc(bouton.url)}" style="display:inline-block;background:#42c6ae;color:#062a3f;text-decoration:none;font-weight:700;padding:13px 26px;border-radius:999px">${esc(bouton.label)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:18px 32px;background:#f5f8fb;font-size:12px;color:#7f95aa">Logiciel COMPTA+ · CCGS Conseils et Expertises. Si vous n’êtes pas à l’origine de cet e-mail, ignorez-le.</td></tr>
</table></td></tr></table></body></html>`;
}

export function rendreMail(modele: ModeleMail, v: Record<string, string>): Rendu {
  const url = v.url || appUrl();
  switch (modele) {
    case 'bienvenue':
      return {
        sujet: 'Bienvenue sur COMPTA+',
        html: cadre(`Bienvenue, ${v.nom}`, `<p>Votre compte <b>${esc(v.structure)}</b> est créé. Votre premier dossier est prêt.</p><p>Connectez-vous avec l’adresse <b>${esc(v.email)}</b>.</p>`, { label: 'Ouvrir le logiciel', url }),
        texte: `Bienvenue ${v.nom}. Votre compte ${v.structure} est créé. Connectez-vous avec ${v.email} : ${url}`,
      };
    case 'code_reinitialisation':
      return {
        sujet: 'Votre code de réinitialisation COMPTA+',
        html: cadre('Réinitialiser votre mot de passe', `<p>Saisissez ce code dans le logiciel. Il est valable <b>15 minutes</b>.</p><p style="margin:20px 0;font-size:34px;letter-spacing:.3em;font-weight:800;color:#082b4f">${esc(v.code)}</p><p>Si vous n’avez pas fait cette demande, ignorez ce message : votre mot de passe reste inchangé.</p>`),
        texte: `Votre code de réinitialisation COMPTA+ : ${v.code} (valable 15 minutes).`,
      };
    case 'acces_sous_compte':
      return {
        sujet: 'Votre accès à COMPTA+ a été créé',
        html: cadre(`Bonjour ${v.nom}`, `<p><b>${esc(v.admin)}</b> vous a créé un accès <b>${esc(v.role)}</b> sur COMPTA+${v.expire ? ` (valable jusqu’au ${esc(v.expire)})` : ''}.</p><p>Identifiant : <b>${esc(v.email)}</b>. Le mot de passe vous est communiqué séparément par votre administrateur ; vous pourrez le changer avec « Mot de passe oublié ».</p>`, { label: 'Se connecter', url }),
        texte: `${v.admin} vous a créé un accès ${v.role} sur COMPTA+. Identifiant : ${v.email}. ${url}`,
      };
    case 'acces_dossier':
      return {
        sujet: `Accès au dossier ${v.dossier}`,
        html: cadre(`Accès au dossier ${v.dossier}`, `<p>Vous avez été ajouté au dossier <b>${esc(v.dossier)}</b> avec le rôle <b>${esc(v.role)}</b>${v.expire ? ` jusqu’au ${esc(v.expire)}` : ''}.</p>`, { label: 'Ouvrir le logiciel', url }),
        texte: `Vous avez accès au dossier ${v.dossier} (rôle ${v.role}). ${url}`,
      };
  }
}

function appUrl() {
  return (process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, '');
}

export function smtpConfigure(): boolean {
  return Boolean(process.env.SMTP_HOST);
}

let transporter: Transporter | null = null;
let testTransport: Transporter | null = null;
export function setTransportForTests(t: Transporter | null) {
  testTransport = t;
}

function getTransport(): Transporter | null {
  if (testTransport) return testTransport;
  if (!smtpConfigure()) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' } : undefined,
    });
  }
  return transporter;
}

const FROM = () => process.env.MAIL_FROM || 'COMPTA+ <no-reply@localhost>';

async function envoyer(id: string, to: string, r: Rendu): Promise<{ ok: boolean; erreur?: string }> {
  const t = getTransport();
  if (!t) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[COMPTA+ mail · SMTP non configuré] À: ${to} · ${r.sujet}\n${r.texte}`);
    }
    return { ok: false, erreur: 'SMTP non configuré (SMTP_HOST manquant)' };
  }
  try {
    await t.sendMail({ from: FROM(), to, subject: r.sujet, html: r.html, text: r.texte, messageId: `<${id}@compta-plus>` });
    return { ok: true };
  } catch (e) {
    return { ok: false, erreur: e instanceof Error ? e.message : String(e) };
  }
}

/** Met un e-mail en file (table mail_outbox) puis tente l'envoi. Ne lève jamais d'erreur. */
export async function envoyerMail(to: string, modele: ModeleMail, vars: Record<string, string>): Promise<void> {
  const rendu = rendreMail(modele, vars);
  const id = `mail-${crypto.randomUUID()}`;
  const sql = getSqlClient();
  try {
    if (sql) {
      await sql.query(
        `INSERT INTO public.mail_outbox (id, destinataire, modele, sujet, html, texte) VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, to, modele, rendu.sujet, rendu.html, rendu.texte]
      );
      await traiterFileMail();
    } else {
      await envoyer(id, to, rendu);
    }
  } catch (e) {
    console.error('[COMPTA+] mail:', e instanceof Error ? e.message : e);
  }
}

let enCours = false;
/** Envoie les e-mails en attente (appelé à chaque envoi et toutes les 60 s). */
export async function traiterFileMail(): Promise<number> {
  const sql = getSqlClient();
  if (!sql || enCours) return 0;
  enCours = true;
  let envoyes = 0;
  try {
    const r = await sql.query(
      `SELECT id, destinataire, sujet, html, texte FROM public.mail_outbox WHERE statut = 'en_attente' AND essais < 5 ORDER BY cree_le LIMIT 20`
    );
    for (const m of r.rows) {
      const res = await envoyer(m.id, m.destinataire, { sujet: m.sujet, html: m.html, texte: m.texte });
      if (res.ok) {
        await sql.query(`UPDATE public.mail_outbox SET statut='envoye', envoye_le=now(), essais=essais+1, derniere_erreur=NULL WHERE id=$1`, [m.id]);
        envoyes++;
      } else {
        await sql.query(
          `UPDATE public.mail_outbox SET essais=essais+1, derniere_erreur=$2, statut = CASE WHEN essais+1 >= 5 THEN 'echec' ELSE 'en_attente' END WHERE id=$1`,
          [m.id, res.erreur ?? 'erreur']
        );
      }
    }
  } finally {
    enCours = false;
  }
  return envoyes;
}

export function demarrerFileMail() {
  const t = setInterval(() => void traiterFileMail().catch(() => {}), 60_000);
  t.unref?.();
}
