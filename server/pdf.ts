import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  calculerBalance,
  calculerBalancePrincipaux,
  calculerEtatsFinanciers,
  calculerGrandLivre,
  formatDateFr,
  formatMontant,
} from '../src/lib/accounting';
import { getDossierBundle } from './db';

function safeAscii(str: string): string {
  // Helvetica standard WinAnsi encoding handles French accents well, except thin space \u202f and minus \u2212
  return str
    .replace(/\u202f/g, ' ')
    .replace(/\u00a0/g, ' ')
    .replace(/\u2212/g, '-')
    .replace(/→/g, '->')
    .replace(/•/g, '-')
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE');
}

async function createBasePdf(titre: string, sousTitre: string) {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const addPage = () => {
    const page = doc.addPage([595.28, 841.89]); // A4 portrait
    page.drawRectangle({ x: 0, y: 792, width: 595.28, height: 50, color: rgb(0.031, 0.169, 0.31) });
    page.drawText(safeAscii('COMPTA+'), { x: 40, y: 814, size: 13, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText(safeAscii(titre), { x: 115, y: 814, size: 12, font: fontBold, color: rgb(0.259, 0.776, 0.682) });
    page.drawText(safeAscii(sousTitre), { x: 40, y: 774, size: 9, font: fontRegular, color: rgb(0.31, 0.376, 0.45) });
    return page;
  };

  return { doc, fontRegular, fontBold, addPage };
}

export async function genererPdfDocument(
  dossierId: string,
  type: 'balance' | 'principaux' | 'ecritures' | 'grand-livre' | 'etats' | 'fiche',
  params?: { exerciceId?: string; compteId?: string; ecritureId?: string }
): Promise<Uint8Array> {
  const bundle = getDossierBundle(dossierId);
  if (!bundle) throw new Error('Dossier introuvable.');

  const ex =
    bundle.exercices.find((x) => x.id === params?.exerciceId) ??
    bundle.exercices[bundle.exercices.length - 1];
  const sousTitre = `${bundle.dossier.nom} | ${bundle.dossier.referentiel.toUpperCase()} | ${ex?.libelle ?? ''} (${formatDateFr(ex?.debut)} - ${formatDateFr(ex?.fin)})`;

  const titles: Record<string, string> = {
    balance: 'Balance générale des comptes',
    principaux: 'Balance des comptes principaux (2 chiffres)',
    ecritures: 'Journal des écritures comptables',
    'grand-livre': 'Grand-livre comptable',
    etats: 'États financiers SYSCOHADA',
    fiche: "Fiche d'imputation comptable",
  };

  const { doc, fontRegular, fontBold, addPage } = await createBasePdf(titles[type] ?? 'Édition', sousTitre);
  let page = addPage();
  let y = 750;

  const ensureSpace = (needed = 24) => {
    if (y < 60 + needed) {
      page = addPage();
      y = 750;
    }
  };

  const drawRow = (cols: Array<{ text: string; x: number; bold?: boolean; right?: boolean }>, size = 8.5) => {
    ensureSpace(16);
    for (const c of cols) {
      const f = c.bold ? fontBold : fontRegular;
      const txt = safeAscii(c.text);
      const w = f.widthOfTextAtSize(txt, size);
      page.drawText(txt, {
        x: c.right ? c.x - w : c.x,
        y,
        size,
        font: f,
        color: rgb(0.059, 0.133, 0.212),
      });
    }
    y -= 15;
  };

  if (type === 'balance' && ex) {
    const bal = calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, ex.id, { journaux: bundle.journaux });
    drawRow([
      { text: 'Compte', x: 40, bold: true },
      { text: 'Libellé', x: 105, bold: true },
      { text: 'Total Débit', x: 375, bold: true, right: true },
      { text: 'Total Crédit', x: 455, bold: true, right: true },
      { text: 'Solde', x: 555, bold: true, right: true },
    ]);
    y -= 4;
    for (const b of bal) {
      const solde = b.soldeDebiteur > 0 ? `${formatMontant(b.soldeDebiteur)} D` : `${formatMontant(b.soldeCrediteur)} C`;
      drawRow([
        { text: b.numero, x: 40 },
        { text: b.libelle.slice(0, 42), x: 105 },
        { text: formatMontant(b.totalDebit), x: 375, right: true },
        { text: formatMontant(b.totalCredit), x: 455, right: true },
        { text: solde, x: 555, right: true },
      ]);
    }
  } else if (type === 'principaux' && ex) {
    const bal = calculerBalance(bundle.comptes, bundle.ecritures, bundle.lignes, ex.id, { journaux: bundle.journaux });
    const princ = calculerBalancePrincipaux(bal);
    drawRow([
      { text: 'Racine', x: 40, bold: true },
      { text: 'Comptes', x: 120, bold: true },
      { text: 'Total Débit', x: 340, bold: true, right: true },
      { text: 'Total Crédit', x: 445, bold: true, right: true },
      { text: 'Solde net', x: 555, bold: true, right: true },
    ]);
    for (const p of princ) {
      const solde = p.soldeDebiteur > 0 ? `${formatMontant(p.soldeDebiteur)} D` : `${formatMontant(p.soldeCrediteur)} C`;
      drawRow([
        { text: p.racine, x: 40, bold: true },
        { text: `${p.nbComptes} compte(s)`, x: 120 },
        { text: formatMontant(p.totalDebit), x: 340, right: true },
        { text: formatMontant(p.totalCredit), x: 445, right: true },
        { text: solde, x: 555, right: true },
      ]);
    }
  } else if (type === 'ecritures' && ex) {
    const jMap = new Map(bundle.journaux.map((j) => [j.id, j.code]));
    const ecris = bundle.ecritures.filter((e) => e.exerciceId === ex.id).sort((a, b) => a.datePiece.localeCompare(b.datePiece));
    drawRow([
      { text: 'N°', x: 40, bold: true },
      { text: 'Date', x: 75, bold: true },
      { text: 'Jnl', x: 135, bold: true },
      { text: 'Libellé', x: 175, bold: true },
      { text: 'Statut', x: 445, bold: true },
      { text: 'Montant', x: 555, bold: true, right: true },
    ]);
    for (const e of ecris) {
      const tot = bundle.lignes.filter((l) => l.ecritureId === e.id).reduce((s, l) => s + l.debit, 0);
      drawRow([
        { text: e.numero ? String(e.numero) : '-', x: 40 },
        { text: formatDateFr(e.datePiece), x: 75 },
        { text: jMap.get(e.journalId) ?? 'OD', x: 135 },
        { text: e.libelle.slice(0, 48), x: 175 },
        { text: e.statut, x: 445 },
        { text: formatMontant(tot), x: 555, right: true },
      ]);
    }
  } else if (type === 'grand-livre' && ex) {
    const compte = bundle.comptes.find((c) => c.id === params?.compteId || c.numero === params?.compteId) ?? bundle.comptes[0];
    if (compte) {
      drawRow([{ text: `Compte ${compte.numero} — ${compte.libelle}`, x: 40, bold: true }], 10);
      y -= 4;
      const mvts = calculerGrandLivre(compte.id, bundle.ecritures, bundle.lignes, bundle.journaux, ex.id);
      drawRow([
        { text: 'Date', x: 40, bold: true },
        { text: 'Jnl', x: 100, bold: true },
        { text: 'Libellé', x: 135, bold: true },
        { text: 'Débit', x: 390, bold: true, right: true },
        { text: 'Crédit', x: 470, bold: true, right: true },
        { text: 'Cumul', x: 555, bold: true, right: true },
      ]);
      for (const m of mvts) {
        drawRow([
          { text: formatDateFr(m.datePiece), x: 40 },
          { text: m.journalCode, x: 100 },
          { text: m.libelleEcriture.slice(0, 42), x: 135 },
          { text: formatMontant(m.debit), x: 390, right: true },
          { text: formatMontant(m.credit), x: 470, right: true },
          { text: formatMontant(m.soldeCumule), x: 555, right: true },
        ]);
      }
    }
  } else if (type === 'etats' && ex) {
    const exIdx = bundle.exercices.findIndex((x) => x.id === ex.id);
    const prevEx = exIdx > 0 ? bundle.exercices[exIdx - 1] : null;
    const etats = calculerEtatsFinanciers(
      bundle.dossier.regime,
      bundle.comptes,
      bundle.ecritures,
      bundle.lignes,
      ex.id,
      bundle.journaux,
      prevEx?.id,
      {
        referentiel: bundle.dossier.referentiel,
        deviseCode: bundle.dossier.deviseCode,
        immobilisations: bundle.immobilisations,
      }
    );

    const drawSectionHeader = (label: string) => {
      ensureSpace(28);
      y -= 4;
      drawRow([{ text: label, x: 40, bold: true }], 10);
    };

    // 1. Bilan Actif
    drawSectionHeader(`BILAN - ACTIF (${etats.notesAnnexes.note1Methodes.regime})`);
    drawRow([
      { text: 'Réf', x: 40, bold: true },
      { text: 'Poste', x: 75, bold: true },
      { text: 'Brut', x: 390, bold: true, right: true },
      { text: 'Amort/Prov', x: 470, bold: true, right: true },
      { text: 'Net N', x: 555, bold: true, right: true },
    ]);
    for (const p of etats.bilanActif.filter((x) => x.isSubtotal || x.isTotal || x.net !== 0 || (x.brut ?? 0) !== 0)) {
      const strong = Boolean(p.isSubtotal || p.isTotal);
      drawRow([
        { text: p.ref, x: 40, bold: true },
        { text: p.libelle.slice(0, 48), x: 75, bold: strong },
        { text: formatMontant(p.brut ?? 0), x: 390, bold: strong, right: true },
        { text: formatMontant(p.amortProv ?? 0), x: 470, bold: strong, right: true },
        { text: formatMontant(p.net), x: 555, bold: strong, right: true },
      ]);
    }

    // 2. Bilan Passif
    page = addPage();
    y = 750;
    drawSectionHeader(`BILAN - PASSIF (${etats.notesAnnexes.note1Methodes.regime})`);
    drawRow([
      { text: 'Réf', x: 40, bold: true },
      { text: 'Poste', x: 75, bold: true },
      { text: 'Net N', x: 475, bold: true, right: true },
      { text: prevEx ? 'Net N-1' : '', x: 555, bold: true, right: true },
    ]);
    for (const p of etats.bilanPassif.filter((x) => x.isSubtotal || x.isTotal || x.net !== 0 || (x.netPrecedent ?? 0) !== 0)) {
      const strong = Boolean(p.isSubtotal || p.isTotal);
      drawRow([
        { text: p.ref, x: 40, bold: true },
        { text: p.libelle.slice(0, 52), x: 75, bold: strong },
        { text: formatMontant(p.net), x: 475, bold: strong, right: true },
        { text: prevEx ? formatMontant(p.netPrecedent ?? 0) : '', x: 555, bold: strong, right: true },
      ]);
    }

    // 3. Compte de Résultat SIG
    page = addPage();
    y = 750;
    drawSectionHeader('COMPTE DE RÉSULTAT EN CASCADE (SIG)');
    drawRow([
      { text: 'Réf', x: 40, bold: true },
      { text: 'Rubrique / Solde intermédiaire', x: 75, bold: true },
      { text: 'S.', x: 420, bold: true },
      { text: 'Net N', x: 495, bold: true, right: true },
      { text: prevEx ? 'Net N-1' : '', x: 555, bold: true, right: true },
    ]);
    for (const s of etats.resultatSig.filter((x) => x.isSubtotal || x.net !== 0 || (x.netPrecedent ?? 0) !== 0)) {
      const strong = Boolean(s.isSubtotal);
      drawRow([
        { text: s.ref, x: 40, bold: true },
        { text: s.libelle.slice(0, 54), x: 75, bold: strong },
        { text: s.signe ?? '', x: 420, bold: strong },
        { text: formatMontant(s.net), x: 495, bold: strong, right: true },
        { text: prevEx ? formatMontant(s.netPrecedent ?? 0) : '', x: 555, bold: strong, right: true },
      ]);
    }

    // 4. TFT (ZA..ZH)
    page = addPage();
    y = 750;
    drawSectionHeader('TABLEAU DES FLUX DE TRÉSORERIE (TFT)');
    drawRow([
      { text: 'Réf', x: 40, bold: true },
      { text: 'Flux de trésorerie', x: 75, bold: true },
      { text: 'Exercice N', x: 555, bold: true, right: true },
    ]);
    for (const t of etats.tftLignes) {
      const strong = Boolean(t.isSubtotal || t.isTotal);
      drawRow([
        { text: t.ref, x: 40, bold: true },
        { text: t.libelle.slice(0, 62), x: 75, bold: strong },
        { text: formatMontant(t.net), x: 555, bold: strong, right: true },
      ]);
    }

    // 5. SYSCEBNL Emplois-Ressources + Classe 9 CVN (if applicable)
    if (etats.syscebnl) {
      page = addPage();
      y = 750;
      drawSectionHeader('SYSCEBNL - TABLEAU EMPLOIS-RESSOURCES');
      drawRow([
        { text: 'Réf', x: 40, bold: true },
        { text: 'Rubrique', x: 75, bold: true },
        { text: 'Montant', x: 555, bold: true, right: true },
      ]);
      for (const l of etats.syscebnl.emploisRessources) {
        const strong = Boolean(l.isSubtotal || l.isTotal);
        drawRow([
          { text: l.ref, x: 40, bold: true },
          { text: l.libelle.slice(0, 62), x: 75, bold: strong },
          { text: formatMontant(l.net), x: 555, bold: strong, right: true },
        ]);
      }
      if (etats.syscebnl.contributionsVolontaires.totalEmplois > 0 || etats.syscebnl.contributionsVolontaires.totalRessources > 0) {
        y -= 8;
        drawSectionHeader('CLASSE 9 - CONTRIBUTIONS VOLONTAIRES EN NATURE (HORS BILAN)');
        for (const e of etats.syscebnl.contributionsVolontaires.emplois) {
          drawRow([{ text: `Emploi ${e.numero}`, x: 40 }, { text: e.libelle.slice(0, 48), x: 120 }, { text: formatMontant(e.montant), x: 555, right: true }]);
        }
        for (const r of etats.syscebnl.contributionsVolontaires.ressources) {
          drawRow([{ text: `Ressource ${r.numero}`, x: 40 }, { text: r.libelle.slice(0, 48), x: 120 }, { text: formatMontant(r.montant), x: 555, right: true }]);
        }
      }
    }

    // 6. Notes Annexes
    page = addPage();
    y = 750;
    drawSectionHeader('NOTES ANNEXES AUX ÉTATS FINANCIERS');
    drawRow([{ text: `Note 1 - Référentiel & méthodes : ${etats.notesAnnexes.note1Methodes.referentiel} | ${etats.notesAnnexes.note1Methodes.regime}`, x: 40, bold: true }]);
    for (const p of etats.notesAnnexes.note1Methodes.principes) {
      drawRow([{ text: `- ${p.slice(0, 88)}`, x: 48 }]);
    }
    y -= 6;
    drawRow([{ text: 'Note 2 - Immobilisations (Brut / Amortissements / Net)', x: 40, bold: true }]);
    for (const im of etats.notesAnnexes.note2Immobilisations) {
      drawRow([
        { text: im.compteNumero, x: 48, bold: true },
        { text: im.libelle.slice(0, 38), x: 95 },
        { text: formatMontant(im.brut), x: 390, right: true },
        { text: formatMontant(im.amortissements), x: 470, right: true },
        { text: formatMontant(im.net), x: 555, bold: true, right: true },
      ]);
    }
    y -= 6;
    drawRow([{ text: 'Note 3 - État des créances et des dettes', x: 40, bold: true }]);
    const n3 = etats.notesAnnexes.note3CreancesDettes;
    drawRow([{ text: 'Créances clients (41)', x: 48 }, { text: formatMontant(n3.creancesClients), x: 555, right: true }]);
    drawRow([{ text: 'Autres créances (409, 42-48)', x: 48 }, { text: formatMontant(n3.autresCreances), x: 555, right: true }]);
    drawRow([{ text: 'Dettes fournisseurs (40)', x: 48 }, { text: formatMontant(n3.dettesFournisseurs), x: 555, right: true }]);
    drawRow([{ text: 'Dettes fiscales et sociales (42-44)', x: 48 }, { text: formatMontant(n3.dettesFiscalesSociales), x: 555, right: true }]);
    drawRow([{ text: 'Emprunts et dettes financières (16-19)', x: 48 }, { text: formatMontant(n3.empruntsDettesFinancieres), x: 555, right: true }]);
    y -= 6;
    drawRow([{ text: 'Note 4 - Trésorerie détaillée', x: 40, bold: true }]);
    for (const tr of etats.notesAnnexes.note4Tresorerie) {
      drawRow([{ text: `${tr.numero} ${tr.libelle.slice(0, 52)}`, x: 48 }, { text: formatMontant(tr.solde), x: 555, right: true }]);
    }
    if (etats.notesAnnexes.note5HaoCessions.length > 0) {
      y -= 6;
      drawRow([{ text: 'Note 5 - Cessions d’immobilisations (HAO)', x: 40, bold: true }]);
      for (const c of etats.notesAnnexes.note5HaoCessions) {
        drawRow([
          { text: `${c.designation.slice(0, 38)} (${formatDateFr(c.dateCession)})`, x: 48 },
          { text: `Orig. ${formatMontant(c.valeurOrigine)} / Cession ${formatMontant(c.prixCession)}`, x: 555, right: true },
        ]);
      }
    }
    y -= 10;
    drawRow([{ text: 'Avertissement : Les états produits doivent être revus et validés par un professionnel comptable habilité.', x: 40 }], 8);
  } else if (type === 'fiche') {
    const ecr = bundle.ecritures.find((e) => e.id === params?.ecritureId) ?? bundle.ecritures[0];
    if (ecr) {
      const j = bundle.journaux.find((x) => x.id === ecr.journalId);
      const ls = bundle.lignes.filter((l) => l.ecritureId === ecr.id);
      const cMap = new Map(bundle.comptes.map((c) => [c.id, c]));
      drawRow([{ text: `Pièce ${j?.code ?? ''} N° ${ecr.numero ?? 'Brouillon'} | Date : ${formatDateFr(ecr.datePiece)} | Réf : ${ecr.reference ?? '—'}`, x: 40, bold: true }], 9.5);
      drawRow([{ text: `Libellé : ${ecr.libelle}`, x: 40 }], 9.5);
      y -= 8;
      drawRow([
        { text: 'Compte', x: 40, bold: true },
        { text: 'Intitulé', x: 105, bold: true },
        { text: 'Tiers', x: 315, bold: true },
        { text: 'Débit', x: 470, bold: true, right: true },
        { text: 'Crédit', x: 555, bold: true, right: true },
      ]);
      for (const l of ls) {
        const c = cMap.get(l.compteId);
        drawRow([
          { text: c?.numero ?? '', x: 40 },
          { text: (c?.libelle ?? '').slice(0, 34), x: 105 },
          { text: (l.tiersNom ?? '').slice(0, 20), x: 315 },
          { text: formatMontant(l.debit), x: 470, right: true },
          { text: formatMontant(l.credit), x: 555, right: true },
        ]);
      }
      y -= 24;
      drawRow([
        { text: 'Visa Comptable : ___________________', x: 40 },
        { text: 'Visa Direction / Validation : ___________________', x: 310 },
      ]);
    }
  }

  // Page numbers
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    p.drawText(safeAscii(`Page ${idx + 1} / ${pages.length} — Édité par COMPTA+`), {
      x: 40,
      y: 28,
      size: 8,
      font: fontRegular,
      color: rgb(0.35, 0.42, 0.5),
    });
  });

  return doc.save();
}

export async function genererFacturePdf(params: {
  reference: string;
  date: string;
  formule: string;
  cadence: string;
  montantFcfa: number;
  statut: string;
  titulaire: string;
  emailFacturation: string;
}): Promise<Uint8Array> {
  const { doc, fontRegular, fontBold, addPage } = await createBasePdf(
    `Quittance d'abonnement ${params.reference}`,
    'CCGS Conseils et Expertises — Licence logicielle COMPTA+'
  );
  const page = addPage();
  let y = 735;
  const line = (label: string, value: string, bold = false) => {
    page.drawText(safeAscii(label), { x: 40, y, size: 10, font: fontBold, color: rgb(0.31, 0.376, 0.45) });
    page.drawText(safeAscii(value), { x: 210, y, size: 10.5, font: bold ? fontBold : fontRegular, color: rgb(0.059, 0.133, 0.212) });
    y -= 24;
  };
  line('Référence quittance :', params.reference, true);
  line('Date d’émission :', formatDateFr(params.date));
  line('Titulaire :', params.titulaire);
  line('E-mail de facturation :', params.emailFacturation);
  line('Formule souscrite :', `${params.formule} (${params.cadence})`);
  line('Montant réglé :', `${formatMontant(params.montantFcfa)} FCFA`, true);
  line('Statut :', params.statut === 'reglee' ? 'Réglée' : 'En attente');
  y -= 16;
  page.drawText(safeAscii('Document édité par COMPTA+ — CCGS Conseils et Expertises.'), {
    x: 40,
    y,
    size: 9,
    font: fontRegular,
    color: rgb(0.35, 0.42, 0.5),
  });
  return doc.save();
}
