'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  BookOpen,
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
  Search,
  ZoomIn,
  Info,
  ShieldAlert,
  ArrowRight,
  Layers,
  Image as ImageIcon,
  FileWarning,
  Sparkles,
  Video,
  Maximize2,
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

/**
 * Pour afficher vos vraies photos dans le chatbot (depuis /public/guides/...),
 * ajoutez simplement la correspondance code -> chemin public ci-dessous.
 * Si le fichier n'est pas présent ou échoue au chargement, le schéma SVG
 * illustré s'affiche automatiquement sans erreur.
 *
 * Exemple :
 *   '501': '/guides/capteur-debit-501.jpg',
 *   '401': '/guides/batterie-401.jpg',
 */
const GUIDE_PHOTO_URLS: Record<string, string> = {};

/**
 * Vidéo tutoriel du « Kit Maintenance 1 an » (onglet Kit Préventif & chatbot).
 * Formats pris en charge automatiquement :
 *   - Fichier local MP4 / WebM / OGG dans /public/videos/ (ex: '/videos/VID-20261218-WA0010.mp4')
 *   - Lien YouTube (watch?v=..., youtu.be/..., shorts/..., embed/...)
 *   - Lien de partage Google Drive (partagé en « Tous les utilisateurs disposant du lien »)
 */
const KIT_1AN_VIDEO_URL = '/videos/VID-20261218-WA0010.mp4';
const KIT_1AN_VIDEO_TITLE = 'Tutoriel — Kit Maintenance 1 an (ELISA 600)';

type ParsedVideo =
  | { mode: 'native'; src: string }
  | { mode: 'iframe'; src: string; provider: 'YouTube' | 'Google Drive' }
  | { mode: 'empty' };

function parseVideoSource(rawUrl: string): ParsedVideo {
  const url = rawUrl.trim();
  if (!url) return { mode: 'empty' };

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  if (ytMatch) {
    return {
      mode: 'iframe',
      src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`,
      provider: 'YouTube',
    };
  }

  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/);
  if (driveMatch) {
    return {
      mode: 'iframe',
      src: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
      provider: 'Google Drive',
    };
  }

  return { mode: 'native', src: url };
}

type ViewId =
  | 'accueil'
  | 'dashboard'
  | 'registre'
  | 'equipements'
  | 'historique'
  | 'preventif'
  | 'ot'
  | 'guide';

type Gravite = 'Normale' | 'Haute' | 'Urgente';
type EtatEquip = 'Opérationnel' | 'En maintenance' | 'En panne';

type VisualKind =
  | 'o2'
  | 'debit'
  | 'pression'
  | 'valve'
  | 'batterie'
  | 'co2'
  | 'temp'
  | 'gaz'
  | 'carte'
  | 'kit1an';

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

interface ErrorCodeGuide {
  code: string;
  ranges: Array<[number, number]>;
  series: '100' | '200' | '300' | '400' | '500' | '600' | '800' | '1000';
  category: string;
  panne: string;
  symptome: string;
  steps: string[];
  severity: 'critical' | 'warning' | 'info';
  missingInSource: boolean;
  repeatedInFile: boolean;
  photoKind: VisualKind;
  photoLabel: string;
  registreCause: string;
}

interface PartGuideItem {
  id: string;
  label: string;
  svgKind: VisualKind;
  corpus: string;
  cause: string;
  steps: string[];
  relatedCodes: string[];
  videoUrl?: string;
  videoTitle?: string;
}

interface ChatMessage {
  id: number;
  isUser: boolean;
  text?: string;
  errorGuide?: ErrorCodeGuide;
  queriedCode?: string;
  matchType?: 'exact' | 'range' | 'search';
  partItem?: PartGuideItem;
  conf?: number;
  relatedCodes?: ErrorCodeGuide[];
}

interface LightboxItem {
  kind: VisualKind;
  title: string;
  subtitle?: string;
  photoUrl?: string;
  videoUrl?: string;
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
      { id: 'PR-3', equipSn: 'SN-E600-03', dateRealisation: addDaysIso(refDate, -155), kit: 'Kit 1 an', technicien: 'A. Mansouri', notes: 'Tests O₂ & débit conformes' },
      { id: 'PR-4', equipSn: 'SN-E600-04', dateRealisation: addDaysIso(refDate, -45), kit: 'Kit 1 an', technicien: 'S. Trabelsi', notes: 'Filtres & contrôle général OK' },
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

// Base complète des 53 entrées uniques de codes d'erreur (source : panne elisa 600-1.xlsx)
const ERROR_CODE_GUIDES: ErrorCodeGuide[] = [
  {"code":"105","ranges":[[105,105]],"series":"100","category":"Circuit respiratoire, Fuites & Valves","panne":"Fuite élevée","symptome":"Fuite > limite d'alarme supérieure","steps":["Vérifier l'état du patient et le profil respiratoire","Vérifier le circuit respiratoire, le connecteur du tube et l'humidificateur pour détecter d'éventuelles fuites","Vérifier la position correcte du masque","Vérifier l'assemblage correct du circuit respiratoire","Adapter éventuellement les limites d'alarme"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"},
  {"code":"106","ranges":[[106,106]],"series":"100","category":"Circuit respiratoire, Fuites & Valves","panne":"Fuite élevée","symptome":"Fuite élevée, ne peut plus être compensée","steps":["Vérifier l'état du patient et le profil respiratoire","Vérifier le circuit respiratoire, le connecteur du tube et l'humidificateur pour détecter d'éventuelles fuites","Vérifier la position correcte du masque","Vérifier l'assemblage correct du circuit respiratoire","Dans les cas extrêmes, remplacer l'appareil et poursuivre immédiatement la ventilation avec un autre ventilateur"],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"},
  {"code":"107","ranges":[[107,107]],"series":"100","category":"Circuit respiratoire, Fuites & Valves","panne":"Fréquence élevée","symptome":"Fréquence respiratoire > limite d'alarme supérieure Temporisation : 2 inspirations ou 5 secondes max.","steps":["Vérifier l'état du patient et le profil respiratoire","Exclure un autodéclenchement","Éliminer la condensation dans le circuit respiratoire","Adapter éventuellement les limites d'alarme ou les réglages de la ventilation","Revoir éventuellement le protocole de sédation"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"},
  {"code":"108","ranges":[[108,108]],"series":"100","category":"Circuit respiratoire, Fuites & Valves","panne":"Fréquence basse","symptome":"Fréquence respiratoire < limite d'alarme inférieure Temporisation : 2 inspirations ou 5 secondes max.","steps":["Vérifier l'état du patient et le profil respiratoire","Adapter éventuellement les limites d'alarme ou les réglages de la ventilation","Revoir éventuellement le protocole de sédation"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"},
  {"code":"118","ranges":[[118,118]],"series":"100","category":"Pression / Capteurs de mesure","panne":"PEP élevé","symptome":"PEP > limite d'alarme supérieure","steps":["Vérifier l'état du patient.","Vérifier que le circuit expiratoire n'est pas plié ou bloqué.","Vérifier le capteur expiratoire (défaut, humidité, contamination)."],"severity":"info","missingInSource":false,"repeatedInFile":true,"photoKind":"pression","photoLabel":"Mesure de pression, débit ou tension — elisa 600","registreCause":"Capteur de pression"},
  {"code":"119","ranges":[[119,119]],"series":"100","category":"Pression / Capteurs de mesure","panne":"PEP bas (libellé non renseigné dans le fichier source)","symptome":"PEP < limite d'alarme inférieure (noté « PEP < limite d'alarme supérieure » dans le fichier Excel source)","steps":[],"severity":"info","missingInSource":true,"repeatedInFile":true,"photoKind":"pression","photoLabel":"Mesure de pression, débit ou tension — elisa 600","registreCause":"Capteur de pression"},
  {"code":"120","ranges":[[120,120]],"series":"100","category":"Capteur & FiO₂ (O₂)","panne":"O₂ trop élevé","symptome":"O₂ > limite d'alarme supérieure Temporisation : 15 secondes max.","steps":["Étalonner le capteur d'oxygène","Vérifier le concentrateur d'O₂ si nécessaire","Vérifier le réglage de l'apport en O₂ au niveau du concentrateur d'O₂ si nécessaire"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"o2","photoLabel":"Capteur / Cellule d'oxygène (O₂) — elisa 600","registreCause":"Cellule d'oxygène (O₂)"},
  {"code":"121","ranges":[[121,121]],"series":"100","category":"Capteur & FiO₂ (O₂)","panne":"O₂ bas","symptome":"O₂ < limite d'alarme inférieure Temporisation : 15 secondes max.","steps":["Étalonner le capteur d'oxygène","Vérifier le concentrateur d'O₂ si nécessaire","Vérifier le réglage de l'apport en O₂ au niveau du concentrateur d'O₂ si nécessaire"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"o2","photoLabel":"Capteur / Cellule d'oxygène (O₂) — elisa 600","registreCause":"Cellule d'oxygène (O₂)"},
  {"code":"122","ranges":[[122,122]],"series":"100","category":"Capnographie / Capteur CO₂","panne":"etCO₂ élevé","symptome":"etCO₂ > limite d'alarme supérieure","steps":["Vérifier l'état du patient et le profil respiratoire","Vérifier le volume minute respiratoire, le volume courant et la fréquence respiratoire","S'interroger quant à un volume de l'espace mort supplémentaire en raison des accessoires","Exclure toute contamination de la cuvette de CO₂","Effectuer éventuellement une mise à zéro du CO₂","Adapter éventuellement les réglages de la ventilation ou les limites d'alarme"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"co2","photoLabel":"Capteur CO₂, adaptateur & cuvette — elisa 600","registreCause":"Capteur CO₂ / Autre"},
  {"code":"123","ranges":[[123,123]],"series":"100","category":"Capnographie / Capteur CO₂","panne":"etCO₂ bas","symptome":"etCO₂ < limite d'alarme inférieure","steps":["Vérifier l'état du patient et le profil respiratoire","Vérifier le volume minute respiratoire, le volume courant et la fréquence respiratoire","S'interroger quant à un volume de l'espace mort supplémentaire en raison des accessoires","Exclure toute contamination de la cuvette de CO₂","Effectuer éventuellement une mise à zéro du CO₂","Adapter éventuellement les réglages de la ventilation ou les limites d'alarme"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"co2","photoLabel":"Capteur CO₂, adaptateur & cuvette — elisa 600","registreCause":"Capteur CO₂ / Autre"},
  {"code":"124","ranges":[[124,124]],"series":"100","category":"Capnographie / Capteur CO₂","panne":"itCO₂ élevé","symptome":"itCO₂ > limite d'alarme","steps":["Exclure toute réinspiration de CO₂","Vérifier l'alimentation en gaz centrale ou le compresseur","Evaluer le potentiel de risque et contacter éventuellement le S.A.V. agréé ou régler les limites d'alarme"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"co2","photoLabel":"Capteur CO₂, adaptateur & cuvette — elisa 600","registreCause":"Capteur CO₂ / Autre"},
  {"code":"134","ranges":[[134,134]],"series":"100","category":"Circuit respiratoire, Fuites & Valves","panne":"Déconnexion","symptome":"Fuite élevée ou tube déconnecté Temporisation : 15 secondes max.","steps":["Vérifier l'assemblage correct du circuit respiratoire"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"},
  {"code":"135","ranges":[[135,135]],"series":"100","category":"Circuit respiratoire, Fuites & Valves","panne":"Tube bloqué","symptome":"Impossible d'appliquer le volume adéquat Temporisation : 2 inspirations max.","steps":["Vérifier l'état du patient et le profil respiratoire","Exclure toute occlusion dans le tube et le circuit respiratoire","Vérifier éventuellement le masque","Effectuer éventuellement une toilette bronchique","Exclure toute désynchronisation patient-ventilateur","Revoir éventuellement le protocole de sédation","Adapter éventuellement les limites d'alarme ou les réglages de la ventilation"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"},
  {"code":"136","ranges":[[136,136]],"series":"100","category":"Capteur & FiO₂ (O₂)","panne":"Limites d'alarme O₂","symptome":"Limite d'alarme réglée supérieure à 5% ou système d'alarme désactivé","steps":["Adapter les réglages d'alarme","Opter éventuellement pour une méthode de mesure FiO₂ alternative"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"o2","photoLabel":"Capteur / Cellule d'oxygène (O₂) — elisa 600","registreCause":"Cellule d'oxygène (O₂)"},
  {"code":"137","ranges":[[137,137]],"series":"100","category":"Capteur de débit expiratoire","panne":"Capteur expiratoire","symptome":"Mesure expiratoire impossible à cause du capteur de débit expiratoire manquant ou d'une erreur de mesure","steps":["Mesure du volume impossible","Aucune détection du déclenchement possible","Aucune compensation de fuite possible","Aucune compensation du tube possible","Vérifier le capteur de débit expiratoire","Remplacer le capteur de débit expiratoire si nécessaire"],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"debit","photoLabel":"Capteur de débit expiratoire à fil chaud — elisa 600","registreCause":"Capteur de débit"},
  {"code":"201 à 269","ranges":[[201,269]],"series":"200","category":"Pression / Capteurs de mesure","panne":"Erreur lors de la mesure de la pression, du débit ou de la tension /ou défaut capteur","symptome":"Défaut de capteur","steps":["Ne pas utiliser l'unité de ventilation, l'arrêter, informer le S.A.V.","Un fonctionnement sûr ne peut être garanti","Déconnecter le patient de l'appareil et poursuivre immédiatement la thérapie de ventilation avec un autre ventilateur","Mettre immédiatement le ventilateur hors service","Contacter le S.A.V."],"severity":"critical","missingInSource":false,"repeatedInFile":false,"photoKind":"pression","photoLabel":"Mesure de pression, débit ou tension — elisa 600","registreCause":"Capteur de pression"},
  {"code":"301 à 303","ranges":[[301,303]],"series":"300","category":"Unité de commande / Carte mère / Mémoire","panne":"Unité de commande","symptome":"Unité de commande","steps":["Ne pas utiliser l'unité de ventilation, l'arrêter, informer le S.A.V.","L'unité de commande redémarre automatiquement","Si une alarme survient de nouveau, contacter le S.A.V."],"severity":"critical","missingInSource":false,"repeatedInFile":false,"photoKind":"carte","photoLabel":"Unité de commande, carte mère & mémoire — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"306","ranges":[[306,306]],"series":"300","category":"Température & Refroidissement","panne":"Capteur de température","symptome":"Unité de commande Défaut capteur de température","steps":["Capteur de température pour la régulation du dispositif de ventilation dans l'unité de commande éventuellement défectueux","Le dispositif de ventilation dans l'unité de commande fonctionne sur la puissance maximale","Aucun effet sur la fonction de ventilation","Contacter le S.A.V."],"severity":"info","missingInSource":false,"repeatedInFile":true,"photoKind":"temp","photoLabel":"Capteur de température & ventilation interne — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"307","ranges":[[307,307]],"series":"300","category":"Température & Refroidissement","panne":"Capteur de température","symptome":"Unité de commande Température hors de la plage de fonctionnement","steps":["Vérifier la température ambiante","Veiller à un espace sans obstruction autour de l'unité de commande pour la dissipation thermique","Affichage réduit possible en raison d'une capacité de calcul altérée de l'unité de commande","Si la température continue d'augmenter, un arrêt forcé de l'unité de commande peut se produire","Contacter le S.A.V."],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"temp","photoLabel":"Capteur de température & ventilation interne — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"308","ranges":[[308,308]],"series":"300","category":"Unité de commande / Carte mère / Mémoire","panne":"Panne de dispositif de ventilation","symptome":"Cause / symptôme non renseigné dans le fichier Excel source.","steps":[],"severity":"info","missingInSource":true,"repeatedInFile":false,"photoKind":"carte","photoLabel":"Unité de commande, carte mère & mémoire — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"312 à 317","ranges":[[312,317]],"series":"300","category":"Unité de commande / Carte mère / Mémoire","panne":"Coupure de courant","symptome":"Unité de commande Erreur rétroéclairage / alimentation en courant","steps":["Remplacer l'unité de commande","Contacter le S.A.V"],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"carte","photoLabel":"Unité de commande, carte mère & mémoire — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"401","ranges":[[401,401]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Erreur de communication entre l'unité de ventilation et l'alimentation secteur","steps":["Un fonctionnement sûr ne peut être garanti","Déconnecter le patient de l'appareil et poursuivre immédiatement la thérapie de ventilation avec un autre ventilateur","Mettre immédiatement le ventilateur hors service","Contacter le S.A.V."],"severity":"critical","missingInSource":false,"repeatedInFile":true,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"402","ranges":[[402,402]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Panne de secteur","symptome":"Défaut alimentation secteur","steps":["Rétablir l'alimentation secteur","Vérifier le câble secteur","Vérifier l'alimentation secteur","Contacter éventuellement le S.A.V."],"severity":"info","missingInSource":false,"repeatedInFile":true,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"403","ranges":[[403,403]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Aucune batterie","symptome":"Aucune batterie disponible","steps":["Un fonctionnement sûr ne peut être garanti","Introduire la batterie immédiatement ou mettre le ventilateur hors service"],"severity":"critical","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"404 à 405","ranges":[[404,405]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Batterie défectueuse dans le compartiment inférieur / supérieur","steps":["Remplacer la batterie dans le compartiment inférieur / supérieur","Contacter éventuellement le S.A.V."],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"406","ranges":[[406,406]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Surcharge batterie","symptome":"Surcharge batterie","steps":["La ventilation est assurée","Des fonctions supplémentaires sont éventuellement désactivées","Contacter le S.A.V."],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"408 et 409","ranges":[[408,408],[409,409]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Batterie faible dans le compartiment inférieur / supérieur","steps":["Capacité restante de la batterie inférieure à 10 minutes","Rétablir l'alimentation secteur ou installer une batterie supplémentaire dans le compartiment de batterie supérieur / inférieur"],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"411","ranges":[[411,411]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Défaut interne","symptome":"Erreur de communication entre l'unité de ventilation et l'alimentation secteur, l'appareil ne peut pas être arrêté","steps":["Pour arrêter l'appareil, débrancher la prise secteur et retirer les batteries","Contacter le S.A.V."],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"412 à 413","ranges":[[412,413]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Température de la batterie inférieure / supérieure hors de la plage de fonctionnement pendant le cycle de charge","steps":["La charge reprend quand la température se situe à nouveau dans la plage de fonctionnement","Vérifier la température ambiante","Exclure toute présence de sources de chaleur externes causant une hausse de la température","Après un transport en environnement froid, laisser l'appareil se réchauffer avant emploi"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"414 à 415","ranges":[[414,415]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Électronique de chargement batterie inférieure / supérieure défectueuse, charge impossible","steps":["Contacter le S.A.V."],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"416 à 417","ranges":[[416,417]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Surchauffe de la batterie dans le compartiment inférieur / supérieur","steps":["Remplacer la batterie","Faire vérifier la batterie retirée par le S.A.V."],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"418","ranges":[[418,418]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Impossible de commuter sur l'alimentation secteur (défectueux)","steps":["Un fonctionnement sûr ne peut être garanti","Mettre immédiatement le ventilateur hors service","Contacter le S.A.V."],"severity":"critical","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"419 et 420","ranges":[[419,419],[420,420]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Erreur circuit de charge - impossible de charger la batterie inférieure / supérieure","steps":["Retirer la batterie et l'introduire dans le compartiment de batterie inférieur / supérieur","Contacter le S.A.V."],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"421","ranges":[[421,421]],"series":"400","category":"Alimentation secteur & Batteries","panne":"Batterie","symptome":"Impossible de commuter sur alimentation batterie (défectueux)","steps":["Un fonctionnement sûr pendant une panne de courant ne peut être garanti","Mettre immédiatement le ventilateur hors service","Contacter le S.A.V."],"severity":"critical","missingInSource":false,"repeatedInFile":false,"photoKind":"batterie","photoLabel":"Compartiments batteries & alimentation secteur — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"501","ranges":[[501,501]],"series":"500","category":"Capteur de débit expiratoire","panne":"Capteur de débit expiratoire","symptome":"Erreur chauffage capteur de débit expiratoire","steps":["La ventilation est assurée","Les valeurs de mesure expiratoire sont éventuellement incorrectes","Par mesure de précaution, l'appareil devrait être mis hors service","Contacter le S.A.V."],"severity":"warning","missingInSource":false,"repeatedInFile":true,"photoKind":"debit","photoLabel":"Capteur de débit expiratoire à fil chaud — elisa 600","registreCause":"Capteur de débit"},
  {"code":"502","ranges":[[502,502]],"series":"500","category":"Température & Refroidissement","panne":"Température de l'appareil","symptome":"La température à l'intérieur de l'unité de ventilation diverge de la plage de fonctionnement","steps":["Contrôler la température ambiante","Exclure toute présence de sources de chaleur externes causant une hausse de la température","Après un transport en environnement froid, laisser l'appareil se réchauffer avant emploi","Les valeurs de mesure expiratoire sont éventuellement incorrectes","Par mesure de précaution, l'appareil devrait être mis hors service","Contacter éventuellement le S.A.V."],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"temp","photoLabel":"Capteur de température & ventilation interne — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"503","ranges":[[503,503]],"series":"500","category":"Température & Refroidissement","panne":"Température de l'appareil","symptome":"La température à l'intérieur de l'unité de ventilation diverge de la plage de fonctionnement","steps":["Contrôler la température ambiante","Exclure toute présence de sources de chaleur externes causant une hausse de la température","Si raccordé à un compresseur d'air ou un concentrateur d'oxygène, vérifier la température des gaz respirés fournis","Après un transport en environnement froid, laisser l'appareil se réchauffer avant emploi","Si l'état d'alarme persiste, l'appareil devrait être mis hors service par mesure de précaution","Contacter éventuellement le S.A.V."],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"temp","photoLabel":"Capteur de température & ventilation interne — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"504","ranges":[[504,504]],"series":"500","category":"Unité de commande / Carte mère / Mémoire","panne":"Erreur interrupteur MARCHE","symptome":"Interrupteur MARCHE bloqué ou actionné trop longtemps","steps":["La ventilation est assurée","Ne pas actionner l'interrupteur MARCHE plus de 10 secondes","Contacter le S.A.V. si l'état persiste"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"carte","photoLabel":"Unité de commande, carte mère & mémoire — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"507","ranges":[[507,507]],"series":"500","category":"Capteur & FiO₂ (O₂)","panne":"Capteur d'oxygène","symptome":"Erreur mesure O₂","steps":["Faire étalonner le capteur O₂ paramagnétique","Contacter le S.A.V. si l'état persiste"],"severity":"info","missingInSource":false,"repeatedInFile":true,"photoKind":"o2","photoLabel":"Capteur / Cellule d'oxygène (O₂) — elisa 600","registreCause":"Cellule d'oxygène (O₂)"},
  {"code":"509","ranges":[[509,509]],"series":"500","category":"Unité de commande / Carte mère / Mémoire","panne":"Erreur mémoire","symptome":"Erreur lors du chargement de la configuration par défaut","steps":["La ventilation est assurée","Vérifier tous les réglages de la ventilation et les limites d'alarme, les adapter si nécessaire","Si le problème survient de nouveau, contacter le S.A.V."],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"carte","photoLabel":"Unité de commande, carte mère & mémoire — elisa 600","registreCause":"Carte mémoire"},
  {"code":"511","ranges":[[511,511]],"series":"500","category":"Capnographie / Capteur CO₂","panne":"Capteur CO₂ défectueux","symptome":"Le capteur CO₂ signale une erreur et ne peut pas être activé.","steps":["Déconnecter le capteur CO₂ de l'interface série puis le reconnecter","Remplacer, le cas échéant, le capteur CO₂ défectueux","Utiliser la surveillance CO₂ externe si nécessaire","Contacter le S.A.V. si l'alarme persiste"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"co2","photoLabel":"Capteur CO₂, adaptateur & cuvette — elisa 600","registreCause":"Capteur CO₂ / Autre"},
  {"code":"512","ranges":[[512,512]],"series":"500","category":"Capnographie / Capteur CO₂","panne":"Capteur CO₂ défectueux","symptome":"L'adaptateur CO₂ signale une erreur et ne peut pas être activé.","steps":["Utiliser la surveillance CO₂ externe si nécessaire","Contacter le S.A.V. si l'alarme persiste"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"co2","photoLabel":"Capteur CO₂, adaptateur & cuvette — elisa 600","registreCause":"Capteur CO₂ / Autre"},
  {"code":"513","ranges":[[513,513]],"series":"500","category":"Capnographie / Capteur CO₂","panne":"Étalonnage CO₂","symptome":"Étalonnage du capteur CO₂ requis","steps":["Exclure toute contamination du capteur CO₂","Effectuer un étalonnage"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"co2","photoLabel":"Capteur CO₂, adaptateur & cuvette — elisa 600","registreCause":"Capteur CO₂ / Autre"},
  {"code":"514","ranges":[[514,514]],"series":"500","category":"Capnographie / Capteur CO₂","panne":"Capteur CO₂ défectueux","symptome":"Le capteur CO₂ signale une erreur et ne peut pas être activé","steps":["Déconnecter le capteur CO₂ de l'interface série puis le reconnecter","Remplacer, le cas échéant, le capteur CO₂ défectueux","Utiliser la surveillance CO₂ externe si nécessaire","Contacter le S.A.V. si l'alarme persiste"],"severity":"info","missingInSource":false,"repeatedInFile":false,"photoKind":"co2","photoLabel":"Capteur CO₂, adaptateur & cuvette — elisa 600","registreCause":"Capteur CO₂ / Autre"},
  {"code":"650","ranges":[[650,650]],"series":"600","category":"Capteur de débit expiratoire","panne":"Erreur mesure du débit","symptome":"Le capteur de débit expiratoire peut être contaminé ou défectueux","steps":["Retirer et nettoyer le capteur de débit expiratoire","Vérifier la cellule de mesure dans le capteur de débit expiratoire pour repérer d'éventuels endommagements","Remplacer le capteur de débit expiratoire si nécessaire","Contacter le S.A.V. si l'alarme persiste"],"severity":"warning","missingInSource":false,"repeatedInFile":false,"photoKind":"debit","photoLabel":"Capteur de débit expiratoire à fil chaud — elisa 600","registreCause":"Capteur de débit"},
  {"code":"654","ranges":[[654,654]],"series":"600","category":"Alimentation en gaz (O₂ / Air)","panne":"Alimentation O₂","symptome":"Pression d'entrée d'oxygène basse","steps":["Vérifier la prise murale de gaz","Ouvrir, le cas échéant, la soupape de surpression sur la bouteille d'oxygène","Remplacer la bouteille d'oxygène si nécessaire","Vérifier, le cas échéant, les tuyaux d'alimentation en gaz pour détecter d'éventuelles fuites","Contacter le S.A.V. si l'alarme persiste"],"severity":"info","missingInSource":false,"repeatedInFile":true,"photoKind":"gaz","photoLabel":"Alimentation murale / bouteille gaz O₂ & Air — elisa 600","registreCause":"Cellule d'oxygène (O₂)"},
  {"code":"655","ranges":[[655,655]],"series":"600","category":"Alimentation en gaz (O₂ / Air)","panne":"Alimentation O₂","symptome":"Pression d'entrée d'oxygène élevée","steps":["Un fonctionnement sûr ne peut être garanti","Déconnecter le patient de l'appareil et poursuivre immédiatement la thérapie de ventilation avec un autre ventilateur","Mettre immédiatement le ventilateur hors service","Contacter le S.A.V."],"severity":"critical","missingInSource":false,"repeatedInFile":false,"photoKind":"gaz","photoLabel":"Alimentation murale / bouteille gaz O₂ & Air — elisa 600","registreCause":"Cellule d'oxygène (O₂)"},
  {"code":"656","ranges":[[656,656]],"series":"600","category":"Alimentation en gaz (O₂ / Air)","panne":"Alimentation air","symptome":"Pression d'entrée d'air basse","steps":["Vérifier la prise murale de gaz","Ouvrir, le cas échéant, la soupape de surpression sur la bouteille d'air comprimé","Remplacer la bouteille d'air comprimé si nécessaire","Vérifier, le cas échéant, les tuyaux d'alimentation en gaz pour détecter d'éventuelles fuites","Contacter le S.A.V. si l'alarme persiste"],"severity":"info","missingInSource":false,"repeatedInFile":true,"photoKind":"gaz","photoLabel":"Alimentation murale / bouteille gaz O₂ & Air — elisa 600","registreCause":"Capteur de pression"},
  {"code":"657","ranges":[[657,657]],"series":"600","category":"Alimentation en gaz (O₂ / Air)","panne":"Alimentation air","symptome":"Pression d'entrée d'air élevée","steps":["Un fonctionnement sûr ne peut être garanti","Déconnecter le patient de l'appareil et poursuivre immédiatement la thérapie de ventilation avec un autre ventilateur","Mettre immédiatement le ventilateur hors service","Contacter le S.A.V."],"severity":"critical","missingInSource":false,"repeatedInFile":false,"photoKind":"gaz","photoLabel":"Alimentation murale / bouteille gaz O₂ & Air — elisa 600","registreCause":"Capteur de pression"},
  {"code":"817 à 826","ranges":[[817,826]],"series":"800","category":"Unité de commande / Carte mère / Mémoire","panne":"Défaut alimentation carte mère","symptome":"Cause / symptôme non renseigné dans le fichier Excel source.","steps":["Ne pas utiliser l'unité de ventilation, l'arrêter, informer le S.A.V."],"severity":"critical","missingInSource":true,"repeatedInFile":false,"photoKind":"carte","photoLabel":"Unité de commande, carte mère & mémoire — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"893","ranges":[[893,893]],"series":"800","category":"Unité de commande / Carte mère / Mémoire","panne":"Panne de dispositif de ventilation dans l'unité de ventilation","symptome":"Cause / symptôme non renseigné dans le fichier Excel source.","steps":["Ne pas utiliser l'unité de ventilation, l'arrêter, informer le S.A.V."],"severity":"critical","missingInSource":true,"repeatedInFile":false,"photoKind":"carte","photoLabel":"Unité de commande, carte mère & mémoire — elisa 600","registreCause":"Batterie / Alimentation"},
  {"code":"1042 et 1046","ranges":[[1042,1042],[1046,1046]],"series":"1000","category":"Circuit respiratoire, Fuites & Valves","panne":"Fuite dans le système pneumatique","symptome":"Cause / symptôme non renseigné dans le fichier Excel source.","steps":["Le test du système doit être répété","Vérifier le circuit respiratoire","Vérifier l'assemblage correct et l'ordre des valves expiratoires et inspiratoires","Vérifier le capteur de débit expiratoire","Vérifier éventuellement l'humidificateur"],"severity":"info","missingInSource":true,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"},
  {"code":"1051 et 1061","ranges":[[1051,1051],[1061,1061]],"series":"1000","category":"Circuit respiratoire, Fuites & Valves","panne":"Fuite dans le système pneumatique","symptome":"Cause / symptôme non renseigné dans le fichier Excel source.","steps":["Le test du système doit être répété","Vérifier le circuit respiratoire","Vérifier l'assemblage correct et l'ordre des valves expiratoires et inspiratoires","Vérifier le capteur de débit expiratoire","Vérifier éventuellement l'humidificateur"],"severity":"info","missingInSource":true,"repeatedInFile":false,"photoKind":"valve","photoLabel":"Circuit respiratoire, valve expiratoire & membrane — elisa 600","registreCause":"Valve expiratoire"}
];

const REPAIR_GUIDES_KB: PartGuideItem[] = [
  {
    id: 'o2',
    label: "Cellule d'oxygène (O₂)",
    svgKind: 'o2',
    corpus: 'alarme fio2 cellule oxygene o2 calibration oxygene derive mesure galvanique remplacement',
    cause: "Épuisement de la cellule galvanique O₂ interne ou pression d'alimentation O₂ instable.",
    steps: [
      "Vérifier la pression murale d'oxygène (3 à 6 bar).",
      'Lancer la calibration O₂ (Menu Calibration > Capteur O₂ à 21% et 100%).',
      'Remplacer la cellule usagée par une cellule neuve (LMT-O2-600).',
      'Attendre 15 min de stabilisation puis valider le test complet.',
    ],
    relatedCodes: ['120', '121', '136', '507', '654', '655'],
  },
  {
    id: 'debit',
    label: 'Capteur de débit expiratoire',
    svgKind: 'debit',
    corpus: 'erreur capteur debit expiratoire inspiratoire volume courant vt fil chaud condensation calibration',
    cause: 'Encrassement par condensation ou rupture du filament chaud du capteur de débit.',
    steps: [
      'Mettre le respirateur en veille et extraire le capteur du bloc expiratoire.',
      'Contrôler le filtre HME et inspecter le filament chaud.',
      'Nettoyer/sécher ou remplacer par un capteur neuf (LMT-FLOW-600).',
      'Exécuter la calibration du zéro débit.',
    ],
    relatedCodes: ['137', '501', '650'],
  },
  {
    id: 'pression',
    label: 'Capteur de pression différentielle',
    svgKind: 'pression',
    corpus: 'alarme defaut capteur pression differentielle inspiratoire pep pic pression derive tubulure',
    cause: 'Condensation dans la ligne de prise de pression ou dérive du transducteur.',
    steps: [
      'Contrôler les tubulures internes du capteur de pression.',
      "Effectuer une calibration du zéro pression à l'air ambiant.",
      'Remplacer le module capteur de pression (LMT-PRES-600) si dérive > ±2 mbar.',
      'Valider les seuils de sécurité haute pression.',
    ],
    relatedCodes: ['118', '119', '201 à 269'],
  },
  {
    id: 'valve',
    label: 'Valve expiratoire & Membrane',
    svgKind: 'valve',
    corpus: 'fuite valve expiratoire membrane interne silicone etancheite pep bloc expiratoire',
    cause: 'Micro-déchirure de la membrane silicone ou mauvais verrouillage de la cassette.',
    steps: [
      'Déverrouiller et retirer le bloc expiratoire.',
      'Inspecter la membrane silicone et les joints toriques.',
      "Remplacer la membrane (LMT-VALV-600) et réinsérer jusqu'au clic.",
      "Lancer le test d'étanchéité (fuite < 50 ml/min).",
    ],
    relatedCodes: ['105', '106', '134', '135', '1042 et 1046', '1051 et 1061'],
  },
  {
    id: 'batterie',
    label: 'Batterie interne / Alimentation',
    svgKind: 'batterie',
    corpus: 'defaut batterie faible interne alimentation secteur autonomie charge coupure pack li-ion',
    cause: 'Perte de capacité du pack batterie interne (> 24 mois) ou défaut secteur.',
    steps: [
      'Vérifier le câble secteur et le voyant de présence secteur.',
      "Consulter l'état de santé (SoH) dans Informations Système.",
      'Remplacer le pack Li-Ion 24V (LMT-BAT-600) si autonomie < 45 min.',
      'Réaliser un cycle complet charge/décharge.',
    ],
    relatedCodes: ['401', '402', '403', '404 à 405', '408 et 409', '418', '421'],
  },
  {
    id: 'co2',
    label: 'Capteur & Cuvette CO₂',
    svgKind: 'co2',
    corpus: 'co2 etco2 itco2 capnographie cuvette adaptateur etalonnage zero interface serie',
    cause: 'Contamination de la cuvette, déconnexion série ou besoin d’étalonnage CO₂.',
    steps: [
      "Déconnecter le capteur CO₂ de l'interface série puis le reconnecter.",
      'Contrôler la propreté de la cuvette et de l’adaptateur CO₂.',
      'Effectuer une mise à zéro / un étalonnage du capteur CO₂.',
      'Utiliser une surveillance CO₂ externe et contacter le S.A.V. si l’erreur persiste.',
    ],
    relatedCodes: ['122', '123', '124', '511', '512', '513', '514'],
  },
  {
    id: 'temp',
    label: 'Température & Refroidissement',
    svgKind: 'temp',
    corpus: 'temperature refroidissement surchauffe ambiante ventilateur interne unite commande',
    cause: 'Obstruction de la ventilation interne, température ambiante élevée ou sonde défectueuse.',
    steps: [
      'Vérifier la température ambiante et les sources de chaleur à proximité.',
      "Dégager les grilles d'aération autour de l'unité de commande et de ventilation.",
      'Après un transport à froid, laisser l’appareil se réchauffer avant emploi.',
      'Contacter le S.A.V. si l’alarme persiste.',
    ],
    relatedCodes: ['306', '307', '502', '503'],
  },
  {
    id: 'gaz',
    label: 'Alimentation Gaz (O₂ / Air)',
    svgKind: 'gaz',
    corpus: 'alimentation gaz o2 air comprime bouteille prise murale soupape surpression pression entree',
    cause: 'Pression d’entrée O₂ ou Air hors plage (prise murale, bouteille vide ou tuyau fuyard).',
    steps: [
      'Vérifier la prise murale de gaz O₂ et/ou Air comprimé.',
      'Contrôler la soupape et la pression de la bouteille (remplacer si vide).',
      'Inspecter les flexibles d’alimentation pour détecter toute fuite.',
      'En cas de surpression (655 / 657), mettre immédiatement hors service et contacter le S.A.V.',
    ],
    relatedCodes: ['654', '655', '656', '657'],
  },
  {
    id: 'carte',
    label: 'Unité de commande & Carte mère',
    svgKind: 'carte',
    corpus: 'unite commande carte mere memoire retroeclairage coupure courant interrupteur marche',
    cause: 'Défaut matériel interne, erreur mémoire de configuration ou alimentation carte mère.',
    steps: [
      'Vérifier si l’erreur nécessite un arrêt immédiat (codes 301–303, 817–826, 893).',
      'Contrôler le bouton MARCHE (code 504) et les réglages par défaut (code 509).',
      'Ne pas laisser sur patient en cas de défaut critique ; basculer vers un autre ventilateur.',
      'Contacter le S.A.V. agréé.',
    ],
    relatedCodes: ['301 à 303', '308', '312 à 317', '504', '509', '817 à 826', '893'],
  },
  {
    id: 'kit',
    label: 'Kit de Maintenance Préventive (1 an)',
    svgKind: 'kit1an',
    corpus: 'kit maintenance preventive 1 an entretien annuel filtre hepa filtre air cellule o2 membrane expiratoire joints video tutoriel',
    cause: "Protocole constructeur Löwenstein Medical pour l'entretien préventif annuel elisa 600.",
    steps: [
      'Kit 1 an : filtre HEPA, filtre air, cellule O₂, membrane expiratoire et joints.',
      'Effectuer la vérification de sécurité électrique (IEC 62353) et le contrôle fonctionnel.',
      "Enregistrer l'intervention dans l'onglet Plan préventif.",
    ],
    relatedCodes: ['507', '501', '1042 et 1046'],
    videoUrl: KIT_1AN_VIDEO_URL,
    videoTitle: KIT_1AN_VIDEO_TITLE,
  },
];

const STOPWORDS = new Set(['le', 'la', 'les', 'de', 'du', 'des', 'un', 'une', 'et', 'ou', 'en', 'au', 'sur', 'pour', 'par', 'avec', 'dans', 'code', 'erreur', 'panne', 'alarme']);

const normalizeText = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/₂/g, '2')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const tokenizeText = (s: string) =>
  normalizeText(s)
    .split(' ')
    .filter((x) => x.length > 1 && !STOPWORDS.has(x));

const PHOTO_KIND_ALIASES: Partial<Record<VisualKind, string>> = {
  o2: 'o2 fio2 oxygene cellule galvanique paramagnetique',
  debit: 'debit expiratoire fil chaud flow sensor',
  pression: 'pression pep peep capteur mesure tension',
  valve: 'fuite circuit valve expiratoire membrane deconnexion blocage pneumatique',
  co2: 'co2 etco2 itco2 capnographie cuvette adaptateur',
  gaz: 'gaz o2 air comprime bouteille prise murale pression entree',
  batterie: 'batterie secteur charge surchauffe coupure alimentation',
  temp: 'temperature surchauffe refroidissement ambiante ventilateur',
  carte: 'unite commande carte mere memoire interrupteur marche',
};

const CODE_KEYWORDS: Record<string, string> = Object.fromEntries(
  ERROR_CODE_GUIDES.map((e) => [
    e.code,
    normalizeText(
      [e.code, e.panne, e.symptome, e.category, ...e.steps, PHOTO_KIND_ALIASES[e.photoKind] ?? ''].join(' ')
    ),
  ])
);

const findErrorCodeByNumber = (num: number): { entry: ErrorCodeGuide; exact: boolean } | null => {
  for (const e of ERROR_CODE_GUIDES) {
    for (const [min, max] of e.ranges) {
      if (num >= min && num <= max) {
        return { entry: e, exact: min === max && e.ranges.length === 1 };
      }
    }
  }
  return null;
};

const findErrorCodesByLabel = (codes: string[]): ErrorCodeGuide[] =>
  codes.map((c) => ERROR_CODE_GUIDES.find((e) => e.code === c)).filter((x): x is ErrorCodeGuide => Boolean(x));

const GuideSearchEngine = (() => {
  const partDocs = REPAIR_GUIDES_KB.map((k) => tokenizeText(`${k.corpus} ${k.label}`));
  const codeDocs = ERROR_CODE_GUIDES.map((e) => tokenizeText(CODE_KEYWORDS[e.code] || ''));
  const allDocs = [...codeDocs, ...partDocs];
  const df: Record<string, number> = {};
  allDocs.forEach((t) => new Set(t).forEach((w) => { df[w] = (df[w] || 0) + 1; }));

  const vec = (t: string[]) => {
    const tf: Record<string, number> = {};
    t.forEach((w) => { tf[w] = (tf[w] || 0) + 1; });
    const v: Record<string, number> = {};
    Object.entries(tf).forEach(([w, c]) => {
      v[w] = (c / (t.length || 1)) * (Math.log((allDocs.length + 1) / ((df[w] || 0) + 1)) + 1);
    });
    return v;
  };

  const cos = (a: Record<string, number>, b: Record<string, number>) => {
    let dot = 0, m1 = 0, m2 = 0;
    Object.entries(a).forEach(([k, v]) => { m1 += v * v; if (b[k]) dot += v * b[k]; });
    Object.values(b).forEach((v) => { m2 += v * v; });
    return m1 && m2 ? dot / (Math.sqrt(m1) * Math.sqrt(m2)) : 0;
  };

  const codeVecs = codeDocs.map(vec);
  const partVecs = partDocs.map(vec);

  return {
    suggest(q: string): ErrorCodeGuide[] {
      const clean = q.trim();
      if (!clean) return [];
      const norm = normalizeText(clean);
      const numMatch = clean.match(/\d{1,4}/);
      if (numMatch) {
        const prefix = numMatch[0];
        const byNum = ERROR_CODE_GUIDES.filter((e) => {
          if (e.code.includes(prefix)) return true;
          const n = parseInt(prefix, 10);
          return prefix.length >= 3 && e.ranges.some(([min, max]) => n >= min && n <= max);
        });
        if (byNum.length > 0) return byNum.slice(0, 6);
      }
      return ERROR_CODE_GUIDES.filter(
        (e) =>
          normalizeText(e.panne).includes(norm) ||
          normalizeText(e.symptome).includes(norm) ||
          (CODE_KEYWORDS[e.code] || '').includes(norm)
      ).slice(0, 6);
    },

    search(q: string): {
      errorGuide?: ErrorCodeGuide;
      queriedCode?: string;
      matchType?: 'exact' | 'range' | 'search';
      partItem?: PartGuideItem;
      conf: number;
      relatedCodes: ErrorCodeGuide[];
      unknownCode?: string;
    } {
      const clean = q.trim();
      // 1. Check explicit error code number(s) like "501", "E401", "code 654", "215"
      const codeMatches = clean.match(/(?:^|[^0-9])(\d{3,4})(?:$|[^0-9])/g);
      if (codeMatches) {
        for (const m of codeMatches) {
          const digits = m.replace(/[^0-9]/g, '');
          const num = parseInt(digits, 10);
          if (Number.isFinite(num)) {
            const hit = findErrorCodeByNumber(num);
            if (hit) {
              const related = ERROR_CODE_GUIDES.filter(
                (e) => e.code !== hit.entry.code && e.photoKind === hit.entry.photoKind
              ).slice(0, 6);
              return {
                errorGuide: hit.entry,
                queriedCode: digits,
                matchType: hit.exact ? 'exact' : 'range',
                conf: 100,
                relatedCodes: related,
              };
            }
          }
        }
        // If query is ONLY a 3-4 digit number not found in Excel
        if (/^[eE#]?\s*\d{3,4}$/.test(clean)) {
          return {
            conf: 0,
            relatedCodes: [],
            unknownCode: clean.replace(/[^0-9]/g, ''),
          };
        }
      }

      // 2. Preventive kit shortcut
      const norm = normalizeText(clean);
      if (norm.includes('kit') || norm.includes('preventif') || norm.includes('hepa')) {
        const kitItem = REPAIR_GUIDES_KB.find((p) => p.id === 'kit')!;
        return {
          partItem: kitItem,
          conf: 96,
          relatedCodes: findErrorCodesByLabel(kitItem.relatedCodes),
        };
      }

      // 3. Semantic TF-IDF search across all 53 ErrorCodeGuides
      const qt = tokenizeText(clean);
      const qv = vec(qt);

      const codeScores = codeVecs
        .map((dv, i) => {
          let s = cos(qv, dv);
          const kw = CODE_KEYWORDS[ERROR_CODE_GUIDES[i].code] || '';
          qt.forEach((w) => { if (w.length >= 3 && kw.includes(w)) s += 0.08; });
          if (qt.length > 0 && normalizeText(ERROR_CODE_GUIDES[i].panne).includes(norm)) s += 0.25;
          return { idx: i, score: s };
        })
        .sort((a, b) => b.score - a.score);

      const partScores = partVecs
        .map((dv, i) => {
          let s = cos(qv, dv);
          const nc = normalizeText(REPAIR_GUIDES_KB[i].corpus);
          qt.forEach((w) => { if (w.length >= 3 && nc.includes(w)) s += 0.07; });
          return { idx: i, score: s };
        })
        .sort((a, b) => b.score - a.score);

      const bestCode = codeScores[0];
      const bestPart = partScores[0];

      if (bestCode && bestCode.score >= 0.16 && bestCode.score >= (bestPart?.score ?? 0) * 0.92) {
        const entry = ERROR_CODE_GUIDES[bestCode.idx];
        const related = codeScores
          .slice(1, 7)
          .filter((r) => r.score >= 0.1)
          .map((r) => ERROR_CODE_GUIDES[r.idx]);
        const conf = Math.min(97, Math.round(70 + Math.min(bestCode.score, 0.75) * 36));
        return {
          errorGuide: entry,
          matchType: 'search',
          conf,
          relatedCodes: related.length
            ? related
            : ERROR_CODE_GUIDES.filter((e) => e.code !== entry.code && e.photoKind === entry.photoKind).slice(0, 5),
        };
      }

      if (bestPart && bestPart.score >= 0.1) {
        const pItem = REPAIR_GUIDES_KB[bestPart.idx];
        const conf = Math.min(96, Math.round(70 + Math.min(bestPart.score, 0.7) * 36));
        return {
          partItem: pItem,
          conf,
          relatedCodes: findErrorCodesByLabel(pItem.relatedCodes),
        };
      }

      return { conf: 0, relatedCodes: [] };
    },
  };
})();

const SERIES_FILTERS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'Tous (53)' },
  { id: 'freq', label: 'Répétés (9)' },
  { id: '100', label: '100–137' },
  { id: '200-300', label: '201–317' },
  { id: '400', label: '401–421' },
  { id: '500', label: '501–514' },
  { id: '600', label: '650–657' },
  { id: '800-1000', label: '817–1061' },
];

function PartSvg({ kind, large = false }: { kind: VisualKind; large?: boolean }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const o2GradId = `o2Body-${uid}`;
  const cls = large ? 'w-full h-72 sm:h-80 bg-slate-50 rounded-xl border border-slate-200' : 'w-full h-32 bg-slate-50 rounded-lg border border-slate-200';

  if (kind === 'o2') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <defs>
          <linearGradient id={o2GradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f7fee7" />
            <stop offset="100%" stopColor="#d9f99d" />
          </linearGradient>
        </defs>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="115" y="16" width="90" height="72" rx="12" fill={`url(#${o2GradId})`} stroke="#65a30d" strokeWidth="2.2" />
        <rect x="134" y="10" width="52" height="10" rx="3" fill="#4d7c0f" />
        <circle cx="160" cy="52" r="21" fill="#fff" stroke="#65a30d" strokeWidth="2.2" />
        <text x="160" y="57" textAnchor="middle" fontSize="14" fontWeight="800" fill="#3f6212">O₂</text>
        <rect x="144" y="88" width="32" height="16" rx="3" fill="#334155" />
        <line x1="152" y1="104" x2="152" y2="112" stroke="#64748b" strokeWidth="2" />
        <line x1="160" y1="104" x2="160" y2="112" stroke="#64748b" strokeWidth="2" />
        <line x1="168" y1="104" x2="168" y2="112" stroke="#64748b" strokeWidth="2" />
        {/* Callouts */}
        <line x1="66" y1="45" x2="115" y2="45" stroke="#65a30d" strokeDasharray="3 2" strokeWidth="1.3" />
        <rect x="18" y="34" width="48" height="22" rx="4" fill="#fff" stroke="#bef264" />
        <text x="42" y="48" textAnchor="middle" fontSize="8" fontWeight="700" fill="#365314">21% / 100%</text>
        <line x1="205" y1="52" x2="246" y2="52" stroke="#65a30d" strokeDasharray="3 2" strokeWidth="1.3" />
        <rect x="246" y="40" width="58" height="24" rx="4" fill="#fff" stroke="#bef264" />
        <text x="275" y="51" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#365314">Cellule /</text>
        <text x="275" y="60" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#365314">Étalonnage</text>
        <text x="160" y="125" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Capteur d&apos;oxygène (O₂) • LMT-O2-600</text>
      </svg>
    );
  }
  if (kind === 'debit') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="44" y="46" width="232" height="40" rx="20" fill="#ecfccb" stroke="#65a30d" strokeWidth="2.2" />
        <rect x="138" y="20" width="44" height="26" rx="5" fill="#4d7c0f" />
        <line x1="152" y1="14" x2="152" y2="20" stroke="#334155" strokeWidth="2.5" />
        <line x1="168" y1="14" x2="168" y2="20" stroke="#334155" strokeWidth="2.5" />
        <rect x="122" y="54" width="76" height="24" rx="6" fill="#fff" stroke="#84cc16" strokeWidth="1.5" />
        <path d="M132 66 Q140 58 148 66 T164 66 T180 66 T188 66" stroke="#ea580c" strokeWidth="2" fill="none" />
        <path d="M62 66 L104 66 M96 60 L104 66 L96 72" stroke="#3f6212" strokeWidth="2.2" fill="none" />
        <path d="M216 66 L258 66 M250 60 L258 66 L250 72" stroke="#3f6212" strokeWidth="2.2" fill="none" />
        <text x="160" y="102" textAnchor="middle" fontSize="8" fontWeight="700" fill="#ea580c">Élément chauffant / fil chaud</text>
        <text x="160" y="123" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Capteur de débit expiratoire • LMT-FLOW-600</text>
      </svg>
    );
  }
  if (kind === 'pression') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="86" y="20" width="148" height="78" rx="12" fill="#fef3c7" stroke="#d97706" strokeWidth="2.2" />
        <rect x="64" y="42" width="22" height="10" rx="2" fill="#64748b" />
        <rect x="64" y="66" width="22" height="10" rx="2" fill="#64748b" />
        <text x="48" y="50" textAnchor="end" fontSize="8" fontWeight="700" fill="#475569">P1+</text>
        <text x="48" y="74" textAnchor="end" fontSize="8" fontWeight="700" fill="#475569">P2−</text>
        <circle cx="160" cy="59" r="27" fill="#fff" stroke="#d97706" strokeWidth="2.2" />
        <path d="M140 67 A22 22 0 0 1 180 67" stroke="#e2e8f0" strokeWidth="4" fill="none" />
        <path d="M168 42 A22 22 0 0 1 180 67" stroke="#ef4444" strokeWidth="4" fill="none" />
        <line x1="160" y1="59" x2="174" y2="45" stroke="#dc2626" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="160" cy="59" r="3.5" fill="#1e293b" />
        <text x="160" y="79" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#92400e">mbar / PEP</text>
        <rect x="234" y="47" width="18" height="24" rx="3" fill="#334155" />
        <text x="278" y="58" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#92400e">Zéro /</text>
        <text x="278" y="67" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#92400e">Dérive</text>
        <text x="160" y="122" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Capteur de pression / PEP • LMT-PRES-600</text>
      </svg>
    );
  }
  if (kind === 'valve') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="88" y="22" width="144" height="74" rx="12" fill="#f1f5f9" stroke="#334155" strokeWidth="2.2" />
        <ellipse cx="160" cy="59" rx="44" ry="20" fill="#d9f99d" stroke="#65a30d" strokeWidth="2.2" />
        <ellipse cx="160" cy="59" rx="22" ry="10" fill="#fff" stroke="#65a30d" strokeWidth="1.5" />
        <circle cx="160" cy="59" r="6" fill="#4d7c0f" />
        <path d="M24 59 L88 59" stroke="#0284c7" strokeWidth="6" strokeLinecap="round" opacity="0.45" />
        <path d="M232 59 L296 59" stroke="#65a30d" strokeWidth="6" strokeLinecap="round" opacity="0.45" />
        <text x="54" y="47" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#0369a1">Circuit patient</text>
        <text x="266" y="47" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#3f6212">Test étanchéité</text>
        <text x="160" y="122" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Valve expiratoire, Membrane &amp; Circuit • LMT-VALV-600</text>
      </svg>
    );
  }
  if (kind === 'batterie') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        {/* Upper & Lower bays */}
        <rect x="52" y="20" width="150" height="36" rx="6" fill="#dcfce7" stroke="#16a34a" strokeWidth="2" />
        <rect x="202" y="30" width="10" height="16" rx="2" fill="#16a34a" />
        <rect x="62" y="28" width="24" height="20" rx="3" fill="#16a34a" />
        <rect x="92" y="28" width="24" height="20" rx="3" fill="#16a34a" />
        <rect x="122" y="28" width="24" height="20" rx="3" fill="#84cc16" />
        <text x="176" y="41" textAnchor="middle" fontSize="8" fontWeight="800" fill="#14532d">SUP</text>

        <rect x="52" y="64" width="150" height="36" rx="6" fill="#fef9c3" stroke="#ca8a04" strokeWidth="2" />
        <rect x="202" y="74" width="10" height="16" rx="2" fill="#ca8a04" />
        <rect x="62" y="72" width="24" height="20" rx="3" fill="#eab308" />
        <rect x="92" y="72" width="24" height="20" rx="3" fill="#fde047" />
        <text x="176" y="85" textAnchor="middle" fontSize="8" fontWeight="800" fill="#713f12">INF</text>

        {/* AC plug block */}
        <rect x="234" y="30" width="60" height="60" rx="8" fill="#fff" stroke="#475569" strokeWidth="1.8" />
        <path d="M266 42 L254 62 L265 62 L262 78 L276 56 L265 56 Z" fill="#f59e0b" stroke="#b45309" strokeWidth="1" />
        <text x="264" y="102" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#334155">Secteur AC</text>
        <text x="160" y="123" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Batteries Sup/Inf Li-Ion 24V &amp; Secteur • LMT-BAT-600</text>
      </svg>
    );
  }
  if (kind === 'co2') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="84" y="30" width="152" height="58" rx="10" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.2" />
        <rect x="130" y="18" width="60" height="20" rx="4" fill="#0369a1" />
        <text x="160" y="31" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fff">IR CO₂</text>
        <rect x="114" y="48" width="92" height="26" rx="5" fill="#fff" stroke="#38bdf8" strokeWidth="1.6" />
        <path d="M124 66 L138 66 L142 54 L162 54 L166 66 L180 66 L184 54 L198 54" stroke="#0284c7" strokeWidth="2" fill="none" />
        <line x1="30" y1="59" x2="84" y2="59" stroke="#64748b" strokeWidth="4" />
        <rect x="20" y="51" width="16" height="16" rx="3" fill="#334155" />
        <text x="48" y="47" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#475569">Port série</text>
        <rect x="242" y="42" width="54" height="34" rx="6" fill="#fff" stroke="#0284c7" strokeDasharray="3 2" />
        <text x="269" y="57" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#0369a1">Cuvette /</text>
        <text x="269" y="67" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#0369a1">Mise à zéro</text>
        <text x="160" y="122" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Capteur CO₂, Adaptateur &amp; Cuvette — elisa 600</text>
      </svg>
    );
  }
  if (kind === 'temp') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        {/* Thermometer */}
        <rect x="92" y="20" width="22" height="58" rx="11" fill="#fff" stroke="#dc2626" strokeWidth="2" />
        <circle cx="103" cy="84" r="14" fill="#ef4444" stroke="#b91c1c" strokeWidth="2" />
        <rect x="99" y="44" width="8" height="38" rx="4" fill="#ef4444" />
        <line x1="118" y1="34" x2="128" y2="34" stroke="#64748b" strokeWidth="1.5" />
        <line x1="118" y1="48" x2="128" y2="48" stroke="#64748b" strokeWidth="1.5" />
        <line x1="118" y1="62" x2="128" y2="62" stroke="#64748b" strokeWidth="1.5" />
        {/* Fan */}
        <circle cx="212" cy="58" r="32" fill="#f1f5f9" stroke="#475569" strokeWidth="2" />
        <path d="M212 58 Q196 34 218 32 Q226 42 212 58 Z" fill="#84cc16" />
        <path d="M212 58 Q236 42 238 64 Q228 72 212 58 Z" fill="#65a30d" />
        <path d="M212 58 Q228 82 206 84 Q198 74 212 58 Z" fill="#84cc16" />
        <path d="M212 58 Q188 74 186 52 Q196 44 212 58 Z" fill="#65a30d" />
        <circle cx="212" cy="58" r="6" fill="#1e293b" />
        <text x="160" y="122" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Sonde de température &amp; Ventilation interne — elisa 600</text>
      </svg>
    );
  }
  if (kind === 'gaz') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        {/* O2 cylinder */}
        <rect x="52" y="34" width="44" height="66" rx="10" fill="#f0fdf4" stroke="#16a34a" strokeWidth="2.2" />
        <rect x="66" y="20" width="16" height="14" rx="3" fill="#475569" />
        <text x="74" y="71" textAnchor="middle" fontSize="13" fontWeight="800" fill="#15803d">O₂</text>
        {/* Air cylinder */}
        <rect x="112" y="34" width="44" height="66" rx="10" fill="#eff6ff" stroke="#2563eb" strokeWidth="2.2" />
        <rect x="126" y="20" width="16" height="14" rx="3" fill="#475569" />
        <text x="134" y="71" textAnchor="middle" fontSize="11" fontWeight="800" fill="#1d4ed8">AIR</text>
        {/* Wall outlet + gauge */}
        <rect x="188" y="28" width="102" height="68" rx="8" fill="#fff" stroke="#64748b" strokeWidth="2" />
        <circle cx="220" cy="60" r="18" fill="#f8fafc" stroke="#334155" strokeWidth="1.8" />
        <line x1="220" y1="60" x2="231" y2="50" stroke="#16a34a" strokeWidth="2.2" />
        <rect x="248" y="42" width="30" height="36" rx="5" fill="#ecfccb" stroke="#65a30d" strokeWidth="1.6" />
        <text x="263" y="63" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#365314">BAR</text>
        <path d="M96 27 Q142 12 188 45" stroke="#16a34a" strokeWidth="2.2" fill="none" strokeDasharray="4 2" />
        <text x="160" y="122" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Alimentation centrale &amp; Bouteilles O₂ / Air — elisa 600</text>
      </svg>
    );
  }
  if (kind === 'carte') {
    return (
      <svg viewBox="0 0 320 140" className={cls}>
        <rect x="8" y="8" width="304" height="124" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
        <rect x="64" y="22" width="192" height="78" rx="8" fill="#1e293b" stroke="#334155" strokeWidth="2" />
        {/* Traces */}
        <path d="M84 44 L128 44 L140 56 L190 56" stroke="#84cc16" strokeWidth="1.8" fill="none" />
        <path d="M84 74 L120 74 L132 62 L210 62" stroke="#38bdf8" strokeWidth="1.5" fill="none" />
        <rect x="86" y="34" width="34" height="22" rx="3" fill="#334155" stroke="#84cc16" strokeWidth="1.2" />
        <text x="103" y="48" textAnchor="middle" fontSize="7" fontWeight="700" fill="#d9f99d">CPU</text>
        <rect x="140" y="34" width="46" height="22" rx="3" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.2" />
        <text x="163" y="48" textAnchor="middle" fontSize="7" fontWeight="700" fill="#fde68a">ALIM</text>
        <rect x="200" y="36" width="38" height="48" rx="4" fill="#0f172a" stroke="#94a3b8" strokeWidth="1.2" />
        <text x="219" y="63" textAnchor="middle" fontSize="7" fontWeight="700" fill="#e2e8f0">MÉM</text>
        <circle cx="96" cy="84" r="5" fill="#ef4444" />
        <circle cx="114" cy="84" r="5" fill="#22c55e" />
        <text x="160" y="122" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Unité de commande, Carte mère &amp; Mémoire — elisa 600</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 120" className={cls}>
      <rect x="8" y="8" width="304" height="104" rx="10" fill="#f8fafc" stroke="#e2e8f0" />
      <rect x="24" y="18" width="80" height="56" rx="7" fill="#ecfccb" stroke="#65a30d" strokeWidth="2" />
      <text x="64" y="50" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#365314">Filtre HEPA</text>
      <circle cx="160" cy="46" r="26" fill="#f7fee7" stroke="#65a30d" strokeWidth="2" />
      <text x="160" y="51" textAnchor="middle" fontSize="12" fontWeight="800" fill="#3f6212">O₂</text>
      <ellipse cx="256" cy="46" rx="34" ry="20" fill="#fef3c7" stroke="#d97706" strokeWidth="2" />
      <text x="256" y="50" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#92400e">Membrane</text>
      <text x="160" y="101" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#1e293b">Kit 1 an : HEPA + Filtre air + Cellule O₂ + Joints</text>
    </svg>
  );
}

function GuideVisualMedia({
  kind,
  code,
  label,
  onZoom,
}: {
  kind: VisualKind;
  code?: string;
  label: string;
  onZoom: (item: LightboxItem) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const photoUrl = code ? GUIDE_PHOTO_URLS[code] : undefined;
  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);
  const showPhoto = Boolean(photoUrl && !imgFailed);

  return (
    <div className="space-y-1.5">
      <div className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white">
        {showPhoto ? (
          <img
            src={photoUrl}
            alt={label}
            onError={() => setImgFailed(true)}
            className="w-full h-44 object-cover bg-slate-50"
          />
        ) : (
          <PartSvg kind={kind} />
        )}
        <button
          type="button"
          onClick={() => onZoom({ kind, title: label, subtitle: code ? `Code ${code}` : undefined, photoUrl: showPhoto ? photoUrl : undefined })}
          className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-white text-[10px] font-semibold backdrop-blur-sm transition-opacity opacity-90 group-hover:opacity-100"
          title="Agrandir le schéma"
        >
          <ZoomIn className="w-3 h-3" />
          <span>Zoom</span>
        </button>
      </div>
      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 px-0.5">
        <span className="inline-flex items-center gap-1 truncate">
          <ImageIcon className="w-3 h-3 text-[#65a30d] shrink-0" />
          <span className="truncate">{showPhoto ? `Photo : ${label}` : `Schéma technique : ${label}`}</span>
        </span>
      </div>
    </div>
  );
}

function KitVideoPlayer({
  url,
  title,
  onExpand,
  compact = false,
}: {
  url: string;
  title: string;
  onExpand?: () => void;
  compact?: boolean;
}) {
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setLoadFailed(false);
  }, [url]);

  const parsed = useMemo(() => parseVideoSource(url), [url]);

  if (parsed.mode === 'empty' || loadFailed) {
    return (
      <div
        onClick={(e) => e.stopPropagation()}
        className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-3 space-y-2 text-[11px] text-amber-900"
      >
        <div className="flex items-start gap-2">
          <Video className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">
              {parsed.mode === 'empty' ? 'Aucune vidéo configurée' : 'Fichier vidéo introuvable'}
            </div>
            <p className="text-[10.5px] leading-snug text-amber-800">
              {parsed.mode === 'empty' ? (
                <>
                  Renseignez <code className="font-mono bg-white/80 px-1 rounded">KIT_1AN_VIDEO_URL</code> en haut du fichier (chemin local MP4 ou lien YouTube / Google Drive).
                </>
              ) : (
                <>
                  Placez <code className="font-mono bg-white/80 px-1 rounded">VID-20261218-WA0010.mp4</code> dans{' '}
                  <code className="font-mono bg-white/80 px-1 rounded">public/videos/</code> ou remplacez{' '}
                  <code className="font-mono bg-white/80 px-1 rounded">KIT_1AN_VIDEO_URL</code> par un lien YouTube.
                </>
              )}
            </p>
          </div>
        </div>
        {parsed.mode !== 'empty' && (
          <button
            type="button"
            onClick={() => {
              setLoadFailed(false);
              setReloadKey((k) => k + 1);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-[10.5px] font-bold text-amber-900 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Réessayer</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div onClick={(e) => e.stopPropagation()} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 truncate">
          <Video className="w-3.5 h-3.5 text-[#65a30d] shrink-0" />
          <span className="truncate">{title}</span>
        </span>
        {onExpand && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onExpand();
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-[#9EC947]/40 text-slate-700 text-[10px] font-bold transition-colors shrink-0"
            title="Agrandir la vidéo"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Agrandir</span>
          </button>
        )}
      </div>

      <div className={`relative w-full aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900 shadow-sm ${compact ? 'max-h-60' : ''}`}>
        {parsed.mode === 'iframe' ? (
          <iframe
            key={reloadKey}
            src={parsed.src}
            title={title}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <video
            key={reloadKey}
            controls
            preload="metadata"
            playsInline
            onError={() => setLoadFailed(true)}
            className="w-full h-full object-contain bg-slate-900"
          >
            <source src={parsed.src} />
            Votre navigateur ne prend pas en charge la lecture vidéo HTML5.
          </video>
        )}
      </div>
    </div>
  );
}

function StepVisualStrip({ severity, stepCount }: { severity: 'critical' | 'warning' | 'info'; stepCount: number }) {
  const accent =
    severity === 'critical'
      ? { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-800', dot: 'bg-rose-500' }
      : severity === 'warning'
        ? { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-800', dot: 'bg-amber-500' }
        : { bg: 'bg-lime-50', border: 'border-lime-200', text: 'text-lime-900', dot: 'bg-[#65a30d]' };

  const cards = [
    {
      phase: '1. Sécuriser',
      detail: severity === 'critical' ? 'Basculer le patient' : 'Vérifier état patient',
    },
    {
      phase: '2. Contrôler',
      detail: stepCount > 0 ? `${stepCount} étape(s) guide` : 'Diagnostic manuel',
    },
    {
      phase: '3. Valider',
      detail: severity === 'critical' ? 'Arrêt & S.A.V.' : 'Test / S.A.V.',
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-1.5">
      {cards.map((c) => (
        <div key={c.phase} className={`rounded-lg border ${accent.border} ${accent.bg} px-2 py-1.5 text-center`}>
          <div className={`inline-flex items-center gap-1 text-[10px] font-extrabold ${accent.text}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
            {c.phase}
          </div>
          <div className="text-[9.5px] text-slate-600 mt-0.5 leading-tight">{c.detail}</div>
        </div>
      ))}
    </div>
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

  // Delete & Lightbox modals
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [lightbox, setLightbox] = useState<LightboxItem | null>(null);

  // Guide de réparation & chatbot
  const [galleryTab, setGalleryTab] = useState<'codes' | 'guides' | 'kits' | 'parts'>('codes');
  const [codeSearch, setCodeSearch] = useState('');
  const [seriesFilter, setSeriesFilter] = useState('all');
  const [chatInput, setChatInput] = useState('');
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      isUser: false,
      text: "Guide de réparation ELISA 600 prêt (53 codes d'erreur intégrés). Saisissez un code erreur (ex : 401, 501, 654, 118, 215, 1042) ou un symptôme pour afficher la panne, la cause, les étapes et les schémas.",
    },
  ]);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Chart canvas refs & instances
  const pannesMoisCanvas = useRef<HTMLCanvasElement | null>(null);
  const causesPieCanvas = useRef<HTMLCanvasElement | null>(null);
  const declResCanvas = useRef<HTMLCanvasElement | null>(null);
  const prevCountdownCanvas = useRef<HTMLCanvasElement | null>(null);
  const chartInstances = useRef<Record<string, Chart | null>>({});

  const liveSuggestions = useMemo(() => GuideSearchEngine.suggest(chatInput), [chatInput]);

  const filteredCodeGuides = useMemo(() => {
    const q = normalizeText(codeSearch);
    return ERROR_CODE_GUIDES.filter((e) => {
      if (seriesFilter === 'freq' && !e.repeatedInFile) return false;
      if (seriesFilter === '100' && e.series !== '100') return false;
      if (seriesFilter === '200-300' && e.series !== '200' && e.series !== '300') return false;
      if (seriesFilter === '400' && e.series !== '400') return false;
      if (seriesFilter === '500' && e.series !== '500') return false;
      if (seriesFilter === '600' && e.series !== '600') return false;
      if (seriesFilter === '800-1000' && e.series !== '800' && e.series !== '1000') return false;
      if (!q) return true;
      return e.code.toLowerCase().includes(q) || normalizeText(e.panne).includes(q) || normalizeText(e.symptome).includes(q) || (CODE_KEYWORDS[e.code] || '').includes(q);
    });
  }, [codeSearch, seriesFilter]);

  useEffect(() => {
    if (activeView === 'guide' && messages.length > 1) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, activeView]);

  const showToast = (msg: string, type: ToastItem['type'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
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
        setLightbox(null);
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
      <div className="min-h-screen bg-[#f3f6f1] flex items-center justify-center">
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-4 shadow-sm flex items-center gap-3 text-xs font-semibold text-slate-700">
          <span className="w-2.5 h-2.5 rounded-full bg-[#9EC947] animate-pulse" />
          Chargement Medizin-Technik Service — GMAO ELISA 600...
        </div>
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
    const result = GuideSearchEngine.search(clean);
    setTimeout(() => {
      if (result.errorGuide) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            isUser: false,
            errorGuide: result.errorGuide,
            queriedCode: result.queriedCode,
            matchType: result.matchType,
            conf: result.conf,
            relatedCodes: result.relatedCodes,
          },
        ]);
      } else if (result.partItem) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            isUser: false,
            partItem: result.partItem,
            conf: result.conf,
            relatedCodes: result.relatedCodes,
          },
        ]);
      } else if (result.unknownCode) {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            isUser: false,
            text: `Le code "${result.unknownCode}" n'est pas répertorié dans la base panne elisa 600-1.xlsx. Plages disponibles : 105–137 (alarmes patient/circuit), 201–269 (capteurs), 301–317 (unité de commande), 401–421 (batteries/secteur), 501–514 (O₂/CO₂/débit/mémoire), 650–657 (débit/gaz), 817–893 (carte mère/ventilation) et 1042–1061 (fuites pneumatiques).`,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + Math.random(),
            isUser: false,
            text: "Aucun code ou guide correspondant trouvé. Essayez un code exact (ex : 118, 306, 401, 402, 501, 507, 654, 656, 215, 1042) ou un mot-clé (O₂, débit, pression, fuite, batterie, CO₂, température, kit 1 an).",
          },
        ]);
      }
    }, 90);
  };

  const declareFromGuide = (entry: ErrorCodeGuide) => {
    setPanneCause(entry.registreCause);
    setPanneGravite(entry.severity === 'critical' ? 'Urgente' : entry.severity === 'warning' ? 'Haute' : 'Normale');
    const summary = `Code ${entry.code} — ${entry.panne}${entry.missingInSource ? '' : ` : ${entry.symptome}`}`;
    setPanneDesc(summary.slice(0, 140));
    setActiveView('registre');
    showToast(`Code ${entry.code} pré-rempli dans le Registre de pannes.`, 'info');
  };

  const toggleStep = (key: string) => {
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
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
    <div className="min-h-screen bg-[#f3f6f1] text-slate-800 flex flex-col max-w-[1400px] mx-auto px-3 sm:px-5 pt-3 pb-6 gap-3">
      {/* HEADER + HERO */}
      <header className="shrink-0 flex flex-col gap-2.5">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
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
                <a href="mailto:direction@medizin-tunisia.com" className="text-[#65a30d] hover:underline font-medium">
                  direction@medizin-tunisia.com
                </a>
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3 h-3 text-[#65a30d]" />
                <strong className="text-slate-800">+216 74 44 22 40</strong>
              </span>
            </div>
          </div>
        </div>

        {/* GREEN HERO BANNER */}
        <div
          className="rounded-2xl shadow-sm px-5 py-5 text-white relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #4c7d11 0%, #6fa61f 52%, #9EC947 100%)' }}
        >
          <div
            className="absolute inset-0 opacity-10 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
              backgroundSize: '20px 20px',
            }}
          />
          <div className="relative flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="text-center lg:text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/15 border border-white/25 text-[10px] font-bold uppercase tracking-wider mb-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                Équipement dédié : Löwenstein Medical ELISA 600
              </div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight uppercase drop-shadow-sm">
                GMAO &amp; Guide de Réparation — ELISA 600
              </h1>
              <p className="mt-1 text-xs sm:text-sm italic text-white/95 max-w-2xl">
                « Pilotez la maintenance, suivez les pannes et diagnostiquez chaque code d&apos;erreur en quelques secondes. »
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2 shrink-0">
              <div className="bg-white/15 border border-white/25 backdrop-blur-sm rounded-xl px-3 py-1.5 text-center min-w-[74px]">
                <div className="text-base font-extrabold leading-tight">{appState.equipements.length}</div>
                <div className="text-[10px] uppercase font-semibold text-white/90">Unités</div>
              </div>
              <div className="bg-white/15 border border-white/25 backdrop-blur-sm rounded-xl px-3 py-1.5 text-center min-w-[74px]">
                <div className="text-base font-extrabold leading-tight">{appState.pannesActives.length}</div>
                <div className="text-[10px] uppercase font-semibold text-white/90">En cours</div>
              </div>
              <div className="bg-white/15 border border-white/25 backdrop-blur-sm rounded-xl px-3 py-1.5 text-center min-w-[74px]">
                <div className="text-base font-extrabold leading-tight">{okPct}%</div>
                <div className="text-[10px] uppercase font-semibold text-white/90">Préventif</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPendingDelete({
                    entityType: 'demo',
                    id: 'demo',
                    label: 'toutes les données actuelles pour restaurer la démonstration',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-50 text-[11px] font-bold shadow-sm transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#4c7d11]" />
                <span>Réinitialiser démo</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* STICKY NAVIGATION BAR */}
      <nav className="sticky top-2 z-30 bg-white/95 backdrop-blur-sm rounded-2xl border border-slate-200/90 shadow-sm px-2 py-1.5 flex items-center overflow-x-auto gap-1">
        {(
          [
            { id: 'accueil', label: 'Accueil ELISA 600', Icon: Home },
            { id: 'dashboard', label: 'Tableau de bord', Icon: LayoutDashboard },
            { id: 'registre', label: 'Registre de pannes', Icon: AlertTriangle, badge: appState.pannesActives.length, badgeCls: 'bg-amber-100 text-amber-800' },
            { id: 'equipements', label: 'Équipements', Icon: Cpu },
            { id: 'historique', label: 'Historique de pannes', Icon: History },
            { id: 'preventif', label: 'Plan préventif', Icon: CalendarCheck },
            { id: 'ot', label: 'Ordres de travail', Icon: ClipboardList, badge: openOts.length, badgeCls: 'bg-lime-100 text-lime-900' },
            { id: 'guide', label: 'Guide de réparation', Icon: BookOpen, badge: ERROR_CODE_GUIDES.length, badgeCls: 'bg-slate-900 text-[#9EC947]' },
          ] as const
        ).map((tab) => {
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`relative shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs transition-all ${
                active
                  ? 'bg-[#9EC947] text-slate-900 font-extrabold shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <tab.Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {'badge' in tab && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${active ? 'bg-white text-slate-900' : tab.badgeCls}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* MAIN VIEWPORT */}
      <main className="flex-1 min-h-0 flex flex-col">
        {/* VIEW 0: ACCUEIL ELISA 600 */}
        {activeView === 'accueil' && (
          <section className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-l-8 border-l-[#9EC947]">
              <div className="space-y-1.5 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#9EC947]/20 text-lime-900">
                  <ShieldCheck className="w-3.5 h-3.5" /> Medizin-Technik Service • Maintenance Biomédicale
                </span>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                  Accueil — Système de Maintenance ELISA 600
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  Suivez en temps réel l&apos;état du parc <strong>Löwenstein Medical ELISA 600</strong>, déclarez et clôturez les pannes, planifiez vos maintenances préventives et interrogez les <strong>{ERROR_CODE_GUIDES.length} codes d&apos;erreur</strong> dans le Guide de réparation.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveView('guide')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold shadow-sm transition-all"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Guide de réparation
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('dashboard')}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                >
                  Tableau de bord
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-[#9EC947]/25 text-lime-900 flex items-center justify-center">
                    <Zap className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">Accès rapide</h3>
                    <p className="text-[11px] text-slate-500">Raccourcis directs vers les modules de maintenance ELISA 600</p>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                  6 modules actifs
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('registre')}
                  className="group text-left rounded-2xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/70 hover:bg-lime-50/40 p-4 transition-all hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      Registre de pannes
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      {appState.pannesActives.length} actives
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">Déclarer une panne, consulter les alertes et clôturer vers l&apos;historique.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('equipements')}
                  className="group text-left rounded-2xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/70 hover:bg-lime-50/40 p-4 transition-all hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Cpu className="w-4 h-4 text-[#65a30d]" />
                      Parc Équipements ELISA 600
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-lime-900">
                      {appState.equipements.length} unités
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">Ajouter un respirateur, vérifier les N° de série et les statuts par service.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('preventif')}
                  className="group text-left rounded-2xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/70 hover:bg-lime-50/40 p-4 transition-all hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <CalendarCheck className="w-4 h-4 text-[#65a30d]" />
                      Plan préventif
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {okPct}% à jour
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">Suivre les échéances de maintenance et enregistrer le kit maintenance 1 an.</p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('ot');
                    setOtEcheance(addDaysIso(nowDate, 3));
                    setIsNewOtOpen(true);
                  }}
                  className="group text-left rounded-2xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/70 hover:bg-lime-50/40 p-4 transition-all hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <ClipboardList className="w-4 h-4 text-slate-800" />
                      Créer un Ordre de Travail
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
                      {openOts.length} ouverts
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">Affecter un technicien, définir une priorité et suivre les échéances.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('historique')}
                  className="group text-left rounded-2xl border border-slate-200 hover:border-[#9EC947] bg-slate-50/70 hover:bg-lime-50/40 p-4 transition-all hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <History className="w-4 h-4 text-slate-700" />
                      Historique des pannes
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {appState.pannesHistorique.length} archivées
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">Consulter les interventions clôturées et les actions correctives réalisées.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('guide')}
                  className="group text-left rounded-2xl border border-[#9EC947] bg-lime-50/60 hover:bg-lime-100/60 p-4 transition-all hover:shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-900">
                      <Wrench className="w-4 h-4 text-[#4c7d11]" />
                      Guide de réparation
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-[#9EC947]">
                      {ERROR_CODE_GUIDES.length} codes
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-700 leading-relaxed">Saisir un code erreur (ex : 501, 401, 654, 118) pour obtenir la panne, le symptôme, les étapes et les schémas.</p>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 1: TABLEAU DE BORD */}
        {activeView === 'dashboard' && (
          <section className="flex-1 min-h-0 flex flex-col gap-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 border-t-4 border-t-slate-800 px-4 py-3">
                <div className="text-[11px] font-semibold text-slate-500">Total de pannes</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl xl:text-3xl font-extrabold text-slate-900 leading-none">{totalPannes}</span>
                  <span className="text-[11px] font-bold text-lime-700">+{pannesCeMois} ce mois</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 border-t-4 border-t-[#9EC947] px-4 py-3">
                <div className="text-[11px] font-semibold text-slate-500">Préventif réalisé</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl xl:text-3xl font-extrabold text-slate-900 leading-none">{appState.preventifRealise.length}</span>
                  <span className="text-[11px] font-bold text-lime-700">{okPct}% à jour</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 border-t-4 border-t-amber-500 px-4 py-3">
                <div className="text-[11px] font-semibold text-slate-500">Pannes en cours</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-2xl xl:text-3xl font-extrabold text-slate-900 leading-none">{appState.pannesActives.length}</span>
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">Suivi actif</span>
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 border-t-4 border-t-rose-500 px-3.5 py-2.5 overflow-hidden">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-500 truncate">Cause fréquente</span>
                  <span className="text-xs xl:text-sm font-extrabold text-slate-900 truncate">
                    {sortedCauses.length ? sortedCauses[0][0] : 'Aucune'}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-lime-50 text-lime-900 border-lime-300">
                    Cellule O₂: {counts["Cellule d'oxygène (O₂)"] || 0}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-slate-100 text-slate-800 border-slate-300">
                    Débit: {counts['Capteur de débit'] || 0}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-200">
                    Pression: {counts['Capteur de pression'] || 0}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1.6fr] gap-3">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Total de pannes par mois</h2>
                  <span className="text-[10px] font-bold text-lime-900 bg-lime-100 px-2 py-0.5 rounded-full">Jan – Déc</span>
                </div>
                <div className="h-52 relative">
                  <canvas ref={pannesMoisCanvas} />
                </div>
                <div className="mt-2.5 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-1.5 flex items-center justify-around text-xs">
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

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Répartition des causes</h2>
                  <div className="flex items-center gap-1">
                    <select
                      value={dashPeriod}
                      onChange={(e) => setDashPeriod(e.target.value as 'all' | '6m' | '3m')}
                      className="text-[11px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-700 outline-none"
                    >
                      <option value="all">Année</option>
                      <option value="6m">6 mois</option>
                      <option value="3m">3 mois</option>
                    </select>
                    <select
                      value={dashEquip}
                      onChange={(e) => setDashEquip(e.target.value)}
                      className="text-[11px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-700 outline-none max-w-[125px]"
                    >
                      <option value="">Tous équip.</option>
                      {appState.equipements.map((eq) => (
                        <option key={eq.sn} value={eq.sn}>{eq.sn}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setPieFilterTrigger((n) => n + 1)}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#9EC947] hover:brightness-95 text-slate-900 transition-colors"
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
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Répartition statistique des pannes par composant</h2>
                  <span className="text-[10px] font-semibold text-slate-400">Top 3 capteurs / composants</span>
                </div>
                <div className="flex flex-col gap-2">
                  {sortedCauses.slice(0, 3).map(([cause, count], idx) => {
                    const pct = totalPannes ? Math.round((count / totalPannes) * 100) : 0;
                    return (
                      <div
                        key={cause}
                        className={`${idx % 2 === 0 ? 'bg-slate-50' : 'bg-white'} rounded-xl px-3 py-2 flex items-center justify-between border border-slate-100`}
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

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col">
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
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-[#9EC947]">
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

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-amber-500">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Cause ciblée</div>
                  <div className="text-xs font-extrabold text-slate-900 truncate">{panneCause}</div>
                  <div className="text-[10px] text-slate-500">Composant critique ELISA 600</div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-rose-500">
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

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 flex items-center gap-3 border-b-4 border-b-slate-800">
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

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
              <div className="text-xs sm:text-sm font-bold text-slate-900 mb-2.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <PlusCircle className="w-4 h-4 text-[#65a30d]" />
                  <span>Ajouter une panne</span>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveView('guide')}
                  className="text-[11px] font-bold text-[#4c7d11] hover:underline inline-flex items-center gap-1"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Vérifier un code d&apos;erreur
                </button>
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
                  <select value={panneEquip} onChange={(e) => setPanneEquip(e.target.value)} required className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
                    {appState.equipements.map((eq) => (
                      <option key={eq.sn} value={eq.sn}>{eq.nom} ({eq.sn})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Cause *</label>
                  <select value={panneCause} onChange={(e) => setPanneCause(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
                    <option value="Cellule d'oxygène (O₂)">Cellule d&apos;oxygène (O₂)</option>
                    <option value="Capteur de débit">Capteur de débit</option>
                    <option value="Capteur de pression">Capteur de pression</option>
                    <option value="Valve expiratoire">Valve expiratoire</option>
                    <option value="Membrane interne">Membrane interne</option>
                    <option value="Batterie / Alimentation">Batterie / Alimentation</option>
                    <option value="Carte mémoire">Carte mémoire</option>
                    <option value="Capteur CO₂ / Autre">Capteur CO₂ / Autre</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Gravité *</label>
                  <select value={panneGravite} onChange={(e) => setPanneGravite(e.target.value as Gravite)} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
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
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]"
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
                        className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]"
                      />
                      <button
                        type="button"
                        onClick={handleAddResponsible}
                        className="px-2 py-1.5 rounded-lg bg-[#9EC947] text-slate-900 text-xs font-extrabold shrink-0"
                        title="Ajouter à la liste responsible"
                      >
                        OK
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Date *</label>
                  <input type="date" required value={panneDate} onChange={(e) => setPanneDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Symptômes / Description *</label>
                  <input type="text" required value={panneDesc} onChange={(e) => setPanneDesc(e.target.value)} placeholder="Ex: Code 501 / Alarme FiO2" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold transition-colors">
                    <Plus className="w-3.5 h-3.5" /> Ajouter
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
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
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                                >
                                  <Check className="w-3 h-3" /> Clôturer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ entityType: 'panneActive', id: p.id, label: `la panne ${p.id} (${p.equipSn})` })}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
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
                  <input type="text" required value={equipNom} onChange={(e) => setEquipNom(e.target.value)} placeholder="elisa 600 — Réa 5" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">N° Série *</label>
                  <input type="text" required value={equipSn} onChange={(e) => setEquipSn(e.target.value)} placeholder="SN-E600-06" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Service / Unité *</label>
                  <input type="text" required value={equipService} onChange={(e) => setEquipService(e.target.value)} placeholder="Réanimation" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Mise en service *</label>
                  <input type="date" required value={equipDate} onChange={(e) => setEquipDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Intervalle (j) *</label>
                  <input type="number" min={30} required value={equipInterval} onChange={(e) => setEquipInterval(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Statut</label>
                  <select value={equipEtat} onChange={(e) => setEquipEtat(e.target.value as EtatEquip)} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-[#9EC947]">
                    <option value="Opérationnel">Opérationnel</option>
                    <option value="En maintenance">En maintenance</option>
                    <option value="En panne">En panne</option>
                  </select>
                </div>
                <div>
                  <button type="submit" className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold">
                    <Plus className="w-3.5 h-3.5" /> Enregistrer
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900">Parc des équipements elisa 600</h2>
                <input
                  type="text"
                  value={searchEquip}
                  onChange={(e) => setSearchEquip(e.target.value)}
                  placeholder="Rechercher..."
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs outline-none focus:border-[#9EC947] w-44"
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
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900">Historique de pannes (Pannes réalisées / clôturées)</h2>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={histSearch}
                  onChange={(e) => setHistSearch(e.target.value)}
                  placeholder="Rechercher..."
                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs outline-none focus:border-[#9EC947] w-36"
                />
                <select value={histEquip} onChange={(e) => setHistEquip(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs outline-none">
                  <option value="">Tous équipements</option>
                  {appState.equipements.map((eq) => (
                    <option key={eq.sn} value={eq.sn}>{eq.sn}</option>
                  ))}
                </select>
                <select value={histCause} onChange={(e) => setHistCause(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs outline-none">
                  <option value="">Toutes causes</option>
                  <option value="Cellule d'oxygène (O₂)">Cellule d&apos;oxygène (O₂)</option>
                  <option value="Capteur de débit">Capteur de débit</option>
                  <option value="Capteur de pression">Capteur de pression</option>
                  <option value="Valve expiratoire">Valve expiratoire</option>
                  <option value="Membrane interne">Membrane interne</option>
                  <option value="Batterie / Alimentation">Batterie / Alimentation</option>
                  <option value="Carte mémoire">Carte mémoire</option>
                  <option value="Capteur CO₂ / Autre">Capteur CO₂ / Autre</option>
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
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 lg:col-span-7 flex flex-col">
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

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 lg:col-span-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <h2 className="text-xs sm:text-sm font-bold text-slate-900">Enregistrer une maintenance préventive réalisée</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setLightbox({
                        kind: 'kit1an',
                        title: KIT_1AN_VIDEO_TITLE,
                        subtitle: 'Kit Maintenance 1 an',
                        videoUrl: KIT_1AN_VIDEO_URL,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-lime-100 hover:bg-[#9EC947] text-lime-900 text-[10.5px] font-bold transition-colors shrink-0"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Vidéo Kit 1 an</span>
                  </button>
                </div>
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
                    <select value={prevEquip} onChange={(e) => setPrevEquip(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none">
                      {appState.equipements.map((eq) => (
                        <option key={eq.sn} value={eq.sn}>{eq.nom} ({eq.sn})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Date réalisation *</label>
                    <input type="date" required value={prevDate} onChange={(e) => setPrevDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Kit de maintenance *</label>
                    <select value={prevKit} onChange={(e) => setPrevKit(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none">
                      <option value="Kit 1 an">Kit 1 an</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Responsable *</label>
                    <input type="text" required value={prevTech} onChange={(e) => setPrevTech(e.target.value)} placeholder="Ex: S. Trabelsi" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Notes</label>
                    <input type="text" value={prevNotes} onChange={(e) => setPrevNotes(e.target.value)} placeholder="Tests conformes" className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs outline-none" />
                  </div>
                  <div className="col-span-2 pt-1">
                    <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Valider maintenance préventive
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 lg:col-span-5">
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

              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 lg:col-span-7">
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
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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
                  className={`bg-white rounded-2xl shadow-sm text-left px-3.5 py-2.5 transition-all ${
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
                className="col-span-2 lg:col-span-1 rounded-2xl bg-[#9EC947] hover:brightness-95 text-slate-900 px-4 py-2.5 flex items-center justify-center gap-2 font-extrabold text-xs shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Nouvel OT</span>
              </button>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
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
                                    className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                                  >
                                    Terminer
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({ entityType: 'ot', id: o.id, label: `l'ordre de travail ${o.id}` })}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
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

        {/* VIEW 7: GUIDE DE RÉPARATION (CHATBOT + 53 CODES + GUIDES VISUELS) */}
        {activeView === 'guide' && (
          <section className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-3 items-stretch">
            {/* COLONNE GAUCHE : CHATBOT GUIDE DE RÉPARATION */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[760px] overflow-hidden">
              {/* Header Chatbot */}
              <div className="px-4 py-3 bg-gradient-to-r from-slate-900 via-slate-800 to-[#365314] text-white flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#9EC947] text-slate-900 flex items-center justify-center shrink-0 shadow-sm">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                        Guide de réparation
                      </h2>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#9EC947]/20 text-[#d9f99d] border border-[#9EC947]/40">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#9EC947]" />
                        {ERROR_CODE_GUIDES.length} codes ELISA 600
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 truncate">
                      Entrez un code erreur (ex : 401, 501, 654, 118, 215, 1042) ou un symptôme
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCheckedSteps({});
                    setMessages([
                      {
                        id: Date.now(),
                        isUser: false,
                        text: "Guide de réparation ELISA 600 prêt (53 codes d'erreur intégrés). Saisissez un code erreur (ex : 401, 501, 654, 118, 215, 1042) ou un symptôme pour afficher la panne, la cause, les étapes et les schémas.",
                      },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold border border-white/15 shrink-0 transition-colors"
                  title="Réinitialiser conversation"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Vider</span>
                </button>
              </div>

              {/* Barre de codes rapides */}
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
                <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0 mr-1">Fréquents :</span>
                {[
                  { label: '118', title: 'PEP élevé', critical: false },
                  { label: '306', title: 'Température', critical: false },
                  { label: '401', title: 'Batterie', critical: true },
                  { label: '402', title: 'Secteur', critical: false },
                  { label: '501', title: 'Débit exp.', critical: false },
                  { label: '507', title: 'Capteur O₂', critical: false },
                  { label: '654', title: 'Gaz O₂ bas', critical: false },
                  { label: '656', title: 'Air bas', critical: false },
                  { label: '105', title: 'Fuite élevée', critical: false },
                  { label: '511', title: 'CO₂', critical: false },
                  { label: 'Kit 1 an', title: 'Préventif', critical: false, kit: true },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => sendChatPrompt(chip.label)}
                    className={`shrink-0 inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border transition-all ${
                      chip.critical
                        ? 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100 font-bold'
                        : chip.kit
                          ? 'bg-lime-100 border-[#9EC947] text-lime-900 hover:brightness-95 font-bold'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-[#9EC947] hover:bg-lime-50/40 font-semibold'
                    }`}
                  >
                    <span className="font-mono">{chip.label}</span>
                    <span className="text-[10px] opacity-75 font-normal hidden sm:inline">· {chip.title}</span>
                  </button>
                ))}
              </div>

              {/* Flux de discussion */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-[#f8faf7]">
                {messages.map((m) =>
                  m.isUser ? (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#9EC947] text-slate-900 px-4 py-2 text-xs font-extrabold shadow-sm">
                        {m.text}
                      </div>
                    </div>
                  ) : (
                    <div key={m.id} className="flex justify-start">
                      <div className="w-full max-w-[96%] rounded-2xl rounded-bl-sm bg-white border border-slate-200 shadow-sm overflow-hidden text-xs">
                        {m.text ? (
                          <div className="p-4 flex items-start gap-2.5 text-slate-600 leading-relaxed">
                            <Sparkles className="w-4 h-4 text-[#65a30d] shrink-0 mt-0.5" />
                            <p>{m.text}</p>
                          </div>
                        ) : m.errorGuide ? (
                          (() => {
                            const g = m.errorGuide;
                            const isCrit = g.severity === 'critical';
                            const isWarn = g.severity === 'warning';
                            const headerBg = isCrit
                              ? 'bg-rose-50 border-b border-rose-200'
                              : isWarn
                                ? 'bg-amber-50 border-b border-amber-200'
                                : 'bg-lime-50/70 border-b border-lime-200';
                            const codeBadge = isCrit
                              ? 'bg-rose-600 text-white'
                              : isWarn
                                ? 'bg-amber-600 text-white'
                                : 'bg-slate-900 text-[#9EC947]';
                            const doneCount = g.steps.filter((_, i) => checkedSteps[`${m.id}-${i}`]).length;

                            return (
                              <div>
                                {isCrit && (
                                  <div className="bg-rose-600 text-white px-3.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5">
                                    <ShieldAlert className="w-4 h-4 shrink-0" />
                                    <span>ALERTE SÉCURITÉ : Fonctionnement sûr non garanti — basculer vers un autre ventilateur et contacter le S.A.V.</span>
                                  </div>
                                )}

                                {/* En-tête fiche code erreur */}
                                <div className={`px-4 py-3 ${headerBg} flex flex-wrap items-center justify-between gap-2`}>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`font-mono text-xs font-extrabold px-2.5 py-1 rounded-lg ${codeBadge}`}>
                                      CODE {g.code}
                                    </span>
                                    {m.matchType === 'range' && m.queriedCode && (
                                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                                        {m.queriedCode} ∈ plage {g.code}
                                      </span>
                                    )}
                                    {g.repeatedInFile && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-300 text-slate-700">
                                        Code fréquent
                                      </span>
                                    )}
                                    <span className="text-[10px] font-semibold text-slate-600">
                                      {g.category}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    {m.matchType === 'search' && m.conf && (
                                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-lime-300 text-lime-900">
                                        Pertinence : {m.conf}%
                                      </span>
                                    )}
                                    <span
                                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                                        isCrit
                                          ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                          : isWarn
                                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                            : 'bg-lime-100 text-lime-900 border border-lime-300'
                                      }`}
                                    >
                                      {isCrit ? 'Arrêt immédiat' : isWarn ? 'Précaution' : 'Contrôle'}
                                    </span>
                                  </div>
                                </div>

                                {/* Corps fiche : Panne, Symptôme, Bandeau visuel, Étapes, Schéma/Photo */}
                                <div className="p-4 space-y-3">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                                      <div className="text-[10px] font-bold uppercase text-slate-500 mb-0.5">
                                        Panne / Message d&apos;alarme
                                      </div>
                                      <div className="font-extrabold text-slate-900 text-xs sm:text-sm leading-snug">
                                        {g.panne}
                                      </div>
                                    </div>
                                    <div className="rounded-xl bg-amber-50/50 border border-amber-200/80 p-3">
                                      <div className="text-[10px] font-bold uppercase text-amber-800 mb-0.5 inline-flex items-center gap-1">
                                        <Info className="w-3 h-3" /> Symptôme / Cause
                                      </div>
                                      <div className="text-slate-800 text-xs leading-snug">
                                        {g.symptome}
                                      </div>
                                    </div>
                                  </div>

                                  <StepVisualStrip severity={g.severity} stepCount={g.steps.length} />

                                  <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-3 items-start">
                                    {/* Checklist Étapes */}
                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wide">
                                          Étapes de réparation / vérification
                                        </span>
                                        {g.steps.length > 0 && (
                                          <span className="text-[10px] font-bold text-lime-800 bg-lime-100 px-2 py-0.5 rounded-full">
                                            {doneCount}/{g.steps.length} faites
                                          </span>
                                        )}
                                      </div>
                                      {g.steps.length === 0 ? (
                                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-[11px] text-slate-600 flex items-start gap-2">
                                          <FileWarning className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                          <span>
                                            Aucune procédure n&apos;est renseignée pour ce code dans <code className="font-mono text-[10px]">panne elisa 600-1.xlsx</code>. Consultez l&apos;onglet <strong>Guides détaillés</strong> à droite ou le manuel constructeur.
                                          </span>
                                        </div>
                                      ) : (
                                        <ol className="space-y-1.5">
                                          {g.steps.map((step, idx) => {
                                            const key = `${m.id}-${idx}`;
                                            const checked = Boolean(checkedSteps[key]);
                                            return (
                                              <li
                                                key={key}
                                                onClick={() => toggleStep(key)}
                                                className={`cursor-pointer flex items-start gap-2 rounded-lg border p-2 transition-colors ${
                                                  checked
                                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900 line-through opacity-80'
                                                    : 'bg-white border-slate-200 hover:border-[#9EC947] text-slate-700'
                                                }`}
                                              >
                                                <span
                                                  className={`w-4 h-4 rounded-full font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 ${
                                                    checked ? 'bg-emerald-600 text-white' : 'bg-lime-100 text-lime-900'
                                                  }`}
                                                >
                                                  {checked ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                                                </span>
                                                <span className="leading-snug">{step}</span>
                                              </li>
                                            );
                                          })}
                                        </ol>
                                      )}
                                    </div>

                                    {/* Schéma / Photo */}
                                    <div className="space-y-2">
                                      <GuideVisualMedia
                                        kind={g.photoKind}
                                        code={g.code}
                                        label={g.photoLabel}
                                        onZoom={setLightbox}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => declareFromGuide(g)}
                                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold transition-colors"
                                      >
                                        <AlertTriangle className="w-3.5 h-3.5 text-[#9EC947]" />
                                        <span>Déclarer ce code en panne</span>
                                        <ArrowRight className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  {m.relatedCodes && m.relatedCodes.length > 0 && (
                                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                                      <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Codes liés :</span>
                                      {m.relatedCodes.map((rc) => (
                                        <button
                                          key={rc.code}
                                          type="button"
                                          onClick={() => sendChatPrompt(rc.code)}
                                          className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 hover:bg-[#9EC947]/30 border border-slate-200 hover:border-[#9EC947] text-slate-700 transition-colors"
                                        >
                                          <span className="font-mono font-bold">{rc.code}</span> · {rc.panne.slice(0, 22)}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          m.partItem && (
                            <div>
                              <div className="px-4 py-3 bg-lime-50/80 border-b border-lime-200 flex items-center justify-between gap-2">
                                <span className="font-extrabold text-slate-900 text-xs sm:text-sm">{m.partItem.label}</span>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-lime-300 text-lime-900">
                                  Fiche guide · {m.conf}%
                                </span>
                              </div>
                              <div className="p-4 space-y-3">
                                <div className="rounded-xl bg-amber-50/50 border border-amber-200/80 p-3 text-slate-800">
                                  <strong>Cause / Protocole :</strong> {m.partItem.cause}
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-3 items-start">
                                  <ol className="space-y-1.5 text-slate-700">
                                    {m.partItem.steps.map((s, idx) => (
                                      <li key={s} className="flex items-start gap-2 rounded-lg border border-slate-200 p-2 bg-white">
                                        <span className="w-4 h-4 rounded-full bg-lime-100 text-lime-900 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                                          {idx + 1}
                                        </span>
                                        <span className="leading-snug">{s}</span>
                                      </li>
                                    ))}
                                  </ol>
                                  <GuideVisualMedia
                                    kind={m.partItem.svgKind}
                                    label={m.partItem.label}
                                    onZoom={setLightbox}
                                  />
                                </div>
                                {m.partItem.videoUrl && (
                                  <div className="pt-2 border-t border-slate-100">
                                    <KitVideoPlayer
                                      url={m.partItem.videoUrl}
                                      title={m.partItem.videoTitle || m.partItem.label}
                                      onExpand={() =>
                                        setLightbox({
                                          kind: m.partItem!.svgKind,
                                          title: m.partItem!.videoTitle || m.partItem!.label,
                                          subtitle: 'Kit Maintenance 1 an',
                                          videoUrl: m.partItem!.videoUrl,
                                        })
                                      }
                                      compact
                                    />
                                  </div>
                                )}
                                {m.relatedCodes && m.relatedCodes.length > 0 && (
                                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
                                    <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Codes associés :</span>
                                    {m.relatedCodes.map((rc) => (
                                      <button
                                        key={rc.code}
                                        type="button"
                                        onClick={() => sendChatPrompt(rc.code)}
                                        className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 hover:bg-[#9EC947]/30 border border-slate-200 hover:border-[#9EC947] text-slate-700 transition-colors"
                                      >
                                        <span className="font-mono font-bold">{rc.code}</span> · {rc.panne.slice(0, 22)}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Suggestions autocomplete en direct */}
              {chatInput.trim().length > 0 && liveSuggestions.length > 0 && (
                <div className="px-3.5 py-1.5 bg-lime-50/70 border-t border-lime-200/80 flex items-center gap-1.5 overflow-x-auto shrink-0">
                  <span className="text-[10px] font-bold text-lime-900 uppercase shrink-0">Suggestions :</span>
                  {liveSuggestions.map((sg) => (
                    <button
                      key={sg.code}
                      type="button"
                      onClick={() => {
                        sendChatPrompt(sg.code);
                        setChatInput('');
                      }}
                      className="shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white border border-lime-300 hover:bg-[#9EC947] text-slate-800 transition-colors"
                    >
                      <span className="font-mono font-bold">{sg.code}</span> · {sg.panne.slice(0, 24)}
                    </button>
                  ))}
                </div>
              )}

              {/* Champ de saisie */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatInput.trim()) return;
                  sendChatPrompt(chatInput);
                  setChatInput('');
                }}
                className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Tapez un code erreur (ex : 401, 501, 654, 118, 215) ou un symptôme..."
                    className="w-full rounded-xl border border-slate-300 pl-9 pr-8 py-2.5 text-xs outline-none focus:border-[#9EC947] focus:ring-2 focus:ring-[#9EC947]/25 transition-all"
                  />
                  {chatInput && (
                    <button
                      type="button"
                      onClick={() => setChatInput('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold shadow-sm transition-all shrink-0"
                >
                  <span>Rechercher</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {/* COLONNE DROITE : INDEX CODES (53) + GUIDES + KITS + PIÈCES */}
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 flex flex-col h-[760px] overflow-hidden">
              <div className="flex flex-col gap-2.5 mb-3 shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#65a30d]" />
                    <span>Guides, Codes &amp; Pièces Visuelles</span>
                  </h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    elisa 600
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                  {(
                    [
                      { id: 'codes', label: `Codes (${ERROR_CODE_GUIDES.length})` },
                      { id: 'guides', label: 'Guides détaillés' },
                      { id: 'kits', label: 'Kit Préventif' },
                      { id: 'parts', label: 'Pièces' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setGalleryTab(t.id)}
                      className={`px-2 py-1.5 rounded-lg transition-all truncate ${
                        galleryTab === t.id ? 'bg-[#9EC947] text-slate-900 font-extrabold shadow-sm' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto pr-1 space-y-2.5">
                {galleryTab === 'codes' && (
                  <>
                    <div className="sticky top-0 z-10 bg-white pb-2 space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={codeSearch}
                          onChange={(e) => setCodeSearch(e.target.value)}
                          placeholder="Filtrer par code, panne ou symptôme..."
                          className="w-full rounded-lg border border-slate-300 pl-8 pr-2.5 py-1.5 text-xs outline-none focus:border-[#9EC947]"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {SERIES_FILTERS.map((sf) => (
                          <button
                            key={sf.id}
                            type="button"
                            onClick={() => setSeriesFilter(sf.id)}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
                              seriesFilter === sf.id
                                ? 'bg-slate-900 text-[#9EC947] border-slate-900'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-[#9EC947]'
                            }`}
                          >
                            {sf.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredCodeGuides.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">
                        Aucun code trouvé pour ce filtre.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {filteredCodeGuides.map((g) => {
                          const dotCls =
                            g.severity === 'critical'
                              ? 'bg-rose-500'
                              : g.severity === 'warning'
                                ? 'bg-amber-500'
                                : 'bg-[#65a30d]';
                          const codeBg =
                            g.severity === 'critical'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : g.severity === 'warning'
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : 'bg-lime-50 text-lime-900 border-lime-200';
                          return (
                            <button
                              key={g.code}
                              type="button"
                              onClick={() => sendChatPrompt(g.code)}
                              className="w-full text-left rounded-xl border border-slate-200 hover:border-[#9EC947] bg-white hover:bg-lime-50/30 p-2.5 transition-all flex items-start justify-between gap-2 group"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`font-mono text-[10.5px] font-extrabold px-2 py-0.5 rounded border ${codeBg}`}>
                                    {g.code}
                                  </span>
                                  <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
                                  <span className="font-bold text-slate-900 text-xs truncate">{g.panne}</span>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{g.symptome}</p>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#65a30d] shrink-0 mt-1 transition-colors" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {galleryTab === 'guides' && <GuidesPanel />}

                {galleryTab === 'kits' && (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-slate-200 hover:border-[#9EC947] p-3.5 bg-white shadow-sm space-y-3 transition-all">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-slate-900 text-xs sm:text-sm">Kit Maintenance 1 an</div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Filtre HEPA, filtre air, cellule O₂, membrane expiratoire, joints.
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-lime-100 text-lime-900 shrink-0">
                          <Video className="w-3 h-3" />
                          Vidéo
                        </span>
                      </div>

                      <KitVideoPlayer
                        url={KIT_1AN_VIDEO_URL}
                        title={KIT_1AN_VIDEO_TITLE}
                        onExpand={() =>
                          setLightbox({
                            kind: 'kit1an',
                            title: KIT_1AN_VIDEO_TITLE,
                            subtitle: 'Kit Maintenance 1 an',
                            videoUrl: KIT_1AN_VIDEO_URL,
                          })
                        }
                      />

                      <PartSvg kind="kit1an" />

                      <button
                        type="button"
                        onClick={() => sendChatPrompt('Kit maintenance préventive 1 an')}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold transition-all"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Afficher le protocole dans le chat</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {galleryTab === 'parts' && (
                  <div className="space-y-2.5">
                    {[
                      { title: "Cellule d'oxygène (O₂)", prompt: 'Alarme O2 / Cellule oxygène', svgKind: 'o2' as VisualKind },
                      { title: 'Capteur de débit expiratoire', prompt: 'Erreur capteur de débit', svgKind: 'debit' as VisualKind },
                      { title: 'Capteur de pression différentielle', prompt: 'Alarme capteur de pression', svgKind: 'pression' as VisualKind },
                      { title: 'Valve expiratoire & Membrane', prompt: 'Fuite valve expiratoire', svgKind: 'valve' as VisualKind },
                      { title: 'Batterie Li-Ion Interne & Secteur', prompt: 'Batterie faible', svgKind: 'batterie' as VisualKind },
                      { title: 'Capteur & Cuvette CO₂', prompt: 'Capteur CO2 défectueux', svgKind: 'co2' as VisualKind },
                      { title: 'Température & Refroidissement', prompt: 'Capteur de température', svgKind: 'temp' as VisualKind },
                      { title: 'Alimentation Gaz O₂ / Air', prompt: 'Alimentation O2 pression basse', svgKind: 'gaz' as VisualKind },
                      { title: 'Unité de commande & Carte mère', prompt: 'Défaut alimentation carte mère', svgKind: 'carte' as VisualKind },
                    ].map((p) => (
                      <div
                        key={p.title}
                        onClick={() => sendChatPrompt(p.prompt)}
                        className="cursor-pointer rounded-xl border border-slate-200 hover:border-[#9EC947] p-3 bg-white hover:bg-lime-50/30 transition-all"
                      >
                        <div className="font-extrabold text-slate-900 text-xs mb-2">{p.title}</div>
                        <PartSvg kind={p.svgKind} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      {/* FOOTER */}
      <footer className="mt-2 pt-3 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Medizin-Technik Service • GMAO &amp; Guide de réparation dédié — Löwenstein Medical ELISA 600</span>
        <span>Base codes : panne elisa 600-1.xlsx ({ERROR_CODE_GUIDES.length} entrées)</span>
      </footer>

      {/* LIGHTBOX ZOOM MODAL */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-sm p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setLightbox(null); }}
        >
          <div className={`bg-white rounded-2xl ${lightbox.videoUrl ? 'max-w-3xl' : 'max-w-2xl'} w-full p-5 shadow-2xl border border-slate-200 space-y-3`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">{lightbox.title}</h3>
                {lightbox.subtitle && (
                  <p className="text-xs font-mono font-bold text-[#4c7d11]">{lightbox.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {lightbox.videoUrl ? (
              <KitVideoPlayer url={lightbox.videoUrl} title={lightbox.title} />
            ) : lightbox.photoUrl ? (
              <img src={lightbox.photoUrl} alt={lightbox.title} className="w-full max-h-[65vh] object-contain rounded-xl border border-slate-200 bg-slate-50" />
            ) : (
              <PartSvg kind={lightbox.kind} large />
            )}
          </div>
        </div>
      )}

      {/* UNIVERSAL DELETE MODAL */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setPendingDelete(null); }}
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-5 text-center shadow-2xl border border-slate-200">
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
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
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
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm sm:text-base font-bold text-slate-900">Clôturer la panne</h3>
              <button type="button" onClick={() => setResolveTarget(null)} className="p-1 rounded text-slate-400 hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5 mb-3 border border-slate-200">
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-[#9EC947]"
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs outline-none focus:border-[#9EC947]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setResolveTarget(null)} className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Annuler
                </button>
                <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">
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
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-slate-200">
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
                <select value={otEquip} onChange={(e) => setOtEquip(e.target.value)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none">
                  {appState.equipements.map((eq) => (
                    <option key={eq.sn} value={eq.sn}>{eq.nom} ({eq.sn})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Titre de l&apos;intervention *</label>
                <input type="text" required value={otTitre} onChange={(e) => setOtTitre(e.target.value)} placeholder="Ex: Remplacement cellule O₂" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Priorité *</label>
                  <select value={otPriorite} onChange={(e) => setOtPriorite(e.target.value as Gravite)} className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none">
                    <option value="Normale">Normale</option>
                    <option value="Haute">Haute</option>
                    <option value="Urgente">Urgente</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Échéance *</label>
                  <input type="date" required value={otEcheance} onChange={(e) => setOtEcheance(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Technicien *</label>
                <input type="text" required value={otTech} onChange={(e) => setOtTech(e.target.value)} placeholder="Ex: M. Ben Ali" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none" />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setIsNewOtOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Annuler
                </button>
                <button type="submit" className="px-3.5 py-1.5 rounded-lg bg-[#9EC947] hover:brightness-95 text-slate-900 text-xs font-extrabold">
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
              ? 'bg-slate-900 text-white'
              : t.type === 'warning'
                ? 'bg-amber-600 text-white'
                : t.type === 'danger'
                  ? 'bg-rose-600 text-white'
                  : 'bg-[#9EC947] text-slate-900';
          return (
            <div key={t.id} className={`pointer-events-auto ${cls} px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2`}>
              {t.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              {t.type === 'danger' && <Trash2 className="w-4 h-4 shrink-0" />}
              {t.type === 'warning' && <AlertTriangle className="w-4 h-4 shrink-0" />}
              {t.type === 'info' && <Info className="w-4 h-4 shrink-0" />}
              <span>{t.msg}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
