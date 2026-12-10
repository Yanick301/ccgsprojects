import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseState } from './seed';

/**
 * Persistance COMPTA+ : PostgreSQL (Supabase) via DATABASE_URL.
 * Sans DATABASE_URL, repli sur un fichier local (développement uniquement).
 *
 * L'état est chargé en mémoire au démarrage (initStore) puis chaque modification
 * est écrite en base par différence (lignes nouvelles / modifiées / supprimées)
 * dans une transaction. Une seule instance du serveur doit tourner à la fois.
 */

export interface SqlClient {
  query(text: string, params?: unknown[]): Promise<{ rows: any[] }>;
  /** Exécute un script SQL (plusieurs instructions). */
  exec(text: string): Promise<void>;
  transaction<T>(fn: (q: SqlClient) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

interface Coll {
  key: keyof DatabaseState;
  table: string;
  /** Colonnes jsonb (sérialisées en JSON). */
  json?: string[];
  /** Jamais supprimée de la base (piste d'audit). */
  appendOnly?: boolean;
  order?: string;
}

// Ordre = parents avant enfants.
const COLLS: Coll[] = [
  { key: 'utilisateurs', table: 'utilisateurs', json: ['preferences'], order: 'created_at, id' },
  { key: 'dossiers', table: 'dossiers', json: ['identite'], order: 'created_at, id' },
  { key: 'exercices', table: 'exercices', order: 'debut, id' },
  { key: 'comptes', table: 'comptes', order: 'numero, id' },
  { key: 'journaux', table: 'journaux', order: 'code, id' },
  { key: 'ecritures', table: 'ecritures', order: 'created_at, id' },
  { key: 'lignes', table: 'lignes_ecriture', order: 'id' },
  { key: 'pieces', table: 'pieces_jointes', order: 'created_at, id' },
  { key: 'immobilisations', table: 'immobilisations', order: 'date_acquisition, id' },
  { key: 'projets', table: 'projets', order: 'code, id' },
  { key: 'financements', table: 'financements', order: 'id' },
  { key: 'sections', table: 'sections', order: 'code, id' },
  { key: 'ventilations', table: 'ventilations', order: 'id' },
  { key: 'budgets', table: 'budgets', order: 'id' },
  { key: 'comptesTresorerie', table: 'comptes_tresorerie', order: 'id' },
  { key: 'lignesReleve', table: 'lignes_releve', order: 'date_operation, id' },
  { key: 'membres', table: 'membres_acces', order: 'created_at, id' },
  { key: 'audit', table: 'audit_events', appendOnly: true, order: 'date DESC, id' },
  { key: 'passwordResets', table: 'password_resets', order: 'id' },
];

const snake = (s: string) => s.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase());
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());

let client: SqlClient | null = null;
const columns = new Map<string, string[]>();
const persisted = new Map<string, Map<string, string>>();
let flushing: Promise<void> = Promise.resolve();
let dirty = false;
let timer: NodeJS.Timeout | null = null;
let lastError: string | null = null;

export function storeMode(): 'postgres' | 'fichier' {
  return client ? 'postgres' : 'fichier';
}
export function storeLastError() {
  return lastError;
}

/** Client Postgres (pg) pour DATABASE_URL, avec conversion des types attendus par le logiciel. */
export async function createPgClient(url: string): Promise<SqlClient> {
  const pg = (await import('pg')).default;
  const types = {
    getTypeParser: (oid: number, fmt?: any) => {
      if (oid === 1082) return (v: string) => v; // date -> 'YYYY-MM-DD'
      if (oid === 1184 || oid === 1114) return (v: string) => new Date(v).toISOString();
      if (oid === 20 || oid === 1700 || oid === 21 || oid === 23) return (v: string) => Number(v);
      return pg.types.getTypeParser(oid, fmt);
    },
  };
  const local = /localhost|127\.0\.0\.1/.test(url);
  const pool = new pg.Pool({
    connectionString: url,
    ssl: local ? undefined : { rejectUnauthorized: false },
    max: 5,
    types: types as any,
  });
  const wrap = (c: { query: (t: string, p?: unknown[]) => Promise<any> }): Omit<SqlClient, 'transaction' | 'close' | 'exec'> => ({
    query: (t, p) => c.query(t, p),
  });
  const self: SqlClient = {
    ...wrap(pool),
    exec: async (t) => { await pool.query(t); },
    async transaction(fn) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const r = await fn({ ...wrap(c), exec: async (t: string) => { await c.query(t); }, transaction: (f) => f(self), close: async () => {} } as SqlClient);
        await c.query('COMMIT');
        return r;
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        c.release();
      }
    },
    close: () => pool.end(),
  };
  return self;
}

/** Client PGlite (Postgres WASM) : utilisé par les tests. */
export async function createPgliteClient(): Promise<SqlClient> {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite({
    parsers: {
      1082: (v: string) => v,
      1184: (v: string) => new Date(v).toISOString(),
      20: (v: string) => Number(v),
      1700: (v: string) => Number(v),
    },
  });
  const mk = (d: { query: (t: string, p?: any[]) => Promise<any> }): SqlClient => ({
    query: async (t, p) => {
      const r = await d.query(t, p as any[]);
      return { rows: r.rows };
    },
    exec: async (t) => { await (d as any).exec(t); },
    transaction: async (fn) => fn(mk(d)),
    close: async () => {},
  });
  const base = mk(db);
  return {
    ...base,
    transaction: (fn) => db.transaction((tx) => fn(mk(tx as any))),
    close: () => db.close(),
  };
}

export function setClientForTests(c: SqlClient | null) {
  client = c;
}

async function loadColumns(q: SqlClient) {
  const r = await q.query(
    `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position`
  );
  columns.clear();
  for (const row of r.rows) {
    const arr = columns.get(row.table_name) ?? [];
    arr.push(row.column_name);
    columns.set(row.table_name, arr);
  }
  for (const c of COLLS) {
    if (!columns.has(c.table)) {
      throw new Error(`Table « ${c.table} » absente : exécutez supabase/schema.sql dans le SQL Editor de Supabase.`);
    }
  }
  if (!columns.has('abonnements') || !columns.has('mail_outbox')) {
    throw new Error('Tables « abonnements » ou « mail_outbox » absentes : exécutez supabase/schema.sql puis supabase/mail.sql.');
  }
}

function rowToObj(row: Record<string, unknown>, c: Coll) {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) o[camel(k)] = v;
  return o;
}

function objToRow(obj: Record<string, any>, c: Coll): Record<string, unknown> {
  const cols = columns.get(c.table)!;
  const r: Record<string, unknown> = {};
  for (const col of cols) {
    const v = obj[camel(col)];
    if (v === undefined) continue;
    r[col] = c.json?.includes(col) && v !== null ? JSON.stringify(v) : v;
  }
  return r;
}

function snapshotOf(state: DatabaseState) {
  const out = new Map<string, Map<string, string>>();
  for (const c of COLLS) {
    const m = new Map<string, string>();
    const arr = ((state as any)[c.key] ?? []) as Array<{ id: string }>;
    for (const it of arr) m.set(it.id, JSON.stringify(it));
    out.set(c.table, m);
  }
  const ab = new Map<string, string>();
  for (const [owner, b] of Object.entries(state.billingByOwner ?? {})) ab.set(owner, JSON.stringify(b));
  out.set('abonnements', ab);
  return out;
}

/** Charge l'état depuis Postgres. */
async function loadState(q: SqlClient): Promise<DatabaseState> {
  const st: any = { compteursPieces: {}, billingByOwner: {} };
  for (const c of COLLS) {
    const r = await q.query(`SELECT * FROM public.${c.table} ORDER BY ${c.order ?? 'id'}`);
    st[c.key] = r.rows.map((row) => {
      const o = rowToObj(row, c) as any;
      // Champs optionnels du logiciel : null -> absent pour les types qui l'attendent ainsi
      if (c.key === 'dossiers' && o.nif === null) delete o.nif;
      if (c.key === 'dossiers' && o.ownerUserId === null) delete o.ownerUserId;
      return o;
    });
  }
  const ab = await q.query('SELECT owner_user_id, data FROM public.abonnements');
  for (const row of ab.rows) st.billingByOwner[row.owner_user_id] = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
  for (const e of st.ecritures as Array<{ exerciceId: string; journalId: string; numero: number | null }>) {
    if (e.numero == null) continue;
    const key = `${e.exerciceId}:${e.journalId}`;
    st.compteursPieces[key] = Math.max(st.compteursPieces[key] ?? 0, e.numero);
  }
  for (const u of st.utilisateurs) {
    if (u.passwordHash === undefined) u.passwordHash = null;
  }
  return st as DatabaseState;
}

async function flushOnce(state: DatabaseState) {
  if (!client) return;
  const next = snapshotOf(state);
  await client.transaction(async (q) => {
    // Insertions / mises à jour (parents d'abord)
    for (const c of COLLS) {
      const prev = persisted.get(c.table) ?? new Map();
      const cur = next.get(c.table)!;
      const arr = ((state as any)[c.key] ?? []) as Array<Record<string, any>>;
      for (const it of arr) {
        if (prev.get(it.id) === cur.get(it.id)) continue;
        const row = objToRow(it, c);
        const cols = Object.keys(row);
        const ph = cols.map((_, i) => `$${i + 1}`).join(',');
        const set = cols.filter((x) => x !== 'id').map((x) => `${x} = EXCLUDED.${x}`).join(', ');
        await q.query(
          `INSERT INTO public.${c.table} (${cols.join(',')}) VALUES (${ph}) ON CONFLICT (id) DO ${
            c.appendOnly || !set ? 'NOTHING' : `UPDATE SET ${set}`
          }`,
          cols.map((x) => row[x])
        );
      }
    }
    const prevAb = persisted.get('abonnements') ?? new Map();
    for (const [owner, json] of next.get('abonnements')!) {
      if (prevAb.get(owner) === json) continue;
      await q.query(
        `INSERT INTO public.abonnements (owner_user_id, data, updated_at) VALUES ($1, $2::jsonb, now())
         ON CONFLICT (owner_user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,
        [owner, json]
      );
    }
    // Suppressions (enfants d'abord)
    for (const c of [...COLLS].reverse()) {
      if (c.appendOnly) continue;
      const prev = persisted.get(c.table);
      if (!prev) continue;
      const cur = next.get(c.table)!;
      for (const id of prev.keys()) {
        if (!cur.has(id)) await q.query(`DELETE FROM public.${c.table} WHERE id = $1`, [id]);
      }
    }
    const prevAb2 = persisted.get('abonnements');
    if (prevAb2) {
      for (const owner of prevAb2.keys()) {
        if (!next.get('abonnements')!.has(owner)) await q.query('DELETE FROM public.abonnements WHERE owner_user_id = $1', [owner]);
      }
    }
  });
  for (const [k, v] of next) persisted.set(k, v);
}

export function scheduleFlush(getState: () => DatabaseState | null) {
  if (!client) return;
  dirty = true;
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    flushing = flushing.then(async () => {
      if (!dirty) return;
      dirty = false;
      const s = getState();
      if (!s) return;
      try {
        await flushOnce(s);
        lastError = null;
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
        dirty = true;
        console.error('[COMPTA+] Écriture en base échouée :', lastError);
        setTimeout(() => scheduleFlush(getState), 5000).unref();
      }
    });
  }, 20);
  timer.unref?.();
}

/** Attend la fin des écritures en cours (arrêt propre, tests). */
export async function flushNow(getState: () => DatabaseState | null) {
  if (!client) return;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  await flushing;
  const s = getState();
  if (s) {
    await flushOnce(s);
    dirty = false;
    lastError = null;
  }
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'compta-db.json');

export function emptyState(): DatabaseState {
  return {
    utilisateurs: [], passwordResets: [], billingByOwner: {}, dossiers: [], exercices: [], comptes: [], journaux: [],
    ecritures: [], lignes: [], pieces: [], immobilisations: [], projets: [], financements: [], sections: [],
    ventilations: [], budgets: [], comptesTresorerie: [], lignesReleve: [], membres: [], audit: [],
    compteursPieces: {},
  };
}

/** Initialise la persistance et retourne l'état chargé. */
export async function initStore(): Promise<DatabaseState> {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!client && url === 'pglite://memory') {
    // Postgres embarqué (WASM) en mémoire : essais locaux et tests de bout en bout uniquement.
    client = await createPgliteClient();
    for (const f of ['schema.sql', 'mail.sql']) await client.exec(fs.readFileSync(path.resolve(process.cwd(), 'supabase', f), 'utf-8'));
    console.warn('[COMPTA+] Postgres embarqué en mémoire : les données disparaissent à l’arrêt.');
  } else if (!client && url) client = await createPgClient(url);
  if (client) {
    await loadColumns(client);
    const st = await loadState(client);
    for (const [k, v] of snapshotOf(st)) persisted.set(k, v);
    console.log(`[COMPTA+] Base Postgres connectée : ${st.utilisateurs.length} compte(s), ${st.dossiers.length} dossier(s).`);
    return st;
  }
  console.warn('[COMPTA+] DATABASE_URL absent : stockage dans un fichier local (développement uniquement).');
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as DatabaseState;
      return { ...emptyState(), ...parsed };
    }
  } catch {
    /* fichier corrompu : on repart d'un état vide */
  }
  return emptyState();
}

export function writeLocalFile(state: DatabaseState) {
  if (client) return;
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(state), 'utf-8');
}

export function getSqlClient() {
  return client;
}

export function resetPersistedForTests() {
  persisted.clear();
}
