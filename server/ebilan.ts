import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { calculerBalance, calculerEtatsFinanciers } from '../src/lib/accounting';
import type { Dossier, EtatsFinanciers, Exercice, PosteEtat } from '../src/lib/types';
import type { getDossierBundle } from './db';

type DossierBundle = NonNullable<ReturnType<typeof getDossierBundle>>;

/**
 * Liasse « e-bilan » du Système normal : le modèle officiel (classeur .xlsm avec sa macro
 * « Générer le fichier XML ») est rempli case par case avec les états du dossier.
 * Les adresses des cases viennent du tableau de correspondance du modèle lui-même.
 */

interface Champ { t: string; l: string; c: string; k: string; cell: string; s: string }
interface Variable { t: string; s: string; a: string; b: string }
interface Donnees { champs: Champ[]; variables: Variable[]; bilan: { actif: Record<string, number>; passif: Record<string, number> } }

type Valeur = number | string | null;

let cacheDonnees: Donnees | null = null;
let cacheModele: Buffer | null = null;

function donnees(): Donnees {
  if (!cacheDonnees) {
    cacheDonnees = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'server', 'data', 'ebilan-champs.json'), 'utf8')) as Donnees;
  }
  return cacheDonnees;
}

function modele(): Buffer {
  if (!cacheModele) cacheModele = fs.readFileSync(path.resolve(process.cwd(), 'server', 'data', 'ebilan-modele.xlsm'));
  return cacheModele;
}

// ---------------------------------------------------------------- adresses de cellules
function colNum(c: string): number {
  let n = 0;
  for (const ch of c) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}
function colLettre(n: number): string {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
function decoupe(ref: string): { col: string; row: number } {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!m) throw new Error(`Adresse de cellule invalide : ${ref}`);
  return { col: m[1], row: Number(m[2]) };
}

const echapperXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------------------------------------------------------------- modification d'une feuille
class Feuille {
  constructor(public xml: string) {}

  /** Écrit une valeur. Retourne false si la case contient une formule (elle est conservée). */
  set(ref: string, v: Valeur, seulementSiExiste = false): boolean {
    const { col, row } = decoupe(ref);
    const re = new RegExp(`<c r="${ref}"(?=[\\s/>])[^>]*?(?:/>|>[\\s\\S]*?</c>)`);
    const m = re.exec(this.xml);
    if (m) {
      if (m[0].includes('<f')) return false;
      const s = /\ss="(\d+)"/.exec(m[0]);
      this.xml = this.xml.replace(re, () => this.cellule(ref, s ? s[1] : null, v));
      return true;
    }
    if (seulementSiExiste || v === null || v === '') return false;
    return this.inserer(ref, col, row, v);
  }

  private cellule(ref: string, style: string | null, v: Valeur): string {
    const st = style ? ` s="${style}"` : '';
    if (v === null || v === '') return `<c r="${ref}"${st}/>`;
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) return `<c r="${ref}"${st}/>`;
      return `<c r="${ref}"${st}><v>${Math.round(v * 100) / 100}</v></c>`;
    }
    return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${echapperXml(v)}</t></is></c>`;
  }

  private inserer(ref: string, col: string, row: number, v: Valeur): boolean {
    const cell = this.cellule(ref, null, v);
    const reLigne = new RegExp(`<row r="${row}"(?=[\\s/>])[^>]*?(?:/>|>[\\s\\S]*?</row>)`);
    const ml = reLigne.exec(this.xml);
    if (!ml) {
      const nouvelle = `<row r="${row}">${cell}</row>`;
      const rows = [...this.xml.matchAll(/<row r="(\d+)"/g)];
      const apres = rows.find((r) => Number(r[1]) > row);
      if (apres && apres.index !== undefined) this.xml = this.xml.slice(0, apres.index) + nouvelle + this.xml.slice(apres.index);
      else this.xml = this.xml.replace('</sheetData>', `${nouvelle}</sheetData>`);
      return true;
    }
    let ligne = ml[0];
    if (ligne.endsWith('/>')) ligne = ligne.replace(/\/>$/, `>${cell}</row>`);
    else {
      const cases = [...ligne.matchAll(/<c r="([A-Z]+)\d+"/g)];
      const apres = cases.find((c) => colNum(c[1]) > colNum(col));
      if (apres && apres.index !== undefined) ligne = ligne.slice(0, apres.index) + cell + ligne.slice(apres.index);
      else ligne = ligne.replace(/<\/row>$/, `${cell}</row>`);
    }
    this.xml = this.xml.slice(0, ml.index) + ligne + this.xml.slice(ml.index + ml[0].length);
    return true;
  }
}

function serieExcel(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000 + 25569;
}

function moisEntre(debut: string, fin: string): number {
  const a = new Date(debut + 'T00:00:00Z');
  const b = new Date(fin + 'T00:00:00Z');
  return Math.max(1, Math.round(((b.getTime() - a.getTime()) / 86400000 + 1) / 30.4375));
}

const fr = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

// ---------------------------------------------------------------- valeurs des états
function indexer(lignes: PosteEtat[]): Map<string, PosteEtat> {
  const m = new Map<string, PosteEtat>();
  for (const l of lignes) if (!m.has(l.ref)) m.set(l.ref, l);
  return m;
}

export interface EntreeEBilan {
  bundle: DossierBundle;
  exercice: Exercice;
  etats: EtatsFinanciers;
}

/** États de l'exercice précédent (pour la colonne N-1 du flux de trésorerie). */
function etatsPrecedents(b: DossierBundle, ex: Exercice, regime: Dossier['regime']): EtatsFinanciers | null {
  const i = b.exercices.findIndex((x) => x.id === ex.id);
  const prev = i > 0 ? b.exercices[i - 1] : null;
  if (!prev) return null;
  const prevPrev = i > 1 ? b.exercices[i - 2] : null;
  return calculerEtatsFinanciers(regime, b.comptes, b.ecritures, b.lignes, prev.id, b.journaux, prevPrev?.id, {
    referentiel: b.dossier.referentiel,
    deviseCode: b.dossier.deviseCode,
    immobilisations: b.immobilisations,
  });
}

type Cible = Map<string, Map<string, Valeur>>; // feuille -> cellule -> valeur

function poser(c: Cible, feuille: string, cell: string, v: Valeur) {
  let m = c.get(feuille);
  if (!m) c.set(feuille, (m = new Map()));
  m.set(cell, v);
}

function valeursEtats(c: Cible, e: EtatsFinanciers, prev: EtatsFinanciers | null) {
  const d = donnees();
  const actif = indexer(e.bilanActif);
  const passif = indexer(e.bilanPassif);
  const charges = indexer(e.resultatCharges);
  const produits = indexer(e.resultatProduits);
  const tft = new Map(e.tftLignes.map((l) => [l.ref, l]));
  const tftPrev = prev ? new Map(prev.tftLignes.map((l) => [l.ref, l])) : null;

  for (const ch of d.champs) {
    const ref = ch.l.slice(ch.t.length + 1);
    if (ch.t === 'NO_ACTIF') {
      const p = actif.get(ref);
      if (!p) continue;
      const v = ch.c === 'BRUT' ? p.brut : ch.c.startsWith('AMORT') ? p.amortProv : ch.c === 'NET' ? p.net : p.netPrecedent;
      poser(c, 'ACTIF', ch.cell, v ?? 0);
      const bilanCol = ch.c === 'BRUT' ? 'F' : ch.c.startsWith('AMORT') ? 'G' : ch.c === 'NET' ? 'H' : 'I';
      const ligneBilan = d.bilan.actif[ref];
      if (ligneBilan) poser(c, 'BILAN', `${bilanCol}${ligneBilan}`, v ?? 0);
    } else if (ch.t === 'NO_PASSIF') {
      const p = passif.get(ref);
      if (!p) continue;
      const v = ch.c === 'NET' ? p.net : p.netPrecedent;
      poser(c, 'PASSIF', ch.cell, v ?? 0);
      const ligneBilan = d.bilan.passif[ref];
      if (ligneBilan) poser(c, 'BILAN', `${ch.c === 'NET' ? 'M' : 'N'}${ligneBilan}`, v ?? 0);
    } else if (ch.t === 'NO_RESULTAT') {
      // Produits en positif, charges en négatif (convention de la liasse).
      const p = produits.get(ref) ?? charges.get(ref);
      if (!p) continue;
      const signe = produits.has(ref) ? 1 : -1;
      const v = ch.c === 'NET' ? p.net : p.netPrecedent;
      poser(c, 'RESULTAT', ch.cell, signe * (v ?? 0) || 0);
    } else if (ch.t === 'NO_TFT') {
      if (ref === 'FE1') {
        const somme = (m: Map<string, { net: number }> | null) => (m ? ['FB', 'FC', 'FD', 'FE'].reduce((s, r) => s + (m.get(r)?.net ?? 0), 0) : 0);
        poser(c, 'TFT', ch.cell, ch.c === 'EXERCICE N' ? somme(tft) : somme(tftPrev));
        continue;
      }
      const l = ch.c === 'EXERCICE N' ? tft.get(ref) : tftPrev?.get(ref);
      poser(c, 'TFT', ch.cell, l?.net ?? 0);
    }
  }
}


// ---------------------------------------------------------------- notes annexes

type Balance = ReturnType<typeof calculerBalance>;

/** Solde cumulé des comptes commençant par l'un des préfixes (hors exclusions), débit positif ou crédit positif. */
function soldeComptes(bal: Balance, prefixes: string[], sens: 'D' | 'C', exclus: string[] = []): number {
  let total = 0;
  for (const l of bal) {
    if (!prefixes.some((p) => l.numero.startsWith(p))) continue;
    if (exclus.some((p) => l.numero.startsWith(p))) continue;
    total += l.soldeDebiteur - l.soldeCrediteur;
  }
  return Math.round(sens === 'D' ? total : -total);
}

/**
 * Notes 6 (stocks), 7 (clients) et 21 (chiffre d'affaires), calculées depuis la balance.
 * Les ventilations géographiques (autres États, hors Région, groupe) ne sont pas suivies par le logiciel :
 * l'ensemble est porté sur la ligne « dans l'État partie ». Les échéances des créances (note 7) restent à saisir.
 */
function valeursNotes(c: Cible, b: DossierBundle, ex: Exercice) {
  const i = b.exercices.findIndex((x) => x.id === ex.id);
  const prev = i > 0 ? b.exercices[i - 1] : null;
  const balN = calculerBalance(b.comptes, b.ecritures, b.lignes, ex.id, { journaux: b.journaux });
  const balP: Balance = prev ? calculerBalance(b.comptes, b.ecritures, b.lignes, prev.id, { journaux: b.journaux }) : [];

  type Ligne = (bal: Balance) => number;
  const ecrire = (feuille: string, ligne: number, colN: string, colP: string, f: Ligne) => {
    poser(c, feuille, `${colN}${ligne}`, f(balN));
    poser(c, feuille, `${colP}${ligne}`, f(balP));
  };

  // Note 6 : stocks et en-cours
  const stocks: [number, string][] = [[9, '31'], [10, '32'], [11, '33'], [12, '34'], [13, '35'], [14, '36'], [15, '37'], [16, '38']];
  for (const [ligne, cpt] of stocks) ecrire('NOTE 6', ligne, 'E', 'G', (bal) => soldeComptes(bal, [cpt], 'D'));
  ecrire('NOTE 6', 18, 'E', 'G', (bal) => -soldeComptes(bal, ['39'], 'C')); // dépréciations en négatif (total net = brut + dépréciations)

  // Note 7 : clients
  const clients: [number, (bal: Balance) => number][] = [
    [9, (bal) => soldeComptes(bal, ['411'], 'D', ['4112', '4116'])],
    [10, (bal) => soldeComptes(bal, ['412'], 'D', ['4122', '4126'])],
    [11, (bal) => soldeComptes(bal, ['4116', '4126'], 'D')],
    [12, (bal) => soldeComptes(bal, ['4112', '4122'], 'D')],
    [13, (bal) => soldeComptes(bal, ['414'], 'D')],
    [14, (bal) => soldeComptes(bal, ['415'], 'D')],
    [15, (bal) => soldeComptes(bal, ['416'], 'D')],
    [16, (bal) => soldeComptes(bal, ['418'], 'D')],
    [18, (bal) => -soldeComptes(bal, ['491'], 'C')],
    [20, (bal) => soldeComptes(bal, ['419'], 'C', ['4192'])],
    [21, (bal) => soldeComptes(bal, ['4192'], 'C')],
  ];
  for (const [ligne, f] of clients) ecrire('NOTE 7', ligne, 'E', 'F', f);

  // Note 21 : chiffre d'affaires et autres produits
  const ca: [number, string[]][] = [
    [9, ['701']],
    [15, ['702', '703', '704']],
    [21, ['705', '706']],
    [27, ['707']],
    [30, ['72']],
    [31, ['71']],
    [32, ['75']],
  ];
  for (const [ligne, prefixes] of ca) {
    ecrire('NOTE 21', ligne, 'F', 'G', (bal) => soldeComptes(bal, prefixes, 'C', ligne === 32 ? ['759'] : []));
  }
}

// ---------------------------------------------------------------- identification
function valeursIdentite(c: Cible, b: DossierBundle, ex: Exercice) {
  const d = b.dossier;
  const id = d.identite ?? {};
  const i = b.exercices.findIndex((x) => x.id === ex.id);
  const prev = i > 0 ? b.exercices[i - 1] : null;

  poser(c, 'GARDE', 'E17', serieExcel(ex.fin));
  poser(c, 'GARDE', 'D22', d.nom);
  poser(c, 'GARDE', 'C26', id.sigle ?? '');
  poser(c, 'GARDE', 'C28', [id.adresse, id.bp ? `BP ${id.bp}` : '', id.ville].filter(Boolean).join(', '));
  poser(c, 'GARDE', 'D30', d.nif ?? '');
  poser(c, 'Export XML', 'G11', d.nif ?? '');
  poser(c, 'Export XML', 'G12', Number(ex.fin.slice(0, 4)));

  poser(c, 'FICHE R1', 'H10', serieExcel(ex.fin));
  poser(c, 'FICHE R1', 'U5', moisEntre(ex.debut, ex.fin));
  poser(c, 'FICHE R1', 'H12', prev ? serieExcel(prev.fin) : '');
  poser(c, 'FICHE R1', 'U12', prev ? moisEntre(prev.debut, prev.fin) : '');
  poser(c, 'FICHE R1', 'C14', id.greffe ?? '');
  poser(c, 'FICHE R1', 'D14', id.rccm ?? '');
  poser(c, 'FICHE R1', 'K14', id.repertoireEntites ?? d.nif ?? '');
  poser(c, 'FICHE R1', 'C17', id.caisseSociale ?? '');
  poser(c, 'FICHE R1', 'F17', id.codeImportateur ?? '');
  poser(c, 'FICHE R1', 'Q17', id.codeActivite ?? '');
  poser(c, 'FICHE R1', 'C23', id.telephone ?? '');
  poser(c, 'FICHE R1', 'E23', id.email ?? '');
  poser(c, 'FICHE R1', 'N23', id.bp ?? '');
  poser(c, 'FICHE R1', 'Q23', id.ville ?? '');
  poser(c, 'FICHE R1', 'C32', id.contactNom ?? '');
  poser(c, 'FICHE R1', 'E32', id.contactAdresse ?? '');
  poser(c, 'FICHE R1', 'I32', id.contactTelephone ?? '');
  poser(c, 'FICHE R1', 'K32', id.contactEmail ?? '');
  poser(c, 'FICHE R1', 'S32', id.contactQualite ?? '');
  poser(c, 'FICHE R1', 'Q47', id.approuveAG === true ? 'Oui' : id.approuveAG === false ? 'Non' : '');
  poser(c, 'FICHE R1', 'C50', id.signataireNom ?? '');
  poser(c, 'FICHE R1', 'C53', id.signataireQualite ?? '');
  poser(c, 'FICHE R1', 'C56', id.dateSignature ? serieExcel(id.dateSignature) : '');

  poser(c, 'FICHE R3', 'A11', id.dirigeantNom ?? '');
  poser(c, 'FICHE R3', 'C11', id.dirigeantNationalite ?? '');
  poser(c, 'FICHE R3', 'E11', id.dirigeantQualite ?? '');
  poser(c, 'FICHE R3', 'F11', id.dirigeantIfu ?? '');
  poser(c, 'FICHE R3', 'H11', id.dirigeantAdresse ?? '');
}

function retirerResultatsEnCache(xml: string): string {
  return xml.replace(/(<c\b[^>]*>)(<f\b[^>]*\/>|<f\b[^>]*>[\s\S]*?<\/f>)<v>[\s\S]*?<\/v>/g, (_m, c: string, f: string) => `${c.replace(/\st="(?:str|n)"/, '')}${f}`);
}

// ---------------------------------------------------------------- génération
function nomsDefinis(b: DossierBundle, ex: Exercice): Record<string, string> {
  const id = b.dossier.identite ?? {};
  return {
    _dDeb: fr(ex.debut),
    _dFin: fr(ex.fin),
    _nSo: b.dossier.nom,
    _sigle: id.sigle ?? '',
    _soAdr: [id.adresse, id.bp ? `BP ${id.bp}` : '', id.ville].filter(Boolean).join(', '),
    _soAct: id.activite ?? '',
  };
}

export async function genererEBilan(entree: EntreeEBilan): Promise<Buffer> {
  const { bundle, exercice, etats } = entree;
  const d = donnees();
  const zip = await JSZip.loadAsync(modele());

  // Feuille -> fichier
  const wbXml = await zip.file('xl/workbook.xml')!.async('string');
  const rels = await zip.file('xl/_rels/workbook.xml.rels')!.async('string');
  const cible = new Map<string, string>();
  for (const m of wbXml.matchAll(/<sheet name="([^"]*)"[^>]*r:id="([^"]+)"/g)) {
    const rel = new RegExp(`<Relationship Id="${m[2]}"[^>]*Target="([^"]+)"`).exec(rels) ?? new RegExp(`<Relationship[^>]*Target="([^"]+)"[^>]*Id="${m[2]}"`).exec(rels);
    if (rel) cible.set(m[1].replace(/&amp;/g, '&'), `xl/${rel[1]}`);
  }

  // 1. Valeurs à écrire
  const valeurs: Cible = new Map();
  valeursEtats(valeurs, etats, etatsPrecedents(bundle, exercice, bundle.dossier.regime));
  valeursNotes(valeurs, bundle, exercice);
  valeursIdentite(valeurs, bundle, exercice);

  // 2. Toutes les cases de saisie du modèle : valeur de l'exemple remplacée (0 ou vide)
  const parDefaut: Cible = new Map();
  for (const ch of d.champs) {
    if (ch.k.startsWith('montant') || ch.k.startsWith('taux')) poser(parDefaut, ch.s, ch.cell, 0);
    else poser(parDefaut, ch.s, ch.cell, '');
  }

  const feuilles = new Map<string, Feuille>();
  const ouvrir = async (nom: string): Promise<Feuille | null> => {
    const f = cible.get(nom);
    if (!f) return null;
    let x = feuilles.get(nom);
    if (!x) {
      const fichier = zip.file(f);
      if (!fichier) return null;
      x = new Feuille(await fichier.async('string'));
      feuilles.set(nom, x);
    }
    return x;
  };

  for (const [nom, cases] of parDefaut) {
    const f = await ouvrir(nom);
    if (!f) continue;
    for (const [cell, v] of cases) f.set(cell, v, true);
  }
  // Tableaux à nombre de lignes variable : exemples effacés
  for (const v of d.variables) {
    const f = await ouvrir(v.s);
    if (!f) continue;
    const a = decoupe(v.a);
    const z = decoupe(v.b);
    for (let r = a.row; r <= z.row; r++) for (let k = colNum(a.col); k <= colNum(z.col); k++) f.set(`${colLettre(k)}${r}`, null, true);
  }
  for (const [nom, cases] of valeurs) {
    const f = await ouvrir(nom);
    if (!f) continue;
    for (const [cell, v] of cases) f.set(cell, v);
  }
  for (const [nom, f] of feuilles) zip.file(cible.get(nom)!, f.xml);

  // Les résultats mis en cache des formules viennent de l'exemple du modèle : on les retire
  // pour que le classeur soit recalculé à l'ouverture (Excel, LibreOffice) et n'affiche jamais l'ancien exemple.
  for (const fichier of Object.keys(zip.files)) {
    if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(fichier)) continue;
    const xml = feuilles.size && [...cible.entries()].some(([n, f]) => f === fichier && feuilles.has(n)) ? feuilles.get([...cible.entries()].find(([, f]) => f === fichier)![0])!.xml : await zip.file(fichier)!.async('string');
    zip.file(fichier, retirerResultatsEnCache(xml));
  }

  // 3. Noms définis (désignation, adresse, dates) et recalcul à l'ouverture
  let wb = wbXml;
  for (const [nom, val] of Object.entries(nomsDefinis(bundle, exercice))) {
    const re = new RegExp(`(<definedName name="${nom}"[^>]*>)[^<]*(</definedName>)`);
    const contenu = `"${echapperXml(val).replace(/"/g, '""')}"`;
    wb = wb.replace(re, (_m, a: string, z: string) => `${a}${contenu}${z}`);
  }
  wb = wb.replace(/<calcPr([^>]*?)\/>/, (_m, a: string) => (a.includes('fullCalcOnLoad') ? `<calcPr${a}/>` : `<calcPr${a} fullCalcOnLoad="1"/>`));
  zip.file('xl/workbook.xml', wb);

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', mimeType: 'application/vnd.ms-excel.sheet.macroEnabled.12' });
}
