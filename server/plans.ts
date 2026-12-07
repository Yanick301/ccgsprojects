import fs from 'node:fs';
import path from 'node:path';
import type { Compte, Referentiel } from '../src/lib/types';

export interface PlanCompteModele {
  numero: string;
  libelle: string;
  classe: number;
  sensNormal: 'debiteur' | 'crediteur';
  lettrable: boolean;
}

const ASSETS_DIR = path.resolve(process.cwd(), 'server', 'data');

const SYSCEBNL_FILES = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `classe-${n}.txt`);

function deduireProprietes(numero: string): Pick<PlanCompteModele, 'classe' | 'sensNormal' | 'lettrable'> {
  const classe = Number(numero[0]) || 1;
  let sensNormal: 'debiteur' | 'crediteur' = 'debiteur';
  if (classe === 1 || classe === 7) sensNormal = 'crediteur';
  else if (classe === 2 && (numero.startsWith('28') || numero.startsWith('29'))) sensNormal = 'crediteur';
  else if (classe === 3 && numero.startsWith('39')) sensNormal = 'crediteur';
  else if (classe === 4) {
    if (numero.startsWith('409') || numero.startsWith('41') || numero.startsWith('485') || numero.startsWith('488') || numero.startsWith('476')) {
      sensNormal = numero.startsWith('419') ? 'crediteur' : 'debiteur';
    } else {
      sensNormal = 'crediteur';
    }
  } else if (classe === 5 && (numero.startsWith('56') || numero.startsWith('59'))) {
    sensNormal = 'crediteur';
  } else if (classe === 8 && (numero.startsWith('82') || numero.startsWith('84') || numero.startsWith('86') || numero.startsWith('88'))) {
    sensNormal = 'crediteur';
  }

  const lettrable =
    numero.startsWith('40') ||
    numero.startsWith('41') ||
    numero.startsWith('42') ||
    numero.startsWith('45') ||
    numero.startsWith('46') ||
    numero.startsWith('47');

  return { classe, sensNormal, lettrable };
}

let cachedSyscohada: PlanCompteModele[] | null = null;
let cachedSyscebnl: PlanCompteModele[] | null = null;

export function chargerPlanModele(referentiel: Referentiel): PlanCompteModele[] {
  if (referentiel === 'syscohada') {
    if (cachedSyscohada) return cachedSyscohada;
    const raw = fs.readFileSync(path.join(ASSETS_DIR, 'syscohada-plan.json'), 'utf-8');
    const obj = JSON.parse(raw) as Record<string, string>;
    cachedSyscohada = Object.entries(obj)
      .map(([numero, libelle]) => ({
        numero: numero.trim(),
        libelle: libelle.trim(),
        ...deduireProprietes(numero.trim()),
      }))
      .sort((a, b) => a.numero.localeCompare(b.numero));
    return cachedSyscohada;
  }

  if (cachedSyscebnl) return cachedSyscebnl;
  const map = new Map<string, PlanCompteModele>();
  for (const file of SYSCEBNL_FILES) {
    const raw = fs.readFileSync(path.join(ASSETS_DIR, file), 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const sep = trimmed.indexOf('|');
      if (sep <= 0) continue;
      const numero = trimmed.slice(0, sep).trim();
      const libelle = trimmed.slice(sep + 1).trim();
      if (!numero || !libelle) continue;
      map.set(numero, {
        numero,
        libelle,
        ...deduireProprietes(numero),
      });
    }
  }
  cachedSyscebnl = Array.from(map.values()).sort((a, b) => a.numero.localeCompare(b.numero));
  return cachedSyscebnl;
}

export function instancierPlanPourDossier(dossierId: string, referentiel: Referentiel): Compte[] {
  const modele = chargerPlanModele(referentiel);
  return modele.map((m) => ({
    id: `${dossierId}-c-${m.numero}`,
    dossierId,
    numero: m.numero,
    libelle: m.libelle,
    classe: m.classe,
    sensNormal: m.sensNormal,
    lettrable: m.lettrable,
    personnalise: false,
    actif: true,
  }));
}
