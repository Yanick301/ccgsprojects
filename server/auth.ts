import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ProfilConnexion, RoleMembre, TypeComptabiliteChoice, TypeDossier, Referentiel } from '../src/lib/types';

function resolveSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  try {
    const dataDir = path.resolve(process.cwd(), '.data');
    const secretPath = path.join(dataDir, '.session-secret');
    if (fs.existsSync(secretPath)) {
      const saved = fs.readFileSync(secretPath, 'utf-8').trim();
      if (saved.length >= 32) return saved;
    }
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretPath, generated, 'utf-8');
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

// Session signing secret: uses env var when provided, otherwise persists a 256-bit key in .data/.session-secret
const SESSION_SECRET = resolveSessionSecret();

export interface SessionPayload {
  userId: string;
  email: string;
  profil: ProfilConnexion;
  exp: number;
}

export function hashPassword(password: string): string {
  if (!password || password.length < 6) {
    throw new Error('Le mot de passe doit contenir au moins 6 caractères.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const expected = Buffer.from(hexHash, 'hex');
    const actual = crypto.scryptSync(password, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function createSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7,
  secret = SESSION_SECRET
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null, secret = SESSION_SECRET): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;
  try {
    const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as SessionPayload;
    if (!parsed || !parsed.userId || !parsed.email || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isAccountExpired(expireLe: string | null | undefined, todayIso?: string): boolean {
  if (!expireLe) return false;
  const today = todayIso ?? new Date().toISOString().slice(0, 10);
  return expireLe.slice(0, 10) < today;
}

export function roleToProfil(role: RoleMembre): ProfilConnexion {
  if (role === 'admin') return 'admin';
  if (role === 'inspection') return 'inspection';
  return 'collab';
}

export function profilAccepteRole(profil: ProfilConnexion, role: RoleMembre): boolean {
  if (profil === 'admin') return role === 'admin';
  if (profil === 'inspection') return role === 'inspection' || role === 'lecture' || role === 'admin';
  return role === 'saisie' || role === 'valideur' || role === 'lecture' || role === 'admin';
}

export function canWriteEcritures(role: RoleMembre): boolean {
  return role === 'admin' || role === 'valideur' || role === 'saisie';
}

export function canValidateEcritures(role: RoleMembre): boolean {
  return role === 'admin' || role === 'valideur';
}

export function canManageAdmin(role: RoleMembre): boolean {
  return role === 'admin';
}

export function mapTypeComptabilite(choice: TypeComptabiliteChoice): {
  type: TypeDossier;
  referentiel: Referentiel;
  label: string;
} {
  if (choice === 'syscebnl-asso') {
    return { type: 'association', referentiel: 'syscebnl', label: 'SYSCEBNL Associations' };
  }
  if (choice === 'syscebnl-projet') {
    return { type: 'projet', referentiel: 'syscebnl', label: 'SYSCEBNL Projets' };
  }
  return { type: 'entreprise', referentiel: 'syscohada', label: 'SYSCOHADA Révisé' };
}
