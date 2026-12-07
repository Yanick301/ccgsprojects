import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  NotebookPen,
  RefreshCw,
  Scale,
  XCircle,
} from 'lucide-react';
import type { DossierBundle } from '../api';
import { formatMontant } from '../lib/accounting';
import type { RouteKey } from '../components/Shell';

interface GuidePedagogiquePageProps {
  bundle: DossierBundle;
  onNavigate: (route: RouteKey, opts?: { journalCode?: string }) => void;
}

type GuideTab = 'simulateur' | 'classes' | 'quiz';

interface Scenario {
  id: string;
  titre: string;
  journalCode: string;
  contexte: string;
  debitCompte: string;
  debitLibelle: string;
  debitExplication: string;
  creditCompte: string;
  creditLibelle: string;
  creditExplication: string;
  impactBilan: string;
  impactResultat: string;
  defaultMontant: number;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'achat-credit',
    titre: 'Achat de marchandises à crédit',
    journalCode: 'AC',
    contexte: 'Vous achetez du stock à un fournisseur, à payer dans 30 jours.',
    debitCompte: '601',
    debitLibelle: 'Achats de marchandises',
    debitExplication: 'Emploi (Charge) : le compte de classe 6 augmente au DÉBIT.',
    creditCompte: '401',
    creditLibelle: 'Fournisseurs',
    creditExplication: 'Ressource (Dette) : vous devez cette somme au fournisseur, le compte 401 augmente au CRÉDIT.',
    impactBilan: 'Passif : +Dette fournisseur (401)',
    impactResultat: 'Charges : +Achat (601) → Résultat diminue',
    defaultMontant: 750000,
  },
  {
    id: 'vente-banque',
    titre: 'Vente encaissée par virement bancaire',
    journalCode: 'VT',
    contexte: 'Vous facturez une vente et le client paie tout de suite par virement.',
    debitCompte: '521',
    debitLibelle: 'Banques locales',
    debitExplication: 'Emploi (Trésorerie) : l’argent entre en banque, l’actif 521 augmente au DÉBIT.',
    creditCompte: '701',
    creditLibelle: 'Ventes de marchandises',
    creditExplication: 'Ressource (Produit) : la vente s’enregistre au CRÉDIT de la classe 7.',
    impactBilan: 'Actif : +Trésorerie (521)',
    impactResultat: 'Produits : +Vente (701) → Résultat augmente',
    defaultMontant: 1200000,
  },
  {
    id: 'loyer-caisse',
    titre: 'Paiement d’un loyer en espèces',
    journalCode: 'CA',
    contexte: 'Vous réglez le loyer du bureau directement depuis la caisse.',
    debitCompte: '622',
    debitLibelle: 'Locations et charges locatives',
    debitExplication: 'Emploi (Service extérieur) : la dépense est constatée au DÉBIT du 622.',
    creditCompte: '571',
    creditLibelle: 'Caisse',
    creditExplication: 'Ressource (Sortie d’espèces) : la caisse diminue, on la CRÉDITE.',
    impactBilan: 'Actif : −Caisse (571)',
    impactResultat: 'Charges : +Loyer (622) → Résultat diminue',
    defaultMontant: 350000,
  },
  {
    id: 'materiel-immo',
    titre: 'Acquisition d’un matériel informatique',
    journalCode: 'OD',
    contexte: 'Achat d’un équipement durable (plus d’un an), payé par banque : c’est une immobilisation, pas une charge.',
    debitCompte: '244',
    debitLibelle: 'Matériel et mobilier',
    debitExplication: 'Emploi durable (Actif immobilisé) : le patrimoine augmente au DÉBIT du 244.',
    creditCompte: '521',
    creditLibelle: 'Banques locales',
    creditExplication: 'Ressource (Sortie bancaire) : le compte bancaire est CRÉDITÉ.',
    impactBilan: 'Actif : +Immobilisation (244) et −Banque (521) (neutre au total)',
    impactResultat: 'Aucun impact immédiat (étalé via les amortissements 681)',
    defaultMontant: 900000,
  },
  {
    id: 'subvention-ong',
    titre: 'Subvention reçue par une ONG (SYSCEBNL)',
    journalCode: 'BQ',
    contexte: 'Un bailleur verse une subvention de fonctionnement sur le compte projet de l’association.',
    debitCompte: '521',
    debitLibelle: 'Banques projets',
    debitExplication: 'Emploi (Encaissement) : la trésorerie disponible augmente au DÉBIT du 521.',
    creditCompte: '713',
    creditLibelle: 'Subventions et aides financières',
    creditExplication: 'Ressource (Produit EBNL) : la subvention est constatée au CRÉDIT du 713.',
    impactBilan: 'Actif : +Encaisse (521)',
    impactResultat: 'Ressources : +Subvention (713) → Excédent augmente',
    defaultMontant: 2500000,
  },
];

interface ClassGuide {
  classe: number;
  titre: string;
  role: string;
  sensNormal: 'Débiteur' | 'Créditeur' | 'Mixte';
  astuce: string;
}

const CLASSES_OHADA: ClassGuide[] = [
  {
    classe: 1,
    titre: 'Ressources durables',
    role: 'Bilan Passif (Capital, réserves, emprunts, fonds dédiés SYSCEBNL)',
    sensNormal: 'Créditeur',
    astuce: 'Financements à long terme : capitaux propres et dettes financières.',
  },
  {
    classe: 2,
    titre: 'Actif immobilisé',
    role: 'Bilan Actif (Terrains, bâtiments, matériel, logiciels, amortissements)',
    sensNormal: 'Débiteur',
    astuce: 'Biens gardés plus d’un an. Les amortissements (28x) ont un solde créditeur.',
  },
  {
    classe: 3,
    titre: 'Stocks et en-cours',
    role: 'Bilan Actif circulant (Marchandises, matières premières, produits finis)',
    sensNormal: 'Débiteur',
    astuce: 'Biens destinés à être vendus ou consommés.',
  },
  {
    classe: 4,
    titre: 'Comptes de tiers',
    role: 'Bilan Actif & Passif (Fournisseurs 40, Clients 41, État/TVA 44, Personnel 42)',
    sensNormal: 'Mixte',
    astuce: 'Les clients (41) sont en général débiteurs ; les fournisseurs (40) sont créditeurs.',
  },
  {
    classe: 5,
    titre: 'Comptes de trésorerie',
    role: 'Bilan Actif (Banques 52, Caisse 57, Mobile Money, chèques à encaisser)',
    sensNormal: 'Débiteur',
    astuce: 'Quand de l’argent entre, on DÉBITE la classe 5. Quand de l’argent sort, on CRÉDITE la classe 5.',
  },
  {
    classe: 6,
    titre: 'Charges des activités ordinaires',
    role: 'Compte de Résultat (Achats 60, Loyers 62, Personnel 66, Amortissements 68)',
    sensNormal: 'Débiteur',
    astuce: 'Dépenses de l’activité courante. Toute charge s’enregistre au DÉBIT.',
  },
  {
    classe: 7,
    titre: 'Produits des activités ordinaires',
    role: 'Compte de Résultat (Ventes 70, Subventions 71, Cotisations & dons SYSCEBNL)',
    sensNormal: 'Créditeur',
    astuce: 'Recettes de l’activité courante. Tout produit s’enregistre au CRÉDIT.',
  },
  {
    classe: 8,
    titre: 'Autres charges et produits (HAO)',
    role: 'Hors Activités Ordinaires (Cessions d’immobilisations 81/82, Impôt 89)',
    sensNormal: 'Mixte',
    astuce: 'Comptes impairs (81, 83, 85, 87, 89) = Charges ; comptes pairs (82, 84, 86, 88) = Produits.',
  },
  {
    classe: 9,
    titre: 'Engagements et contributions volontaires (SYSCEBNL)',
    role: 'Annexe SYSCEBNL uniquement (Bénévolat, mises à disposition en nature)',
    sensNormal: 'Mixte',
    astuce: 'Réservée aux ONG et aux projets : les comptes 90 et 91 valorisent le bénévolat sans toucher au bilan.',
  },
];

interface QuizItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explication: string;
}

const QUIZ_QUESTIONS: QuizItem[] = [
  {
    id: 'q1',
    question: 'Un client règle sa facture de 500 000 F CFA par virement bancaire. Quel compte devez-vous DÉBITER ?',
    options: ['701 · Ventes de marchandises', '521 · Banques locales', '401 · Fournisseurs'],
    correctIndex: 1,
    explication:
      'L’argent entre sur le compte bancaire : la trésorerie (classe 5) est un emploi d’actif qui augmente au DÉBIT (521), tandis que le compte client (411) est crédité pour solder sa dette.',
  },
  {
    id: 'q2',
    question: 'En SYSCOHADA révisé, quelle est la différence entre la classe 2 et la classe 6 ?',
    options: [
      'La classe 2 regroupe les biens durables (Bilan) et la classe 6 les charges consommées de l’exercice (Résultat)',
      'La classe 2 sert uniquement aux associations et la classe 6 aux entreprises',
      'Il n’y a aucune différence comptable, c’est uniquement fiscal',
    ],
    correctIndex: 0,
    explication:
      'Un équipement utilisé sur plusieurs années est immobilisé en classe 2 puis amorti progressivement en charge (681). Une dépense consommée immédiatement va directement en classe 6.',
  },
  {
    id: 'q3',
    question: 'À quoi sert le lettrage des comptes 401 (Fournisseurs) et 411 (Clients) ?',
    options: [
      'À supprimer les vieilles factures',
      'À associer une facture et son règlement pour isoler les soldes restant dus',
      'À calculer l’amortissement dégressif',
    ],
    correctIndex: 1,
    explication:
      'Le lettrage rapproche les factures et paiements d’un même tiers. Les lignes non lettrées forment la Balance âgée des créances ou dettes encore ouvertes.',
  },
  {
    id: 'q4',
    question: 'En comptabilité SYSCEBNL (Associations & Projets), comment traite-t-on le bénévolat (classe 9) ?',
    options: [
      'Il augmente le résultat net et la trésorerie au Bilan',
      'Il est équilibré entre 90x (emplois) et 91x (ressources) en annexe, sans toucher le bilan',
      'Il doit être saisi en compte 661 (Salaires)',
    ],
    correctIndex: 1,
    explication:
      'Les contributions volontaires en nature (classe 9) figurent en annexe, sans changer l’excédent ni le bilan.',
  },
  {
    id: 'q5',
    question: 'Que se passe-t-il une fois qu’une écriture est VALIDÉE dans COMPTA+ ?',
    options: [
      'Elle reçoit un numéro séquentiel et devient intangible : pour la corriger, on génère une extourne',
      'Elle disparaît de la balance générale',
      'On peut modifier librement ses montants à tout moment',
    ],
    correctIndex: 0,
    explication:
      'Selon l’Acte uniforme OHADA (AUDCIF), une écriture validée ne se modifie plus. Toute correction passe par une extourne.',
  },
  {
    id: 'q6',
    question: 'Comment reconnaît-on un compte de produit dans la classe 8 (Hors Activités Ordinaires) ?',
    options: [
      'Il commence par un chiffre impair (81, 83, 85...)',
      'Il commence par un chiffre pair (82, 84, 86, 88)',
      'Tous les comptes de classe 8 sont des dettes',
    ],
    correctIndex: 1,
    explication:
      'Repère : en classe 8, les racines paires (82, 84, 86, 88) sont des Produits HAO et les racines impaires (81, 83, 85, 87, 89) sont des Charges HAO.',
  },
];

export function GuidePedagogiquePage({ bundle, onNavigate }: GuidePedagogiquePageProps) {
  const [tab, setTab] = useState<GuideTab>('simulateur');
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(SCENARIOS[0].id);
  const [montant, setMontant] = useState<number>(SCENARIOS[0].defaultMontant);
  const [selectedClasse, setSelectedClasse] = useState<number>(6);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const activeScenario = useMemo(
    () => SCENARIOS.find((s) => s.id === selectedScenarioId) ?? SCENARIOS[0],
    [selectedScenarioId]
  );

  const activeClassInfo = useMemo(
    () => CLASSES_OHADA.find((c) => c.classe === selectedClasse) ?? CLASSES_OHADA[0],
    [selectedClasse]
  );

  const sampleAccountsForClass = useMemo(
    () => bundle.comptes.filter((c) => c.classe === selectedClasse && c.actif).slice(0, 6),
    [bundle.comptes, selectedClasse]
  );

  const quizScore = useMemo(
    () =>
      QUIZ_QUESTIONS.reduce(
        (acc, q) => (answers[q.id] === q.correctIndex ? acc + 1 : acc),
        0
      ),
    [answers]
  );
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold tracking-wider uppercase text-[#0D7A68] mb-1">
            Guide
          </div>
          <h1 className="font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-tight font-extrabold text-[var(--color-text)]">
            Guide pratique
          </h1>
          </div>

        <button
          type="button"
          onClick={() => onNavigate('saisie')}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-[10px] bg-[#0B4878] hover:bg-[#083A63] text-white text-[13.5px] font-semibold whitespace-nowrap shrink-0"
        >
          <NotebookPen className="w-4 h-4" />
          Passer à la saisie
        </button>
      </div>

      {/* Tabs */}
      <div
        className="inline-flex flex-wrap rounded-lg border border-[#DCE3EA] bg-white p-1 gap-1"
        role="tablist"
        aria-label="Sections du guide pédagogique"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'simulateur'}
          onClick={() => setTab('simulateur')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-[13px] font-semibold transition-colors ${
            tab === 'simulateur' ? 'bg-[#082B4F] text-white' : 'text-[#4F6073] hover:text-[#0F2236]'
          }`}
        >
          <Scale className="w-4 h-4" />
          1. Simulateur Débit / Crédit
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'classes'}
          onClick={() => setTab('classes')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-[13px] font-semibold transition-colors ${
            tab === 'classes' ? 'bg-[#082B4F] text-white' : 'text-[#4F6073] hover:text-[#0F2236]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          2. Classes du plan ({bundle.dossier.referentiel === 'syscebnl' ? '1 à 9' : '1 à 8'})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quiz'}
          onClick={() => setTab('quiz')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-md text-[13px] font-semibold transition-colors ${
            tab === 'quiz' ? 'bg-[#082B4F] text-white' : 'text-[#4F6073] hover:text-[#0F2236]'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          3. Mini-Quiz ({quizScore}/{QUIZ_QUESTIONS.length})
        </button>
      </div>

      {/* TAB 1: Interactive Debit/Credit T-Account Sandbox */}
      {tab === 'simulateur' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Scenario picker & amount slider */}
          <section className="lg:col-span-5 card-surface p-5 space-y-5">
            <div>
              <h2 className="font-display text-[17px] font-bold text-[#0F2236]">
                Choisir une opération
              </h2>
              <p className="text-[13px] text-[#4F6073] mt-0.5">
                Chaque opération se retrouve au débit (emploi) et au crédit (ressource).
              </p>
            </div>

            <div className="space-y-2">
              {SCENARIOS.map((sc) => {
                const active = sc.id === activeScenario.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      setSelectedScenarioId(sc.id);
                      setMontant(sc.defaultMontant);
                    }}
                    className={`w-full text-left p-3 rounded-[10px] border transition-colors ${
                      active
                        ? 'bg-[#E6EFF7] border-[#0B4878] text-[#0F2236]'
                        : 'bg-white border-[#DCE3EA] hover:border-[#7A8A9A] text-[#0F2236]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13.5px]">{sc.titre}</span>
                      <span className="font-mono-num text-[11.5px] font-bold text-[#0B4878]">
                        Jnl {sc.journalCode}
                      </span>
                    </div>
                    <p className="text-[12px] text-[#4F6073] mt-1 leading-snug">{sc.contexte}</p>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#DCE3EA] space-y-2">
              <div className="flex items-center justify-between text-[13px]">
                <label htmlFor="sim-montant" className="font-semibold text-[#0F2236]">
                  Montant simulé ({bundle.dossier.deviseCode}) :
                </label>
                <span className="font-mono-num font-bold text-[#0B4878]">
                  {formatMontant(montant)} {bundle.dossier.deviseCode}
                </span>
              </div>
              <input
                id="sim-montant"
                type="range"
                min={50000}
                max={5000000}
                step={50000}
                value={montant}
                onChange={(e) => setMontant(Number(e.target.value))}
                className="w-full accent-[#0B4878] cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-[#5A6C7F] font-mono-num">
                <span>50 000</span>
                <span>2 500 000</span>
                <span>5 000 000</span>
              </div>
            </div>
          </section>

          {/* Right: Visual T-Accounts & Impact */}
          <section className="lg:col-span-7 card-surface p-5 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE3EA] pb-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D7A68]">
                    EN PARTIE DOUBLE
                  </div>
                  <h2 className="font-display text-[18px] font-extrabold text-[#0F2236]">
                    {activeScenario.titre}
                  </h2>
                </div>
                <span className="text-[12.5px] font-semibold text-[#0D7A68] bg-[#E2F6F2] px-3 py-1 rounded-md">
                  Équilibre : {formatMontant(montant)} = {formatMontant(montant)}
                </span>
              </div>

              {/* Dual T-Account cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                {/* DEBIT T-Account */}
                <div className="rounded-[12px] border border-[#BDD4E9] bg-[#F4F8FC] p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#BDD4E9] pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                      DÉBIT (EMPLOI)
                    </span>
                    <span className="font-mono-num font-bold text-[#0B4878]">
                      Compte {activeScenario.debitCompte}
                    </span>
                  </div>
                  <div className="font-semibold text-[14.5px] text-[#0F2236]">
                    {activeScenario.debitLibelle}
                  </div>
                  <div className="grid grid-cols-2 border border-[#BDD4E9] rounded-lg bg-white overflow-hidden text-[13px]">
                    <div className="p-2.5 border-r border-[#BDD4E9] bg-[#E6EFF7]/60">
                      <div className="text-[10.5px] uppercase text-[#5A6C7F]">Débit</div>
                      <div className="font-mono-num font-extrabold text-[#0B4878] text-[15px]">
                        +{formatMontant(montant)}
                      </div>
                    </div>
                    <div className="p-2.5 text-right">
                      <div className="text-[10.5px] uppercase text-[#5A6C7F]">Crédit</div>
                      <div className="font-mono-num text-[#7A8A9A]">0</div>
                    </div>
                  </div>
                  <p className="text-[12.5px] text-[#4F6073] leading-snug">
                    {activeScenario.debitExplication}
                  </p>
                </div>

                {/* CREDIT T-Account */}
                <div className="rounded-[12px] border border-[#BDE9DF] bg-[#F3FBF9] p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#BDE9DF] pb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D7A68]">
                      CRÉDIT (RESSOURCE)
                    </span>
                    <span className="font-mono-num font-bold text-[#0D7A68]">
                      Compte {activeScenario.creditCompte}
                    </span>
                  </div>
                  <div className="font-semibold text-[14.5px] text-[#0F2236]">
                    {activeScenario.creditLibelle}
                  </div>
                  <div className="grid grid-cols-2 border border-[#BDE9DF] rounded-lg bg-white overflow-hidden text-[13px]">
                    <div className="p-2.5 border-r border-[#BDE9DF]">
                      <div className="text-[10.5px] uppercase text-[#5A6C7F]">Débit</div>
                      <div className="font-mono-num text-[#7A8A9A]">0</div>
                    </div>
                    <div className="p-2.5 text-right bg-[#E2F6F2]/70">
                      <div className="text-[10.5px] uppercase text-[#5A6C7F]">Crédit</div>
                      <div className="font-mono-num font-extrabold text-[#0D7A68] text-[15px]">
                        +{formatMontant(montant)}
                      </div>
                    </div>
                  </div>
                  <p className="text-[12.5px] text-[#4F6073] leading-snug">
                    {activeScenario.creditExplication}
                  </p>
                </div>
              </div>

              {/* Financial Statements Impact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F4F7FA] border border-[#DCE3EA] rounded-[10px] p-3.5 text-[13px]">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5A6C7F]">
                    Effet sur le Bilan
                  </div>
                  <div className="font-medium text-[#0F2236] mt-0.5">{activeScenario.impactBilan}</div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#5A6C7F]">
                    Effet sur le Résultat
                  </div>
                  <div className="font-medium text-[#0F2236] mt-0.5">{activeScenario.impactResultat}</div>
                </div>
              </div>

              {/* Journal preview */}
              <div className="border border-[#DCE3EA] rounded-[10px] overflow-hidden">
                <div className="bg-[#EEF3F8] px-3.5 py-2 border-b border-[#DCE3EA] text-[11.5px] font-bold uppercase tracking-wider text-[#5A6C7F] flex items-center justify-between">
                  <span>Aperçu de l&apos;écriture au journal {activeScenario.journalCode}</span>
                  <span>Partie double</span>
                </div>
                <table className="w-full text-[13px]">
                  <thead className="bg-white border-b border-[#EEF3F8] text-[11px] uppercase text-[#5A6C7F]">
                    <tr>
                      <th scope="col" className="text-left px-3.5 py-2">Compte</th>
                      <th scope="col" className="text-left px-3 py-2">Intitulé</th>
                      <th scope="col" className="text-right px-3 py-2">Débit</th>
                      <th scope="col" className="text-right px-3.5 py-2">Crédit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3F8] bg-white">
                    <tr>
                      <td className="px-3.5 py-2.5 font-mono-num font-bold text-[#0B4878]">{activeScenario.debitCompte}</td>
                      <td className="px-3 py-2.5 font-medium text-[#0F2236]">{activeScenario.debitLibelle}</td>
                      <td className="px-3 py-2.5 num font-semibold text-[#0B4878]">{formatMontant(montant)}</td>
                      <td className="px-3.5 py-2.5 num text-[#7A8A9A]">—</td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-mono-num font-bold text-[#0D7A68]">{activeScenario.creditCompte}</td>
                      <td className="px-3 py-2.5 font-medium text-[#0F2236]">{activeScenario.creditLibelle}</td>
                      <td className="px-3 py-2.5 num text-[#7A8A9A]">—</td>
                      <td className="px-3.5 py-2.5 num font-semibold text-[#0D7A68]">{formatMontant(montant)}</td>
                    </tr>
                  </tbody>
                  <tfoot className="bg-[#F4F7FA] border-t border-[#DCE3EA] font-bold text-[#0F2236]">
                    <tr>
                      <td colSpan={2} className="px-3.5 py-2 text-[12px]">TOTAUX</td>
                      <td className="px-3 py-2 num">{formatMontant(montant)}</td>
                      <td className="px-3.5 py-2 num">{formatMontant(montant)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#DCE3EA]">
              <div className="flex items-center gap-2 text-[12.5px] text-[#4F6073]">
                <Lightbulb className="w-4 h-4 text-[#0D7A68] shrink-0" />
                <span>Journal conseillé en saisie : <strong>{activeScenario.journalCode}</strong>.</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('saisie', { journalCode: activeScenario.journalCode })}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#0D7A68] hover:bg-[#096153] text-white text-[13px] font-semibold whitespace-nowrap shrink-0"
              >
                Tester dans le journal {activeScenario.journalCode}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: OHADA / SYSCEBNL Classes Explorer */}
      {tab === 'classes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
            {CLASSES_OHADA.map((cl) => {
              const active = cl.classe === selectedClasse;
              return (
                <button
                  key={cl.classe}
                  type="button"
                  onClick={() => setSelectedClasse(cl.classe)}
                  className={`text-left px-4 py-3 rounded-[10px] border transition-colors flex items-center justify-between gap-3 ${
                    active
                      ? 'bg-[#082B4F] text-white border-[#082B4F]'
                      : 'bg-white text-[#0F2236] border-[#DCE3EA] hover:border-[#0B4878]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-md font-mono-num font-bold text-[13px] flex items-center justify-center shrink-0 ${
                        active ? 'bg-[#42C6AE] text-[#062A3F]' : 'bg-[#EEF3F8] text-[#0B4878]'
                      }`}
                    >
                      {cl.classe}
                    </span>
                    <span className="font-semibold text-[13.5px] truncate">{cl.titre}</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold whitespace-nowrap ${
                      active ? 'text-[#C5D4E3]' : 'text-[#5A6C7F]'
                    }`}
                  >
                    {cl.sensNormal}
                  </span>
                </button>
              );
            })}
          </div>

          <section className="lg:col-span-7 card-surface p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#DCE3EA] pb-4">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0D7A68]">
                  CLASSE {activeClassInfo.classe} · SENS NORMAL {activeClassInfo.sensNormal.toUpperCase()}
                </div>
                <h2 className="font-display text-[21px] font-extrabold text-[#0F2236] mt-0.5">
                  {activeClassInfo.titre}
                </h2>
                <p className="text-[13.5px] text-[#4F6073] mt-1">{activeClassInfo.role}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('plan')}
                className="h-9 px-3.5 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[12.5px] font-semibold text-[#0B4878] whitespace-nowrap shrink-0"
              >
                Voir les comptes
              </button>
            </div>

            <div className="rounded-[10px] bg-[#E6EFF7]/65 border border-[#BDD4E9] p-4 flex items-start gap-3">
              <Lightbulb className="w-5 h-5 text-[#0B4878] shrink-0 mt-0.5" />
              <div className="text-[13.5px] text-[#0F2236] leading-relaxed">
                <strong>À retenir :</strong> {activeClassInfo.astuce}
              </div>
            </div>

            <div>
              <h3 className="text-[13px] font-bold uppercase tracking-wider text-[#5A6C7F] mb-2.5">
                Exemples de comptes actifs dans {bundle.dossier.nom}
              </h3>
              {sampleAccountsForClass.length === 0 ? (
                <div className="text-[13px] text-[#5A6C7F] bg-[#F4F7FA] rounded-lg p-4 border border-[#DCE3EA]">
                  Aucun compte actif de classe {selectedClasse} n&apos;est utilisé dans ce dossier (la classe 9 est spécifique au référentiel SYSCEBNL).
                </div>
              ) : (
                <div className="border border-[#DCE3EA] rounded-[10px] divide-y divide-[#EEF3F8] overflow-hidden">
                  {sampleAccountsForClass.map((c) => (
                    <div key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white text-[13px]">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-num font-bold text-[#0B4878] w-16 shrink-0">{c.numero}</span>
                        <span className="text-[#0F2236] truncate">{c.libelle}</span>
                      </div>
                      <span className="text-[11.5px] text-[#5A6C7F] capitalize shrink-0">{c.sensNormal}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Interactive Quiz */}
      {tab === 'quiz' && (
        <div className="space-y-4">
          <div className="card-surface p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <HelpCircle className="w-5 h-5 text-[#0B4878]" />
              <div>
                <h2 className="font-display text-[17px] font-bold text-[#0F2236]">
                  Testez vos connaissances
                </h2>
                <p className="text-[13px] text-[#4F6073]">
                  Progression : <strong className="tabular-nums">{answeredCount}/{QUIZ_QUESTIONS.length}</strong> répondues ·{' '}
                  <strong className="text-[#0D7A68] tabular-nums">{quizScore}/{QUIZ_QUESTIONS.length}</strong> bonnes réponses
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-[#C4CFDA] bg-white hover:bg-[#F4F7FA] text-[13px] font-semibold text-[#0F2236]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Recommencer
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {QUIZ_QUESTIONS.map((q, idx) => {
              const userChoice = answers[q.id];
              const hasAnswered = userChoice !== undefined;
              const isCorrect = userChoice === q.correctIndex;

              return (
                <section key={q.id} className="card-surface p-5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#0B4878]">
                    Question {idx + 1} sur {QUIZ_QUESTIONS.length}
                  </div>
                  <h3 className="font-semibold text-[14.5px] text-[#0F2236] leading-snug">
                    {q.question}
                  </h3>
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const picked = userChoice === optIdx;
                      const rightOpt = optIdx === q.correctIndex;
                      let style = 'border-[#DCE3EA] bg-white hover:border-[#0B4878] text-[#0F2236]';
                      if (hasAnswered) {
                        if (rightOpt) {
                          style = 'border-[#0D7A68] bg-[#E2F6F2] text-[#062A3F] font-semibold';
                        } else if (picked && !rightOpt) {
                          style = 'border-[#C21F29] bg-[#FDECEC] text-[#C21F29]';
                        } else {
                          style = 'border-[#EEF3F8] bg-[#F4F7FA] text-[#5A6C7F]';
                        }
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-[13px] transition-colors flex items-center justify-between gap-2 ${style}`}
                        >
                          <span>{opt}</span>
                          {hasAnswered && rightOpt && <CheckCircle2 className="w-4 h-4 text-[#0D7A68] shrink-0" />}
                          {hasAnswered && picked && !rightOpt && <XCircle className="w-4 h-4 text-[#C21F29] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {hasAnswered && (
                    <div
                      className={`rounded-lg p-3 text-[12.5px] leading-snug border ${
                        isCorrect
                          ? 'bg-[#E2F6F2]/60 border-[#BDE9DF] text-[#0F2236]'
                          : 'bg-[#FFF3D6]/60 border-[#F0D38E] text-[#0F2236]'
                      }`}
                    >
                      <strong className={isCorrect ? 'text-[#0D7A68]' : 'text-[#8A5A00]'}>
                        {isCorrect ? 'Exact. ' : 'À noter : '}
                      </strong>
                      {q.explication}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
