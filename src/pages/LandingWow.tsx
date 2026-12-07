import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';

const MINT = '#42c6ae';

/** Bandeau défilant : référentiels et formats pris en charge. */
export function StandardsMarquee() {
  const items = ['SYSCOHADA révisé', 'SYSCEBNL', 'OHADA', 'Export Excel .xlsx', 'Import .xlsx / CSV', 'FEC', 'Grand livre', 'Balance', 'Bilan', 'Compte de résultat', 'Lettrage', 'Immobilisations'];
  const row = [...items, ...items];
  return (
    <section aria-label="Référentiels et formats" className="relative overflow-hidden py-6 bg-[#061f3a] border-y border-white/10">
      <style>{`@keyframes cp-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}@media (prefers-reduced-motion:reduce){.cp-marquee{animation:none!important}}`}</style>
      <div className="cp-marquee flex w-max gap-3" style={{ animation: 'cp-marquee 38s linear infinite' }}>
        {row.map((t, i) => (
          <span key={i} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-[13px] font-semibold text-[#d6e2ee] whitespace-nowrap">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: MINT }} />
            {t}
          </span>
        ))}
      </div>
    </section>
  );
}

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  return (
    <motion.div ref={ref} initial={{ opacity: 0, y: 28 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

const fmt = (n: number) => n.toLocaleString('fr-FR');

/** Jeu : équilibrer une écriture comptable. */
export function BalancePlayground() {
  const [debit, setDebit] = useState(118000);
  const [lignes, setLignes] = useState([
    { c: '601', l: 'Achats de marchandises', v: 100000 },
    { c: '4452', l: 'TVA récupérable', v: 18000 },
  ]);
  const credit = 118000;
  const total = debit;
  const ok = total === credit;
  const ecart = total - credit;
  const [bravo, setBravo] = useState(false);
  useEffect(() => { if (ok) { setBravo(true); const t = setTimeout(() => setBravo(false), 1800); return () => clearTimeout(t); } }, [ok]);
  void lignes; void setLignes;

  return (
    <section id="jeu" className="relative py-20 px-4 sm:px-6 lg:px-8 2xl:px-16 bg-[#061f3a] text-white overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -top-24 right-0 h-[380px] w-[380px] rounded-full blur-[110px]" style={{ background: 'radial-gradient(circle, rgba(66,198,174,0.28), transparent 70%)' }} />
      <div className="relative max-w-none mx-auto grid lg:grid-cols-2 gap-10 items-center">
        <Reveal>
          <p className="text-[12px] font-bold uppercase tracking-[0.05em]" style={{ color: MINT }}>Exemple</p>
          <h2 className="font-display font-light leading-[1.06] mt-3" style={{ fontSize: 'clamp(2rem,4vw,3.2rem)' }}>
            Équilibrez <span className="font-extrabold" style={{ color: MINT }}>l’écriture.</span>
          </h2>
          <p className="mt-4 text-[15px] text-[#c5d4e3] max-w-md">Déplacez le curseur de TVA. Le logiciel refuse une écriture déséquilibrée.</p>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="rounded-[24px] border border-white/15 bg-white/[0.07] backdrop-blur-xl p-6 shadow-[0_30px_80px_rgba(0,0,0,0.35)]">
            <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-2 text-[13.5px] items-center">
              <span className="text-[11px] uppercase tracking-widest text-[#9fb4c8]">Compte</span>
              <span className="text-[11px] uppercase tracking-widest text-[#9fb4c8] text-right">Débit</span>
              <span className="text-[11px] uppercase tracking-widest text-[#9fb4c8] text-right">Crédit</span>
              <span>601 · Achats</span><span className="text-right tabular-nums">{fmt(100000)}</span><span />
              <span>4452 · TVA récupérable</span><span className="text-right tabular-nums">{fmt(debit - 100000)}</span><span />
              <span>401 · Fournisseur</span><span /><span className="text-right tabular-nums">{fmt(credit)}</span>
            </div>
            <label className="block mt-6 text-[12px] text-[#9fb4c8]" htmlFor="cp-tva">TVA saisie</label>
            <input id="cp-tva" type="range" min={10000} max={26000} step={500} value={debit - 100000}
              onChange={(e) => setDebit(100000 + Number(e.target.value))}
              className="w-full accent-[#42c6ae]" />
            <div className={`mt-5 flex items-center justify-between rounded-2xl px-4 py-3 text-[14px] font-semibold transition-colors ${ok ? 'bg-[#42c6ae]/20 text-[#42c6ae]' : 'bg-[#f23436]/15 text-[#ff8d8f]'}`} role="status">
              <span>{ok ? 'Écriture équilibrée' : `Écart de ${fmt(Math.abs(ecart))} FCFA`}</span>
              <span>{ok ? (bravo ? '✓ Validée' : '✓') : 'Refusée'}</span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

const ROLES = [
  { id: 'admin', nom: 'Administration', desc: 'Dossiers, équipe, abonnement, clôture.', ok: ['Créer des dossiers', 'Gérer l’équipe', 'Saisir et valider', 'Importer', 'Clôturer', 'Consulter les états', 'Exporter', 'Piste d’audit'] },
  { id: 'valideur', nom: 'Collaboration · Valideur', desc: 'Saisit et valide les écritures.', ok: ['Saisir', 'Valider', 'Importer', 'Consulter les états', 'Exporter', 'Piste d’audit'] },
  { id: 'saisie', nom: 'Collaboration · Saisie', desc: 'Saisit, ne valide pas.', ok: ['Saisir', 'Importer', 'Consulter les états', 'Exporter'] },
  { id: 'lecture', nom: 'Inspection · Lecture', desc: 'Consulte et exporte, sans rien modifier.', ok: ['Consulter les états', 'Exporter', 'Piste d’audit'] },
];
const TOUT = ['Créer des dossiers', 'Gérer l’équipe', 'Saisir', 'Saisir et valider', 'Valider', 'Importer', 'Clôturer', 'Consulter les états', 'Exporter', 'Piste d’audit'];

/** Sélecteur de profils : ce que chaque compte voit. */
export function RolesSection() {
  const [i, setI] = useState(0);
  const r = ROLES[i];
  return (
    <section id="profils" className="relative py-20 px-4 sm:px-6 lg:px-8 2xl:px-16 bg-[#082b4f] text-white">
      <div className="max-w-none mx-auto">
        <Reveal>
          <p className="text-[12px] font-bold uppercase tracking-[0.05em]" style={{ color: MINT }}>Profils</p>
          <h2 className="font-display font-light leading-[1.06] mt-3" style={{ fontSize: 'clamp(2rem,4vw,3.2rem)' }}>
            Des droits <span className="font-extrabold" style={{ color: MINT }}>par profil.</span>
          </h2>
        </Reveal>
        <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Profils">
          {ROLES.map((x, k) => (
            <button key={x.id} role="tab" aria-selected={k === i} onClick={() => setI(k)}
              className={`rounded-full px-4 py-2 text-[13px] font-semibold border transition-all cursor-pointer ${k === i ? 'bg-[#42c6ae] text-[#062a3f] border-[#42c6ae]' : 'border-white/20 text-white hover:border-[#42c6ae]'}`}>
              {x.nom}
            </button>
          ))}
        </div>
        <motion.div key={r.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
          className="mt-6 rounded-[24px] border border-white/15 bg-white/[0.07] backdrop-blur-xl p-6 sm:p-8">
          <p className="text-[15px] text-[#c5d4e3]">{r.desc}</p>
          <ul className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {TOUT.filter((t) => !(t === 'Saisir' && r.ok.includes('Saisir et valider')) && !(t === 'Saisir et valider' && !r.ok.includes('Saisir et valider')) && !(t === 'Valider' && r.ok.includes('Saisir et valider'))).map((t) => {
              const on = r.ok.includes(t);
              return (
                <li key={t} className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium ${on ? 'bg-[#42c6ae]/15 text-white' : 'bg-white/[0.03] text-[#7f95aa] line-through decoration-white/20'}`}>
                  <span aria-hidden className={`h-5 w-5 rounded-full grid place-items-center text-[11px] font-bold ${on ? 'bg-[#42c6ae] text-[#062a3f]' : 'bg-white/10 text-[#7f95aa]'}`}>{on ? '✓' : '–'}</span>
                  {t}
                </li>
              );
            })}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}

/** Parcours en trois étapes. */
export function JourneySection() {
  const steps = [
    { n: '01', t: 'Choisir', d: 'SYSCOHADA, SYSCEBNL Associations ou SYSCEBNL Projets.' },
    { n: '02', t: 'Se connecter', d: 'Puis choisir son entité.' },
    { n: '03', t: 'Travailler', d: 'Saisir, valider, clôturer.' },
  ];
  return (
    <section id="parcours" className="relative py-20 px-4 sm:px-6 lg:px-8 2xl:px-16 bg-[#061f3a] text-white">
      <div className="max-w-none mx-auto">
        <Reveal>
          <h2 className="font-display font-light leading-[1.06]" style={{ fontSize: 'clamp(2rem,4vw,3.2rem)' }}>
            Pour commencer, <span className="font-extrabold" style={{ color: MINT }}>trois étapes.</span>
          </h2>
        </Reveal>
        <div className="mt-10 grid md:grid-cols-3 gap-5">
          {steps.map((s, k) => (
            <Reveal key={s.n} delay={k * 0.1}>
              <div className="group h-full rounded-[24px] border border-white/15 bg-white/[0.06] p-7 transition-transform duration-300 hover:-translate-y-1.5 hover:border-[#42c6ae]/60">
                <span className="font-display text-[56px] font-extrabold leading-none" style={{ color: MINT, opacity: 0.9 }}>{s.n}</span>
                <h3 className="mt-4 text-[20px] font-bold">{s.t}</h3>
                <p className="mt-1.5 text-[14px] text-[#c5d4e3]">{s.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
