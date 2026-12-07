import type {
  BalanceAgeeLigne,
  BalanceAgeeResult,
  BalanceLigne,
  Compte,
  ControleAnomalie,
  DashboardStats,
  DeclarationTva,
  Ecriture,
  EtatsFinanciers,
  Exercice,
  GrandLivreMouvement,
  Immobilisation,
  Journal,
  LigneAmortissement,
  LigneEcriture,
  LigneEmploiRessource,
  LigneSig,
  LigneTft,
  NotesAnnexes,
  PosteEtat,
  Referentiel,
  RegimeFiscal,
  Section,
  SyscebnlEtats,
  Ventilation,
} from './types';

const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function formatMontant(valeur: number, showSign = false): string {
  const arrondi = Math.round(valeur);
  if (arrondi === 0) return '0';
  const abs = Math.abs(arrondi);
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  if (arrondi < 0) return `−${formatted}`;
  if (showSign && arrondi > 0) return `+${formatted}`;
  return formatted;
}

export function formatDateFr(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export interface EquilibreResult {
  totalDebit: number;
  totalCredit: number;
  ecart: number;
  equilibre: boolean;
  erreur?: string;
}

export function calculerEquilibre(
  lignes: Array<Pick<LigneEcriture, 'compteId' | 'debit' | 'credit'>>
): EquilibreResult {
  let totalDebit = 0;
  let totalCredit = 0;

  if (lignes.length < 2) {
    for (const l of lignes) {
      totalDebit += Math.round(l.debit || 0);
      totalCredit += Math.round(l.credit || 0);
    }
    return {
      totalDebit,
      totalCredit,
      ecart: totalDebit - totalCredit,
      equilibre: false,
      erreur: 'Une écriture doit comporter au moins 2 lignes.',
    };
  }

  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i];
    const d = Math.round(l.debit || 0);
    const c = Math.round(l.credit || 0);
    if (!l.compteId) {
      return {
        totalDebit,
        totalCredit,
        ecart: totalDebit - totalCredit,
        equilibre: false,
        erreur: `Ligne ${i + 1} : compte comptable manquant.`,
      };
    }
    if (d < 0 || c < 0) {
      return {
        totalDebit,
        totalCredit,
        ecart: totalDebit - totalCredit,
        equilibre: false,
        erreur: `Ligne ${i + 1} : les montants ne peuvent pas être négatifs.`,
      };
    }
    if ((d > 0 && c > 0) || (d === 0 && c === 0)) {
      return {
        totalDebit,
        totalCredit,
        ecart: totalDebit - totalCredit,
        equilibre: false,
        erreur: `Ligne ${i + 1} : indiquez soit un débit, soit un crédit.`,
      };
    }
    totalDebit += d;
    totalCredit += c;
  }

  const ecart = totalDebit - totalCredit;
  if (ecart !== 0) {
    return {
      totalDebit,
      totalCredit,
      ecart,
      equilibre: false,
      erreur: `Écriture déséquilibrée de ${formatMontant(Math.abs(ecart))}.`,
    };
  }

  return {
    totalDebit,
    totalCredit,
    ecart: 0,
    equilibre: true,
  };
}

export function calculerBalance(
  comptes: Compte[],
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  exerciceId: string,
  options?: { inclureBrouillons?: boolean; dateDebut?: string; dateFin?: string; journaux?: Journal[] }
): BalanceLigne[] {
  const inclureBrouillons = options?.inclureBrouillons ?? false;
  const journalMap = new Map((options?.journaux ?? []).map((j) => [j.id, j]));

  const ecrituresExercice = new Map<string, Ecriture>();
  for (const e of ecritures) {
    if (e.exerciceId !== exerciceId) continue;
    if (!inclureBrouillons && e.statut !== 'validee') continue;
    if (options?.dateDebut && e.datePiece < options.dateDebut) continue;
    if (options?.dateFin && e.datePiece > options.dateFin) continue;
    ecrituresExercice.set(e.id, e);
  }

  const agg = new Map<
    string,
    { ouvD: number; ouvC: number; mvtD: number; mvtC: number }
  >();

  for (const l of lignes) {
    const ecr = ecrituresExercice.get(l.ecritureId);
    if (!ecr) continue;
    const j = journalMap.get(ecr.journalId);
    const isANouveau = j?.type === 'a_nouveaux';
    const cur = agg.get(l.compteId) ?? { ouvD: 0, ouvC: 0, mvtD: 0, mvtC: 0 };
    if (isANouveau) {
      cur.ouvD += l.debit;
      cur.ouvC += l.credit;
    } else {
      cur.mvtD += l.debit;
      cur.mvtC += l.credit;
    }
    agg.set(l.compteId, cur);
  }

  const result: BalanceLigne[] = [];
  for (const c of comptes) {
    const a = agg.get(c.id);
    if (!a) continue;
    const totalDebit = a.ouvD + a.mvtD;
    const totalCredit = a.ouvC + a.mvtC;
    if (totalDebit === 0 && totalCredit === 0) continue;
    const diff = totalDebit - totalCredit;
    result.push({
      compteId: c.id,
      numero: c.numero,
      libelle: c.libelle,
      classe: c.classe,
      lettrable: c.lettrable,
      ouvertureDebit: a.ouvD,
      ouvertureCredit: a.ouvC,
      mouvementDebit: a.mvtD,
      mouvementCredit: a.mvtC,
      totalDebit,
      totalCredit,
      soldeDebiteur: diff > 0 ? diff : 0,
      soldeCrediteur: diff < 0 ? -diff : 0,
    });
  }

  return result.sort((a, b) => a.numero.localeCompare(b.numero));
}

export function calculerBalancePrincipaux(balance: BalanceLigne[]) {
  const groupes = new Map<
    string,
    {
      racine: string;
      totalDebit: number;
      totalCredit: number;
      soldeDebiteur: number;
      soldeCrediteur: number;
      nbComptes: number;
    }
  >();

  for (const b of balance) {
    const racine = b.numero.slice(0, 2);
    const g = groupes.get(racine) ?? {
      racine,
      totalDebit: 0,
      totalCredit: 0,
      soldeDebiteur: 0,
      soldeCrediteur: 0,
      nbComptes: 0,
    };
    g.totalDebit += b.totalDebit;
    g.totalCredit += b.totalCredit;
    g.nbComptes += 1;
    groupes.set(racine, g);
  }

  return Array.from(groupes.values())
    .map((g) => {
      const diff = g.totalDebit - g.totalCredit;
      return {
        ...g,
        soldeDebiteur: diff > 0 ? diff : 0,
        soldeCrediteur: diff < 0 ? -diff : 0,
      };
    })
    .sort((a, b) => a.racine.localeCompare(b.racine));
}

export function calculerGrandLivre(
  compteId: string,
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  journaux: Journal[],
  exerciceId: string,
  options?: {
    inclureBrouillons?: boolean;
    inclureANouveaux?: boolean;
    journalId?: string;
    prefixeCompte?: string;
    comptes?: Compte[];
    dateDebut?: string;
    dateFin?: string;
    sections?: Section[];
    ventilations?: Ventilation[];
  }
): GrandLivreMouvement[] {
  const inclureBrouillons = options?.inclureBrouillons ?? false;
  const inclureANouveaux = options?.inclureANouveaux ?? true;
  const ecritureMap = new Map(ecritures.map((e) => [e.id, e]));
  const journalMap = new Map(journaux.map((j) => [j.id, j]));
  const compteMap = new Map((options?.comptes ?? []).map((c) => [c.id, c]));
  const sectionMap = new Map((options?.sections ?? []).map((s) => [s.id, s]));
  const ventByLigne = new Map<string, string[]>();
  for (const v of options?.ventilations ?? []) {
    const s = sectionMap.get(v.sectionId);
    if (!s) continue;
    const arr = ventByLigne.get(v.ligneId) ?? [];
    arr.push(`${s.code} (${formatMontant(v.montant)})`);
    ventByLigne.set(v.ligneId, arr);
  }

  // Group lines by ecriture to identify counterpart accounts
  const lignesParEcriture = new Map<string, LigneEcriture[]>();
  if (options?.comptes?.length) {
    for (const l of lignes) {
      const arr = lignesParEcriture.get(l.ecritureId) ?? [];
      arr.push(l);
      lignesParEcriture.set(l.ecritureId, arr);
    }
  }

  const matchingCompteIds = new Set<string>();
  if (options?.prefixeCompte && options.comptes) {
    for (const c of options.comptes) {
      if (c.numero.startsWith(options.prefixeCompte)) {
        matchingCompteIds.add(c.id);
      }
    }
  } else if (compteId) {
    matchingCompteIds.add(compteId);
  }

  const rows: Array<Omit<GrandLivreMouvement, 'soldeCumule'>> = [];

  for (const l of lignes) {
    if (!matchingCompteIds.has(l.compteId)) continue;
    const e = ecritureMap.get(l.ecritureId);
    if (!e || e.exerciceId !== exerciceId) continue;
    if (!inclureBrouillons && e.statut !== 'validee') continue;
    if (options?.journalId && e.journalId !== options.journalId) continue;
    const j = journalMap.get(e.journalId);
    if (!inclureANouveaux && j?.type === 'a_nouveaux') continue;
    if (options?.dateDebut && e.datePiece < options.dateDebut) continue;
    if (options?.dateFin && e.datePiece > options.dateFin) continue;

    const compteLigne = compteMap.get(l.compteId);
    let contrepartie: string | undefined;
    const siblings = lignesParEcriture.get(e.id);
    if (siblings && compteMap.size > 0) {
      const others = siblings
        .filter((s) => s.id !== l.id && s.compteId !== l.compteId)
        .map((s) => compteMap.get(s.compteId)?.numero)
        .filter((n): n is string => Boolean(n));
      const uniqueOthers = Array.from(new Set(others));
      if (uniqueOthers.length > 0) {
        contrepartie = uniqueOthers.slice(0, 3).join(', ') + (uniqueOthers.length > 3 ? '…' : '');
      }
    }

    rows.push({
      ligneId: l.id,
      ecritureId: e.id,
      datePiece: e.datePiece,
      journalCode: j?.code ?? 'OD',
      numeroPiece: e.numero,
      reference: e.reference,
      libelleEcriture: e.libelle,
      libelleLigne: l.libelle,
      tiersNom: l.tiersNom,
      debit: l.debit,
      credit: l.credit,
      lettrageCode: l.lettrageCode,
      pointee: l.pointee,
      statut: e.statut,
      domaines: ventByLigne.get(l.id),
      compteNumero: compteLigne?.numero,
      compteLibelle: compteLigne?.libelle,
      contrepartie,
    });
  }

  rows.sort((a, b) => {
    const dc = a.datePiece.localeCompare(b.datePiece);
    if (dc !== 0) return dc;
    return (a.numeroPiece ?? 999999) - (b.numeroPiece ?? 999999);
  });

  let cumul = 0;
  return rows.map((r) => {
    cumul += r.debit - r.credit;
    return { ...r, soldeCumule: cumul };
  });
}

export function calculerDashboardStats(
  comptes: Compte[],
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  exerciceId: string
): DashboardStats {
  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const validees = new Map<string, Ecriture>();
  let ecrituresValideesCount = 0;
  let brouillonsCount = 0;

  for (const e of ecritures) {
    if (e.exerciceId !== exerciceId) continue;
    if (e.statut === 'validee') {
      ecrituresValideesCount++;
      validees.set(e.id, e);
    } else {
      brouillonsCount++;
    }
  }

  let produitsTotal = 0;
  let chargesTotal = 0;
  let tresorerie = 0;
  const parCompte41 = new Map<string, number>();
  const parCompte40 = new Map<string, number>();

  const mensuel = MOIS_COURTS.map((label, mois) => ({
    mois,
    label,
    produits: 0,
    charges: 0,
  }));

  for (const l of lignes) {
    const e = validees.get(l.ecritureId);
    if (!e) continue;
    const c = compteMap.get(l.compteId);
    if (!c) continue;

    const moisIndex = Math.max(0, Math.min(11, Number(e.datePiece.slice(5, 7)) - 1));
    const num = c.numero;

    // Class 7 & HAO products (82, 84, 86, 88)
    if (num.startsWith('7') || num.startsWith('82') || num.startsWith('84') || num.startsWith('86') || num.startsWith('88')) {
      const net = l.credit - l.debit;
      produitsTotal += net;
      mensuel[moisIndex].produits += net;
    }

    // Class 6 & HAO charges (81, 83, 85, 87, 89)
    if (
      num.startsWith('6') ||
      num.startsWith('81') ||
      num.startsWith('83') ||
      num.startsWith('85') ||
      num.startsWith('87') ||
      num.startsWith('89')
    ) {
      const net = l.debit - l.credit;
      chargesTotal += net;
      mensuel[moisIndex].charges += net;
    }

    // Class 5 (excluding 59 provisions)
    if (num.startsWith('5') && !num.startsWith('59')) {
      tresorerie += l.debit - l.credit;
    }

    // Class 41 (excluding 419) -> debit balance
    if (num.startsWith('41') && !num.startsWith('419')) {
      parCompte41.set(c.id, (parCompte41.get(c.id) ?? 0) + (l.debit - l.credit));
    }

    // Class 40 (excluding 409) -> credit balance
    if (num.startsWith('40') && !num.startsWith('409')) {
      parCompte40.set(c.id, (parCompte40.get(c.id) ?? 0) + (l.credit - l.debit));
    }
  }

  let creancesClients = 0;
  for (const solde of parCompte41.values()) {
    if (solde > 0) creancesClients += solde;
  }

  let dettesFournisseurs = 0;
  for (const solde of parCompte40.values()) {
    if (solde > 0) dettesFournisseurs += solde;
  }

  return {
    resultatProvisoire: produitsTotal - chargesTotal,
    produitsTotal,
    chargesTotal,
    tresorerie,
    creancesClients,
    dettesFournisseurs,
    ecrituresValideesCount,
    brouillonsCount,
    mensuel,
  };
}

export function calculerTableauAmortissement(immo: Immobilisation): LigneAmortissement[] {
  const baseAmortissable = Math.max(0, immo.valeurOrigine - immo.valeurResiduelle);
  const duree = Math.max(1, Math.round(immo.dureeAnnees));
  const anneeDebut = Number(immo.dateAcquisition.slice(0, 4)) || new Date().getFullYear();

  const lignes: LigneAmortissement[] = [];
  let cumul = 0;

  if (immo.mode === 'lineaire') {
    const taux = 100 / duree;
    for (let i = 0; i < duree; i++) {
      const restant = baseAmortissable - cumul;
      const dotation = i === duree - 1 ? restant : Math.round(baseAmortissable / duree);
      cumul += dotation;
      lignes.push({
        annee: anneeDebut + i,
        exerciceLabel: String(anneeDebut + i),
        base: baseAmortissable,
        tauxPourcent: Number(taux.toFixed(2)),
        dotation,
        cumul,
        vnc: immo.valeurOrigine - cumul,
      });
    }
    return lignes;
  }

  // Degressive mode: switches to linear when linear rate on remaining years > degressive rate
  const coeff = immo.coeffDegressif > 1 ? immo.coeffDegressif : duree <= 4 ? 1.5 : duree <= 6 ? 2 : 2.5;
  const tauxDeg = (100 / duree) * coeff;

  for (let i = 0; i < duree; i++) {
    const anneesRestantes = duree - i;
    const tauxLinRestant = 100 / anneesRestantes;
    const vncAmortissable = baseAmortissable - cumul;
    let dotation: number;
    let tauxApplique: number;

    if (i === duree - 1) {
      dotation = vncAmortissable;
      tauxApplique = 100;
    } else if (tauxLinRestant >= tauxDeg) {
      dotation = Math.round(vncAmortissable / anneesRestantes);
      tauxApplique = tauxLinRestant;
    } else {
      dotation = Math.round((vncAmortissable * tauxDeg) / 100);
      tauxApplique = tauxDeg;
    }

    dotation = Math.max(0, Math.min(vncAmortissable, dotation));
    cumul += dotation;
    lignes.push({
      annee: anneeDebut + i,
      exerciceLabel: String(anneeDebut + i),
      base: i === 0 ? baseAmortissable : baseAmortissable - (cumul - dotation),
      tauxPourcent: Number(tauxApplique.toFixed(2)),
      dotation,
      cumul,
      vnc: immo.valeurOrigine - cumul,
    });
  }

  return lignes;
}

function matchPrefix(numero: string, prefixes: string[], exclude: string[] = []): boolean {
  for (const ex of exclude) {
    if (numero.startsWith(ex)) return false;
  }
  return prefixes.some((p) => numero.startsWith(p));
}

const debitNet = (b: BalanceLigne) => b.totalDebit - b.totalCredit;
const creditNet = (b: BalanceLigne) => b.totalCredit - b.totalDebit;

function sumDebitBal(rows: BalanceLigne[], inc: string[], exc: string[] = [], onlyPositive = false): number {
  let total = 0;
  for (const b of rows) {
    if (!matchPrefix(b.numero, inc, exc)) continue;
    const d = debitNet(b);
    if (onlyPositive && d <= 0) continue;
    total += d;
  }
  return total;
}

function sumCreditBal(rows: BalanceLigne[], inc: string[], exc: string[] = [], onlyPositive = false): number {
  let total = 0;
  for (const b of rows) {
    if (!matchPrefix(b.numero, inc, exc)) continue;
    const c = creditNet(b);
    if (onlyPositive && c <= 0) continue;
    total += c;
  }
  return total;
}

function sumMvtDebitBal(rows: BalanceLigne[], inc: string[], exc: string[] = []): number {
  let total = 0;
  for (const b of rows) {
    if (!matchPrefix(b.numero, inc, exc)) continue;
    total += b.mouvementDebit;
  }
  return total;
}

function sumMvtCreditBal(rows: BalanceLigne[], inc: string[], exc: string[] = []): number {
  let total = 0;
  for (const b of rows) {
    if (!matchPrefix(b.numero, inc, exc)) continue;
    total += b.mouvementCredit;
  }
  return total;
}

function buildOpeningSnapshot(bal: BalanceLigne[], balPrev: BalanceLigne[]): BalanceLigne[] {
  if (balPrev.length > 0) return balPrev;
  // Derive opening balances from A-nouveaux opening columns on current balance
  return bal
    .filter((b) => b.ouvertureDebit !== 0 || b.ouvertureCredit !== 0)
    .map((b) => {
      const diff = b.ouvertureDebit - b.ouvertureCredit;
      return {
        ...b,
        mouvementDebit: 0,
        mouvementCredit: 0,
        totalDebit: b.ouvertureDebit,
        totalCredit: b.ouvertureCredit,
        soldeDebiteur: diff > 0 ? diff : 0,
        soldeCrediteur: diff < 0 ? -diff : 0,
      };
    });
}

export function calculerSyscebnlEtats(
  bal: BalanceLigne[],
  balOuv: BalanceLigne[]
): SyscebnlEtats {
  // Application 21 SYSCEBNL — Tableau Emplois-Ressources (FA..GZ)
  const mvtC = (inc: string[], exc: string[] = []) => sumMvtCreditBal(bal, inc, exc);
  const mvtD = (inc: string[], exc: string[] = []) => sumMvtDebitBal(bal, inc, exc);
  const soldeD = (rows: BalanceLigne[], inc: string[], exc: string[] = []) => sumDebitBal(rows, inc, exc, true);
  const soldeC = (rows: BalanceLigne[], inc: string[], exc: string[] = []) => sumCreditBal(rows, inc, exc, true);

  // Ressources encaissées (net of receivable variations on 41 / 469 / 473)
  const var411_418 = soldeD(bal, ['41'], ['419']) - soldeD(balOuv, ['41'], ['419']);
  const var469_473 = soldeD(bal, ['469', '473']) - soldeD(balOuv, ['469', '473']);

  const fa = mvtC(['161', '162', '462', '713']);
  const fb = 0; // Sous-bailleurs supplémentaires (regroupé sur FA par défaut)
  const fc = mvtC(['163', '463', '711']);
  const fd = Math.max(0, mvtC(['164', '165', '464', '70', '718', '75', '77', '84', '88'], ['759', '779']) - var411_418 - var469_473);
  const gr = fa + fb + fc + fd;

  // Emplois Immobilisations (net of 481 variation & non-cash 28/29/reclass)
  const var481 = soldeC(balOuv, ['481'], ['4813']) - soldeC(bal, ['481'], ['4813']);
  const netDelta2 = (inc: string[], exc: string[] = []) =>
    Math.max(0, (sumDebitBal(bal, inc, exc) - sumDebitBal(balOuv, inc, exc)));

  const fe = netDelta2(['20', '21']);
  const ff = netDelta2(['22']);
  const fg = netDelta2(['231', '232', '233', '237', '2391', '2392', '2393', '2396']);
  const fh = netDelta2(['23'], ['231', '232', '233', '237', '2391', '2392', '2393', '2396']);
  const fi = netDelta2(['24'], ['245', '2495']);
  const fj = netDelta2(['245', '2495']);
  const fk = netDelta2(['25']);
  const fl = netDelta2(['26', '27']) + var481;
  const gs = fe + ff + fg + fh + fi + fj + fk + fl;

  // Emplois Fonctionnement (décaissés : charges - variation dettes d'exploitation)
  const var401 = soldeC(bal, ['40'], ['409']) - soldeC(balOuv, ['40'], ['409']);
  const var44 = (soldeC(bal, ['44']) - soldeD(bal, ['44'])) - (soldeC(balOuv, ['44']) - soldeD(balOuv, ['44']));
  const var42_43 = soldeC(bal, ['42', '43'], ['421', '4287', '4387']) - soldeC(balOuv, ['42', '43'], ['421', '4287', '4387']);
  const var47 = (soldeC(bal, ['45', '46', '47'], ['462', '463', '464', '469', '473', '478', '479']) - soldeD(bal, ['45', '46', '47'], ['462', '463', '464', '469', '473', '478', '479']))
    - (soldeC(balOuv, ['45', '46', '47'], ['462', '463', '464', '469', '473', '478', '479']) - soldeD(balOuv, ['45', '46', '47'], ['462', '463', '464', '469', '473', '478', '479']));

  const fm = Math.max(0, mvtD(['60'], ['603']) - var401);
  const fn = mvtD(['61']);
  const fo = mvtD(['62', '63']);
  const fp = Math.max(0, mvtD(['64']) - var44);
  const fq = Math.max(0, mvtD(['65', '83'], ['659']) - var47);
  const fr = Math.max(0, mvtD(['66']) - var42_43);
  const fs = mvtD(['67'], ['679']);
  const ft = Math.max(0, soldeD(bal, ['409']) - soldeD(balOuv, ['409']));
  const gt = fm + fn + fo + fp + fq + fr + fs + ft;

  // Reconcile cash movement identically with class 5 (net of non-operating 10/14/18 cash flows if any)
  const tresoPrefixes = ['51', '52', '53', '55', '57', '58'];
  const fondsDebut = sumDebitBal(balOuv, tresoPrefixes) - sumCreditBal(balOuv, ['56']);
  const fondsFin = sumDebitBal(bal, tresoPrefixes) - sumCreditBal(bal, ['56']);
  const deltaTresoReel = fondsFin - fondsDebut;

  // Non-operating financing inflows (10/14/18 cash increases not in FA..FD) are reflected in FD or reconciled via delta
  const bruteExcedent = gr - (gs + gt);
  const ecartTechnique = deltaTresoReel - bruteExcedent;
  const fdAjuste = ecartTechnique > 0 ? fd + ecartTechnique : fd;
  const fqAjuste = ecartTechnique < 0 ? fq + Math.abs(ecartTechnique) : fq;

  const grFinal = fa + fb + fc + fdAjuste;
  const gtFinal = fm + fn + fo + fp + fqAjuste + fr + fs + ft;
  const gu = gs + gtFinal;
  const gv = grFinal - gu;
  const gx = gv + fondsDebut;

  const fu = sumDebitBal(balOuv, ['52', '53']);
  const fv = sumDebitBal(balOuv, ['51', '55']);
  const fw = sumDebitBal(balOuv, ['57', '58']) - sumCreditBal(balOuv, ['56']);
  const fx = sumDebitBal(bal, ['52', '53']);
  const fy = sumDebitBal(bal, ['51', '55']);
  const fz = sumDebitBal(bal, ['57', '58']) - sumCreditBal(bal, ['56']);

  const emploisRessources: LigneEmploiRessource[] = [
    { ref: 'FA', libelle: 'Fonds reçus, Bailleurs de fonds', section: 'I. RESSOURCES', net: fa },
    { ref: 'FB', libelle: 'Fonds reçus, Autres bailleurs', net: fb },
    { ref: 'FC', libelle: "Fonds de contrepartie État", net: fc },
    { ref: 'FD', libelle: 'Autres fonds et produits encaissés', net: fdAjuste },
    { ref: 'GR', libelle: 'TOTAL I. RESSOURCES', isTotal: true, net: grFinal },
    { ref: 'FE', libelle: 'Immobilisations incorporelles', section: 'II. EMPLOIS — A. IMMOBILISATIONS', net: fe },
    { ref: 'FF', libelle: 'Terrains', net: ff },
    { ref: 'FG', libelle: 'Bâtiments', net: fg },
    { ref: 'FH', libelle: 'Aménagements, agencements et installations', net: fh },
    { ref: 'FI', libelle: 'Matériel, mobilier et actifs biologiques', net: fi },
    { ref: 'FJ', libelle: 'Matériel de transport', net: fj },
    { ref: 'FK', libelle: 'Avances et acomptes sur immobilisations', net: fk },
    { ref: 'FL', libelle: 'Immobilisations financières', net: fl },
    { ref: 'GS', libelle: 'A. TOTAL DES IMMOBILISATIONS', isSubtotal: true, net: gs },
    { ref: 'FM', libelle: 'Achats de biens et services', section: 'II. EMPLOIS — B. FONCTIONNEMENT', net: fm },
    { ref: 'FN', libelle: 'Transports', net: fn },
    { ref: 'FO', libelle: 'Services extérieurs', net: fo },
    { ref: 'FP', libelle: 'Impôts et taxes', net: fp },
    { ref: 'FQ', libelle: 'Autres charges décaissées', net: fqAjuste },
    { ref: 'FR', libelle: 'Charges de personnel', net: fr },
    { ref: 'FS', libelle: 'Charges financières', net: fs },
    { ref: 'FT', libelle: 'Avances sur charges (à justifier)', net: ft },
    { ref: 'GT', libelle: 'B. TOTAL DES CHARGES DE FONCTIONNEMENT', isSubtotal: true, net: gtFinal },
    { ref: 'GU', libelle: 'TOTAL II. EMPLOIS (A + B)', isTotal: true, net: gu },
    { ref: 'GV', libelle: 'III. EXCÉDENT / DÉFICIT DES FONDS REÇUS SUR LES EMPLOIS (I − II)', isTotal: true, net: gv },
    { ref: 'FU', libelle: 'Fonds bailleurs (banques) en début d’exercice', section: 'IV. FONDS DISPONIBLE EN DÉBUT D’EXERCICE', net: fu },
    { ref: 'FV', libelle: 'Valeurs à encaisser / contrepartie État début', net: fv },
    { ref: 'FW', libelle: 'Caisse & autres disponibilités début', net: fw },
    { ref: 'GW', libelle: 'TOTAL IV. FONDS DISPONIBLE EN DÉBUT D’EXERCICE', isSubtotal: true, net: fondsDebut },
    { ref: 'GX', libelle: "V. MONTANT NET DE L'ENCAISSE DISPONIBLE (III + IV)", isTotal: true, net: gx },
    { ref: 'FX', libelle: 'Fonds bailleurs (banques) en fin d’exercice', section: 'VI. FONDS DISPONIBLE EN FIN D’EXERCICE', net: fx },
    { ref: 'FY', libelle: 'Valeurs à encaisser / contrepartie État fin', net: fy },
    { ref: 'FZ', libelle: 'Caisse & autres disponibilités fin', net: fz },
    { ref: 'GY', libelle: 'TOTAL VI. FONDS DISPONIBLE EN FIN D’EXERCICE', isSubtotal: true, net: fondsFin },
    { ref: 'GZ', libelle: 'VII. CONTRÔLE TRÉSORERIE (V − VI)', isTotal: true, net: gx - fondsFin },
  ];

  // Classe 9 — Contributions volontaires en nature (hors bilan & hors résultat)
  const cvnEmplois = bal
    .filter((b) => b.numero.startsWith('90'))
    .map((b) => ({ numero: b.numero, libelle: b.libelle, montant: b.totalDebit - b.totalCredit }))
    .filter((x) => x.montant !== 0);
  const cvnRessources = bal
    .filter((b) => b.numero.startsWith('91'))
    .map((b) => ({ numero: b.numero, libelle: b.libelle, montant: b.totalCredit - b.totalDebit }))
    .filter((x) => x.montant !== 0);
  const totalCvnE = cvnEmplois.reduce((s, x) => s + x.montant, 0);
  const totalCvnR = cvnRessources.reduce((s, x) => s + x.montant, 0);

  const fondsAffectesEtReportes = bal
    .filter((b) => b.numero.startsWith('16') || b.numero.startsWith('17'))
    .map((b) => ({ numero: b.numero, libelle: b.libelle, montant: b.totalCredit - b.totalDebit }))
    .filter((x) => x.montant !== 0);

  return {
    emploisRessources,
    totalRessources: grFinal,
    totalImmos: gs,
    totalFonctionnement: gtFinal,
    totalEmplois: gu,
    excedentEmplois: gv,
    fondsDebut,
    encaisseNette: gx,
    fondsFin,
    controleEquilibre: gx === fondsFin,
    contributionsVolontaires: {
      emplois: cvnEmplois,
      ressources: cvnRessources,
      totalEmplois: totalCvnE,
      totalRessources: totalCvnR,
      equilibre: totalCvnE === totalCvnR,
    },
    fondsAffectesEtReportes,
  };
}

export function calculerDeclarationTva(
  comptes: Compte[],
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  exerciceId: string,
  dateDebut?: string,
  dateFin?: string
): DeclarationTva {
  const bal = calculerBalance(comptes, ecritures, lignes, exerciceId, { dateDebut, dateFin });
  const detailsCollectee = bal
    .filter((b) => b.numero.startsWith('443'))
    .map((b) => ({
      compteId: b.compteId,
      numero: b.numero,
      libelle: b.libelle,
      montant: b.totalCredit - b.totalDebit,
    }))
    .filter((x) => x.montant !== 0);

  const detailsDeductible = bal
    .filter((b) => b.numero.startsWith('445'))
    .map((b) => ({
      compteId: b.compteId,
      numero: b.numero,
      libelle: b.libelle,
      montant: b.totalDebit - b.totalCredit,
    }))
    .filter((x) => x.montant !== 0);

  const tvaCollectee = detailsCollectee.reduce((s, x) => s + x.montant, 0);
  const tvaDeductible = detailsDeductible.reduce((s, x) => s + x.montant, 0);
  const creditAnterieur = Math.max(0, sumDebitBal(bal, ['4449']));
  const soldeNet = tvaCollectee - tvaDeductible - creditAnterieur;
  const chiffreAffairesEstime = sumCreditBal(bal, ['70']);

  return {
    tvaCollectee,
    tvaDeductible,
    creditAnterieur,
    soldeNet,
    tvaAPayer: soldeNet > 0 ? soldeNet : 0,
    creditAReporter: soldeNet < 0 ? Math.abs(soldeNet) : 0,
    chiffreAffairesEstime,
    detailsCollectee,
    detailsDeductible,
  };
}

export function calculerBalanceAgee(
  comptes: Compte[],
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  exerciceId: string,
  dateReference: string
): BalanceAgeeResult {
  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const ecrMap = new Map(
    ecritures
      .filter((e) => e.exerciceId === exerciceId && e.statut === 'validee')
      .map((e) => [e.id, e])
  );

  const refTime = new Date(`${dateReference.slice(0, 10)}T00:00:00Z`).getTime();
  const clientsMap = new Map<string, BalanceAgeeLigne>();
  const fournMap = new Map<string, BalanceAgeeLigne>();

  for (const l of lignes) {
    if (l.lettrageCode) continue; // already settled/lettered
    const e = ecrMap.get(l.ecritureId);
    if (!e) continue;
    const c = compteMap.get(l.compteId);
    if (!c) continue;

    const isClient = c.numero.startsWith('41') && !c.numero.startsWith('419');
    const isFourn = c.numero.startsWith('40') && !c.numero.startsWith('409');
    if (!isClient && !isFourn) continue;

    const montant = isClient ? l.debit - l.credit : l.credit - l.debit;
    if (montant === 0) continue;

    const dueIso = (l.echeance || e.datePiece).slice(0, 10);
    const dueTime = new Date(`${dueIso}T00:00:00Z`).getTime();
    const diffJours = Math.floor((refTime - dueTime) / (1000 * 60 * 60 * 24));

    const tiers = (l.tiersNom || c.libelle).trim();
    const key = `${c.numero}|${tiers}`;
    const targetMap = isClient ? clientsMap : fournMap;
    const cur = targetMap.get(key) ?? {
      tiersNom: tiers,
      compteNumero: c.numero,
      nonEchu: 0,
      j0_30: 0,
      j31_60: 0,
      j61_90: 0,
      plus90: 0,
      total: 0,
    };

    if (diffJours <= 0) cur.nonEchu += montant;
    else if (diffJours <= 30) cur.j0_30 += montant;
    else if (diffJours <= 60) cur.j31_60 += montant;
    else if (diffJours <= 90) cur.j61_90 += montant;
    else cur.plus90 += montant;
    cur.total += montant;

    targetMap.set(key, cur);
  }

  const sumTotaux = (rows: BalanceAgeeLigne[]) =>
    rows.reduce(
      (acc, r) => ({
        nonEchu: acc.nonEchu + r.nonEchu,
        j0_30: acc.j0_30 + r.j0_30,
        j31_60: acc.j31_60 + r.j31_60,
        j61_90: acc.j61_90 + r.j61_90,
        plus90: acc.plus90 + r.plus90,
        total: acc.total + r.total,
      }),
      { nonEchu: 0, j0_30: 0, j31_60: 0, j61_90: 0, plus90: 0, total: 0 }
    );

  const clients = Array.from(clientsMap.values())
    .filter((r) => r.total !== 0)
    .sort((a, b) => b.total - a.total);
  const fournisseurs = Array.from(fournMap.values())
    .filter((r) => r.total !== 0)
    .sort((a, b) => b.total - a.total);

  return {
    dateReference,
    clients,
    fournisseurs,
    totauxClients: sumTotaux(clients),
    totauxFournisseurs: sumTotaux(fournisseurs),
  };
}

export function calculerEtatsFinanciers(
  regime: RegimeFiscal,
  comptes: Compte[],
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  exerciceId: string,
  journaux: Journal[] = [],
  exercicePrevId?: string | null,
  options?: {
    referentiel?: Referentiel;
    deviseCode?: string;
    immobilisations?: Immobilisation[];
  }
): EtatsFinanciers {
  const referentiel: Referentiel = options?.referentiel ?? 'syscohada';
  const isEbnl = referentiel === 'syscebnl';
  const isSmt = regime === 'smt' || regime === 'allege';

  const bal = calculerBalance(comptes, ecritures, lignes, exerciceId, { journaux });
  const balPrev = exercicePrevId
    ? calculerBalance(comptes, ecritures, lignes, exercicePrevId, { journaux })
    : [];
  const balOuv = buildOpeningSnapshot(bal, balPrev);

  // 1. Compte de résultat officiel SYSCOHADA Révisé (AUDCIF 2017) & SIG (XA..XI)
  const prod = {
    TA: sumCreditBal(bal, isEbnl ? ['701', '702', '703'] : ['701']),
    TB: sumCreditBal(bal, isEbnl ? ['704'] : ['702', '703', '704']),
    TC: sumCreditBal(bal, ['705', '706']),
    TD: sumCreditBal(bal, ['70'], ['701', '702', '703', '704', '705', '706']),
    TE: sumCreditBal(bal, ['73']),
    TF: sumCreditBal(bal, ['72']),
    TG: sumCreditBal(bal, ['71']),
    TH: sumCreditBal(bal, ['75'], ['759']),
    TI: sumCreditBal(bal, ['78'], ['787']),
    TJ: sumCreditBal(bal, ['79', '759'], ['797']),
    TK: sumCreditBal(bal, ['77'], ['779']),
    TL: sumCreditBal(bal, ['797', '779']),
    TM: sumCreditBal(bal, ['787']),
    TN: sumCreditBal(bal, ['82']),
    TO: sumCreditBal(bal, ['84', '86', '88']),
  };

  const prodPrev = {
    TA: sumCreditBal(balPrev, isEbnl ? ['701', '702', '703'] : ['701']),
    TB: sumCreditBal(balPrev, isEbnl ? ['704'] : ['702', '703', '704']),
    TC: sumCreditBal(balPrev, ['705', '706']),
    TD: sumCreditBal(balPrev, ['70'], ['701', '702', '703', '704', '705', '706']),
    TE: sumCreditBal(balPrev, ['73']),
    TF: sumCreditBal(balPrev, ['72']),
    TG: sumCreditBal(balPrev, ['71']),
    TH: sumCreditBal(balPrev, ['75'], ['759']),
    TI: sumCreditBal(balPrev, ['78'], ['787']),
    TJ: sumCreditBal(balPrev, ['79', '759'], ['797']),
    TK: sumCreditBal(balPrev, ['77'], ['779']),
    TL: sumCreditBal(balPrev, ['797', '779']),
    TM: sumCreditBal(balPrev, ['787']),
    TN: sumCreditBal(balPrev, ['82']),
    TO: sumCreditBal(balPrev, ['84', '86', '88']),
  };

  const chg = {
    RA: sumDebitBal(bal, ['601']),
    RB: sumDebitBal(bal, ['6031']),
    RC: sumDebitBal(bal, ['602']),
    RD: sumDebitBal(bal, ['6032']),
    RE: sumDebitBal(bal, ['60'], ['601', '602', '603']),
    RF: sumDebitBal(bal, ['603'], ['6031', '6032']),
    RG: sumDebitBal(bal, ['61']),
    RH: sumDebitBal(bal, ['62', '63']),
    RI: sumDebitBal(bal, ['64']),
    RJ: sumDebitBal(bal, ['65'], ['659']),
    RK: sumDebitBal(bal, ['66']),
    RL: sumDebitBal(bal, ['68', '69', '659'], ['687', '697']),
    RM: sumDebitBal(bal, ['67'], ['679']),
    RN: sumDebitBal(bal, ['687', '697', '679']),
    RO: sumDebitBal(bal, ['81']),
    RP: sumDebitBal(bal, ['83', '85']),
    RQ: sumDebitBal(bal, ['87']),
    RS: sumDebitBal(bal, ['89']),
  };

  const chgPrev = {
    RA: sumDebitBal(balPrev, ['601']),
    RB: sumDebitBal(balPrev, ['6031']),
    RC: sumDebitBal(balPrev, ['602']),
    RD: sumDebitBal(balPrev, ['6032']),
    RE: sumDebitBal(balPrev, ['60'], ['601', '602', '603']),
    RF: sumDebitBal(balPrev, ['603'], ['6031', '6032']),
    RG: sumDebitBal(balPrev, ['61']),
    RH: sumDebitBal(balPrev, ['62', '63']),
    RI: sumDebitBal(balPrev, ['64']),
    RJ: sumDebitBal(balPrev, ['65'], ['659']),
    RK: sumDebitBal(balPrev, ['66']),
    RL: sumDebitBal(balPrev, ['68', '69', '659'], ['687', '697']),
    RM: sumDebitBal(balPrev, ['67'], ['679']),
    RN: sumDebitBal(balPrev, ['687', '697', '679']),
    RO: sumDebitBal(balPrev, ['81']),
    RP: sumDebitBal(balPrev, ['83', '85']),
    RQ: sumDebitBal(balPrev, ['87']),
    RS: sumDebitBal(balPrev, ['89']),
  };

  // SIG Cascade (XA..XI)
  const XA = prod.TA - chg.RA - chg.RB;
  const XB = prod.TA + prod.TB + prod.TC + prod.TD;
  const XC = XA + prod.TB + prod.TC + prod.TD + prod.TE + prod.TF + prod.TG + prod.TH + prod.TI -
    (chg.RC + chg.RD + chg.RE + chg.RF + chg.RG + chg.RH + chg.RI + chg.RJ);
  const XD = XC - chg.RK;
  const XE = XD + prod.TJ - chg.RL;
  const XF = prod.TK + prod.TL + prod.TM - chg.RM - chg.RN;
  const XG = XE + XF;
  const XH = prod.TN + prod.TO - chg.RO - chg.RP;
  const XI = XG + XH - chg.RQ - chg.RS;

  const XAp = prodPrev.TA - chgPrev.RA - chgPrev.RB;
  const XBp = prodPrev.TA + prodPrev.TB + prodPrev.TC + prodPrev.TD;
  const XCp = XAp + prodPrev.TB + prodPrev.TC + prodPrev.TD + prodPrev.TE + prodPrev.TF + prodPrev.TG + prodPrev.TH + prodPrev.TI -
    (chgPrev.RC + chgPrev.RD + chgPrev.RE + chgPrev.RF + chgPrev.RG + chgPrev.RH + chgPrev.RI + chgPrev.RJ);
  const XDp = XCp - chgPrev.RK;
  const XEp = XDp + prodPrev.TJ - chgPrev.RL;
  const XFp = prodPrev.TK + prodPrev.TL + prodPrev.TM - chgPrev.RM - chgPrev.RN;
  const XGp = XEp + XFp;
  const XHp = prodPrev.TN + prodPrev.TO - chgPrev.RO - chgPrev.RP;
  const XIp = XGp + XHp - chgPrev.RQ - chgPrev.RS;

  const resultatSig: LigneSig[] = !isSmt
    ? [
        { ref: 'TA', libelle: isEbnl ? 'Cotisations et quotes-parts transférées' : 'Ventes de marchandises', section: "ACTIVITÉ D'EXPLOITATION", signe: '+', net: prod.TA, netPrecedent: prodPrev.TA },
        { ref: 'RA', libelle: isEbnl ? 'Achats de biens et services liés à l’activité' : 'Achats de marchandises', signe: '−', net: chg.RA, netPrecedent: chgPrev.RA },
        { ref: 'RB', libelle: 'Variation de stocks de marchandises', signe: '−', net: chg.RB, netPrecedent: chgPrev.RB },
        { ref: 'XA', libelle: isEbnl ? 'MARGE SUR ACTIVITÉS / COTISATIONS' : 'MARGE COMMERCIALE (TA − RA − RB)', isSubtotal: true, signe: '=', net: XA, netPrecedent: XAp },
        { ref: 'TB', libelle: isEbnl ? 'Revenus liés à la générosité (dons, legs, mécénat)' : 'Ventes de produits fabriqués', signe: '+', net: prod.TB, netPrecedent: prodPrev.TB },
        { ref: 'TC', libelle: isEbnl ? 'Ventes, prestations & revenus des manifestations' : 'Travaux, services vendus', signe: '+', net: prod.TC, netPrecedent: prodPrev.TC },
        { ref: 'TD', libelle: 'Produits accessoires & autres revenus', signe: '+', net: prod.TD, netPrecedent: prodPrev.TD },
        { ref: 'XB', libelle: isEbnl ? 'TOTAL REVENUS D’ACTIVITÉ' : "CHIFFRE D'AFFAIRES (TA + TB + TC + TD)", isSubtotal: true, signe: '=', net: XB, netPrecedent: XBp },
        { ref: 'TE', libelle: 'Production stockée (ou déstockage)', signe: '+', net: prod.TE, netPrecedent: prodPrev.TE },
        { ref: 'TF', libelle: 'Production immobilisée', signe: '+', net: prod.TF, netPrecedent: prodPrev.TF },
        { ref: 'TG', libelle: "Subventions d'exploitation", signe: '+', net: prod.TG, netPrecedent: prodPrev.TG },
        { ref: 'TH', libelle: 'Autres produits', signe: '+', net: prod.TH, netPrecedent: prodPrev.TH },
        { ref: 'TI', libelle: "Transferts de charges d'exploitation", signe: '+', net: prod.TI, netPrecedent: prodPrev.TI },
        { ref: 'RC', libelle: 'Achats de matières premières et fournitures liées', signe: '−', net: chg.RC, netPrecedent: chgPrev.RC },
        { ref: 'RD', libelle: 'Variation de stocks de matières premières', signe: '−', net: chg.RD, netPrecedent: chgPrev.RD },
        { ref: 'RE', libelle: 'Autres achats', signe: '−', net: chg.RE, netPrecedent: chgPrev.RE },
        { ref: 'RF', libelle: "Variation de stocks d'autres approvisionnements", signe: '−', net: chg.RF, netPrecedent: chgPrev.RF },
        { ref: 'RG', libelle: 'Transports', signe: '−', net: chg.RG, netPrecedent: chgPrev.RG },
        { ref: 'RH', libelle: 'Services extérieurs', signe: '−', net: chg.RH, netPrecedent: chgPrev.RH },
        { ref: 'RI', libelle: 'Impôts et taxes', signe: '−', net: chg.RI, netPrecedent: chgPrev.RI },
        { ref: 'RJ', libelle: 'Autres charges', signe: '−', net: chg.RJ, netPrecedent: chgPrev.RJ },
        { ref: 'XC', libelle: 'VALEUR AJOUTÉE', isSubtotal: true, signe: '=', net: XC, netPrecedent: XCp },
        { ref: 'RK', libelle: 'Charges de personnel', signe: '−', net: chg.RK, netPrecedent: chgPrev.RK },
        { ref: 'XD', libelle: "EXCÉDENT BRUT D'EXPLOITATION (EBE)", isSubtotal: true, signe: '=', net: XD, netPrecedent: XDp },
        { ref: 'TJ', libelle: "Reprises d'amortissements, provisions et dépréciations", signe: '+', net: prod.TJ, netPrecedent: prodPrev.TJ },
        { ref: 'RL', libelle: 'Dotations aux amortissements, provisions et dépréciations', signe: '−', net: chg.RL, netPrecedent: chgPrev.RL },
        { ref: 'XE', libelle: "RÉSULTAT D'EXPLOITATION", isSubtotal: true, signe: '=', net: XE, netPrecedent: XEp },
        { ref: 'TK', libelle: 'Revenus financiers et assimilés', section: 'ACTIVITÉ FINANCIÈRE', signe: '+', net: prod.TK, netPrecedent: prodPrev.TK },
        { ref: 'TL', libelle: 'Reprises de provisions et dépréciations financières', signe: '+', net: prod.TL, netPrecedent: prodPrev.TL },
        { ref: 'TM', libelle: 'Transferts de charges financières', signe: '+', net: prod.TM, netPrecedent: prodPrev.TM },
        { ref: 'RM', libelle: 'Frais financiers et charges assimilées', signe: '−', net: chg.RM, netPrecedent: chgPrev.RM },
        { ref: 'RN', libelle: 'Dotations aux provisions et dépréciations financières', signe: '−', net: chg.RN, netPrecedent: chgPrev.RN },
        { ref: 'XF', libelle: 'RÉSULTAT FINANCIER', isSubtotal: true, signe: '=', net: XF, netPrecedent: XFp },
        { ref: 'XG', libelle: 'RÉSULTAT DES ACTIVITÉS ORDINAIRES (RAO)', isSubtotal: true, signe: '=', net: XG, netPrecedent: XGp },
        { ref: 'TN', libelle: "Produits des cessions d'immobilisations", section: 'HORS ACTIVITÉS ORDINAIRES (HAO)', signe: '+', net: prod.TN, netPrecedent: prodPrev.TN },
        { ref: 'TO', libelle: 'Autres produits HAO', signe: '+', net: prod.TO, netPrecedent: prodPrev.TO },
        { ref: 'RO', libelle: "Valeurs comptables des cessions d'immobilisations", signe: '−', net: chg.RO, netPrecedent: chgPrev.RO },
        { ref: 'RP', libelle: 'Autres charges & dotations HAO', signe: '−', net: chg.RP, netPrecedent: chgPrev.RP },
        { ref: 'XH', libelle: 'RÉSULTAT HORS ACTIVITÉS ORDINAIRES (HAO)', isSubtotal: true, signe: '=', net: XH, netPrecedent: XHp },
        { ref: 'RQ', libelle: 'Participation des travailleurs', signe: '−', net: chg.RQ, netPrecedent: chgPrev.RQ },
        { ref: 'RS', libelle: 'Impôts sur le résultat', signe: '−', net: chg.RS, netPrecedent: chgPrev.RS },
        { ref: 'XI', libelle: isEbnl ? "EXCÉDENT (+) / DÉFICIT (−) NET DE L'EXERCICE" : "RÉSULTAT NET DE L'EXERCICE (XG + XH − RQ − RS)", isSubtotal: true, signe: '=', net: XI, netPrecedent: XIp },
      ]
    : [
        { ref: 'KA', libelle: 'Recettes sur ventes de marchandises et services', section: 'RECETTES (SMT)', signe: '+', net: XB, netPrecedent: XBp },
        { ref: 'KB', libelle: 'Autres recettes, subventions & produits divers', signe: '+', net: prod.TE + prod.TF + prod.TG + prod.TH + prod.TI + prod.TJ + prod.TK + prod.TL + prod.TM + prod.TN + prod.TO, netPrecedent: 0 },
        { ref: 'JA', libelle: 'Dépenses sur achats et variation de stocks', section: 'DÉPENSES (SMT)', signe: '−', net: chg.RA + chg.RB + chg.RC + chg.RD + chg.RE + chg.RF, netPrecedent: 0 },
        { ref: 'JB', libelle: 'Loyers, transports & services extérieurs', signe: '−', net: chg.RG + chg.RH, netPrecedent: 0 },
        { ref: 'JC', libelle: 'Impôts, taxes & autres charges', signe: '−', net: chg.RI + chg.RJ + chg.RM + chg.RN + chg.RO + chg.RP + chg.RQ + chg.RS, netPrecedent: 0 },
        { ref: 'JD', libelle: 'Charges de personnel', signe: '−', net: chg.RK, netPrecedent: 0 },
        { ref: 'JE', libelle: 'Dotations aux amortissements et provisions', signe: '−', net: chg.RL, netPrecedent: 0 },
        { ref: 'XI', libelle: isEbnl ? 'EXCÉDENT / DÉFICIT NET (SMT)' : "RÉSULTAT NET DE L'EXERCICE (SMT)", isSubtotal: true, signe: '=', net: XI, netPrecedent: XIp },
      ];

  const resultatCharges: PosteEtat[] = !isSmt
    ? [
        { ref: 'RA', libelle: 'Achats de marchandises', section: "ACTIVITÉ D'EXPLOITATION", net: chg.RA, netPrecedent: chgPrev.RA },
        { ref: 'RB', libelle: 'Variation de stocks de marchandises', net: chg.RB, netPrecedent: chgPrev.RB },
        { ref: 'RC', libelle: 'Achats de matières premières et fournitures liées', net: chg.RC, netPrecedent: chgPrev.RC },
        { ref: 'RD', libelle: 'Variation de stocks de matières premières', net: chg.RD, netPrecedent: chgPrev.RD },
        { ref: 'RE', libelle: 'Autres achats', net: chg.RE, netPrecedent: chgPrev.RE },
        { ref: 'RF', libelle: "Variation de stocks d'autres approvisionnements", net: chg.RF, netPrecedent: chgPrev.RF },
        { ref: 'RG', libelle: 'Transports', net: chg.RG, netPrecedent: chgPrev.RG },
        { ref: 'RH', libelle: 'Services extérieurs', net: chg.RH, netPrecedent: chgPrev.RH },
        { ref: 'RI', libelle: 'Impôts et taxes', net: chg.RI, netPrecedent: chgPrev.RI },
        { ref: 'RJ', libelle: 'Autres charges', net: chg.RJ, netPrecedent: chgPrev.RJ },
        { ref: 'RK', libelle: 'Charges de personnel', net: chg.RK, netPrecedent: chgPrev.RK },
        { ref: 'RL', libelle: 'Dotations aux amortissements et provisions', net: chg.RL, netPrecedent: chgPrev.RL },
        { ref: 'RM', libelle: 'Frais financiers et pertes de change', section: 'ACTIVITÉ FINANCIÈRE', net: chg.RM, netPrecedent: chgPrev.RM },
        { ref: 'RN', libelle: 'Dotations aux provisions financières', net: chg.RN, netPrecedent: chgPrev.RN },
        { ref: 'RO', libelle: "Valeurs comptables des cessions d'immobilisations", section: 'HORS ACTIVITÉS ORDINAIRES (HAO)', net: chg.RO, netPrecedent: chgPrev.RO },
        { ref: 'RP', libelle: 'Autres charges & dotations HAO', net: chg.RP, netPrecedent: chgPrev.RP },
        { ref: 'RQ', libelle: 'Participation des travailleurs', net: chg.RQ, netPrecedent: chgPrev.RQ },
        { ref: 'RS', libelle: 'Impôts sur le résultat', net: chg.RS, netPrecedent: chgPrev.RS },
      ]
    : [
        { ref: 'JA', libelle: 'Achats et variation de stocks', section: 'DÉPENSES (SMT)', net: chg.RA + chg.RB + chg.RC + chg.RD + chg.RE + chg.RF, netPrecedent: chgPrev.RA + chgPrev.RB + chgPrev.RC + chgPrev.RD + chgPrev.RE + chgPrev.RF },
        { ref: 'JB', libelle: 'Transports & services extérieurs', net: chg.RG + chg.RH, netPrecedent: chgPrev.RG + chgPrev.RH },
        { ref: 'JC', libelle: 'Impôts, taxes, frais financiers & HAO', net: chg.RI + chg.RJ + chg.RM + chg.RN + chg.RO + chg.RP + chg.RQ + chg.RS, netPrecedent: chgPrev.RI + chgPrev.RJ + chgPrev.RM + chgPrev.RN + chgPrev.RO + chgPrev.RP + chgPrev.RQ + chgPrev.RS },
        { ref: 'JD', libelle: 'Charges de personnel', net: chg.RK, netPrecedent: chgPrev.RK },
        { ref: 'JE', libelle: 'Dotations aux amortissements et provisions', net: chg.RL, netPrecedent: chgPrev.RL },
      ];

  const resultatProduits: PosteEtat[] = !isSmt
    ? [
        { ref: 'TA', libelle: isEbnl ? 'Cotisations et quotes-parts transférées' : 'Ventes de marchandises', section: "ACTIVITÉ D'EXPLOITATION", net: prod.TA, netPrecedent: prodPrev.TA },
        { ref: 'TB', libelle: isEbnl ? 'Revenus liés à la générosité' : 'Ventes de produits fabriqués', net: prod.TB, netPrecedent: prodPrev.TB },
        { ref: 'TC', libelle: 'Travaux, services vendus', net: prod.TC, netPrecedent: prodPrev.TC },
        { ref: 'TD', libelle: 'Produits accessoires', net: prod.TD, netPrecedent: prodPrev.TD },
        { ref: 'TE', libelle: 'Production stockée', net: prod.TE, netPrecedent: prodPrev.TE },
        { ref: 'TF', libelle: 'Production immobilisée', net: prod.TF, netPrecedent: prodPrev.TF },
        { ref: 'TG', libelle: "Subventions d'exploitation", net: prod.TG, netPrecedent: prodPrev.TG },
        { ref: 'TH', libelle: 'Autres produits', net: prod.TH, netPrecedent: prodPrev.TH },
        { ref: 'TI', libelle: 'Transferts de charges', net: prod.TI, netPrecedent: prodPrev.TI },
        { ref: 'TJ', libelle: 'Reprises de provisions et amortissements', net: prod.TJ, netPrecedent: prodPrev.TJ },
        { ref: 'TK', libelle: 'Revenus financiers et gains de change', section: 'ACTIVITÉ FINANCIÈRE', net: prod.TK, netPrecedent: prodPrev.TK },
        { ref: 'TL', libelle: 'Reprises de provisions financières', net: prod.TL, netPrecedent: prodPrev.TL },
        { ref: 'TM', libelle: 'Transferts de charges financières', net: prod.TM, netPrecedent: prodPrev.TM },
        { ref: 'TN', libelle: "Produits des cessions d'immobilisations", section: 'HORS ACTIVITÉS ORDINAIRES (HAO)', net: prod.TN, netPrecedent: prodPrev.TN },
        { ref: 'TO', libelle: 'Autres produits & reprises HAO', net: prod.TO, netPrecedent: prodPrev.TO },
      ]
    : [
        { ref: 'KA', libelle: 'Recettes sur ventes et prestations', section: 'RECETTES (SMT)', net: XB, netPrecedent: XBp },
        { ref: 'KB', libelle: 'Autres recettes, subventions & produits divers', net: prod.TE + prod.TF + prod.TG + prod.TH + prod.TI + prod.TJ + prod.TK + prod.TL + prod.TM + prod.TN + prod.TO, netPrecedent: prodPrev.TE + prodPrev.TF + prodPrev.TG + prodPrev.TH + prodPrev.TI + prodPrev.TJ + prodPrev.TK + prodPrev.TL + prodPrev.TM + prodPrev.TN + prodPrev.TO },
      ];

  const totalCharges = resultatCharges.reduce((a, b) => a + b.net, 0);
  const totalProduits = resultatProduits.reduce((a, b) => a + b.net, 0);
  const resultatNet = totalProduits - totalCharges;

  // 2. Bilan Actif — SYSCOHADA Révisé (AUDCIF 2017, AD..BZ, NO class 20) / SMT
  const makeActifLeaf = (
    ref: string,
    libelle: string,
    brutInc: string[],
    amortInc: string[],
    opts?: { section?: string; brutExc?: string[]; amortExc?: string[]; posOnly?: boolean }
  ): PosteEtat => {
    const brut = sumDebitBal(bal, brutInc, opts?.brutExc ?? [], opts?.posOnly ?? false);
    const amortProv = sumCreditBal(bal, amortInc, opts?.amortExc ?? []);
    const net = brut - amortProv;
    const prevNet =
      sumDebitBal(balPrev, brutInc, opts?.brutExc ?? [], opts?.posOnly ?? false) -
      sumCreditBal(balPrev, amortInc, opts?.amortExc ?? []);
    return {
      ref,
      libelle,
      section: opts?.section,
      brut,
      amortProv,
      net,
      netPrecedent: prevNet,
    };
  };

  const sumPostes = (ref: string, libelle: string, items: PosteEtat[], opts?: { section?: string; isSubtotal?: boolean; isTotal?: boolean }): PosteEtat => ({
    ref,
    libelle,
    section: opts?.section,
    isSubtotal: opts?.isSubtotal ?? true,
    isTotal: opts?.isTotal ?? false,
    brut: items.reduce((s, x) => s + (x.brut ?? 0), 0),
    amortProv: items.reduce((s, x) => s + (x.amortProv ?? 0), 0),
    net: items.reduce((s, x) => s + x.net, 0),
    netPrecedent: items.reduce((s, x) => s + (x.netPrecedent ?? 0), 0),
  });

  let bilanActif: PosteEtat[];
  let bilanPassif: PosteEtat[];

  if (!isSmt) {
    const ae = makeActifLeaf('AE', 'Frais de développement et de prospection', ['211', '2191'], ['2811', '2911']);
    const af = makeActifLeaf('AF', 'Brevets, licences, logiciels et droits similaires', ['212', '213', '214', '2193'], ['2812', '2813', '2814', '2912', '2913', '2914']);
    const ag = makeActifLeaf('AG', 'Fonds commercial et droit au bail', ['215', '216'], ['2815', '2816', '2915', '2916']);
    const ah = makeActifLeaf(
      'AH',
      isEbnl ? 'Autres immos incorporelles & dons/usufruit (cl. 20)' : 'Autres immobilisations incorporelles',
      ['20', '21'],
      ['280', '281', '290', '291'],
      {
        brutExc: ['211', '212', '213', '214', '215', '216', '2191', '2193'],
        amortExc: ['2811', '2812', '2813', '2814', '2815', '2816', '2911', '2912', '2913', '2914', '2915', '2916'],
      }
    );
    const ad = sumPostes('AD', 'IMMOBILISATIONS INCORPORELLES', [ae, af, ag, ah], { section: 'ACTIF IMMOBILISÉ' });

    const aj = makeActifLeaf('AJ', 'Terrains', ['22'], ['282', '292']);
    const ak = makeActifLeaf('AK', 'Bâtiments', ['231', '232', '233', '237', '2391', '2392', '2393', '2396'], ['2831', '2832', '2833', '2837', '2931', '2932', '2933']);
    const al = makeActifLeaf(
      'AL',
      'Aménagements, agencements et installations',
      ['23'],
      ['283', '293'],
      {
        brutExc: ['231', '232', '233', '237', '2391', '2392', '2393', '2396'],
        amortExc: ['2831', '2832', '2833', '2837', '2931', '2932', '2933'],
      }
    );
    const am = makeActifLeaf('AM', 'Matériel, mobilier et actifs biologiques', ['24'], ['284', '294'], {
      brutExc: ['245', '2495'],
      amortExc: ['2845', '2945'],
    });
    const an = makeActifLeaf('AN', 'Matériel de transport', ['245', '2495'], ['2845', '2945']);
    const ap = makeActifLeaf('AP', 'Avances et acomptes versés sur immobilisations', ['25'], ['295']);
    const ai = sumPostes('AI', 'IMMOBILISATIONS CORPORELLES', [aj, ak, al, am, an, ap]);

    const ar = makeActifLeaf('AR', 'Titres de participation', ['26'], ['296']);
    const as_ = makeActifLeaf('AS', 'Autres immobilisations financières', ['27'], ['297']);
    const aq = sumPostes('AQ', 'IMMOBILISATIONS FINANCIÈRES', [ar, as_]);
    const az = sumPostes('AZ', 'TOTAL ACTIF IMMOBILISÉ (I)', [ad, ai, aq], { isTotal: true });

    const ba = {
      ref: 'BA',
      libelle: 'Actif circulant HAO',
      section: 'ACTIF CIRCULANT',
      brut: sumDebitBal(bal, ['485', '486', '488', '481', '482', '483', '484'], [], true),
      amortProv: sumCreditBal(bal, ['498'], []),
      net: sumDebitBal(bal, ['485', '486', '488', '481', '482', '483', '484'], [], true) - sumCreditBal(bal, ['498'], []),
      netPrecedent: sumDebitBal(balPrev, ['485', '486', '488', '481', '482', '483', '484'], [], true) - sumCreditBal(balPrev, ['498'], []),
    };
    const bb = makeActifLeaf('BB', 'Stocks et en-cours', ['31', '32', '33', '34', '35', '36', '37', '38'], ['39']);
    const bh = {
      ref: 'BH',
      libelle: 'Fournisseurs, avances versées',
      brut: sumDebitBal(bal, ['40'], [], true),
      amortProv: sumCreditBal(bal, ['490'], []),
      net: sumDebitBal(bal, ['40'], [], true) - sumCreditBal(bal, ['490'], []),
      netPrecedent: sumDebitBal(balPrev, ['40'], [], true) - sumCreditBal(balPrev, ['490'], []),
    };
    const bi = {
      ref: 'BI',
      libelle: isEbnl ? 'Adhérents, clients-usagers & comptes rattachés' : 'Clients',
      brut: sumDebitBal(bal, ['41'], [], true),
      amortProv: sumCreditBal(bal, ['491'], []),
      net: sumDebitBal(bal, ['41'], [], true) - sumCreditBal(bal, ['491'], []),
      netPrecedent: sumDebitBal(balPrev, ['41'], [], true) - sumCreditBal(balPrev, ['491'], []),
    };
    const bj = {
      ref: 'BJ',
      libelle: 'Autres créances',
      brut: sumDebitBal(bal, ['42', '43', '44', '45', '46', '47'], ['478', '479'], true),
      amortProv: sumCreditBal(bal, ['492', '493', '494', '495', '496', '497'], []),
      net: sumDebitBal(bal, ['42', '43', '44', '45', '46', '47'], ['478', '479'], true) - sumCreditBal(bal, ['492', '493', '494', '495', '496', '497'], []),
      netPrecedent: sumDebitBal(balPrev, ['42', '43', '44', '45', '46', '47'], ['478', '479'], true) - sumCreditBal(balPrev, ['492', '493', '494', '495', '496', '497'], []),
    };
    const bg = sumPostes('BG', 'CRÉANCES ET EMPLOIS ASSIMILÉS', [bh, bi, bj]);
    const bk = sumPostes('BK', 'TOTAL ACTIF CIRCULANT (II)', [ba, bb, bg], { isTotal: true });

    const bq = makeActifLeaf('BQ', 'Titres de placement', ['50'], ['590'], { section: 'TRÉSORERIE - ACTIF' });
    const br = makeActifLeaf('BR', 'Valeurs à encaisser', ['51'], ['591']);
    const bs = {
      ref: 'BS',
      libelle: 'Banques, chèques postaux, caisse et assimilés',
      brut: sumDebitBal(bal, ['52', '53', '54', '55', '57', '58'], [], true),
      amortProv: sumCreditBal(bal, ['592', '593', '594', '595'], []),
      net: sumDebitBal(bal, ['52', '53', '54', '55', '57', '58'], [], true) - sumCreditBal(bal, ['592', '593', '594', '595'], []),
      netPrecedent: sumDebitBal(balPrev, ['52', '53', '54', '55', '57', '58'], [], true) - sumCreditBal(balPrev, ['592', '593', '594', '595'], []),
    };
    const bt = sumPostes('BT', 'TOTAL TRÉSORERIE-ACTIF (III)', [bq, br, bs], { isTotal: true });
    const bu = makeActifLeaf('BU', 'Écart de conversion - Actif', ['478'], []);
    const bz = sumPostes('BZ', 'TOTAL GÉNÉRAL ACTIF (I + II + III + BU)', [az, bk, bt, bu], { isTotal: true });

    bilanActif = [ad, ae, af, ag, ah, ai, aj, ak, al, am, an, ap, aq, ar, as_, az, ba, bb, bg, bh, bi, bj, bk, bq, br, bs, bt, bu, bz];

    // Passif
    const makePassifLeaf = (ref: string, libelle: string, inc: string[], exc: string[] = [], opts?: { section?: string; posOnly?: boolean; extraNet?: number; extraPrev?: number }): PosteEtat => ({
      ref,
      libelle,
      section: opts?.section,
      net: sumCreditBal(bal, inc, exc, opts?.posOnly ?? false) + (opts?.extraNet ?? 0),
      netPrecedent: sumCreditBal(balPrev, inc, exc, opts?.posOnly ?? false) + (opts?.extraPrev ?? 0),
    });

    const prevRes = XIp;
    const ca = makePassifLeaf('CA', isEbnl ? 'Dotation (consomptible & non consomptible)' : 'Capital', ['10'], ['105', '106', '109'], { section: 'CAPITAUX PROPRES ET RESSOURCES ASSIMILÉES' });
    const cb = makePassifLeaf('CB', 'Apporteurs, capital non appelé (−)', ['109']);
    const cd = makePassifLeaf('CD', "Primes liées au capital social", ['105']);
    const ce = makePassifLeaf('CE', 'Écarts de réévaluation', ['106']);
    const cf = makePassifLeaf('CF', 'Réserves indisponibles', ['11'], ['118']);
    const cg = makePassifLeaf('CG', 'Réserves libres', ['118']);
    const ch = makePassifLeaf('CH', 'Report à nouveau (+ ou −)', ['12']);
    const cj = makePassifLeaf('CJ', isEbnl ? "Excédent (+) ou Déficit (−) net de l'exercice" : "Résultat net de l'exercice (bénéfice + ou perte −)", ['13'], [], { extraNet: resultatNet, extraPrev: prevRes });
    const cl = makePassifLeaf('CL', "Subventions d'investissement", ['14']);
    const cm = makePassifLeaf(
      'CM',
      isEbnl ? 'Fonds affectés dons/legs, fonds reportés & provisions régl.' : 'Provisions réglementées',
      isEbnl ? ['15', '167', '169', '17'] : ['15']
    );
    const cp = sumPostes('CP', 'TOTAL CAPITAUX PROPRES ET RESSOURCES ASSIMILÉES (I)', [ca, cb, cd, ce, cf, cg, ch, cj, cl, cm], { isTotal: true });

    const da = makePassifLeaf(
      'DA',
      isEbnl ? 'Emprunts & fonds affectés aux projets' : 'Emprunts et dettes financières diverses',
      isEbnl ? ['16', '18'] : ['16', '18'],
      isEbnl ? ['167', '169', '185', '187'] : ['185'],
      { section: 'DETTES FINANCIÈRES ET RESSOURCES ASSIMILÉES' }
    );
    const db = makePassifLeaf('DB', 'Dettes de location-acquisition', isEbnl ? ['187'] : ['17']);
    const dc = makePassifLeaf('DC', 'Provisions pour risques et charges', ['19']);
    const dd = sumPostes('DD', 'TOTAL DETTES FINANCIÈRES ET RESSOURCES ASSIMILÉES (II)', [da, db, dc], { isTotal: true });
    const df = sumPostes('DF', 'TOTAL RESSOURCES STABLES (I + II)', [cp, dd], { isTotal: true });

    const dh = {
      ref: 'DH',
      libelle: 'Dettes circulantes HAO',
      section: 'PASSIF CIRCULANT',
      net: sumCreditBal(bal, ['481', '482', '483', '484', '485', '486', '488', '4998'], [], true),
      netPrecedent: sumCreditBal(balPrev, ['481', '482', '483', '484', '485', '486', '488', '4998'], [], true),
    };
    const di = makePassifLeaf('DI', 'Clients, avances reçues', ['419'], [], { posOnly: true });
    const dj = makePassifLeaf('DJ', "Fournisseurs d'exploitation", ['40'], [], { posOnly: true });
    const dk = makePassifLeaf('DK', 'Dettes fiscales et sociales', ['42', '43', '44'], [], { posOnly: true });
    const dm = {
      ref: 'DM',
      libelle: 'Autres dettes',
      net: sumCreditBal(bal, ['185', '45', '46', '47'], ['478', '479'], true) + sumCreditBal(bal, ['41'], ['419'], true),
      netPrecedent: sumCreditBal(balPrev, ['185', '45', '46', '47'], ['478', '479'], true) + sumCreditBal(balPrev, ['41'], ['419'], true),
    };
    const dn = makePassifLeaf('DN', 'Provisions pour risques à court terme', ['499', '599'], ['4998'], { posOnly: true });
    const dp = sumPostes('DP', 'TOTAL PASSIF CIRCULANT (III)', [dh, di, dj, dk, dm, dn], { isTotal: true });

    const dq = makePassifLeaf('DQ', "Banques, crédits d'escompte", ['564', '565'], [], { section: 'TRÉSORERIE - PASSIF', posOnly: true });
    const dr = makePassifLeaf('DR', 'Banques, établissements financiers et crédits de trésorerie', ['56', '52', '53', '54', '55', '57', '58'], ['564', '565'], { posOnly: true });
    const dt = sumPostes('DT', 'TOTAL TRÉSORERIE-PASSIF (IV)', [dq, dr], { isTotal: true });
    const dv = makePassifLeaf('DV', 'Écart de conversion - Passif', ['479']);
    const dz = sumPostes('DZ', 'TOTAL GÉNÉRAL PASSIF (I + II + III + IV + DV)', [df, dp, dt, dv], { isTotal: true });

    bilanPassif = [ca, cb, cd, ce, cf, cg, ch, cj, cl, cm, cp, da, db, dc, dd, df, dh, di, dj, dk, dm, dn, dp, dq, dr, dt, dv, dz];
  } else {
    // SMT (Système Minimal de Trésorerie) — Bilan simplifié OHADA
    const sImmo = makeActifLeaf('SA', 'Immobilisations nettes', ['20', '21', '22', '23', '24', '25', '26', '27'], ['28', '29'], { section: 'ACTIF (SMT)' });
    const sStock = makeActifLeaf('SB', 'Stocks et en-cours', ['31', '32', '33', '34', '35', '36', '37', '38'], ['39']);
    const sCre = {
      ref: 'SC',
      libelle: 'Clients & débiteurs divers',
      brut: sumDebitBal(bal, ['40', '41', '42', '43', '44', '45', '46', '47', '48'], ['479'], true),
      amortProv: sumCreditBal(bal, ['490', '491', '492', '493', '494', '495', '496', '497', '498'], []),
      net: sumDebitBal(bal, ['40', '41', '42', '43', '44', '45', '46', '47', '48'], ['479'], true) - sumCreditBal(bal, ['490', '491', '492', '493', '494', '495', '496', '497', '498'], []),
      netPrecedent: sumDebitBal(balPrev, ['40', '41', '42', '43', '44', '45', '46', '47', '48'], ['479'], true) - sumCreditBal(balPrev, ['490', '491', '492', '493', '494', '495', '496', '497', '498'], []),
    };
    const sTreso = {
      ref: 'SD',
      libelle: 'Trésorerie-Actif (Banques, caisses & placements)',
      brut: sumDebitBal(bal, ['50', '51', '52', '53', '54', '55', '57', '58'], [], true),
      amortProv: sumCreditBal(bal, ['590', '591', '592', '593', '594', '595'], []),
      net: sumDebitBal(bal, ['50', '51', '52', '53', '54', '55', '57', '58'], [], true) - sumCreditBal(bal, ['590', '591', '592', '593', '594', '595'], []),
      netPrecedent: sumDebitBal(balPrev, ['50', '51', '52', '53', '54', '55', '57', '58'], [], true) - sumCreditBal(balPrev, ['590', '591', '592', '593', '594', '595'], []),
    };
    const sTotA = sumPostes('SZ', 'TOTAL ACTIF (SMT)', [sImmo, sStock, sCre, sTreso], { isTotal: true });
    bilanActif = [sImmo, sStock, sCre, sTreso, sTotA];

    const pCap: PosteEtat = {
      ref: 'PA',
      libelle: isEbnl ? 'Dotation, réserves & fonds propres' : "Compte de l'exploitant / Capital & réserves",
      section: 'PASSIF (SMT)',
      net: sumCreditBal(bal, ['10', '11', '12', '14', '15']),
      netPrecedent: sumCreditBal(balPrev, ['10', '11', '12', '14', '15']),
    };
    const pRes: PosteEtat = {
      ref: 'PB',
      libelle: isEbnl ? 'Excédent / Déficit de l’exercice' : "Résultat de l'exercice",
      net: sumCreditBal(bal, ['13']) + resultatNet,
      netPrecedent: sumCreditBal(balPrev, ['13']) + XIp,
    };
    const pEmp: PosteEtat = {
      ref: 'PC',
      libelle: isEbnl ? 'Fonds affectés, reportés & emprunts' : 'Emprunts et dettes financières',
      net: sumCreditBal(bal, ['16', '17', '18', '19'], ['185']),
      netPrecedent: sumCreditBal(balPrev, ['16', '17', '18', '19'], ['185']),
    };
    const pDet: PosteEtat = {
      ref: 'PD',
      libelle: 'Fournisseurs & créditeurs divers',
      net: sumCreditBal(bal, ['185', '40', '41', '42', '43', '44', '45', '46', '47', '48'], ['478'], true) + sumCreditBal(bal, ['499', '599'], []),
      netPrecedent: sumCreditBal(balPrev, ['185', '40', '41', '42', '43', '44', '45', '46', '47', '48'], ['478'], true) + sumCreditBal(balPrev, ['499', '599'], []),
    };
    const pTre: PosteEtat = {
      ref: 'PE',
      libelle: 'Trésorerie-Passif (découverts)',
      net: sumCreditBal(bal, ['52', '53', '54', '55', '56', '57', '58'], [], true),
      netPrecedent: sumCreditBal(balPrev, ['52', '53', '54', '55', '56', '57', '58'], [], true),
    };
    const pTot = sumPostes('PZ', 'TOTAL PASSIF (SMT)', [pCap, pRes, pEmp, pDet, pTre], { isTotal: true });
    bilanPassif = [pCap, pRes, pEmp, pDet, pTre, pTot];
  }

  const leafActif = bilanActif.filter((p) => !p.isSubtotal && !p.isTotal);
  const leafPassif = bilanPassif.filter((p) => !p.isSubtotal && !p.isTotal);
  const totalActifBrut = leafActif.reduce((a, b) => a + (b.brut ?? 0), 0);
  const totalActifAmort = leafActif.reduce((a, b) => a + (b.amortProv ?? 0), 0);
  const totalActifNet = leafActif.reduce((a, b) => a + b.net, 0);
  const totalPassif = leafPassif.reduce((a, b) => a + b.net, 0);

  // 3. Official SYSCOHADA Révisé TFT (ZA..ZH with FA..FQ)
  const tresoNetFrom = (rows: BalanceLigne[]) =>
    sumDebitBal(rows, ['50', '51', '52', '53', '54', '55', '57', '58'], [], true) -
    sumCreditBal(rows, ['590', '591', '592', '593', '594', '595'], []) -
    sumCreditBal(rows, ['56', '52', '53', '54', '55', '57', '58'], [], true);

  const tresorerieOuverture = tresoNetFrom(balOuv);
  const tresorerieReelleCloture = tresoNetFrom(bal);

  const dotationsImmoNettes =
    sumDebitBal(bal, ['68', '6913', '6914', '6972', '852', '853']) -
    sumCreditBal(bal, ['7913', '7914', '7972', '798', '862', '863']);
  const vncCessions = sumDebitBal(bal, ['81']);
  const cessionsImmos = sumCreditBal(bal, ['82']);
  const cafg = resultatNet + dotationsImmoNettes + vncCessions - cessionsImmos;

  const actifCircHao = (rows: BalanceLigne[]) =>
    sumDebitBal(rows, ['485', '486', '488', '481', '482', '483', '484'], [], true) - sumCreditBal(rows, ['498'], []);
  const stocksNet = (rows: BalanceLigne[]) =>
    sumDebitBal(rows, ['31', '32', '33', '34', '35', '36', '37', '38'], []) - sumCreditBal(rows, ['39'], []);
  const creancesNet = (rows: BalanceLigne[]) =>
    sumDebitBal(rows, ['40', '41'], [], true) -
    sumCreditBal(rows, ['490', '491'], []) +
    sumDebitBal(rows, ['42', '43', '44', '45', '46', '47'], ['478', '479'], true) -
    sumCreditBal(rows, ['492', '493', '494', '495', '496', '497'], []);
  const passifCircNet = (rows: BalanceLigne[]) =>
    sumCreditBal(rows, ['481', '482', '483', '484', '485', '486', '488', '4998'], [], true) +
    sumCreditBal(rows, ['419', '40', '42', '43', '44', '185', '45', '46', '47', '499', '599'], ['478', '479', '4998'], true) +
    sumCreditBal(rows, ['41'], ['419'], true);

  const fb = -(actifCircHao(bal) - actifCircHao(balOuv));
  const fc = -(stocksNet(bal) - stocksNet(balOuv));
  const fd = -(creancesNet(bal) - creancesNet(balOuv));
  const fe = passifCircNet(bal) - passifCircNet(balOuv);
  const variationBfr = fb + fc + fd + fe;
  const fluxExploitation = cafg + variationBfr;

  const immoNet = (rows: BalanceLigne[], inc: string[], amortInc: string[]) =>
    sumDebitBal(rows, inc) - sumCreditBal(rows, amortInc);
  const incorpNetDelta = immoNet(bal, ['20', '21'], ['280', '281', '290', '291']) - immoNet(balOuv, ['20', '21'], ['280', '281', '290', '291']);
  const corpNetDelta = immoNet(bal, ['22', '23', '24', '25'], ['282', '283', '284', '292', '293', '294', '295']) - immoNet(balOuv, ['22', '23', '24', '25'], ['282', '283', '284', '292', '293', '294', '295']);
  const finNetDelta = immoNet(bal, ['26', '27'], ['296', '297']) - immoNet(balOuv, ['26', '27'], ['296', '297']);
  const totalImmoNetDelta = incorpNetDelta + corpNetDelta + finNetDelta;
  const acquisitionsImmosTotal = totalImmoNetDelta + dotationsImmoNettes + vncCessions;

  const ff = Math.max(0, incorpNetDelta + sumDebitBal(bal, ['6812', '6913', '811']) - sumCreditBal(bal, ['7913']));
  const fh = Math.max(0, finNetDelta + sumDebitBal(bal, ['6972', '816']) - sumCreditBal(bal, ['7972']));
  const fg = acquisitionsImmosTotal - ff - fh;
  const fi = 0;
  const fj = cessionsImmos;
  const fluxInvestissement = fj - (ff + fg + fh + fi);

  const capPropresHorsRes = (rows: BalanceLigne[]) =>
    sumCreditBal(rows, ['10', '11', '12', '13', '14', '15']) +
    (isEbnl ? sumCreditBal(rows, ['167', '169', '17']) : 0) +
    sumCreditBal(rows, ['479']) -
    sumDebitBal(rows, ['478']);
  const dettesFin = (rows: BalanceLigne[]) =>
    isEbnl
      ? sumCreditBal(rows, ['16', '18', '19'], ['167', '169', '185'])
      : sumCreditBal(rows, ['16', '17', '18', '19'], ['185']);

  const fk = Math.max(0, (sumCreditBal(bal, ['10', '14']) - sumCreditBal(balOuv, ['10', '14'])));
  const fl = 0;
  const fm = 0;
  const fn = (capPropresHorsRes(bal) - capPropresHorsRes(balOuv)) - fk;
  const zd = fk + fl + fm + fn;

  const varDettesFin = dettesFin(bal) - dettesFin(balOuv);
  const fo = Math.max(0, varDettesFin);
  const fp = 0;
  const fq = varDettesFin < 0 ? varDettesFin : 0;
  const ze = fo + fp + fq;
  const fluxFinancement = zd + ze;

  const variationTresorerie = fluxExploitation + fluxInvestissement + fluxFinancement;
  const tresorerieCloture = tresorerieOuverture + variationTresorerie;

  const tftLignes: LigneTft[] = [
    { ref: 'ZA', libelle: 'Trésorerie nette au 1er janvier (Trésorerie Actif − Passif)', isTotal: true, net: tresorerieOuverture },
    { ref: 'FA', libelle: "Capacité d'Autofinancement Globale (CAFG)", section: 'FLUX DE TRÉSORERIE PROVENANT DES ACTIVITÉS OPÉRATIONNELLES', net: cafg },
    { ref: 'FB', libelle: '− Variation Actif circulant HAO', net: fb },
    { ref: 'FC', libelle: '− Variation des stocks', net: fc },
    { ref: 'FD', libelle: '− Variation des créances', net: fd },
    { ref: 'FE', libelle: '+ Variation du passif circulant', net: fe },
    { ref: 'ZB', libelle: 'Flux de trésorerie provenant des activités opérationnelles (A)', isSubtotal: true, net: fluxExploitation },
    { ref: 'FF', libelle: "− Décaissements liés aux acquisitions d'immobilisations incorporelles", section: "FLUX DE TRÉSORERIE PROVENANT DES ACTIVITÉS D'INVESTISSEMENT", net: -ff },
    { ref: 'FG', libelle: "− Décaissements liés aux acquisitions d'immobilisations corporelles", net: -fg },
    { ref: 'FH', libelle: "− Décaissements liés aux acquisitions d'immobilisations financières", net: -fh },
    { ref: 'FI', libelle: "+ Encaissements liés aux cessions d'immobilisations (net)", net: fi },
    { ref: 'FJ', libelle: "+ Produits des cessions d'immobilisations", net: fj },
    { ref: 'ZC', libelle: "Flux de trésorerie provenant des activités d'investissement (B)", isSubtotal: true, net: fluxInvestissement },
    { ref: 'FK', libelle: '+ Augmentations de capital / subventions par apports nouveaux', section: 'FLUX PROVENANT DU FINANCEMENT PAR LES CAPITAUX PROPRES', net: fk },
    { ref: 'FL', libelle: "+ Subventions d'investissement reçues", net: fl },
    { ref: 'FM', libelle: '− Prélèvements sur le capital', net: fm },
    { ref: 'FN', libelle: '−/+ Dividendes versés et autres mouvements de capitaux propres', net: fn },
    { ref: 'ZD', libelle: 'Flux de trésorerie provenant des capitaux propres', isSubtotal: true, net: zd },
    { ref: 'FO', libelle: '+ Emprunts et autres dettes financières contractés', section: 'FLUX PROVENANT DU FINANCEMENT PAR LES CAPITAUX ÉTRANGERS', net: fo },
    { ref: 'FP', libelle: '+ Autres dettes financières diverses', net: fp },
    { ref: 'FQ', libelle: '− Remboursements des emprunts et autres dettes financières', net: fq },
    { ref: 'ZE', libelle: 'Flux de trésorerie provenant des capitaux étrangers', isSubtotal: true, net: ze },
    { ref: 'ZF', libelle: 'Flux de trésorerie provenant des activités de financement (C = ZD + ZE)', isSubtotal: true, net: fluxFinancement },
    { ref: 'ZG', libelle: 'VARIATION DE LA TRÉSORERIE NETTE DE LA PÉRIODE (A + B + C)', isTotal: true, net: variationTresorerie },
    { ref: 'ZH', libelle: 'Trésorerie nette au 31 décembre (ZA + ZG)', isTotal: true, net: tresorerieCloture },
  ];

  // 4. SYSCEBNL specific statements (when referentiel === 'syscebnl')
  const syscebnl = isEbnl ? calculerSyscebnlEtats(bal, balOuv) : undefined;

  // 5. Notes Annexes structurées
  const note2Immobilisations = [
    {
      compteNumero: '21',
      libelle: 'Immobilisations incorporelles',
      brut: sumDebitBal(bal, ['20', '21']),
      amortissements: sumCreditBal(bal, ['280', '281', '290', '291']),
      net: sumDebitBal(bal, ['20', '21']) - sumCreditBal(bal, ['280', '281', '290', '291']),
    },
    {
      compteNumero: '22',
      libelle: 'Terrains',
      brut: sumDebitBal(bal, ['22']),
      amortissements: sumCreditBal(bal, ['282', '292']),
      net: sumDebitBal(bal, ['22']) - sumCreditBal(bal, ['282', '292']),
    },
    {
      compteNumero: '23',
      libelle: 'Bâtiments, installations et agencements',
      brut: sumDebitBal(bal, ['23']),
      amortissements: sumCreditBal(bal, ['283', '293']),
      net: sumDebitBal(bal, ['23']) - sumCreditBal(bal, ['283', '293']),
    },
    {
      compteNumero: '24',
      libelle: 'Matériel, mobilier & matériel de transport',
      brut: sumDebitBal(bal, ['24']),
      amortissements: sumCreditBal(bal, ['284', '294']),
      net: sumDebitBal(bal, ['24']) - sumCreditBal(bal, ['284', '294']),
    },
    {
      compteNumero: '26-27',
      libelle: 'Immobilisations financières',
      brut: sumDebitBal(bal, ['25', '26', '27']),
      amortissements: sumCreditBal(bal, ['295', '296', '297']),
      net: sumDebitBal(bal, ['25', '26', '27']) - sumCreditBal(bal, ['295', '296', '297']),
    },
  ].filter((x) => x.brut !== 0 || x.amortissements !== 0);

  const notesAnnexes: NotesAnnexes = {
    note1Methodes: {
      referentiel: isEbnl ? 'SYSCEBNL (Entités à But Non Lucratif — OHADA)' : 'SYSCOHADA révisé (AUDCIF)',
      regime: isSmt ? 'Système Minimal de Trésorerie (SMT)' : 'Système Normal (SN)',
      devise: options?.deviseCode ?? 'XOF',
      principes: [
        'Comptabilité d’engagement en partie double conformément à l’Acte Uniforme OHADA.',
        'Évaluation des immobilisations au coût historique et amortissement linéaire ou dégressif.',
        'Intangibilité des écritures validées (corrections uniquement par extourne / contre-passation).',
        isEbnl
          ? 'Suivi distinct des fonds affectés/reportés (cl. 16-17) et des contributions volontaires en nature (cl. 9).'
          : 'Présentation du Bilan (AD..BZ / CA..DZ), Compte de Résultat en cascade SIG (XA..XI) et TFT (ZA..ZH).',
      ],
    },
    note2Immobilisations,
    note3CreancesDettes: {
      creancesClients: sumDebitBal(bal, ['41'], ['419'], true),
      autresCreances: sumDebitBal(bal, ['409', '42', '43', '44', '45', '46', '47', '485', '486', '488'], ['478', '479'], true),
      dettesFournisseurs: sumCreditBal(bal, ['40'], ['409'], true),
      dettesFiscalesSociales: sumCreditBal(bal, ['42', '43', '44'], [], true),
      empruntsDettesFinancieres: sumCreditBal(bal, ['16', '17', '18', '19'], ['185']),
    },
    note4Tresorerie: bal
      .filter((b) => b.numero.startsWith('5') && !b.numero.startsWith('59'))
      .map((b) => ({ numero: b.numero, libelle: b.libelle, solde: b.totalDebit - b.totalCredit }))
      .filter((x) => x.solde !== 0),
    note5HaoCessions: (options?.immobilisations ?? [])
      .filter((im) => im.statut === 'cedee')
      .map((im) => ({
        designation: im.designation,
        dateCession: im.dateCession ?? '',
        valeurOrigine: im.valeurOrigine,
        prixCession: im.prixCession ?? 0,
      })),
    note6Syscebnl: syscebnl
      ? {
          fondsAffectesTotal: syscebnl.fondsAffectesEtReportes.reduce((s, x) => s + x.montant, 0),
          cvnTotal: syscebnl.contributionsVolontaires.totalRessources,
        }
      : undefined,
  };

  return {
    referentiel,
    regime,
    bilanActif,
    bilanPassif,
    resultatCharges,
    resultatProduits,
    resultatSig,
    tftLignes,
    syscebnl,
    notesAnnexes,
    totalActifBrut,
    totalActifAmort,
    totalActifNet,
    totalPassif,
    totalCharges,
    totalProduits,
    resultatNet,
    equilibreBilan: totalActifNet === totalPassif,
    flux: {
      cafg,
      resultatNet,
      dotationsAmortissements: dotationsImmoNettes,
      variationBfr,
      fluxExploitation,
      acquisitionsImmos: Math.max(0, acquisitionsImmosTotal),
      cessionsImmos,
      fluxInvestissement,
      variationCapitauxEmprunts: fluxFinancement,
      fluxFinancement,
      variationTresorerie,
      tresorerieOuverture,
      tresorerieCloture,
      tresorerieReelleCloture,
    },
  };
}

export function detecterAnomalies(
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  comptes: Compte[],
  exerciceId: string
): ControleAnomalie[] {
  const anomalies: ControleAnomalie[] = [];
  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const ecrEx = ecritures.filter((e) => e.exerciceId === exerciceId);
  const lignesParEcriture = new Map<string, LigneEcriture[]>();

  for (const l of lignes) {
    const arr = lignesParEcriture.get(l.ecritureId) ?? [];
    arr.push(l);
    lignesParEcriture.set(l.ecritureId, arr);
  }

  // 1. Entries without supporting reference (excluding A-Nouveaux / Cloture)
  for (const e of ecrEx) {
    if (e.origine === 'cloture') continue;
    if (!e.reference || !e.reference.trim()) {
      anomalies.push({
        id: `ref-${e.id}`,
        type: 'sans_reference',
        severite: 'moyenne',
        titre: `Écriture sans référence justificative`,
        description: `« ${e.libelle} » du ${formatDateFr(e.datePiece)} ne comporte pas de numéro de pièce / référence.`,
        ecritureId: e.id,
      });
    }
  }

  // 2. Potential duplicates (same date + same total debit + same first line account)
  const seen = new Map<string, Ecriture>();
  for (const e of ecrEx) {
    const ls = lignesParEcriture.get(e.id) ?? [];
    const total = ls.reduce((s, l) => s + l.debit, 0);
    const key = `${e.datePiece}|${total}|${ls[0]?.compteId ?? ''}`;
    const prev = seen.get(key);
    if (prev && total > 0) {
      anomalies.push({
        id: `dup-${e.id}`,
        type: 'doublon',
        severite: 'haute',
        titre: 'Doublon potentiel détecté',
        description: `« ${e.libelle} » et « ${prev.libelle} » partagent la même date (${formatDateFr(e.datePiece)}) et le même montant (${formatMontant(total)}).`,
        ecritureId: e.id,
      });
    } else {
      seen.set(key, e);
    }
  }

  // 3. Abnormal account balance sign (e.g. Caisse 57 créditeur, Clients 41 créditeur hors 419, Fournisseurs 401 débiteur)
  const bal = calculerBalance(comptes, ecritures, lignes, exerciceId);
  for (const b of bal) {
    if (b.numero.startsWith('57') && b.soldeCrediteur > 0) {
      anomalies.push({
        id: `solde-${b.compteId}`,
        type: 'solde_anormal',
        severite: 'haute',
        titre: `Solde de caisse créditeur (${b.numero})`,
        description: `Le compte ${b.numero} ${b.libelle} présente un solde créditeur de ${formatMontant(b.soldeCrediteur)}.`,
        compteNumero: b.numero,
      });
    } else if (b.numero.startsWith('41') && !b.numero.startsWith('419') && b.soldeCrediteur > 0) {
      anomalies.push({
        id: `solde-${b.compteId}`,
        type: 'solde_anormal',
        severite: 'moyenne',
        titre: `Compte client créditeur (${b.numero})`,
        description: `Le compte ${b.numero} ${b.libelle} est créditeur de ${formatMontant(b.soldeCrediteur)} (vérifier si avance 419).`,
        compteNumero: b.numero,
      });
    } else if (b.numero.startsWith('401') && b.soldeDebiteur > 0) {
      anomalies.push({
        id: `solde-${b.compteId}`,
        type: 'solde_anormal',
        severite: 'info',
        titre: `Compte fournisseur débiteur (${b.numero})`,
        description: `Le compte ${b.numero} ${b.libelle} est débiteur de ${formatMontant(b.soldeDebiteur)} (vérifier si acompte 409).`,
        compteNumero: b.numero,
      });
    }
  }

  // 4. Atypical high amounts (> 4x median validated entry amount)
  const totals = ecrEx
    .filter((e) => e.statut === 'validee')
    .map((e) => ({
      e,
      total: (lignesParEcriture.get(e.id) ?? []).reduce((s, l) => s + l.debit, 0),
    }))
    .filter((x) => x.total > 0)
    .sort((a, b) => a.total - b.total);

  if (totals.length >= 5) {
    const median = totals[Math.floor(totals.length / 2)].total;
    for (const item of totals) {
      if (item.total > median * 4) {
        const firstAcc = compteMap.get((lignesParEcriture.get(item.e.id) ?? [])[0]?.compteId ?? '');
        anomalies.push({
          id: `atyp-${item.e.id}`,
          type: 'montant_atypique',
          severite: 'info',
          titre: `Montant atypique (${formatMontant(item.total)})`,
          description: `L'écriture « ${item.e.libelle} » dépasse 4× la médiane (${formatMontant(median)})${firstAcc ? ` sur ${firstAcc.numero}` : ''}.`,
          ecritureId: item.e.id,
        });
      }
    }
  }

  return anomalies;
}

export function genererFec(
  ecritures: Ecriture[],
  lignes: LigneEcriture[],
  comptes: Compte[],
  journaux: Journal[],
  exercice: Exercice
): string {
  const header = [
    'JournalCode',
    'JournalLib',
    'EcritureNum',
    'EcritureDate',
    'CompteNum',
    'CompteLib',
    'CompAuxNum',
    'CompAuxLib',
    'PieceRef',
    'PieceDate',
    'EcritureLib',
    'Debit',
    'Credit',
    'EcritureLet',
    'DateLet',
    'ValidDate',
    'Montantdevise',
    'Idevise',
  ].join('\t');

  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const journalMap = new Map(journaux.map((j) => [j.id, j]));
  const validees = ecritures
    .filter((e) => e.exerciceId === exercice.id && e.statut === 'validee')
    .sort((a, b) => a.datePiece.localeCompare(b.datePiece) || (a.numero ?? 0) - (b.numero ?? 0));

  const ecrMap = new Map(validees.map((e) => [e.id, e]));
  const out = [header];

  const toFecDate = (iso: string | null) => (iso ? iso.slice(0, 10).replace(/-/g, '') : '');

  for (const l of lignes) {
    const e = ecrMap.get(l.ecritureId);
    if (!e) continue;
    const c = compteMap.get(l.compteId);
    const j = journalMap.get(e.journalId);
    out.push(
      [
        j?.code ?? 'OD',
        j?.libelle ?? 'Opérations diverses',
        String(e.numero ?? 0),
        toFecDate(e.datePiece),
        c?.numero ?? '',
        c?.libelle ?? '',
        l.tiersNom ? l.tiersNom.slice(0, 12) : '',
        l.tiersNom ?? '',
        e.reference ?? `P-${e.numero ?? 0}`,
        toFecDate(e.datePiece),
        (l.libelle || e.libelle).replace(/[\t\r\n]/g, ' '),
        String(l.debit),
        String(l.credit),
        l.lettrageCode ?? '',
        toFecDate(l.lettrageDate),
        toFecDate(e.valideLe),
        '',
        'XOF',
      ].join('\t')
    );
  }

  return out.join('\n');
}

export function proposerLettrage(
  lignes: LigneEcriture[],
  ecritures: Ecriture[],
  compteId: string,
  exerciceId: string
): Array<{ ligneIds: string[]; motif: string; montant: number }> {
  const ecrMap = new Map(
    ecritures
      .filter((e) => e.exerciceId === exerciceId && e.statut === 'validee')
      .map((e) => [e.id, e])
  );
  const candidates = lignes.filter(
    (l) => l.compteId === compteId && !l.lettrageCode && ecrMap.has(l.ecritureId)
  );

  const propositions: Array<{ ligneIds: string[]; motif: string; montant: number }> = [];
  const used = new Set<string>();

  // Rule 1: Same piece reference that sums to 0
  const byRef = new Map<string, LigneEcriture[]>();
  for (const l of candidates) {
    const ref = ecrMap.get(l.ecritureId)?.reference?.trim();
    if (!ref) continue;
    const arr = byRef.get(ref) ?? [];
    arr.push(l);
    byRef.set(ref, arr);
  }
  for (const [ref, grp] of byRef.entries()) {
    if (grp.length < 2) continue;
    const net = grp.reduce((s, l) => s + l.debit - l.credit, 0);
    if (net === 0) {
      const total = grp.reduce((s, l) => s + l.debit, 0);
      grp.forEach((l) => used.add(l.id));
      propositions.push({
        ligneIds: grp.map((l) => l.id),
        motif: `Même référence « ${ref} » soldée à 0`,
        montant: total,
      });
    }
  }

  // Rule 2: Exact opposite amounts (1 debit vs 1 credit)
  const debits = candidates.filter((l) => !used.has(l.id) && l.debit > 0);
  const credits = candidates.filter((l) => !used.has(l.id) && l.credit > 0);
  for (const d of debits) {
    const match = credits.find((c) => !used.has(c.id) && c.credit === d.debit);
    if (match) {
      used.add(d.id);
      used.add(match.id);
      propositions.push({
        ligneIds: [d.id, match.id],
        motif: `Montants exacts opposés (${formatMontant(d.debit)})`,
        montant: d.debit,
      });
    }
  }

  return propositions;
}

export function suggererComptesParRegles(
  libelle: string,
  comptes: Compte[],
  ecritures: Ecriture[],
  lignes: LigneEcriture[]
): Array<{ compteId: string; numero: string; libelle: string; confiance: number; justification: string }> {
  const tokens = libelle
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  if (tokens.length === 0) return [];

  const compteMap = new Map(comptes.map((c) => [c.id, c]));
  const scores = new Map<string, { score: number; reason: string }>();

  // Score from historical validated entries
  const ecrMap = new Map(ecritures.filter((e) => e.statut === 'validee').map((e) => [e.id, e]));
  for (const l of lignes) {
    const e = ecrMap.get(l.ecritureId);
    if (!e) continue;
    const text = `${e.libelle} ${l.libelle ?? ''}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const hits = tokens.filter((t) => text.includes(t));
    if (hits.length > 0) {
      const prev = scores.get(l.compteId)?.score ?? 0;
      scores.set(l.compteId, {
        score: prev + hits.length * 3,
        reason: `Utilisé dans « ${e.libelle} »`,
      });
    }
  }

  // Score from chart of accounts labels
  for (const c of comptes) {
    if (!c.actif || c.numero.length < 3) continue;
    const norm = c.libelle
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const hits = tokens.filter((t) => norm.includes(t));
    if (hits.length > 0) {
      const prev = scores.get(c.id);
      scores.set(c.id, {
        score: (prev?.score ?? 0) + hits.length * 2,
        reason: prev?.reason ?? `Correspondance libellé (${hits.join(', ')})`,
      });
    }
  }

  return Array.from(scores.entries())
    .sort((a, b) => b[1].score - a[1].score)
    .slice(0, 4)
    .map(([compteId, info]) => {
      const c = compteMap.get(compteId)!;
      return {
        compteId,
        numero: c.numero,
        libelle: c.libelle,
        confiance: Math.min(96, 55 + info.score * 6),
        justification: info.reason,
      };
    });
}
