'use client';

import React, { useEffect, useRef, useState } from 'react';
import GuidesPanel from './GuidesPanel';
import {
  Chart,
  BarController,
  LineController,
  PieController,
  BarElement,
  LineElement,
  ArcElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import {
  RotateCcw,
  LayoutDashboard,
  AlertTriangle,
  Cpu,
  History,
  CalendarCheck,
  ClipboardList,
  Bot,
  PlusCircle,
  Plus,
  Check,
  CheckCircle2,
  Trash2,
  X,
  Send,
  ShieldCheck,
  Wrench,
  Home,
  Zap,
  Globe,
  Mail,
  Phone,
  Calendar,
  Flame,
  Stethoscope,
} from 'lucide-react';

Chart.register(
  BarController,
  LineController,
  PieController,
  BarElement,
  LineElement,
  ArcElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend,
  ChartDataLabels
);

const STORAGE_KEY = 'medizin_elisa600_gmao_full_v1';
const RESPONSIBLES_STORAGE_KEY = 'medizin_elisa600_responsibles_v1';
const MONTHS_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
const DEFAULT_RESPONSIBLES = ['M. Ben Ali', 'S. Trabelsi', 'A. Mansouri'];

type ViewId =
  | 'accueil'
  | 'dashboard'
  | 'registre'
  | 'equipements'
  | 'historique'
  | 'preventif'
  | 'ot'
  | 'assistant';

type Gravite = 'Normale' | 'Haute' | 'Urgente';
type EtatEquip = 'Opérationnel' | 'En maintenance' | 'En panne';

interface Equipement {
  id: string;
  nom: string;
  sn: string;
  service: string;
  dateMiseEnService: string;
  intervalleJours: number;
  etat: EtatEquip;
}

interface PanneActive {
  id: string;
  equipSn: string;
  date: string;
  cause: string;
  gravite: Gravite;
  responsable: string;
  desc: string;
  statut: 'En cours';
}

interface PanneHistorique {
  id: string;
  equipSn: string;
  datePanne: string;
  dateRealisation: string;
  cause: string;
  action: string;
  statut: 'Clôturée';
}

interface PreventifRealise {
  id: string;
  equipSn: string;
  dateRealisation: string;
  kit: string;
  technicien: string;
  notes: string;
}

interface OrdreTravail {
  id: string;
  equipSn: string;
  titre: string;
  priorite: Gravite;
  echeance: string;
  technicien: string;
  statut: 'Ouvert' | 'Terminé';
}

interface AppState {
  equipements: Equipement[];
  pannesActives: PanneActive[];
  pannesHistorique: PanneHistorique[];
  preventifRealise: PreventifRealise[];
  ordresTravail: OrdreTravail[];
}

interface ToastItem {
  id: number;
  msg: string;
  type: 'success' | 'info' | 'warning' | 'danger';
}

interface PendingDelete {
  entityType: 'demo' | 'panneActive' | 'equipement' | 'historique' | 'preventif' | 'ot';
  id: string;
  label: string;
}

interface ChatMessage {
  id: number;
  isUser: boolean;
  text?: string;
  item?: (typeof ML_KB)[number];
  conf?: number;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function nextId(prefix: string, ids: string[], base: number): string {
  const max = ids.reduce((acc, id) => {
    const n = parseInt(id.replace(`${prefix}-`, ''), 10);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, base);
  return `${prefix}-${max + 1}`;
}

function addDaysIso(baseDate: Date, days: number): string {
  const copy = new Date(baseDate.getTime());
  copy.setDate(copy.getDate() + Number(days));
  return toIsoDate(copy);
}

function getDefaultState(refDate: Date): AppState {
  const y = refDate.getFullYear();
  return {
    equipements: [
      { id: 'EQ-1', nom: 'elisa 600 — Réa 1', sn: 'SN-E600-01', service: 'Réanimation 1', dateMiseEnService: `${y - 3}-01-15`, intervalleJours: 180, etat: 'Opérationnel' },
      { id: 'EQ-2', nom: 'elisa 600 — Réa 2', sn: 'SN-E600-02', service: 'Réanimation 2', dateMiseEnService: `${y - 2}-05-10`, intervalleJours: 180, etat: 'En panne' },
      { id: 'EQ-3', nom: 'elisa 600 — Soins Intensifs', sn: 'SN-E600-03', service: 'Soins Intensifs', dateMiseEnService: `${y - 2}-09-20`, intervalleJours: 180, etat: 'Opérationnel' },
      { id: 'EQ-4', nom: 'elisa 600 — Urgences', sn: 'SN-E600-04', service: 'Urgences', dateMiseEnService: `${y - 1}-03-12`, intervalleJours: 180, etat: 'En maintenance' },
      { id: 'EQ-5', nom: 'elisa 600 — Bloc Opératoire', sn: 'SN-E600-05', service: 'Bloc Opératoire', dateMiseEnService: `${y - 1}-08-01`, intervalleJours: 180, etat: 'Opérationnel' },
    ],
    pannesActives: [
      { id: 'P-116', equipSn: 'SN-E600-02', date: addDaysIso(refDate, -2), cause: "Cellule d'oxygène (O₂)", gravite: 'Urgente', responsable: 'M. Ben Ali', desc: 'Alarme FiO2 hors plage — calibration impossible', statut: 'En cours' },
      { id: 'P-117', equipSn: 'SN-E600-04', date: addDaysIso(refDate, -5), cause: 'Capteur de débit', gravite: 'Haute', responsable: 'S. Trabelsi', desc: 'Erreur débit expiratoire intermittent', statut: 'En cours' },
      { id: 'P-118', equipSn: 'SN-E600-01', date: addDaysIso(refDate, -1), cause: 'Capteur de pression', gravite: 'Urgente', responsable: 'A. Mansouri', desc: 'Dérive capteur pression inspiratoire', statut: 'En cours' },
    ],
    pannesHistorique: [
      { id: 'P-101', equipSn: 'SN-E600-01', datePanne: `${y}-01-12`, dateRealisation: `${y}-01-13`, cause: "Cellule d'oxygène (O₂)", action: 'Remplacement cellule O₂ + calibration 21%/100%', statut: 'Clôturée' },
      { id: 'P-102', equipSn: 'SN-E600-03', datePanne: `${y}-02-08`, dateRealisation: `${y}-02-09`, cause: 'Capteur de débit', action: 'Changement capteur fil chaud + zéro débit', statut: 'Clôturée' },
      { id: 'P-103', equipSn: 'SN-E600-02', datePanne: `${y}-03-14`, dateRealisation: `${y}-03-15`, cause: "Cellule d'oxygène (O₂)", action: 'Remplacement cellule O₂ neuve + test étanchéité', statut: 'Clôturée' },
      { id: 'P-104', equipSn: 'SN-E600-04', datePanne: `${y}-03-26`, dateRealisation: `${y}-03-27`, cause: 'Capteur de pression', action: 'Remplacement module capteur pression différentielle', statut: 'Clôturée' },
      { id: 'P-105', equipSn: 'SN-E600-05', datePanne: `${y}-04-11`, dateRealisation: `${y}-04-12`, cause: 'Valve expiratoire', action: 'Remplacement membrane silicone + test OK', statut: 'Clôturée' },
      { id: 'P-106', equipSn: 'SN-E600-01', datePanne: `${y}-05-09`, dateRealisation: `${y}-05-10`, cause: 'Capteur de débit', action: 'Nettoyage bloc expiratoire et capteur neuf', statut: 'Clôturée' },
      { id: 'P-107', equipSn: 'SN-E600-02', datePanne: `${y}-06-18`, dateRealisation: `${y}-06-19`, cause: "Cellule d'oxygène (O₂)", action: 'Cellule O₂ remplacée + validation FiO2', statut: 'Clôturée' },
      { id: 'P-108', equipSn: 'SN-E600-03', datePanne: `${y}-07-07`, dateRealisation: `${y}-07-08`, cause: 'Capteur de pression', action: 'Purge condensation + recalibration capteur pression', statut: 'Clôturée' },
      { id: 'P-109', equipSn: 'SN-E600-05', datePanne: `${y}-08-14`, dateRealisation: `${y}-08-15`, cause: 'Batterie / Alimentation', action: 'Remplacement pack Li-Ion 24V + test autonomie', statut: 'Clôturée' },
      { id: 'P-110', equipSn: 'SN-E600-04', datePanne: `${y}-09-05`, dateRealisation: `${y}-09-06`, cause: 'Capteur de débit', action: 'Remplacement capteur débit expiratoire', statut: 'Clôturée' },
      { id: 'P-111', equipSn: 'SN-E600-01', datePanne: `${y}-09-22`, dateRealisation: `${y}-09-23`, cause: "Cellule d'oxygène (O₂)", action: 'Cellule O₂ neuve + test pré-utilisation', statut: 'Clôturée' },
      { id: 'P-112', equipSn: 'SN-E600-03', datePanne: `${y}-10-10`, dateRealisation: `${y}-10-11`, cause: 'Capteur de pression', action: 'Remplacement capteur pression + test sécurité', statut: 'Clôturée' },
      { id: 'P-113', equipSn: 'SN-E600-02', datePanne: `${y}-10-28`, dateRealisation: `${y}-10-29`, cause: 'Capteur de débit', action: 'Capteur débit neuf + vérification Vt', statut: 'Clôturée' },
      { id: 'P-114', equipSn: 'SN-E600-05', datePanne: `${y}-11-12`, dateRealisation: `${y}-11-13`, cause: "Cellule d'oxygène (O₂)", action: 'Remplacement cellule O₂ + contrôle étanchéité', statut: 'Clôturée' },
      { id: 'P-115', equipSn: 'SN-E600-04', datePanne: `${y}-11-24`, dateRealisation: `${y}-11-25`, cause: 'Carte mémoire', action: 'Réinitialisation carte mémoire + firmware', statut: 'Clôturée' },
    ],
    preventifRealise: [
      { id: 'PR-1', equipSn: 'SN-E600-01', dateRealisation: addDaysIso(refDate, -110), kit: 'Kit 1 an', technicien: 'S. Trabelsi', notes: 'Tests conformes' },
      { id: 'PR-2', equipSn: 'SN-E600-02', dateRealisation: addDaysIso(refDate, -190), kit: 'Kit 1 an', technicien: 'M. Ben Ali', notes: 'Échéance dépassée' },
      { id: 'PR-3', equipSn: 'SN-E600-03', dateRealisation: addDaysIso(refDate, -155), kit: 'Calibration capteurs', technicien: 'A. Mansouri', notes: 'Calibration O₂ & débit' },
      { id: 'PR-4', equipSn: 'SN-E600-04', dateRealisation: addDaysIso(refDate, -45), kit: 'Kit 2 ans', technicien: 'S. Trabelsi', notes: 'Batterie & filtres neufs' },
      { id: 'PR-5', equipSn: 'SN-E600-05', dateRealisation: addDaysIso(refDate, -70), kit: 'Kit 1 an', technicien: 'M. Ben Ali', notes: 'Sécurité électrique OK' },
    ],
    ordresTravail: [
      { id: 'OT-301', equipSn: 'SN-E600-02', titre: 'Remplacement cellule O₂ urgente', priorite: 'Urgente', echeance: addDaysIso(refDate, 1), technicien: 'M. Ben Ali', statut: 'Ouvert' },
      { id: 'OT-302', equipSn: 'SN-E600-02', titre: 'Préventif annuel Kit 1 an', priorite: 'Haute', echeance: addDaysIso(refDate, -6), technicien: 'S. Trabelsi', statut: 'Ouvert' },
      { id: 'OT-303', equipSn: 'SN-E600-01', titre: 'Calibration capteur de pression', priorite: 'Urgente', echeance: addDaysIso(refDate, -2), technicien: 'A. Mansouri', statut: 'Ouvert' },
      { id: 'OT-304', equipSn: 'SN-E600-04', titre: 'Remplacement capteur de débit', priorite: 'Haute', echeance: addDaysIso(refDate, 4), technicien: 'S. Trabelsi', statut: 'Ouvert' },
      { id: 'OT-305', equipSn: 'SN-E600-05', titre: 'Contrôle annuel sécurité électrique', priorite: 'Normale', echeance: addDaysIso(refDate, -15), technicien: 'M. Ben Ali', statut: 'Terminé' },
    ],
  };
}

const ML_KB = [
  {
    id: 'o2',
    label: "Cellule d'oxygène (O₂)",
    svgKind: 'o2' as const,
    corpus: 'alarme fio2 cellule oxygene o2 calibration oxygene derive mesure galvanique remplacement',
    cause: "Épuisement de la cellule galvanique O₂ interne ou pression d'alimentation O₂ instable.",
    steps: [
      "Vérifier la pression murale d'oxygène (3 à 6 bar).",
      'Lancer la calibration O₂ (Menu Calibration > Capteur O₂ à 21% et 100%).',
      'Remplacer la cellule usagée par une cellule neuve (LMT-O2-600).',
      'Attendre 15 min de stabilisation puis valider le test complet.',
    ],
  },
  {
    id: 'debit',
    label: 'Capteur de débit expiratoire',
    svgKind: 'debit' as const,
    corpus: 'erreur capteur debit expiratoire inspiratoire volume courant vt fil chaud condensation calibration',
    cause: 'Encrassement par condensation ou rupture du filament chaud du capteur de débit.',
    steps: [
      'Mettre le respirateur en veille et extraire le capteur du bloc expiratoire.',
      'Contrôler le filtre HME et inspecter le filament chaud.',
      'Nettoyer/sécher ou remplacer par un capteur neuf (LMT-FLOW-600).',
      'Exécuter la calibration du zéro débit.',
    ],
  },
  {
    id: 'pression',
    label: 'Capteur de pression différentielle',
    svgKind: 'pression' as const,
    corpus: 'alarme defaut capteur pression differentielle inspiratoire pep pic pression derive tubulure',
    cause: 'Condensation dans la ligne de prise de pression ou dérive du transducteur.',
    steps: [
      'Contrôler les tubulures internes du capteur de pression.',
      "Effectuer une calibration du zéro pression à l'air ambiant.",
      'Remplacer le module capteur de pression (LMT-PRES-600) si dérive > ±2 mbar.',
      'Valider les seuils de sécurité haute pression.',
    ],
  },
  {
    id: 'valve',
    label: 'Valve expiratoire & Membrane',
    svgKind: 'valve' as const,
    corpus: 'fuite valve expiratoire membrane interne silicone etancheite pep bloc expiratoire',
    cause: 'Micro-déchirure de la membrane silicone ou mauvais verrouillage de la cassette.',
    steps: [
      'Déverrouiller et retirer le bloc expiratoire.',
      'Inspecter la membrane silicone et les joints toriques.',
      "Remplacer la membrane (LMT-VALV-600) et réinsérer jusqu'au clic.",
      "Lancer le test d'étanchéité (fuite < 50 ml/min).",
    ],
  },
  {
    id: 'batterie',
    label: 'Batterie interne / Alimentation',
    svgKind: 'batterie' as const,
    corpus: 'defaut batterie faible interne alimentation secteur autonomie charge coupure pack li-ion',
    cause: 'Perte de capacité du pack batterie interne (> 24 mois) ou défaut secteur.',
    steps: [
      'Vérifier le câble secteur et le voyant de présence secteur.',
      "Consulter l'état de santé (SoH) dans Informations Système.",
      'Remplacer le pack Li-Ion 24V (LMT-BAT-600) si autonomie < 45 min.',
      'Réaliser un cycle complet charge/décharge.',
    ],
  },
  {
    id: 'kit',
    label: 'Kits de Maintenance Préventive (1 an / 2 ans)',
    svgKind: 'kit1an' as const,
    corpus: 'kit maintenance preventive 1 an 2 ans entretien annuel filtre hepa joints batterie calibration',
    cause: "Protocole constructeur Löwenstein Medical pour l'entretien préventif elisa 600.",
    steps: [
      'Kit 1 an : filtre HEPA, filtre air, cellule O₂, membrane expiratoire et joints.',
      'Kit 2 ans : Kit 1 an + batterie Li-Ion, capteur de débit et joints PEEP.',
      'Effectuer sécurité électrique (IEC 62353) et calibration O₂/Débit/Pression.',
      "Enregistrer l'intervention dans l'onglet Plan préventif.",
    ],
  },
];

const STOPWORDS = new Set(['le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'et', 'ou', 'en', 'au', 'sur', 'pour', 'par', 'avec', 'dans']);

const MLEngine = (() => {
  const norm = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const tok = (s: string) => norm(s).split(' ').filter((x) => x.length > 1 && !STOPWORDS.has(x));
  const docs = ML_KB.map((k) => tok(k.corpus + ' ' + k.label));
  const df: Record<string, number> = {};
  docs.forEach((t) => new Set(t).forEach((w) => { df[w] = (df[w] || 0) + 1; }));
  const vec = (t: string[]) => {
    const tf: Record<string, number> = {};
    t.forEach((w) => { tf[w] = (tf[w] || 0) + 1; });
    const v: Record<string, number> = {};
    Object.entries(tf).forEach(([w, c]) => {
      v[w] = (c / (t.length || 1)) * (Math.log((docs.length + 1) / ((df[w] || 0) + 1)) + 1);
    });
    return v;
  };
  const cos = (a: Record<string, number>, b: Record<string, number>) => {
    let dot = 0, m1 = 0, m2 = 0;
    Object.entries(a).forEach(([k, v]) => { m1 += v * v; if (b[k]) dot += v * b[k]; });
    Object.values(b).forEach((v) => { m2 += v * v; });
    return m1 && m2 ? dot / (Math.sqrt(m1) * Math.sqrt(m2)) : 0;
  };
  const dVecs = docs.map(vec);
  return {
    predict(q: string) {
      const qt = tok(q);
      const qv = vec(qt);
      let best = 0;
      let bestScore = -1;
      dVecs.forEach((dv, i) => {
        let s = cos(qv, dv);
        const nc = norm(ML_KB[i].corpus);
        qt.forEach((w) => { if (w.length >= 3 && nc.includes(w)) s += 0.06; });
        if (s > bestScore) {
          bestScore = s;
          best = i;
        }
      });
      if (bestScore < 0.1) return { item: null, conf: 0 };
      const conf = Math.min(98, Math.round(72 + Math.min(bestScore, 0.7) * 38));
      return { item: ML_KB[best], conf };
    },
  };
})();

function PartSvg({ kind }: { kind: 'o2' | 'debit' | 'pression' | 'valve' | 'batterie' | 'kit1an' | 'kit2ans' | 'kitCalib' }) {
  if (kind === 'o2') {
    return (
      <svg viewBox="0 0 260 120" className="w-full h-28 bg-slate-50 rounded-lg border border-slate-200">
        <rect x="85" y="12" width="90" height="66" rx="10" fill="#ecfccb" stroke="#65a30d" strokeWidth="2" />
        <rect x="102" y="6" width="56" height="10" rx="3" fill="#65a30d" />
        <circle cx="130" cy="45" r="18" fill="#fff" stroke="#9EC947" strokeWidth="2" />
        <text x="130" y="50" textAnchor="middle" fontSize="12" fontWeight="800" fill="#3f6212">O₂</text>
        <rect x="116" y="78" width="28" height="14" rx="3" fill="#334155" />
        <text x="130" y="110" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Cellule d&apos;oxygène O₂ • LMT-O2-600</text>
      </svg>
    );
  }
  if (kind === 'debit') {
    return (
      <svg viewBox="0 0 260 120" className="w-full h-28 bg-slate-50 rounded-lg border border-slate-200">
        <rect x="35" y="36" width="190" height="36" rx="18" fill="#ecfccb" stroke="#65a30d" strokeWidth="2" />
        <rect x="112" y="16" width="36" height="20" rx="4" fill="#65a30d" />
        <path d="M55 54 L85 54 M78 49 L85 54 L78 59" stroke="#4d7c0f" strokeWidth="2" fill="none" />
        <path d="M175 54 L205 54 M198 49 L205 54 L198 59" stroke="#4d7c0f" strokeWidth="2" fill="none" />
        <text x="130" y="58" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#1e293b">FIL CHAUD</text>
        <text x="130" y="110" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Capteur de débit expiratoire • LMT-FLOW-600</text>
      </svg>
    );
  }
  if (kind === 'pression') {
    return (
      <svg viewBox="0 0 260 120" className="w-full h-28 bg-slate-50 rounded-lg border border-slate-200">
        <rect x="65" y="16" width="130" height="66" rx="10" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
        <circle cx="130" cy="49" r="20" fill="#fff" stroke="#d97706" strokeWidth="2" />
        <line x1="130" y1="49" x2="143" y2="38" stroke="#e11d48" strokeWidth="2.5" />
        <text x="130" y="110" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Capteur de pression différentielle • LMT-PRES-600</text>
      </svg>
    );
  }
  if (kind === 'valve') {
    return (
      <svg viewBox="0 0 260 120" className="w-full h-28 bg-slate-50 rounded-lg border border-slate-200">
        <rect x="75" y="16" width="110" height="64" rx="10" fill="#f1f5f9" stroke="#334155" strokeWidth="2" />
        <ellipse cx="130" cy="48" rx="32" ry="16" fill="#d9f99d" stroke="#65a30d" strokeWidth="2" />
        <circle cx="130" cy="48" r="7" fill="#65a30d" />
        <text x="130" y="110" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Valve expiratoire &amp; Membrane • LMT-VALV-600</text>
      </svg>
    );
  }
  if (kind === 'batterie') {
    return (
      <svg viewBox="0 0 260 120" className="w-full h-28 bg-slate-50 rounded-lg border border-slate-200">
        <rect x="55" y="22" width="142" height="58" rx="7" fill="#dcfce7" stroke="#16a34a" strokeWidth="2" />
        <rect x="197" y="38" width="12" height="26" rx="3" fill="#16a34a" />
        <rect x="68" y="33" width="26" height="36" rx="3" fill="#16a34a" />
        <rect x="102" y="33" width="26" height="36" rx="3" fill="#16a34a" />
        <rect x="136" y="33" width="26" height="36" rx="3" fill="#9EC947" />
        <text x="130" y="110" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Batterie Li-Ion Interne 24V • LMT-BAT-600</text>
      </svg>
    );
  }
  if (kind === 'kit2ans') {
    return (
      <svg viewBox="0 0 260 110" className="w-full h-24 bg-slate-50 rounded-lg border border-slate-200">
        <rect x="16" y="16" width="70" height="48" rx="6" fill="#dcfce7" stroke="#16a34a" strokeWidth="2" />
        <text x="51" y="44" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#166534">Batterie 24V</text>
        <rect x="98" y="22" width="66" height="36" rx="16" fill="#ecfccb" stroke="#65a30d" strokeWidth="2" />
        <text x="131" y="44" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#365314">Capteur Débit</text>
        <circle cx="212" cy="40" r="20" fill="#fee2e2" stroke="#e11d48" strokeWidth="2" />
        <text x="212" y="44" textAnchor="middle" fontSize="8" fontWeight="700" fill="#9f1239">Joints PEEP</text>
        <text x="130" y="96" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1e293b">Kit 2 ans : Kit 1 an + Batterie + Débit + PEEP</text>
      </svg>
    );
  }
  if (kind === 'kitCalib') {
    return (
      <svg viewBox="0 0 260 110" className="w-full h-24 bg-slate-50 rounded-lg border border-slate-200">
        <rect x="25" y="18" width="90" height="46" rx="6" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
        <text x="70" y="45" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#92400e">Zéro Pression</text>
        <rect x="145" y="18" width="90" height="46" rx="6" fill="#ecfccb" stroke="#65a30d" strokeWidth="2" />
        <text x="190" y="45" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#365314">Test Débit &amp; O₂</text>
        <text x="130" y="96" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1e293b">Kit Calibration : Capteurs O₂, Débit &amp; Pression</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 260 110" className="w-full h-24 bg-slate-50 rounded-lg border border-slate-200">
      <rect x="16" y="14" width="66" height="52" rx="6" fill="#ecfccb" stroke="#65a30d" strokeWidth="2" />
      <text x="49" y="44" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#365314">Filtre HEPA</text>
      <circle cx="130" cy="40" r="24" fill="#f7fee7" stroke="#9EC947" strokeWidth="2" />
      <text x="130" y="44" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#3f6212">O₂</text>
      <ellipse cx="210" cy="40" rx="28" ry="16" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
      <text x="210" y="44" textAnchor="middle" fontSize="8" fontWeight="700" fill="#92400e">Membrane</text>
      <text x="130" y="96" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1e293b">Kit 1 an : HEPA + Filtre air + Cellule O₂ + Joints</text>
    </svg>
  );
}

export default function MedizinElisa600GmaoPage() {
  const [nowDate, setNowDate] = useState<Date | null>(null);
  const [todayIso, setTodayIso] = useState('');
  const [appState, setAppState] = useState<AppState | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('accueil');

  // Dashboard filters
  const [dashPeriod, setDashPeriod] = useState<'all' | '6m' | '3m'>('all');
  const [dashEquip, setDashEquip] = useState('');
  const [pieFilterTrigger, setPieFilterTrigger] = useState(0);

  // Dynamic liste responsible
  const [responsibles, setResponsibles] = useState<string[]>(DEFAULT_RESPONSIBLES);
  const [showAddResponsible, setShowAddResponsible] = useState(false);
  const [newResponsibleName, setNewResponsibleName] = useState('');

  // Registre add form
  const [panneEquip, setPanneEquip] = useState('');
  const [panneCause, setPanneCause] = useState("Cellule d'oxygène (O₂)");
  const [panneGravite, setPanneGravite] = useState<Gravite>('Normale');
  const [panneResponsable, setPanneResponsable] = useState(DEFAULT_RESPONSIBLES[0]);
  const [panneDate, setPanneDate] = useState('');
  const [panneDesc, setPanneDesc] = useState('');

  // Equipements form & filter
  const [equipNom, setEquipNom] = useState('');
  const [equipSn, setEquipSn] = useState('');
  const [equipService, setEquipService] = useState('');
  const [equipDate, setEquipDate] = useState('');
  const [equipInterval, setEquipInterval] = useState(180);
  const [equipEtat, setEquipEtat] = useState<EtatEquip>('Opérationnel');
  const [searchEquip, setSearchEquip] = useState('');

  // Historique filters
  const [histSearch, setHistSearch] = useState('');
  const [histEquip, setHistEquip] = useState('');
  const [histCause, setHistCause] = useState('');

  // Preventif form
  const [prevEquip, setPrevEquip] = useState('');
  const [prevDate, setPrevDate] = useState('');
  const [prevKit, setPrevKit] = useState('Kit 1 an');
  const [prevTech, setPrevTech] = useState('');
  const [prevNotes, setPrevNotes] = useState('');

  // OT state & modal
  const [otFilter, setOtFilter] = useState<'open' | 'retard' | 'urgent' | 'all'>('open');
  const [isNewOtOpen, setIsNewOtOpen] = useState(false);
  const [otEquip, setOtEquip] = useState('');
  const [otTitre, setOtTitre] = useState('');
  const [otPriorite, setOtPriorite] = useState<Gravite>('Normale');
  const [otEcheance, setOtEcheance] = useState('');
  const [otTech, setOtTech] = useState('');

  // Resolve modal
  const [resolveTarget, setResolveTarget] = useState<PanneActive | null>(null);
  const [resolveDate, setResolveDate] = useState('');
  const [resolveAction, setResolveAction] = useState('');

  // Delete modal
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  // Assistant ML & gallery
  const [galleryTab, setGalleryTab] = useState<'kits' | 'parts' | 'guides'>('kits');
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, isUser: false, text: 'Assistant ELISA 600 prêt. Décrivez une alarme ou cliquez sur un composant dans la galerie à droite.' },
  ]);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Chart canvas refs & instances
  const pannesMoisCanvas = useRef<HTMLCanvasElement | null>(null);
  const causesPieCanvas = useRef<HTMLCanvasElement | null>(null);
  const declResCanvas = useRef<HTMLCanvasElement | null>(null);
  const prevCountdownCanvas = useRef<HTMLCanvasElement | null>(null);
  const chartInstances = useRef<Record<string, Chart | null>>({});

  const showToast = (msg: string, type: ToastItem['type'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  };

  const handleAddResponsible = () => {
    const clean = newResponsibleName.trim();
    if (!clean) return;
    const existing = responsibles.find((r) => r.toLowerCase() === clean.toLowerCase());
    const nextList = existing ? responsibles : [...responsibles, clean];
    setResponsibles(nextList);
    setPanneResponsable(existing || clean);
    setNewResponsibleName('');
    setShowAddResponsible(false);
    try {
      window.localStorage.setItem(RESPONSIBLES_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore storage errors
    }
    showToast(`Responsable "${existing || clean}" sélectionné.`);
  };

  useEffect(() => {
    const clientNow = new Date();
    const iso = toIsoDate(clientNow);
    setNowDate(clientNow);
    setTodayIso(iso);
    setPanneDate(iso);
    setEquipDate(iso);
    setPrevDate(iso);
    setResolveDate(iso);
    setOtEcheance(addDaysIso(clientNow, 3));

    let loadedResponsibles = DEFAULT_RESPONSIBLES;
    try {
      const savedResp = window.localStorage.getItem(RESPONSIBLES_STORAGE_KEY);
      if (savedResp) {
        const parsedResp = JSON.parse(savedResp) as string[];
        if (Array.isArray(parsedResp) && parsedResp.length > 0) {
          loadedResponsibles = parsedResp;
          setResponsibles(parsedResp);
          setPanneResponsable(parsedResp[0]);
        }
      }
    } catch {
      // Ignore storage errors
    }

    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        const normalized: AppState = {
          ...parsed,
          pannesActives: (parsed.pannesActives || []).map((p) => ({
            ...p,
            responsable: p.responsable || loadedResponsibles[0],
          })),
        };
        setAppState(normalized);
        const firstSn = normalized.equipements[0]?.sn || '';
        setPanneEquip(firstSn);
        setPrevEquip(firstSn);
        setOtEquip(firstSn);
        return;
      }
    } catch {
      // Fallback to seed
    }

    const seed = getDefaultState(clientNow);
    setAppState(seed);
    const firstSn = seed.equipements[0]?.sn || '';
    setPanneEquip(firstSn);
    setPrevEquip(firstSn);
    setOtEquip(firstSn);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const updateState = (updater: (prev: AppState) => AppState) => {
    setAppState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPendingDelete(null);
        setResolveTarget(null);
        setIsNewOtOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const getEquipmentNextPrevInfo = (stateObj: AppState, refDate: Date) =>
    stateObj.equipements.map((eq) => {
      const logs = stateObj.preventifRealise
        .filter((p) => p.equipSn === eq.sn)
        .sort((a, b) => new Date(b.dateRealisation).getTime() - new Date(a.dateRealisation).getTime());
      const lastDate = logs.length ? logs[0].dateRealisation : eq.dateMiseEnService;
      const interval = Number(eq.intervalleJours) || 180;
      const nextDate = addDaysIso(new Date(lastDate + 'T00:00:00'), interval);
      const today0 = new Date(toIsoDate(refDate) + 'T00:00:00');
      const diffDays = Math.round((new Date(nextDate + 'T00:00:00').getTime() - today0.getTime()) / 86400000);
      return { eq, lastDate, nextDate, diffDays };
    });

  // Render Dashboard Charts
  useEffect(() => {
    if (!appState || !nowDate || activeView !== 'dashboard') return;

    const allPannes = [
      ...appState.pannesActives.map((p) => ({ ...p, dateRef: p.date })),
      ...appState.pannesHistorique.map((p) => ({ ...p, dateRef: p.datePanne })),
    ];

    if (chartInstances.current.pannesMois) chartInstances.current.pannesMois.destroy();
    if (pannesMoisCanvas.current) {
      const monthly = new Array(12).fill(0);
      const curYear = String(nowDate.getFullYear());
      allPannes.forEach((p) => {
        if (p.dateRef.slice(0, 4) !== curYear) return;
        const m = Number(p.dateRef.slice(5, 7)) - 1;
        if (m >= 0 && m < 12) monthly[m]++;
      });
      chartInstances.current.pannesMois = new Chart(pannesMoisCanvas.current, {
        data: {
          labels: MONTHS_FR,
          datasets: [
            {
              type: 'line',
              label: 'Tendance',
              data: monthly,
              borderColor: '#4d7c0f',
              backgroundColor: 'rgba(158, 201, 71, 0.18)',
              borderWidth: 2,
              pointBackgroundColor: '#4d7c0f',
              pointBorderColor: '#ffffff',
              pointBorderWidth: 1.5,
              pointRadius: 3,
              tension: 0.4,
              fill: true,
              order: 1,
            },
            {
              type: 'bar',
              label: 'Pannes',
              data: monthly,
              backgroundColor: 'rgba(158, 201, 71, 0.85)',
              borderRadius: 4,
              barPercentage: 0.55,
              order: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, datalabels: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 }, color: '#64748b' }, grid: { color: '#f1f5f9' } },
            x: { ticks: { font: { size: 10 }, color: '#64748b' }, grid: { display: false } },
          },
        },
      });
    }

    // Full circle Pie Chart (matching reference image)
    if (chartInstances.current.causesPie) chartInstances.current.causesPie.destroy();
    if (causesPieCanvas.current) {
      let list = allPannes;
      if (dashEquip) list = list.filter((p) => p.equipSn === dashEquip);
      if (dashPeriod === '6m') list = list.filter((p) => p.dateRef >= addDaysIso(nowDate, -180));
      else if (dashPeriod === '3m') list = list.filter((p) => p.dateRef >= addDaysIso(nowDate, -90));

      const groups: Record<string, number> = {
        "Cellule d'oxygène (O₂)": 0,
        'Capteur de débit': 0,
        'Capteur de pression': 0,
        'Valve expiratoire': 0,
        Autres: 0,
      };
      list.forEach((p) => {
        if (groups[p.cause] !== undefined) groups[p.cause]++;
        else groups['Autres']++;
      });
      const colors = ['#d9463e', '#2e8b57', '#1d6fa5', '#f5b942', '#0d9488'];
      const data = Object.values(groups);
      const total = data.reduce((a, b) => a + b, 0);

      chartInstances.current.causesPie = new Chart(causesPieCanvas.current, {
        type: 'pie',
        plugins: [ChartDataLabels],
        data: {
          labels: Object.keys(groups),
          datasets: [
            {
              data,
              backgroundColor: colors,
              borderWidth: 2,
              borderColor: '#ffffff',
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: 12 },
          plugins: {
            legend: { display: false },
            datalabels: {
              color: '#ffffff',
              font: { weight: 'bold', size: 11 },
              formatter: (val: number) => {
                if (!total || !val) return '';
                const pct = Math.round((val / total) * 100);
                return pct >= 5 ? pct + '%' : '';
              },
            },
          },
        },
      });
    }

    if (chartInstances.current.declRes) chartInstances.current.declRes.destroy();
    if (declResCanvas.current) {
      const decl = new Array(12).fill(0);
      const res = new Array(12).fill(0);
      const yr = String(nowDate.getFullYear());
      const monthOf = (iso: string) => (iso.slice(0, 4) === yr ? Number(iso.slice(5, 7)) - 1 : -1);
      appState.pannesActives.forEach((p) => {
        const m = monthOf(p.date);
        if (m >= 0) decl[m]++;
      });
appState.pannesHistorique.forEach((p) => {
  const m1 = monthOf(p.datePanne);
  if (m1 >= 0) decl[m1]++;
  const m2 = monthOf(p.dateRealisation);
  if (m2 >= 0) res[m2]++;
});
      chartInstances.current.declRes = new Chart(declResCanvas.current, {
        type: 'line',
        data: {
          labels: MONTHS_FR,
          datasets: [
            {
              label: 'Déclarées',
              data: decl,
              borderColor: '#65a30d',
              backgroundColor: 'rgba(158, 201, 71, 0.2)',
              borderWidth: 2,
              pointRadius: 2.5,
              fill: true,
              tension: 0.4,
            },
            {
              label: 'Résolues',
              data: res,
              borderColor: '#F4A63B',
              backgroundColor: 'rgba(244, 166, 59, 0.15)',
              borderWidth: 2,
              pointRadius: 2.5,
              fill: true,
              tension: 0.4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, datalabels: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1, font: { size: 10 }, color: '#64748b' }, grid: { color: '#f1f5f9' } },
            x: { ticks: { font: { size: 10 }, color: '#64748b' }, grid: { display: false } },
          },
        },
      });
    }

    return () => {
      ['pannesMois', 'causesPie', 'declRes'].forEach((k) => {
        if (chartInstances.current[k]) {
          chartInstances.current[k]?.destroy();
          chartInstances.current[k] = null;
        }
      });
    };
  }, [appState, nowDate, activeView, dashPeriod, dashEquip, pieFilterTrigger]);

  // Render Preventif Countdown Chart
  useEffect(() => {
    if (!appState || !nowDate || activeView !== 'preventif') return;
    if (chartInstances.current.prevCountdown) chartInstances.current.prevCountdown.destroy();
    if (!prevCountdownCanvas.current) return;

    const infos = getEquipmentNextPrevInfo(appState, nowDate);
    chartInstances.current.prevCountdown = new Chart(prevCountdownCanvas.current, {
      type: 'bar',
      data: {
        labels: infos.map((i) => i.eq.nom.replace('elisa 600 — ', '')),
        datasets: [
          {
            label: 'Jours restants',
            data: infos.map((i) => i.diffDays),
            backgroundColor: infos.map((i) => (i.diffDays <= 15 ? '#e11d48' : i.diffDays <= 45 ? '#f59e0b' : '#9EC947')),
            borderRadius: 5,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, datalabels: { display: false } },
        scales: {
          x: { ticks: { font: { size: 10 } }, grid: { color: '#f1f5f9' } },
          y: { ticks: { font: { size: 10 } }, grid: { display: false } },
        },
      },
    });

    return () => {
      if (chartInstances.current.prevCountdown) {
        chartInstances.current.prevCountdown.destroy();
        chartInstances.current.prevCountdown = null;
      }
    };
  }, [appState, nowDate, activeView]);

  if (!appState || !nowDate) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600">
        Chargement Medizin-Technik Service — GMAO ELISA 600...
      </div>
    );
  }

  const allPannes = [
    ...appState.pannesActives.map((p) => ({ ...p, dateRef: p.date })),
    ...appState.pannesHistorique.map((p) => ({ ...p, dateRef: p.datePanne })),
  ];
  const totalPannes = allPannes.length;
  const pannesCeMois = allPannes.filter((p) => p.dateRef.startsWith(todayIso.slice(0, 7))).length;
  const prevInfos = getEquipmentNextPrevInfo(appState, nowDate);
  const okCount = prevInfos.filter((i) => i.diffDays >= 0).length;
  const okPct = prevInfos.length ? Math.round((okCount / prevInfos.length) * 100) : 100;

  const counts: Record<string, number> = {};
  allPannes.forEach((p) => { counts[p.cause] = (counts[p.cause] || 0) + 1; });
  const sortedCauses = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const tauxRes = totalPannes ? Math.round((appState.pannesHistorique.length / totalPannes) * 100) : 100;

  // Pie legend data
  let pieList = allPannes;
  if (dashEquip) pieList = pieList.filter((p) => p.equipSn === dashEquip);
  if (dashPeriod === '6m') pieList = pieList.filter((p) => p.dateRef >= addDaysIso(nowDate, -180));
  else if (dashPeriod === '3m') pieList = pieList.filter((p) => p.dateRef >= addDaysIso(nowDate, -90));
  const pieGroups: Record<string, number> = {
    "Cellule d'oxygène (O₂)": 0,
    'Capteur de débit': 0,
    'Capteur de pression': 0,
    'Valve expiratoire': 0,
    Autres: 0,
  };
  pieList.forEach((p) => {
    if (pieGroups[p.cause] !== undefined) pieGroups[p.cause]++;
    else pieGroups['Autres']++;
  });
  const pieLabels = Object.keys(pieGroups);
  const pieValues = Object.values(pieGroups);
  const pieTotal = pieValues.reduce((a, b) => a + b, 0);
  const pieColors = ['#d9463e', '#2e8b57', '#1d6fa5', '#f5b942', '#0d9488'];

  const confirmDelete = () => {
    if (!pendingDelete || !nowDate) return;
    const { entityType, id, label } = pendingDelete;

    if (entityType === 'demo') {
      const fresh = getDefaultState(nowDate);
      setAppState(fresh);
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh)); } catch {}
      setPendingDelete(null);
      showToast('Données de démonstration réinitialisées.', 'info');
      return;
    }

    if (entityType === 'equipement' && appState.equipements.length <= 1) {
      setPendingDelete(null);
      showToast('Impossible : au moins un équipement doit rester enregistré.', 'warning');
      return;
    }

    updateState((prev) => {
      if (entityType === 'panneActive') {
  const target = prev.pannesActives.find((x) => x.id === id);
  const remaining = prev.pannesActives.filter((x) => x.id !== id);
  const stillBroken = target ? remaining.some((x) => x.equipSn === target.equipSn) : true;
  return {
    ...prev,
    pannesActives: remaining,
    equipements:
      target && !stillBroken
        ? prev.equipements.map((eq) =>
            eq.sn === target.equipSn && eq.etat === 'En panne' ? { ...eq, etat: 'Opérationnel' } : eq
          )
        : prev.equipements,
  };
}
if (entityType === 'equipement') {
  const target = prev.equipements.find((x) => x.id === id);
  if (!target) return prev;
  const sn = target.sn;
  return {
    ...prev,
    equipements: prev.equipements.filter((x) => x.id !== id),
    pannesActives: prev.pannesActives.filter((x) => x.equipSn !== sn),
    pannesHistorique: prev.pannesHistorique.filter((x) => x.equipSn !== sn),
    preventifRealise: prev.preventifRealise.filter((x) => x.equipSn !== sn),
    ordresTravail: prev.ordresTravail.filter((x) => x.equipSn !== sn),
  };
}
      if (entityType === 'historique') return { ...prev, pannesHistorique: prev.pannesHistorique.filter((x) => x.id !== id) };
      if (entityType === 'preventif') return { ...prev, preventifRealise: prev.preventifRealise.filter((x) => x.id !== id) };
      if (entityType === 'ot') return { ...prev, ordresTravail: prev.ordresTravail.filter((x) => x.id !== id) };
      return prev;
    });
    setPendingDelete(null);
    showToast(`Suppression effectuée : ${label}`, 'danger');
  };

  const sendChatPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const userMsg: ChatMessage = { id: Date.now() + Math.random(), isUser: true, text: clean };
    setMessages((prev) => [...prev, userMsg]);
    const { item, conf } = MLEngine.predict(clean);
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        item
        ? { id: Date.now() + Math.random(), isUser: false, item, conf }
        : {
          id: Date.now() + Math.random(),
          isUser: false,
          text: "Je n'ai pas reconnu cette alarme. Essayez avec des mots-clés comme : FiO2, capteur de débit, capteur de pression, fuite valve, batterie, kit 1 an.",
        },
      ]);
    }, 120);
  };

  const openOts = appState.ordresTravail.filter((o) => o.statut === 'Ouvert');
  const retardOts = openOts.filter((o) => o.echeance < todayIso);
  const urgentOts = openOts.filter((o) => o.priorite === 'Urgente');
  const filteredOts =
    otFilter === 'open'
      ? openOts
      : otFilter === 'retard'
        ? retardOts
        : otFilter === 'urgent'
          ? urgentOts
          : appState.ordresTravail;

  const filteredEquips = appState.equipements.filter((e) => {
    const q = searchEquip.trim().toLowerCase();
    return !q || e.sn.toLowerCase().includes(q) || e.nom.toLowerCase().includes(q) || e.service.toLowerCase().includes(q);
  });

  const filteredHist = appState.pannesHistorique.filter((p) => {
    const s = histSearch.trim().toLowerCase();
    return (
      p.statut === 'Clôturée' &&
      (!s || p.id.toLowerCase().includes(s) || p.equipSn.toLowerCase().includes(s) || p.action.toLowerCase().includes(s)) &&
      (!histEquip || p.equipSn === histEquip) &&
      (!histCause || p.cause === histCause)
    );
  });

  return (
    <div className="min-h-screen bg-[#f3f6f1] text-slate-800 flex flex-col max-w-7xl mx-auto px-3 sm:px-5 pt-3 pb-4 gap-3">
      {/* FRONT HEADER + GREEN HERO BANNER */}
      <header className="shrink-0 flex flex-col gap-2.5">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/logo-medizin.png"
              alt="Medizin-Technik Service"
              className="h-11 w-auto object-contain shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="border-l-2 border-[#2563eb] pl-2.5">
              <div className="text-xs font-extrabold text-[#1d4ed8] leading-tight">Medizin-Technik</div>
              <div className="text-[11px] font-semibold text-[#65a30d] leading-tight">Service</div>
            </div>
          </div>

          <div className="text-right text-[11px] leading-snug">
            <div className="font-bold text-slate-900">Medizin-Technik Service — Équipement ELISA 600</div>
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-0.5 text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3 h-3 text-[#65a30d]" />
                <a
                  href="https://www.medizin-tunisia.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#65a30d] hover:underline font-medium"
                >
                  https://www.medizin-tunisia.com/
                </a>
              </span>
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3 h-3 text-[#65a30d]" />
                <span>E-mail :</span>
                <a href="mailto:direction@medizin-tunisia.com" className="text-[#65a30d] hover:underline font-medium">
                  direction@medizin-tunisia.com
                </a>
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3 h-3 text-[#65a30d]" />
                <span>Téléphone :</span>
                <strong className="text-slate-800">+216 74 44 22 40</strong>
              </span>
            </div>
          </div>
        </div>

        {/* GREEN HERO BANNER */}
        <div
          className="rounded-xl shadow-sm px-5 py-6 text-center text-white relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #5a8f16 0%, #7bb324 50%, #9EC947 100%)' }}
        >
          <div className="inline-block px-3.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold uppercase tracking-wider mb-2">
            ÉQUIPEMENT DÉDIÉ UNIQUEMENT : ELISA 600
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight uppercase drop-shadow-xs">
            DASHBOARD MAINTENANCE — ELISA 600
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm italic text-white/95 max-w-2xl mx-auto">
            « Pilotez la maintenance, suivez les pannes et sécurisez la disponibilité de l&apos;appareil ELISA 600. »
          </p>
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-slate-900 text-xs font-bold shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#65a30d]" />
              Système GMAO Dédié — ELISA 600 • Medizin-Technik Service
            </span>
            <button
              type="button"
              onClick={() =>
                setPendingDelete({
                  entityType: 'demo',
                  id: 'demo',
                  label: 'toutes les données actuelles pour restaurer la démonstration',
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold border border-white/30 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Réinitialiser démo</span>
            </button>
          </div>
        </div>

        {/* NAVIGATION BAR */}
        <nav className="bg-white rounded-xl border border-slate-200 shadow-sm px-2 py-1.5 flex items-center overflow-x-auto gap-1">
          {(
            [
              { id: 'accueil', label: 'Accueil ELISA 600', Icon: Home },
              { id: 'dashboard', label: 'Tableau de bord', Icon: LayoutDashboard },
              { id: 'registre', label: 'Registre de pannes', Icon: AlertTriangle, badge: appState.pannesActives.length, badgeCls: 'bg-amber-100 text-amber-800' },
              { id: 'equipements', label: 'Équipements', Icon: Cpu },
              { id: 'historique', label: 'Historique de pannes', Icon: History },
              { id: 'preventif', label: 'Plan préventif', Icon: CalendarCheck },
              { id: 'ot', label: 'Ordres de travail', Icon: ClipboardList, badge: openOts.length, badgeCls: 'bg-lime-100 text-lime-900' },
              { id: 'assistant', label: 'Assistant de panne', Icon: Bot, ml: true },
            ] as const
          ).map((tab) => {
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveView(tab.id)}
                className={`relative shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  active ? 'bg-[#9EC947] text-slate-900 font-extrabold shadow-xs' : 'text-slate-600 hover:bg-slate-100 font-medium'
                }`}
              >
                <tab.Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {'badge' in tab && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${active ? 'bg-white text-slate-900' : tab.badgeCls}`}>
                    {tab.badge}
                  </span>
                )}
                {'ml' in tab && tab.ml && (
                  <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${active ? 'bg-slate-900 text-[#9EC947]' : 'bg-lime-100 text-lime-900'}`}>
                    ML
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 min-h-0 flex flex-col">
        {/* VIEW 0: ACCUEIL ELISA 600 */}
        {activeView === 'accueil' && (
          <section className="space-y-3">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-l-8 border-l-[#9EC947]">
              <div className="space-y-1.5 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#9EC947]/20 text-lime-900">
                  <ShieldCheck className="w-3.5 h-3.5" /> Medizin-Technik Service • Maintenance Biomédicale
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Accueil — Système de Maintenance ELISA 600
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Suivez en temps réel l&apos;état du parc <strong>Löwenstein Medical ELISA 600</strong>, déclarez et clôturez les pannes, planifiez vos maintenances préventives.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveView('dashboard')}
                  className="px-4 py-2 rounded-lg bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold shadow-xs"
                >
                  Tableau de bord
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('registre')}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  Nouvelle panne
                </button>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-lg bg-[#9EC947]/25 text-lime-900 flex items-center justify-center">
                    <Zap className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">Accès rapide</h3>
                    <p className="text-[11px] text-slate-500">Raccourcis directs vers les modules de maintenance ELISA 600</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  6 raccourcis actifs
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveView('registre')}
                  className="text-left rounded-xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/60 hover:bg-lime-50/40 p-3.5 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      Registre de pannes
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      {appState.pannesActives.length} actives
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">Déclarer une panne, consulter les alertes et clôturer vers l&apos;historique.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('equipements')}
                  className="text-left rounded-xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/60 hover:bg-lime-50/40 p-3.5 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <Cpu className="w-4 h-4 text-[#65a30d]" />
                      Parc Équipements ELISA 600
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-lime-900">
                      {appState.equipements.length} unités
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">Ajouter un respirateur, vérifier les N° de série et les statuts par service.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('preventif')}
                  className="text-left rounded-xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/60 hover:bg-lime-50/40 p-3.5 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <CalendarCheck className="w-4 h-4 text-[#65a30d]" />
                      Plan préventif
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {okPct}% à jour
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">Suivre les échéances de maintenance et enregistrer les kits 1 an / 2 ans.</p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('ot');
                    setOtEcheance(addDaysIso(nowDate, 3));
                    setIsNewOtOpen(true);
                  }}
                  className="text-left rounded-xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/60 hover:bg-lime-50/40 p-3.5 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <ClipboardList className="w-4 h-4 text-slate-800" />
                      Créer un Ordre de Travail
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
                      {openOts.length} ouverts
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">Affecter un technicien, définir une priorité et suivre les échéances.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('historique')}
                  className="text-left rounded-xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/60 hover:bg-lime-50/40 p-3.5 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <History className="w-4 h-4 text-slate-700" />
                      Historique des pannes
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {appState.pannesHistorique.length} archivées
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">Consulter les interventions clôturées et les actions correctives réalisées.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('assistant')}
                  className="text-left rounded-xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/60 hover:bg-lime-50/40 p-3.5 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      <Wrench className="w-4 h-4 text-[#65a30d]" />
                      Assistant &amp; Diagnostic
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-lime-900">
                      Guide de maintenance
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-600">Diagnostiquer une alarme FiO2, débit, pression ou visualiser les kits.</p>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 1: TABLEAU DE BORD */}
        {activeView === 'dashboard' && (
          <section className="flex-1 min-h-0 flex flex-col gap-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 px-4 py-3">
                <div className="text-[11px] font-semibold text-slate-500">Total de pannes</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl xl:text-3xl font-extrabold text-slate-900 leading-none">{totalPannes}</span>
                  <span className="text-[11px] font-bold text-lime-700">+{pannesCeMois} ce mois</span>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 px-4 py-3">
                <div className="text-[11px] font-semibold text-slate-500">Préventif réalisé</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl xl:text-3xl font-extrabold text-slate-900 leading-none">{appState.preventifRealise.length}</span>
                  <span className="text-[11px] font-bold text-lime-700">{okPct}% à jour</span>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 px-4 py-3">
                <div className="text-[11px] font-semibold text-slate-500">Pannes en cours</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl xl:text-3xl font-extrabold text-slate-900 leading-none">{appState.pannesActives.length}</span>
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">Suivi actif</span>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 px-3.5 py-2.5 overflow-hidden">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-500 truncate">Cause la plus fréquente</span>
                  <span className="text-xs xl:text-sm font-extrabold text-slate-900 truncate">
                    {sortedCauses.length ? sortedCauses[0][0] : 'Aucune'}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-lime-50 text-lime-900 border-lime-300">
                    Cellule O₂: {counts["Cellule d'oxygène (O₂)"] || 0}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-slate-100 text-slate-800 border-slate-300">
                    Capteur débit: {counts['Capteur de débit'] || 0}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200">
                    Capteur pression: {counts['Capteur de pression'] || 0}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1.6fr] gap-3">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Total de pannes par mois</h2>
                  <span className="text-[10px] font-bold text-lime-900 bg-lime-100 px-2 py-0.5 rounded-full">Jan – Déc</span>
                </div>
                <div className="h-52 relative">
                  <canvas ref={pannesMoisCanvas} />
                </div>
                <div className="mt-2.5 bg-slate-50 border border-slate-200/70 rounded-lg px-3 py-1.5 flex items-center justify-around text-xs">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lime-800 font-semibold text-[11px]">Pannes ce mois :</span>
                    <span className="font-extrabold text-slate-900 text-sm">{pannesCeMois}</span>
                  </div>
                  <div className="h-4 w-px bg-slate-200" />
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-lime-800 font-semibold text-[11px]">Clôturées :</span>
                    <span className="font-extrabold text-slate-900 text-sm">{appState.pannesHistorique.length}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Répartition des causes</h2>
                  <div className="flex items-center gap-1">
                    <select
                      value={dashPeriod}
                      onChange={(e) => setDashPeriod(e.target.value as 'all' | '6m' | '3m')}
                      className="text-[11px] rounded border border-slate-300 bg-white px-1.5 py-1 text-slate-700 outline-none"
                    >
                      <option value="all">Année</option>
                      <option value="6m">6 mois</option>
                      <option value="3m">3 mois</option>
                    </select>
                    <select
                      value={dashEquip}
                      onChange={(e) => setDashEquip(e.target.value)}
                      className="text-[11px] rounded border border-slate-300 bg-white px-1.5 py-1 text-slate-700 outline-none max-w-[120px]"
                    >
                      <option value="">Tous équip.</option>
                      {appState.equipements.map((eq) => (
                        <option key={eq.sn} value={eq.sn}>{eq.sn}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setPieFilterTrigger((n) => n + 1)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded bg-[#9EC947] hover:brightness-95 text-slate-900 transition-colors"
                    >
                      Appliquer
                    </button>
                  </div>
                </div>

                <div className="flex-1 flex flex-col sm:flex-row items-center gap-3 min-h-[220px]">
                  <div className="w-full sm:w-[58%] h-56 sm:h-60 relative flex items-center justify-center">
                    <canvas ref={causesPieCanvas} />
                  </div>
                  <div className="w-full sm:w-[42%] space-y-1.5 text-[11px]">
                    {pieLabels.map((lbl, i) => {
                      const pct = pieTotal ? Math.round((pieValues[i] / pieTotal) * 100) : 0;
                      return (
                        <div key={lbl} className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: pieColors[i] }} />
                            <span className="text-slate-700 font-medium truncate">{lbl}</span>
                          </div>
                          <span className="font-bold text-slate-900 shrink-0">{pct}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1.6fr] gap-3">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Réparation statique des pannes par composant</h2>
                  <span className="text-[10px] font-semibold text-slate-400">Top 3 capteurs / composants</span>
                </div>
                <div className="flex flex-col gap-2">
                  {sortedCauses.slice(0, 3).map(([cause, count], idx) => {
                    const pct = totalPannes ? Math.round((count / totalPannes) * 100) : 0;
                    return (
                      <div
                        key={cause}
                        className={`${idx % 2 === 0 ? 'bg-slate-50' : 'bg-white'} rounded-lg px-3 py-2 flex items-center justify-between border border-slate-100`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-extrabold text-lime-700 text-xs">{idx + 1}.</span>
                          <span className="font-semibold text-slate-800 text-xs truncate">{cause}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold text-slate-900 text-xs">{count} pannes</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-lime-100 text-lime-900">{pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Pannes déclarées vs Résolues</h2>
                  <div className="flex items-center gap-2.5 text-[11px] font-medium">
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#65a30d]" />Déclarées
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#F4A63B]" />Résolues
                    </span>
                  </div>
                </div>
                <div className="h-40 relative">
                  <canvas ref={declResCanvas} />
                </div>
                <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-around text-xs">
                  <div>
                    <span className="text-slate-500 text-[11px] mr-1">Total déclarées :</span>
                    <span className="font-extrabold text-slate-900">{totalPannes}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] mr-1">Taux de résolution :</span>
                    <span className="font-extrabold text-lime-700">{tauxRes}%</span>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 2: REGISTRE DE PANNES */}
        {activeView === 'registre' && (
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-[#9EC947]">
                <div className="w-10 h-10 rounded-full bg-lime-100 text-lime-900 flex items-center justify-center shrink-0">
                  <Cpu className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Équipement sélectionné</div>
                  <div className="text-xs font-extrabold text-slate-900 truncate">
                    {panneEquip || appState.equipements[0]?.sn || '—'}
                  </div>
                  <div className="text-[10px] text-lime-800 font-semibold truncate">
                    {appState.equipements.find((e) => e.sn === (panneEquip || appState.equipements[0]?.sn))?.service || 'ELISA 600'}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-amber-500">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Cause ciblée</div>
                  <div className="text-xs font-extrabold text-slate-900 truncate">{panneCause}</div>
                  <div className="text-[10px] text-slate-500">Composant critique ELISA 600</div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-rose-500">
                <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Gravité &amp; Pannes actives</div>
                  <div className="text-xs font-extrabold text-slate-900">
                    {panneGravite} • <span className="text-rose-600">{appState.pannesActives.length} en cours</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {appState.pannesActives.filter((p) => p.gravite === 'Urgente').length} urgentes
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-slate-800">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Responsable &amp; Date</div>
                  <div className="text-xs font-extrabold text-slate-900 truncate">{panneResponsable}</div>
                  <div className="text-[10px] text-slate-500">{panneDate || todayIso}</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
              <div className="text-xs sm:text-sm font-bold text-slate-900 mb-2.5 flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-[#65a30d]" />
                <span>Ajouter une panne</span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const sn = panneEquip || appState.equipements[0]?.sn || '';
                  if (!sn || !panneDesc.trim()) return;
                  const newId = nextId('P', [...appState.pannesActives.map((x) => x.id), ...appState.pannesHistorique.map((x) => x.id)], 100);
                  updateState((prev) => ({
                    ...prev,
                    equipements: prev.equipements.map((eq) => (eq.sn === sn ? { ...eq, etat: 'En panne' } : eq)),
                    pannesActives: [
                      {
                        id: newId,
                        equipSn: sn,
                        date: panneDate || todayIso,
                        cause: panneCause,
                        gravite: panneGravite,
                        responsable: panneResponsable,
                        desc: panneDesc.trim(),
                        statut: 'En cours',
                      },
                      ...prev.pannesActives,
                    ],
                  }));
                  setPanneDesc('');
                  showToast(`Panne ${newId} ajoutée au registre.`);
                }}
                className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Équipement elisa 600 *</label>
                  <select value={panneEquip} onChange={(e) => setPanneEquip(e.target.value)} required className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
                    {appState.equipements.map((eq) => (
                      <option key={eq.sn} value={eq.sn}>{eq.nom} ({eq.sn})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Cause *</label>
                  <select value={panneCause} onChange={(e) => setPanneCause(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
                    <option value="Cellule d'oxygène (O₂)">Cellule d&apos;oxygène (O₂)</option>
                    <option value="Capteur de débit">Capteur de débit</option>
                    <option value="Capteur de pression">Capteur de pression</option>
                    <option value="Valve expiratoire">Valve expiratoire</option>
                    <option value="Membrane interne">Membrane interne</option>
                    <option value="Batterie / Alimentation">Batterie / Alimentation</option>
                    <option value="Carte mémoire">Carte mémoire</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Gravité *</label>
                  <select value={panneGravite} onChange={(e) => setPanneGravite(e.target.value as Gravite)} className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
                    <option value="Normale">Normale</option>
                    <option value="Haute">Haute</option>
                    <option value="Urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[11px] font-semibold text-slate-600">Responsable *</label>
                    <button
                      type="button"
                      onClick={() => setShowAddResponsible((v) => !v)}
                      className="text-[10px] font-bold text-[#4d7c0f] hover:underline"
                    >
                      {showAddResponsible ? 'Annuler' : '+ Nouveau'}
                    </button>
                  </div>
                  {!showAddResponsible ? (
                    <select
                      aria-label="liste responsible"
                      value={panneResponsable}
                      onChange={(e) => setPanneResponsable(e.target.value)}
                      className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]"
                    >
                      {responsibles.map((resp) => (
                        <option key={resp} value={resp}>{resp}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={newResponsibleName}
                        onChange={(e) => setNewResponsibleName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddResponsible();
                          }
                        }}
                        placeholder="Nom responsable..."
                        className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]"
                      />
                      <button
                        type="button"
                        onClick={handleAddResponsible}
                        className="px-2 py-1.5 rounded-md bg-[#9EC947] text-slate-900 text-xs font-extrabold shrink-0"
                        title="Ajouter à la liste responsible"
                      >
                        OK
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Date *</label>
                  <input type="date" required value={panneDate} onChange={(e) => setPanneDate(e.target.value)} className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Symptômes / Description *</label>
                  <input type="text" required value={panneDesc} onChange={(e) => setPanneDesc(e.target.value)} placeholder="Ex: Alarme FiO2 / Calib. KO" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold transition-colors">
                    <Plus className="w-3.5 h-3.5" /> Ajouter
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Pannes suivies (En cours)</h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  {appState.pannesActives.length} en cours
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-2 px-2.5">N° Panne</th>
                      <th className="py-2 px-2.5">N° Série</th>
                      <th className="py-2 px-2.5">Date</th>
                      <th className="py-2 px-2.5">Cause &amp; Symptômes</th>
                      <th className="py-2 px-2.5">Responsable</th>
                      <th className="py-2 px-2.5">Gravité</th>
                      <th className="py-2 px-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {appState.pannesActives.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">Aucune panne active en cours.</td>
                      </tr>
                    ) : (
                      appState.pannesActives.map((p) => {
                        const gCls =
                          p.gravite === 'Urgente'
                            ? 'bg-rose-100 text-rose-700'
                            : p.gravite === 'Haute'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700';
                        return (
                          <tr key={p.id} className="hover:bg-slate-50/70">
                            <td className="py-2 px-2.5 font-mono font-semibold text-slate-600">{p.id}</td>
                            <td className="py-2 px-2.5 font-semibold text-slate-900">{p.equipSn}</td>
                            <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">{p.date}</td>
                            <td className="py-2 px-2.5">
                              <div className="font-semibold text-slate-800">{p.cause}</div>
                              <div className="text-[11px] text-slate-500">{p.desc}</div>
                            </td>
                            <td className="py-2 px-2.5 font-semibold text-slate-800 whitespace-nowrap">
                              {p.responsable || responsibles[0]}
                            </td>
                            <td className="py-2 px-2.5">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${gCls}`}>{p.gravite}</span>
                            </td>
                            <td className="py-2 px-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResolveTarget(p);
                                    setResolveDate(todayIso);
                                    setResolveAction('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                                >
                                  <Check className="w-3 h-3" /> Clôturer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ entityType: 'panneActive', id: p.id, label: `la panne ${p.id} (${p.equipSn})` })}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                  title="Supprimer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 3: ÉQUIPEMENTS */}
        {activeView === 'equipements' && (
          <section className="flex flex-col gap-3">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
              <div className="text-xs sm:text-sm font-bold text-slate-900 mb-2.5 flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-[#65a30d]" />
                <span>Ajouter un respirateur elisa 600</span>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const snClean = equipSn.trim().toUpperCase();
                  if (appState.equipements.some((x) => x.sn === snClean)) {
                    showToast(`Le N° ${snClean} existe déjà.`, 'warning');
                    return;
                  }
                  updateState((prev) => ({
                    ...prev,
                    equipements: [
                      ...prev.equipements,
                      {
                        id: 'EQ-' + Date.now(),
                        nom: equipNom.trim(),
                        sn: snClean,
                        service: equipService.trim(),
                        dateMiseEnService: equipDate || todayIso,
                        intervalleJours: Number(equipInterval) || 180,
                        etat: equipEtat,
                      },
                    ],
                  }));
                  setEquipNom('');
                  setEquipSn('');
                  setEquipService('');
                  setEquipInterval(180);
                  showToast(`Équipement ${snClean} ajouté.`);
                }}
                className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2.5 items-end"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Nom / ID *</label>
                  <input type="text" required value={equipNom} onChange={(e) => setEquipNom(e.target.value)} placeholder="elisa 600 — Réa 5" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">N° Série *</label>
                  <input type="text" required value={equipSn} onChange={(e) => setEquipSn(e.target.value)} placeholder="SN-E600-06" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Service / Unité *</label>
                  <input type="text" required value={equipService} onChange={(e) => setEquipService(e.target.value)} placeholder="Réanimation" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Mise en service *</label>
                  <input type="date" required value={equipDate} onChange={(e) => setEquipDate(e.target.value)} className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Intervalle (j) *</label>
                  <input type="number" min={30} required value={equipInterval} onChange={(e) => setEquipInterval(Number(e.target.value))} className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Statut</label>
                  <select value={equipEtat} onChange={(e) => setEquipEtat(e.target.value as EtatEquip)} className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
                    <option value="Opérationnel">Opérationnel</option>
                    <option value="En maintenance">En maintenance</option>
                    <option value="En panne">En panne</option>
                  </select>
                </div>
                <div>
                  <button type="submit" className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-md bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold">
                    <Plus className="w-3.5 h-3.5" /> Enregistrer
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Parc des équipements elisa 600</h2>
                <input
                  type="text"
                  value={searchEquip}
                  onChange={(e) => setSearchEquip(e.target.value)}
                  placeholder="Rechercher..."
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs outline-none focus:border-[#9EC947] w-44"
                />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-2 px-2.5">Équipement</th>
                      <th className="py-2 px-2.5">N° Série</th>
                      <th className="py-2 px-2.5">Service</th>
                      <th className="py-2 px-2.5">Mise en service</th>
                      <th className="py-2 px-2.5">Intervalle</th>
                      <th className="py-2 px-2.5">Statut</th>
                      <th className="py-2 px-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredEquips.map((eq) => {
                      const badgeCls =
                        eq.etat === 'Opérationnel'
                          ? 'bg-emerald-100 text-emerald-800'
                          : eq.etat === 'En panne'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800';
                      return (
                        <tr key={eq.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-2.5 font-bold text-slate-900">{eq.nom}</td>
                          <td className="py-2 px-2.5 font-mono text-lime-800 font-semibold">{eq.sn}</td>
                          <td className="py-2 px-2.5 text-slate-700">{eq.service}</td>
                          <td className="py-2 px-2.5 text-slate-600">{eq.dateMiseEnService}</td>
                          <td className="py-2 px-2.5 text-slate-600">{eq.intervalleJours || 180} j</td>
                          <td className="py-2 px-2.5">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badgeCls}`}>{eq.etat}</span>
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setPendingDelete({ entityType: 'equipement', id: eq.id, label: `l'équipement ${eq.nom} (${eq.sn}) ainsi que toutes ses pannes, OT et maintenances` })}
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 4: HISTORIQUE DE PANNES */}
        {activeView === 'historique' && (
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900">Historique de pannes (Pannes réalisées / clôturées)</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={histSearch}
                  onChange={(e) => setHistSearch(e.target.value)}
                  placeholder="Rechercher..."
                  className="rounded-md border border-slate-300 px-2.5 py-1 text-xs outline-none focus:border-[#9EC947] w-36"
                />
                <select value={histEquip} onChange={(e) => setHistEquip(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs outline-none">
                  <option value="">Tous équipements</option>
                  {appState.equipements.map((eq) => (
                    <option key={eq.sn} value={eq.sn}>{eq.sn}</option>
                  ))}
                </select>
                <select value={histCause} onChange={(e) => setHistCause(e.target.value)} className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs outline-none">
                  <option value="">Toutes causes</option>
                  <option value="Cellule d'oxygène (O₂)">Cellule d&apos;oxygène (O₂)</option>
                  <option value="Capteur de débit">Capteur de débit</option>
                  <option value="Capteur de pression">Capteur de pression</option>
                  <option value="Valve expiratoire">Valve expiratoire</option>
                  <option value="Membrane interne">Membrane interne</option>
                  <option value="Batterie / Alimentation">Batterie / Alimentation</option>
                  <option value="Carte mémoire">Carte mémoire</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-2 px-2.5">ID</th>
                    <th className="py-2 px-2.5">Équipement</th>
                    <th className="py-2 px-2.5">Cause</th>
                    <th className="py-2 px-2.5">Date décl.</th>
                    <th className="py-2 px-2.5">Date résol.</th>
                    <th className="py-2 px-2.5">Action corrective</th>
                    <th className="py-2 px-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredHist.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">Aucune panne clôturée trouvée.</td>
                    </tr>
                  ) : (
                    filteredHist.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-2.5 font-mono font-semibold text-slate-600">{p.id}</td>
                        <td className="py-2 px-2.5 font-semibold text-slate-900">{p.equipSn}</td>
                        <td className="py-2 px-2.5 font-semibold text-slate-800">{p.cause}</td>
                        <td className="py-2 px-2.5 text-slate-600 whitespace-nowrap">{p.datePanne}</td>
                        <td className="py-2 px-2.5 font-medium text-emerald-700 whitespace-nowrap">{p.dateRealisation}</td>
                        <td className="py-2 px-2.5 text-slate-600">{p.action}</td>
                        <td className="py-2 px-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ entityType: 'historique', id: p.id, label: `l'archive ${p.id} (${p.equipSn})` })}
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* VIEW 5: PLAN PRÉVENTIF */}
        {activeView === 'preventif' && (
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 lg:col-span-7 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Temps restant avant prochaine maintenance (jours)</h2>
                  <div className="flex items-center gap-2 text-[10px] font-semibold">
                    <span className="text-lime-700">● &gt;45j</span>
                    <span className="text-amber-600">● ≤45j</span>
                    <span className="text-rose-600">● ≤15j / Retard</span>
                  </div>
                </div>
                <div className="h-48 relative">
                  <canvas ref={prevCountdownCanvas} />
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 lg:col-span-5">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 mb-2.5">Enregistrer une maintenance préventive réalisée</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const sn = prevEquip || appState.equipements[0]?.sn || '';
                    if (!sn || !prevTech.trim()) return;
                    updateState((prev) => ({
                      ...prev,
                      preventifRealise: [
                        {
                          id: 'PR-' + Date.now(),
                          equipSn: sn,
                          dateRealisation: prevDate || todayIso,
                          kit: prevKit,
                          technicien: prevTech.trim(),
                          notes: prevNotes.trim(),
                        },
                        ...prev.preventifRealise,
                      ],
                    }));
                    setPrevTech('');
                    setPrevNotes('');
                    showToast('Maintenance préventive enregistrée.');
                  }}
                  className="grid grid-cols-2 gap-2"
                >
                  <div className="col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Équipement *</label>
                    <select value={prevEquip} onChange={(e) => setPrevEquip(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none">
                      {appState.equipements.map((eq) => (
                        <option key={eq.sn} value={eq.sn}>{eq.nom} ({eq.sn})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Date réalisation *</label>
                    <input type="date" required value={prevDate} onChange={(e) => setPrevDate(e.target.value)} className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">kit de maintenance*</label>
                    <select value={prevKit} onChange={(e) => setPrevKit(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none">
                      <option value="Kit 1 an">Kit 1 an</option>
                      <option value="Kit 2 ans">Kit 2 ans</option>
                      <option value="Calibration capteurs">Calibration capteurs</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Responsable *</label>
                    <input type="text" required value={prevTech} onChange={(e) => setPrevTech(e.target.value)} placeholder="Ex: S. Trabelsi" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Notes</label>
                    <input type="text" value={prevNotes} onChange={(e) => setPrevNotes(e.target.value)} placeholder="Tests conformes" className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs outline-none" />
                  </div>
                  <div className="col-span-2 pt-1">
                    <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Valider maintenance préventive
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 lg:col-span-5">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 mb-2">Échéancier &amp; prochaine maintenance</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-semibold uppercase text-slate-500">
                        <th className="py-1.5 px-2">Équipement</th>
                        <th className="py-1.5 px-2">Dernière</th>
                        <th className="py-1.5 px-2">Prochaine</th>
                        <th className="py-1.5 px-2">Jours</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {prevInfos.map(({ eq, lastDate, nextDate, diffDays }) => {
                        const badge =
                          diffDays <= 15
                            ? 'bg-rose-100 text-rose-700'
                            : diffDays <= 45
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-lime-100 text-lime-900';
                        return (
                          <tr key={eq.id} className="hover:bg-slate-50/70">
                            <td className="py-2 px-2 font-semibold text-slate-900">{eq.sn}</td>
                            <td className="py-2 px-2 text-slate-600">{lastDate}</td>
                            <td className="py-2 px-2 font-medium text-lime-800">{nextDate}</td>
                            <td className="py-2 px-2">
                              <span className={`px-1.5 py-0.5 rounded font-bold ${badge}`}>
                                {diffDays < 0 ? `Retard ${Math.abs(diffDays)}j` : `${diffDays}j`}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 lg:col-span-7">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 mb-2">Maintenances préventives réalisées</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-semibold uppercase text-slate-500">
                        <th className="py-1.5 px-2">Équipement</th>
                        <th className="py-1.5 px-2">Date</th>
                        <th className="py-1.5 px-2">Kit utilisé</th>
                        <th className="py-1.5 px-2">Responsable</th>
                        <th className="py-1.5 px-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {appState.preventifRealise.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-2 font-semibold text-slate-900">{p.equipSn}</td>
                          <td className="py-2 px-2 text-slate-600 whitespace-nowrap">{p.dateRealisation}</td>
                          <td className="py-2 px-2">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-lime-100 text-lime-900">{p.kit}</span>
                          </td>
                          <td className="py-2 px-2 text-slate-700">{p.technicien}</td>
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  entityType: 'preventif',
                                  id: p.id,
                                  label: `la maintenance préventive du ${p.dateRealisation} (${p.equipSn})`,
                                })
                              }
                              className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 6: ORDRES DE TRAVAIL (OT) */}
        {activeView === 'ot' && (
          <section className="flex flex-col gap-3">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
              {(
                [
                  { id: 'open', label: 'OT Ouverts', val: openOts.length, cls: 'text-slate-900' },
                  { id: 'retard', label: 'OT en retard', val: retardOts.length, cls: 'text-amber-600' },
                  { id: 'urgent', label: 'OT Urgents ouverts', val: urgentOts.length, cls: 'text-rose-600' },
                  { id: 'all', label: 'Tous les OT', val: appState.ordresTravail.length, cls: 'text-slate-700' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setOtFilter(c.id)}
                  className={`bg-white rounded-xl shadow-sm text-left px-3.5 py-2.5 ${
                    otFilter === c.id ? 'border-2 border-[#9EC947]' : 'border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-500">{c.label}</div>
                  <div className={`text-2xl font-extrabold ${c.cls}`}>{c.val}</div>
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setOtEcheance(addDaysIso(nowDate, 3));
                  setIsNewOtOpen(true);
                }}
                className="col-span-2 lg:col-span-1 rounded-xl bg-[#9EC947] hover:brightness-95 text-slate-900 px-4 py-2.5 flex items-center justify-center gap-2 font-extrabold text-xs shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>+ Nouvel OT</span>
              </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Liste des Ordres de Travail</h2>
                <span className="text-[11px] font-bold text-lime-900 bg-lime-100 px-2.5 py-0.5 rounded-full">
                  Filtre : {otFilter === 'open' ? 'OT Ouverts' : otFilter === 'retard' ? 'OT en retard' : otFilter === 'urgent' ? 'OT Urgents ouverts' : 'Tous les OT'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-2 px-2.5">N° OT</th>
                      <th className="py-2 px-2.5">Équipement</th>
                      <th className="py-2 px-2.5">Titre</th>
                      <th className="py-2 px-2.5">Priorité</th>
                      <th className="py-2 px-2.5">Échéance</th>
                      <th className="py-2 px-2.5">Technicien</th>
                      <th className="py-2 px-2.5">Statut</th>
                      <th className="py-2 px-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredOts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-slate-400">Aucun OT dans cette vue.</td>
                      </tr>
                    ) : (
                      filteredOts.map((o) => {
                        const isLate = o.statut === 'Ouvert' && o.echeance < todayIso;
                        const pCls =
                          o.priorite === 'Urgente'
                            ? 'bg-rose-100 text-rose-700'
                            : o.priorite === 'Haute'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700';
                        const sCls = o.statut === 'Ouvert' ? 'bg-lime-100 text-lime-900' : 'bg-emerald-100 text-emerald-800';
                        return (
                          <tr key={o.id} className="hover:bg-slate-50/70">
                            <td className="py-2 px-2.5 font-mono font-semibold text-slate-600">{o.id}</td>
                            <td className="py-2 px-2.5 font-semibold text-slate-900">{o.equipSn}</td>
                            <td className="py-2 px-2.5 font-medium text-slate-800">{o.titre}</td>
                            <td className="py-2 px-2.5">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${pCls}`}>{o.priorite}</span>
                            </td>
                            <td className={`py-2 px-2.5 whitespace-nowrap ${isLate ? 'text-rose-600 font-bold' : 'text-slate-600'}`}>
                              {o.echeance}{' '}
                              {isLate && <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">Retard</span>}
                            </td>
                            <td className="py-2 px-2.5 text-slate-700">{o.technicien}</td>
                            <td className="py-2 px-2.5">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${sCls}`}>{o.statut}</span>
                            </td>
                            <td className="py-2 px-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {o.statut === 'Ouvert' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateState((prev) => ({
                                        ...prev,
                                        ordresTravail: prev.ordresTravail.map((x) => (x.id === o.id ? { ...x, statut: 'Terminé' } : x)),
                                      }));
                                      showToast(`OT ${o.id} marqué Terminé.`);
                                    }}
                                    className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                                  >
                                    Terminer
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ entityType: 'ot', id: o.id, label: `l'ordre de travail ${o.id}` })}
                                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                  title="Supprimer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 7: ASSISTANT DE PANNE (ML) — LARGE WORKSPACE */}
        {activeView === 'assistant' && (
          <section className="grid grid-cols-1 lg:grid-cols-[1.55fr_1.6fr] gap-3">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col min-h-[820px]">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#9EC947] text-slate-900 flex items-center justify-center shrink-0">
                    <Bot className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-bold text-slate-900">Moteur de la Machine</h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-lime-900 border border-[#9EC947]">
                      Guide de maintenance
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      { id: Date.now(), isUser: false, text: 'Assistant ELISA 600 prêt. Décrivez une alarme ou cliquez sur un composant dans la galerie à droite.' },
                    ])
                  }
                  className="p-1.5 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-500"
                  title="Réinitialiser conversation"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-1.5">
                {[
                  { label: 'Alarme O2 / Cellule oxygène', cls: 'bg-white border-slate-200 hover:border-[#9EC947] text-slate-700' },
                  { label: 'Erreur capteur de débit', cls: 'bg-white border-slate-200 hover:border-[#9EC947] text-slate-700' },
                  { label: 'Alarme capteur de pression', cls: 'bg-white border-slate-200 hover:border-[#9EC947] text-slate-700' },
                  { label: 'Fuite valve expiratoire', cls: 'bg-white border-slate-200 hover:border-[#9EC947] text-slate-700' },
                  { label: 'Batterie faible', cls: 'bg-white border-slate-200 hover:border-[#9EC947] text-slate-700' },
                  { label: 'Kit maintenance préventive', cls: 'bg-lime-100 border-[#9EC947] text-lime-900 font-bold' },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => sendChatPrompt(chip.label)}
                    className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${chip.cls}`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/40">
                {messages.map((m) =>
                  m.isUser ? (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-md rounded-xl rounded-br-sm bg-[#9EC947] text-slate-900 px-3.5 py-2 text-xs font-bold">
                        {m.text}
                      </div>
                    </div>
                  ) : (
                    <div key={m.id} className="flex justify-start">
                      <div className="w-full rounded-xl rounded-bl-sm bg-white border border-slate-200 p-3.5 text-xs space-y-2.5">
                        {m.text ? (
                          <p className="text-slate-600">{m.text}</p>
                        ) : (
                          m.item && (
                            <>
                              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                                <span className="font-bold text-slate-900">{m.item.label}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-lime-900">
                                  Confiance ML : {m.conf}%
                                </span>
                              </div>
                              <p className="text-slate-700">
                                <strong>Cause probable :</strong> {m.item.cause}
                              </p>
                              <ol className="space-y-1 text-slate-700">
                                {m.item.steps.map((s, idx) => (
                                  <li key={s} className="flex gap-2">
                                    <span className="w-4 h-4 rounded-full bg-lime-100 text-lime-900 font-bold text-[10px] flex items-center justify-center shrink-0">
                                      {idx + 1}
                                    </span>
                                    <span>{s}</span>
                                  </li>
                                ))}
                              </ol>
                              <PartSvg kind={m.item.svgKind} />
                            </>
                          )
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  sendChatPrompt(chatInput);
                  setChatInput('');
                }}
                className="p-3 border-t border-slate-200 bg-white rounded-b-xl flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Décrivez un symptôme (ex: alarme FiO2, capteur pression, kit 1 an)..."
                  className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs outline-none focus:border-[#9EC947]"
                />
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold">
                  <span>Analyser</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col min-h-[820px]">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">Galerie Visuelle — Kits &amp; Pièces</h3>
                <div className="inline-flex rounded-md bg-slate-100 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setGalleryTab('kits')}
                    className={`px-2.5 py-1 rounded ${galleryTab === 'kits' ? 'bg-[#9EC947] text-slate-900 font-bold shadow-xs' : 'text-slate-600'}`}
                  >
                    Kits Préventifs
                  </button>
                  <button
                    type="button"
                    onClick={() => setGalleryTab('parts')}
                    className={`px-2.5 py-1 rounded ${galleryTab === 'parts' ? 'bg-[#9EC947] text-slate-900 font-bold shadow-xs' : 'text-slate-600'}`}
                  >
                     Pièces Détachées
                  </button>
                  <button
                    type="button"
                    onClick={() => setGalleryTab('guides')}
                    className={`px-2.5 py-1 rounded ${galleryTab === 'guides' ? 'bg-[#9EC947] text-slate-900 font-bold shadow-xs' : 'text-slate-600'}`}
                  >
                    Guides de réparation
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                {galleryTab === 'guides' ? (
                  <GuidesPanel />
                ) : galleryTab === 'kits' ? (
                  <>
                    {[
                      { title: 'Kit Maintenance 1 an', prompt: 'Kit maintenance préventive 1 an', desc: 'Filtre HEPA, filtre air, cellule O₂, membrane expiratoire, joints.', svgKind: 'kit1an' as const },
                      { title: 'Kit Maintenance 2 ans', prompt: 'Kit maintenance préventive 2 ans', desc: 'Kit 1 an + batterie Li-Ion 24V, capteur de débit, joints PEEP.', svgKind: 'kit2ans' as const },
                      { title: 'Kit Calibration Capteurs', prompt: 'Calibration capteur O2 débit pression', desc: 'Calibration complète O₂, zéro pression différentielle et débit.', svgKind: 'kitCalib' as const },
                    ].map((k) => (
                      <div
                        key={k.title}
                        onClick={() => sendChatPrompt(k.prompt)}
                        className="cursor-pointer rounded-lg border border-slate-200 hover:border-[#9EC947] p-2.5 bg-white transition-all"
                      >
                        <div className="font-bold text-slate-900 text-xs">{k.title}</div>
                        <p className="text-[11px] text-slate-500 mb-1.5">{k.desc}</p>
                        <PartSvg kind={k.svgKind} />
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    {[
                      { title: "Cellule d'oxygène (O₂)", prompt: 'Alarme O2 / Cellule oxygène', svgKind: 'o2' as const },
                      { title: 'Capteur de débit expiratoire', prompt: 'Erreur capteur de débit', svgKind: 'debit' as const },
                      { title: 'Capteur de pression différentielle', prompt: 'Alarme capteur de pression', svgKind: 'pression' as const },
                      { title: 'Valve expiratoire & Membrane', prompt: 'Fuite valve expiratoire', svgKind: 'valve' as const },
                      { title: 'Batterie Li-Ion Interne', prompt: 'Batterie faible', svgKind: 'batterie' as const },
                    ].map((p) => (
                      <div
                        key={p.title}
                        onClick={() => sendChatPrompt(p.prompt)}
                        className="cursor-pointer rounded-lg border border-slate-200 hover:border-[#9EC947] p-2.5 bg-white transition-all"
                      >
                        <div className="font-bold text-slate-900 text-xs mb-1.5">{p.title}</div>
                        <PartSvg kind={p.svgKind} />
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
{/* UNIVERSAL DELETE MODAL */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setPendingDelete(null); }}
        >
          <div className="bg-white rounded-xl max-w-md w-full p-5 text-center shadow-2xl border border-slate-200">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Confirmer la suppression</h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
              Êtes-vous sûr de vouloir supprimer <strong className="text-slate-900">{pendingDelete.label}</strong> ? Cette action est irréversible.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
              >
                Oui, supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RESOLVE PANNE MODAL */}
      {resolveTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setResolveTarget(null); }}
        >
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900">Clôturer la panne</h3>
              <button type="button" onClick={() => setResolveTarget(null)} className="p-1 rounded text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 mb-3 border border-slate-200">
              <strong>{resolveTarget.id}</strong> — {resolveTarget.equipSn} • <strong>{resolveTarget.cause}</strong>
              <br />
              {resolveTarget.desc}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!resolveAction.trim()) return;
                updateState((prev) => {
                  const remaining = prev.pannesActives.filter((x) => x.id !== resolveTarget.id);
                  const hasOtherOnEquip = remaining.some((x) => x.equipSn === resolveTarget.equipSn);
                  return {
                    ...prev,
                    pannesActives: remaining,
                    pannesHistorique: [
                      {
                        id: resolveTarget.id,
                        equipSn: resolveTarget.equipSn,
                        datePanne: resolveTarget.date,
                        dateRealisation: resolveDate || todayIso,
                        cause: resolveTarget.cause,
                        action: resolveAction.trim(),
                        statut: 'Clôturée',
                      },
                      ...prev.pannesHistorique,
                    ],
                    equipements: hasOtherOnEquip
                      ? prev.equipements
                      : prev.equipements.map((eq) =>
                          eq.sn === resolveTarget.equipSn ? { ...eq, etat: 'Opérationnel' } : eq
                        ),
                  };
                });
                const closedId = resolveTarget.id;
                setResolveTarget(null);
                showToast(`Panne ${closedId} clôturée et déplacée vers l'Historique.`);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date de résolution *</label>
                <input
                  type="date"
                  required
                  value={resolveDate}
                  onChange={(e) => setResolveDate(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-[#9EC947]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Action corrective &amp; pièces remplacées *</label>
                <textarea
                  rows={2}
                  required
                  value={resolveAction}
                  onChange={(e) => setResolveAction(e.target.value)}
                  placeholder="Ex: Remplacement cellule O₂ + calibration 21%/100% validée."
                  className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-[#9EC947]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setResolveTarget(null)} className="px-3.5 py-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Annuler
                </button>
                <button type="submit" className="px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
                  Valider &amp; Archiver
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* NEW OT MODAL */}
      {isNewOtOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setIsNewOtOpen(false); }}
        >
          <div className="bg-white rounded-xl max-w-md w-full p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900">Créer un Nouvel Ordre de Travail</h3>
              <button type="button" onClick={() => setIsNewOtOpen(false)} className="p-1 rounded text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const sn = otEquip || appState.equipements[0]?.sn || '';
                if (!sn || !otTitre.trim() || !otTech.trim()) return;
                const newId = nextId('OT', appState.ordresTravail.map((x) => x.id), 300);
                updateState((prev) => ({
                  ...prev,
                  ordresTravail: [
                    {
                      id: newId,
                      equipSn: sn,
                      titre: otTitre.trim(),
                      priorite: otPriorite,
                      echeance: otEcheance || todayIso,
                      technicien: otTech.trim(),
                      statut: 'Ouvert',
                    },
                    ...prev.ordresTravail,
                  ],
                }));
                setOtTitre('');
                setOtTech('');
                setIsNewOtOpen(false);
                showToast(`Ordre de travail ${newId} créé.`);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Équipement elisa 600 *</label>
                <select value={otEquip} onChange={(e) => setOtEquip(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none">
                  {appState.equipements.map((eq) => (
                    <option key={eq.sn} value={eq.sn}>{eq.nom} ({eq.sn})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Titre de l&apos;intervention *</label>
                <input type="text" required value={otTitre} onChange={(e) => setOtTitre(e.target.value)} placeholder="Ex: Remplacement cellule O₂" className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priorité *</label>
                  <select value={otPriorite} onChange={(e) => setOtPriorite(e.target.value as Gravite)} className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none">
                    <option value="Normale">Normale</option>
                    <option value="Haute">Haute</option>
                    <option value="Urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Échéance *</label>
                  <input type="date" required value={otEcheance} onChange={(e) => setOtEcheance(e.target.value)} className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Technicien *</label>
                <input type="text" required value={otTech} onChange={(e) => setOtTech(e.target.value)} placeholder="Ex: M. Ben Ali" className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs outline-none" />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setIsNewOtOpen(false)} className="px-3.5 py-1.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Annuler
                </button>
                <button type="submit" className="px-3.5 py-1.5 rounded-md bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold">
                  Créer l&apos;OT
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TOASTS */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => {
          const cls =
            t.type === 'info'
              ? 'bg-slate-800 text-white'
              : t.type === 'warning'
                ? 'bg-amber-600 text-white'
                : t.type === 'danger'
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#9EC947] text-slate-900';
          return (
            <div key={t.id} className={`pointer-events-auto ${cls} px-4 py-2 rounded-lg shadow-lg text-xs font-bold`}>
              {t.msg}
            </div>
          );
        })}
      </div>
    </div>
  );
}