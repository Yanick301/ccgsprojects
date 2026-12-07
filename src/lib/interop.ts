import type { BalanceLigne, Compte, Ecriture, Exercice, Journal, LigneEcriture } from './types';

export type LogicielCompatible =
  | 'auto'
  | 'hypersoft'
  | 'perfecto'
  | 'sage'
  | 'fec'
  | 'comptaplus'
  | 'custom';

export interface ColumnMapping {
  date?: number;
  journal?: number;
  compte?: number;
  compteLibelle?: number;
  tiers?: number;
  piece?: number;
  libelle?: number;
  debit?: number;
  credit?: number;
  sens?: number;
  montant?: number;
  echeance?: number;
}

export interface ParsedImportLine {
  compteNumero: string;
  compteLibelle?: string;
  tiersNom?: string | null;
  libelle?: string | null;
  debit: number;
  credit: number;
  echeance?: string | null;
}

export interface ParsedImportEntry {
  journalCode: string;
  datePiece: string;
  libelle: string;
  reference: string | null;
  totalDebit: number;
  totalCredit: number;
  equilibre: boolean;
  lignes: ParsedImportLine[];
}

export interface AnalyseImportEcrituresResult {
  formatDetecte: Exclude<LogicielCompatible, 'auto'>;
  sep: string;
  hasHeader: boolean;
  headers: string[];
  mapping: ColumnMapping;
  rawRowsCount: number;
  journalCodesDetectes: string[];
  entries: ParsedImportEntry[];
  warnings: string[];
}

export interface ParsedBalanceRow {
  numero: string;
  libelle: string;
  debit: number;
  credit: number;
}

export interface AnalyseBalanceResult {
  rows: ParsedBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  equilibre: boolean;
  warnings: string[];
}

export interface ParsedPlanRow {
  numero: string;
  libelle: string;
  lettrable: boolean;
}

export interface AnalysePlanResult {
  rows: ParsedPlanRow[];
  warnings: string[];
}

export const SUGGESTED_JOURNAL_MAP: Record<string, string> = {
  HA: 'AC',
  ACH: 'AC',
  ACHAT: 'AC',
  ACHATS: 'AC',
  AC: 'AC',
  VT: 'VE',
  VTE: 'VE',
  VENTE: 'VE',
  VENTES: 'VE',
  VE: 'VE',
  BNQ: 'BQ',
  BAN: 'BQ',
  BANQUE: 'BQ',
  BQ: 'BQ',
  CAI: 'CA',
  CAISSE: 'CA',
  CA: 'CA',
  OD: 'OD',
  RAN: 'AN',
  ANO: 'AN',
  AN: 'AN',
};

function stripAccents(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function detectDelimiter(text: string): '\t' | ';' | ',' | '|' {
  const firstLine =
    text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .find((l) => l.trim().length > 0) ?? '';
  const counts: Array<['\t' | ';' | ',' | '|', number]> = [
    ['\t', (firstLine.match(/\t/g) ?? []).length],
    [';', (firstLine.match(/;/g) ?? []).length],
    ['|', (firstLine.match(/\|/g) ?? []).length],
    [',', (firstLine.match(/,/g) ?? []).length],
  ];
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ';';
}

export function splitDelimitedLine(line: string, sep: string): string[] {
  if (sep === '\t') {
    return line.split('\t').map((c) => c.trim().replace(/^"|"$/g, ''));
  }
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function normaliserDateImport(raw: string): string | null {
  const s = (raw ?? '').trim();
  if (!s) return null;

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // YYYYMMDD (FEC)
  if (/^\d{8}$/.test(s)) {
    const y = Number(s.slice(0, 4));
    const m = Number(s.slice(4, 6));
    const d = Number(s.slice(6, 8));
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
    }
    // Maybe DDMMYYYY
    const d2 = Number(s.slice(0, 2));
    const m2 = Number(s.slice(2, 4));
    const y2 = Number(s.slice(4, 8));
    if (y2 >= 1990 && y2 <= 2100 && m2 >= 1 && m2 <= 12 && d2 >= 1 && d2 <= 31) {
      return `${s.slice(4, 8)}-${s.slice(2, 4)}-${s.slice(0, 2)}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy4 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy4) {
    const dd = dmy4[1].padStart(2, '0');
    const mm = dmy4[2].padStart(2, '0');
    const yyyy = dmy4[3];
    return `${yyyy}-${mm}-${dd}`;
  }

  // DD/MM/YY or DD-MM-YY
  const dmy2 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/);
  if (dmy2) {
    const dd = dmy2[1].padStart(2, '0');
    const mm = dmy2[2].padStart(2, '0');
    const yr = Number(dmy2[3]);
    const yyyy = yr >= 70 ? `19${dmy2[3]}` : `20${dmy2[3]}`;
    return `${yyyy}-${mm}-${dd}`;
  }

  // DDMMYY (Sage 100 / Saari)
  if (/^\d{6}$/.test(s)) {
    const dd = s.slice(0, 2);
    const mm = s.slice(2, 4);
    const yr = Number(s.slice(4, 6));
    const yyyy = yr >= 70 ? `19${s.slice(4, 6)}` : `20${s.slice(4, 6)}`;
    if (Number(mm) >= 1 && Number(mm) <= 12 && Number(dd) >= 1 && Number(dd) <= 31) {
      return `${yyyy}-${mm}-${dd}`;
    }
  }

  return null;
}

export function parserMontantImport(raw: string): number {
  let s = (raw ?? '').trim();
  if (!s) return 0;
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  }
  s = s
    .replace(/fcfa|xof|xaf|eur|usd/gi, '')
    .replace(/[\s\u00A0\u202F']/g, '');

  // If both '.' and ',' appear, last separator is decimal
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.includes(',')) {
    const parts = s.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      s = `${parts[0]}.${parts[1]}`;
    } else {
      s = s.replace(/,/g, '');
    }
  }

  const val = Math.round(Number(s) || 0);
  return negative ? -val : val;
}

function rowLooksLikeHeader(cells: string[]): boolean {
  const joined = cells.map(stripAccents).join(' ');
  const keywords = [
    'date',
    'journal',
    'compte',
    'debit',
    'credit',
    'libelle',
    'piece',
    'tiers',
    'ecriture',
    'journalcode',
    'comptenum',
    'montant',
    'sens',
  ];
  let hits = 0;
  for (const kw of keywords) {
    if (joined.includes(kw)) hits++;
  }
  return hits >= 2;
}

export function detecterFormatLogiciel(
  headers: string[],
  sep: string,
  firstDataRow?: string[]
): Exclude<LogicielCompatible, 'auto'> {
  const norm = headers.map(stripAccents);
  const joined = norm.join('|');

  if (joined.includes('journalcode') && joined.includes('ecriturenum') && joined.includes('comptenum')) {
    return 'fec';
  }
  if (
    joined.includes('journalcode') &&
    joined.includes('datepiece') &&
    joined.includes('ecriturelib')
  ) {
    return 'comptaplus';
  }
  if (
    (joined.includes('compte comptable') || joined.includes('compte de tiers')) &&
    (joined.includes('code journal') || joined.includes('n° de piece') || joined.includes('no de piece'))
  ) {
    return 'perfecto';
  }
  if (
    joined.includes('sens') &&
    joined.includes('montant') &&
    (joined.includes('compte') || joined.includes('journal'))
  ) {
    return 'sage';
  }
  if (
    norm.some((h) => h === 'date' || h === 'date ecriture' || h === 'date piece') &&
    norm.some((h) => h.includes('journal')) &&
    norm.some((h) => h.includes('compte')) &&
    norm.some((h) => h.includes('debit'))
  ) {
    return joined.includes('compte de tiers') || joined.includes('compte comptable')
      ? 'perfecto'
      : 'hypersoft';
  }

  // Headerless heuristic (e.g. Sage tab with DDMMYY or Hypersoft 7 columns)
  if (firstDataRow && firstDataRow.length >= 6) {
    if (sep === '\t' && /^\d{6}$/.test((firstDataRow[1] ?? '').trim())) {
      return 'sage';
    }
    if (normaliserDateImport(firstDataRow[0] ?? '') && firstDataRow.length >= 7) {
      return firstDataRow.length >= 8 ? 'perfecto' : 'hypersoft';
    }
  }

  return 'custom';
}

export function infererMappingColonnes(
  headers: string[],
  format: LogicielCompatible = 'auto',
  hasHeader = true
): ColumnMapping {
  if (!hasHeader) {
    if (format === 'perfecto') {
      // Date ; Code Journal ; Compte comptable ; Compte de Tiers ; N° de Pièce ; Libellé ; Débit ; Crédit
      return { date: 0, journal: 1, compte: 2, tiers: 3, piece: 4, libelle: 5, debit: 6, credit: 7 };
    }
    if (format === 'sage') {
      // CodeJournal ; Date ; NumPiece ; Compte ; Tiers ; Libelle ; Sens ; Montant
      return { journal: 0, date: 1, piece: 2, compte: 3, tiers: 4, libelle: 5, sens: 6, montant: 7 };
    }
    // Hypersoft positional default: Date ; Journal ; Compte ; Piece ; Libelle ; Debit ; Credit (; Tiers ; Echeance)
    return {
      date: 0,
      journal: 1,
      compte: 2,
      piece: 3,
      libelle: 4,
      debit: 5,
      credit: 6,
      tiers: headers.length >= 8 ? 7 : undefined,
      echeance: headers.length >= 9 ? 8 : undefined,
    };
  }

  const norm = headers.map((h) => stripAccents(h).replace(/[^a-z0-9]/g, ''));
  const findIdx = (patterns: string[], exclude: string[] = []): number | undefined => {
    for (const pat of patterns) {
      const idx = norm.findIndex(
        (h) => h === pat && !exclude.some((ex) => h.includes(ex))
      );
      if (idx >= 0) return idx;
    }
    for (const pat of patterns) {
      const idx = norm.findIndex(
        (h) => h.includes(pat) && !exclude.some((ex) => h.includes(ex))
      );
      if (idx >= 0) return idx;
    }
    return undefined;
  };

  return {
    journal: findIdx(['journalcode', 'codejournal', 'codejnl', 'journal', 'jnl']),
    date: findIdx(['ecrituredate', 'datepiece', 'dateecriture', 'dateop', 'date'], ['let', 'valid', 'echeance']),
    piece: findIdx(['pieceref', 'numpiece', 'nopiece', 'piece', 'reference', 'ref'], ['date']),
    compte: findIdx(['comptenum', 'comptegeneral', 'comptecomptable', 'numcompte', 'ncompte', 'compte'], ['lib', 'tiers', 'aux']),
    compteLibelle: findIdx(['comptelib', 'intitulecompte', 'libellecompte', 'intitule']),
    tiers: findIdx(['compauxnum', 'compauxlib', 'comptedetiers', 'comptetiers', 'tiers', 'auxiliaire', 'clientfournisseur']),
    libelle: findIdx(['ecriturelib', 'libelleecriture', 'libelle', 'designation', 'motif'], ['compte', 'journal']),
    debit: findIdx(['soldedebit', 'montantdebit', 'debit']),
    credit: findIdx(['soldecredit', 'montantcredit', 'credit']),
    sens: findIdx(['sens', 'dc']),
    montant: findIdx(['montant'], ['devise', 'debit', 'credit']),
    echeance: findIdx(['echeance', 'dateecheance']),
  };
}

export function suggererMappingJournaux(
  codes: string[],
  existingJournalCodes: string[]
): Record<string, string> {
  const existingSet = new Set(existingJournalCodes.map((c) => c.toUpperCase()));
  const out: Record<string, string> = {};
  for (const raw of codes) {
    const up = raw.trim().toUpperCase();
    if (!up) continue;
    if (existingSet.has(up)) {
      out[up] = up;
      continue;
    }
    const mapped = SUGGESTED_JOURNAL_MAP[up];
    if (mapped && existingSet.has(mapped)) {
      out[up] = mapped;
    } else if (existingSet.has('OD')) {
      out[up] = 'OD';
    } else {
      out[up] = existingJournalCodes[0] ?? up;
    }
  }
  return out;
}

export function analyserFichierEcritures(
  text: string,
  options?: {
    format?: LogicielCompatible;
    mappingOverride?: ColumnMapping;
    journalMapping?: Record<string, string>;
    hasHeader?: boolean;
  }
): AnalyseImportEcrituresResult {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rawLines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const warnings: string[] = [];

  if (rawLines.length === 0) {
    return {
      formatDetecte: 'custom',
      sep: ';',
      hasHeader: true,
      headers: [],
      mapping: {},
      rawRowsCount: 0,
      journalCodesDetectes: [],
      entries: [],
      warnings: ['Fichier vide.'],
    };
  }

  const sep = detectDelimiter(cleaned);
  const firstRow = splitDelimitedLine(rawLines[0], sep);
  const hasHeader = options?.hasHeader ?? rowLooksLikeHeader(firstRow);
  const headers = hasHeader
    ? firstRow
    : firstRow.map((_, idx) => `Colonne ${idx + 1}`);

  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;
  const firstDataRow = dataLines[0] ? splitDelimitedLine(dataLines[0], sep) : undefined;

  const formatDetecte =
    options?.format && options.format !== 'auto'
      ? options.format
      : detecterFormatLogiciel(headers, sep, firstDataRow);

  const mapping: ColumnMapping = {
    ...infererMappingColonnes(headers, formatDetecte, hasHeader),
    ...(options?.mappingOverride ?? {}),
  };

  if (mapping.compte === undefined) {
    warnings.push('Colonne Compte non détectée automatiquement : veuillez ajuster le mapping.');
  }
  if (mapping.debit === undefined && (mapping.sens === undefined || mapping.montant === undefined)) {
    warnings.push('Colonnes Débit/Crédit (ou Sens + Montant) non détectées.');
  }

  const grouped = new Map<string, ParsedImportEntry>();
  const detectedJournals = new Set<string>();
  let skipped = 0;

  for (let rIdx = 0; rIdx < dataLines.length; rIdx++) {
    const cols = splitDelimitedLine(dataLines[rIdx], sep);
    const get = (idx?: number) => (idx !== undefined && idx >= 0 && idx < cols.length ? cols[idx].trim() : '');

    const rawCompte = get(mapping.compte);
    const rawTiers = get(mapping.tiers);
    const compteNumero = rawCompte || (/^\d{4,}$/.test(rawTiers) ? rawTiers : '');
    if (!compteNumero) {
      skipped++;
      continue;
    }

    const rawJournal = (get(mapping.journal) || 'OD').toUpperCase();
    detectedJournals.add(rawJournal);
    const mappedJournal = (options?.journalMapping?.[rawJournal] ?? rawJournal).toUpperCase();

    const rawDate = get(mapping.date);
    const isoDate = normaliserDateImport(rawDate);
    if (!isoDate) {
      skipped++;
      continue;
    }

    const piece = get(mapping.piece) || null;
    const libelle = get(mapping.libelle) || 'Écriture importée';
    const compteLibelle = get(mapping.compteLibelle) || undefined;
    const echeance = normaliserDateImport(get(mapping.echeance)) ?? null;

    let debit = 0;
    let credit = 0;
    if (mapping.sens !== undefined && mapping.montant !== undefined && mapping.debit === undefined) {
      const sens = get(mapping.sens).toUpperCase();
      const mnt = Math.abs(parserMontantImport(get(mapping.montant)));
      if (sens === 'C' || sens === 'CR' || sens === 'CREDIT') credit = mnt;
      else debit = mnt;
    } else {
      const rawD = parserMontantImport(get(mapping.debit));
      const rawC = parserMontantImport(get(mapping.credit));
      if (rawD >= 0) debit = rawD;
      else credit += Math.abs(rawD);
      if (rawC >= 0) credit += rawC;
      else debit += Math.abs(rawC);
    }

    if (debit === 0 && credit === 0) {
      skipped++;
      continue;
    }

    // Group by (Journal + Date + Piece if present, else Libelle)
    const groupKey = `${mappedJournal}|${isoDate}|${piece ?? libelle}`;
    const cur = grouped.get(groupKey) ?? {
      journalCode: mappedJournal,
      datePiece: isoDate,
      libelle,
      reference: piece,
      totalDebit: 0,
      totalCredit: 0,
      equilibre: true,
      lignes: [],
    };
    cur.lignes.push({
      compteNumero,
      compteLibelle,
      tiersNom: rawTiers || null,
      libelle,
      debit,
      credit,
      echeance,
    });
    cur.totalDebit += debit;
    cur.totalCredit += credit;
    cur.equilibre = cur.totalDebit === cur.totalCredit && cur.lignes.length >= 2;
    grouped.set(groupKey, cur);
  }

  if (skipped > 0) {
    warnings.push(`${skipped} ligne(s) ignorée(s) (compte absent, date invalide ou montant nul).`);
  }

  const entries = Array.from(grouped.values());
  const imbalanced = entries.filter((e) => !e.equilibre).length;
  if (imbalanced > 0) {
    warnings.push(`${imbalanced} écriture(s) présente(nt) un écart Débit/Crédit ou moins de 2 lignes.`);
  }

  return {
    formatDetecte,
    sep,
    hasHeader,
    headers,
    mapping,
    rawRowsCount: dataLines.length,
    journalCodesDetectes: Array.from(detectedJournals),
    entries,
    warnings,
  };
}

export function analyserFichierBalance(text: string): AnalyseBalanceResult {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rawLines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const warnings: string[] = [];
  if (rawLines.length === 0) {
    return { rows: [], totalDebit: 0, totalCredit: 0, equilibre: true, warnings: ['Fichier vide.'] };
  }

  const sep = detectDelimiter(cleaned);
  const firstRow = splitDelimitedLine(rawLines[0], sep);
  const hasHeader = rowLooksLikeHeader(firstRow) || firstRow.some((c) => stripAccents(c).includes('solde'));
  const headers = hasHeader ? firstRow.map((h) => stripAccents(h).replace(/[^a-z0-9]/g, '')) : [];
  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;

  let idxNum = 0;
  let idxLib = 1;
  let idxDeb = 2;
  let idxCred = 3;

  if (hasHeader) {
    const f = (pats: string[], fb: number) => {
      for (const p of pats) {
        const i = headers.findIndex((h) => h.includes(p));
        if (i >= 0) return i;
      }
      return fb;
    };
    idxNum = f(['numero', 'numcompte', 'compte'], 0);
    idxLib = f(['libelle', 'intitule', 'designation'], 1);
    idxDeb = f(['soldedebit', 'soldedebiteur', 'debit'], Math.max(2, headers.length - 2));
    idxCred = f(['soldecredit', 'soldecrediteur', 'credit'], Math.max(3, headers.length - 1));
  }

  const rows: ParsedBalanceRow[] = [];
  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of dataLines) {
    const cols = splitDelimitedLine(line, sep);
    const numero = (cols[idxNum] ?? '').trim();
    if (!/^\d{2,}$/.test(numero)) continue;
    const libelle = (cols[idxLib] ?? '').trim() || `Compte ${numero}`;
    const d = Math.max(0, parserMontantImport(cols[idxDeb] ?? '0'));
    const c = Math.max(0, parserMontantImport(cols[idxCred] ?? '0'));
    const net = d - c;
    if (net === 0) continue;
    const debit = net > 0 ? net : 0;
    const credit = net < 0 ? -net : 0;
    rows.push({ numero, libelle, debit, credit });
    totalDebit += debit;
    totalCredit += credit;
  }

  if (rows.length === 0) {
    warnings.push('Aucune ligne de balance exploitable trouvée (numéro de compte et soldes requis).');
  }
  if (totalDebit !== totalCredit) {
    warnings.push(`Écart de balance détecté : Débit (${totalDebit}) ≠ Crédit (${totalCredit}).`);
  }

  return {
    rows,
    totalDebit,
    totalCredit,
    equilibre: rows.length > 0 && totalDebit === totalCredit,
    warnings,
  };
}

export function analyserFichierPlan(text: string): AnalysePlanResult {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rawLines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const warnings: string[] = [];
  if (rawLines.length === 0) return { rows: [], warnings: ['Fichier vide.'] };

  const sep = detectDelimiter(cleaned);
  const firstRow = splitDelimitedLine(rawLines[0], sep);
  const hasHeader =
    firstRow.some((c) => stripAccents(c).includes('compte') || stripAccents(c).includes('numero')) ||
    firstRow.some((c) => stripAccents(c).includes('libelle') || stripAccents(c).includes('intitule'));
  const dataLines = hasHeader ? rawLines.slice(1) : rawLines;

  const rows: ParsedPlanRow[] = [];
  for (const line of dataLines) {
    const cols = splitDelimitedLine(line, sep);
    const numero = (cols[0] ?? '').trim();
    const libelle = (cols[1] ?? '').trim();
    const rawLet = stripAccents(cols[2] ?? '');
    if (!/^\d{2,}$/.test(numero) || !libelle) continue;
    const lettrable =
      rawLet === 'oui' ||
      rawLet === '1' ||
      rawLet === 'true' ||
      numero.startsWith('40') ||
      numero.startsWith('41');
    rows.push({ numero, libelle, lettrable });
  }

  if (rows.length === 0) {
    warnings.push('Aucun compte valide trouvé (attendu : Numero;Libelle;Lettrable).');
  }
  return { rows, warnings };
}

function csvEscape(v: string | number | null | undefined, sep = ';'): string {
  const s = String(v ?? '').replace(/[\r\n]+/g, ' ');
  if (s.includes(sep) || s.includes('"')) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function toDdMmYyyy(iso: string | null | undefined): string {
  if (!iso) return '';
  const clean = iso.slice(0, 10);
  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : clean;
}

function toDdMmYy(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = iso.slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}${m[2]}${m[1].slice(2)}` : iso;
}

export function genererExportHypersoftEcritures(
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  comptes: Compte[],
  journaux: Journal[],
  exercice: Exercice,
  opts?: { inclureBrouillons?: boolean }
): string {
  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const journalMap = new Map(journaux.map((j) => [j.id, j]));
  const targetEcr = ecritures
    .filter(
      (e) =>
        e.exerciceId === exercice.id &&
        (opts?.inclureBrouillons ? true : e.statut === 'validee')
    )
    .sort((a, b) => a.datePiece.localeCompare(b.datePiece) || (a.numero ?? 0) - (b.numero ?? 0));
  const ecrMap = new Map(targetEcr.map((e) => [e.id, e]));

  const header = ['Date', 'Code Journal', 'Compte', 'N° Piece', 'Libelle', 'Debit', 'Credit', 'Tiers', 'Echeance'].join(';');
  const out = [header];

  for (const e of targetEcr) {
    const j = journalMap.get(e.journalId);
    const eLines = lignes.filter((l) => l.ecritureId === e.id);
    for (const l of eLines) {
      const c = compteMap.get(l.compteId);
      if (!ecrMap.has(l.ecritureId)) continue;
      out.push(
        [
          toDdMmYyyy(e.datePiece),
          j?.code ?? 'OD',
          c?.numero ?? '',
          csvEscape(e.reference || `P-${e.numero ?? 0}`),
          csvEscape(l.libelle || e.libelle),
          String(l.debit),
          String(l.credit),
          csvEscape(l.tiersNom ?? ''),
          toDdMmYyyy(l.echeance),
        ].join(';')
      );
    }
  }
  return out.join('\n');
}

export function genererExportPerfectoEcritures(
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  comptes: Compte[],
  journaux: Journal[],
  exercice: Exercice,
  opts?: { inclureBrouillons?: boolean }
): string {
  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const journalMap = new Map(journaux.map((j) => [j.id, j]));
  const targetEcr = ecritures
    .filter(
      (e) =>
        e.exerciceId === exercice.id &&
        (opts?.inclureBrouillons ? true : e.statut === 'validee')
    )
    .sort((a, b) => a.datePiece.localeCompare(b.datePiece) || (a.numero ?? 0) - (b.numero ?? 0));

  const header = [
    'Date',
    'Code Journal',
    'Compte comptable',
    'Compte de Tiers',
    'N° de Pièce',
    'Libellé',
    'Débit',
    'Crédit',
  ].join(';');
  const out = [header];

  for (const e of targetEcr) {
    const j = journalMap.get(e.journalId);
    const eLines = lignes.filter((l) => l.ecritureId === e.id);
    for (const l of eLines) {
      const c = compteMap.get(l.compteId);
      out.push(
        [
          toDdMmYyyy(e.datePiece),
          j?.code ?? 'OD',
          c?.numero ?? '',
          csvEscape(l.tiersNom ?? ''),
          csvEscape(e.reference || `P-${e.numero ?? 0}`),
          csvEscape(l.libelle || e.libelle),
          String(l.debit),
          String(l.credit),
        ].join(';')
      );
    }
  }
  return out.join('\n');
}

export function genererExportSageEcritures(
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  comptes: Compte[],
  journaux: Journal[],
  exercice: Exercice,
  opts?: { inclureBrouillons?: boolean }
): string {
  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const journalMap = new Map(journaux.map((j) => [j.id, j]));
  const targetEcr = ecritures
    .filter(
      (e) =>
        e.exerciceId === exercice.id &&
        (opts?.inclureBrouillons ? true : e.statut === 'validee')
    )
    .sort((a, b) => a.datePiece.localeCompare(b.datePiece) || (a.numero ?? 0) - (b.numero ?? 0));

  const header = [
    'CodeJournal',
    'Date',
    'NumPiece',
    'CompteGeneral',
    'CompteTiers',
    'Libelle',
    'Sens',
    'Montant',
  ].join('\t');
  const out = [header];

  for (const e of targetEcr) {
    const j = journalMap.get(e.journalId);
    const eLines = lignes.filter((l) => l.ecritureId === e.id);
    for (const l of eLines) {
      const c = compteMap.get(l.compteId);
      const sens = l.debit > 0 ? 'D' : 'C';
      const montant = l.debit > 0 ? l.debit : l.credit;
      out.push(
        [
          j?.code ?? 'OD',
          toDdMmYy(e.datePiece),
          (e.reference || `P-${e.numero ?? 0}`).replace(/[\t\r\n]/g, ' '),
          c?.numero ?? '',
          (l.tiersNom ?? '').replace(/[\t\r\n]/g, ' '),
          (l.libelle || e.libelle).replace(/[\t\r\n]/g, ' '),
          sens,
          String(montant),
        ].join('\t')
      );
    }
  }
  return out.join('\n');
}

export function genererExportBalanceLogiciel(
  format: 'hypersoft' | 'perfecto',
  balance: BalanceLigne[]
): string {
  if (format === 'hypersoft') {
    const header = ['Compte', 'Intitule', 'CumulDebit', 'CumulCredit', 'SoldeDebit', 'SoldeCredit'].join(';');
    const rows = balance.map((b) =>
      [b.numero, csvEscape(b.libelle), b.totalDebit, b.totalCredit, b.soldeDebiteur, b.soldeCrediteur].join(';')
    );
    return [header, ...rows].join('\n');
  }
  const header = ['Compte', 'Libelle', 'OuvDebit', 'OuvCredit', 'MvtDebit', 'MvtCredit', 'SoldeDebiteur', 'SoldeCrediteur'].join(';');
  const rows = balance.map((b) =>
    [
      b.numero,
      csvEscape(b.libelle),
      b.ouvertureDebit,
      b.ouvertureCredit,
      b.mouvementDebit,
      b.mouvementCredit,
      b.soldeDebiteur,
      b.soldeCrediteur,
    ].join(';')
  );
  return [header, ...rows].join('\n');
}

export function genererModeleCsv(kind: 'hypersoft' | 'perfecto' | 'balance' | 'plan' | 'comptaplus'): string {
  if (kind === 'hypersoft') {
    return [
      'Date;Code Journal;Compte;N° Piece;Libelle;Debit;Credit;Tiers;Echeance',
      '10/11/2026;AC;6055;FAC-HS-101;Fournitures administratives;75000;0;;',
      '10/11/2026;AC;4452;FAC-HS-101;TVA récupérable 18%;13500;0;;',
      '10/11/2026;AC;4011;FAC-HS-101;Fournisseurs divers;0;88500;Papeterie Cotonou;10/12/2026',
    ].join('\n');
  }
  if (kind === 'perfecto') {
    return [
      'Date;Code Journal;Compte comptable;Compte de Tiers;N° de Pièce;Libellé;Débit;Crédit',
      '12/11/2026;VT;4111;CLI-GOLFE;FAC-PF-204;Facture client Golfe Services;236000;0',
      '12/11/2026;VT;706;;FAC-PF-204;Prestations de services;0;200000',
      '12/11/2026;VT;4432;;FAC-PF-204;TVA facturée 18%;0;36000',
    ].join('\n');
  }
  if (kind === 'balance') {
    return [
      'Compte;Intitule;SoldeDebit;SoldeCredit',
      '1013;Capital souscrit, appelé, versé;0;5000000',
      '2442;Matériel informatique;1800000;0',
      '521;Banques locales;3200000;0',
    ].join('\n');
  }
  if (kind === 'plan') {
    return [
      'Numero;Libelle;Lettrable',
      '411101;Client Golfe Commerce;oui',
      '401101;Fournisseur Papeterie Cotonou;oui',
      '6248;Autres entretiens et réparations;non',
    ].join('\n');
  }
  return [
    'JournalCode;DatePiece;PieceRef;EcritureLib;CompteNum;CompteLib;Tiers;Debit;Credit',
    'AC;2026-11-10;FAC-901;Achat fournitures bureau;6055;Fournitures de bureau;;45000;0',
    'AC;2026-11-10;FAC-901;Achat fournitures bureau;4011;Fournisseurs;Papeterie Bénin;0;45000',
  ].join('\n');
}
