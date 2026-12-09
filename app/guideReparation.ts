// guideReparation.ts
// Guide de réparation Leon plus : pannes, remplacements, maintenance préventive, codes d'erreur.
// Images : copier le dossier guide_reparation/images dans votre projet (ex. public/images/).

export const IMAGE_BASE = "/";

export type NoteLevel = "avertissement" | "attention" | "remarque";

export interface Note {
  level: NoteLevel;
  text: string;
}

export interface Figure {
  file: string; // nom du fichier dans IMAGE_BASE
  caption: string;
}

export type SectionId =
  | "capteur-debit"
  | "valve-expiratoire"
  | "valve-inspiratoire"
  | "batterie"
  | "grille-ventilation"
  | "raccords-gaz"
  | "capteurs-electrovannes"
  | "cartes";

export interface RepairGuide {
  id: SectionId;
  title: string;
  symptoms: string[];
  parts: string[];
  figures: Figure[];
  notes: Note[];
  steps: string[];
  /** Points à confirmer avec le manuel de service. */
  toVerify?: string[];
}

export interface MaintenanceTask {
  item: string;
  action: string;
  frequency: string;
  toVerify: boolean;
}

export interface ErrorCodeEntry {
  code: string; // à compléter avec les codes réels du manuel de service
  message: string;
  probableCause: string;
  action: string;
  guide: SectionId;
}

// ---------------------------------------------------------------------
// Consignes générales
// ---------------------------------------------------------------------
export const generalSafety: Note[] = [
  {
    level: "avertissement",
    text:
      "Avant toute intervention : mettre hors tension, débrancher le secteur, retirer la ou les batteries, attendre la décharge des condensateurs. Ne jamais intervenir sur un appareil connecté à un patient.",
  },
  {
    level: "attention",
    text:
      "Toute pièce endommagée ou déformée doit être remplacée. Vérifier que toutes les pièces sont parfaitement sèches avant le remontage.",
  },
];

export const tools: string[] = [
  "Tournevis cruciforme (PH) et plat",
  "Clé plate de 22 mm",
  "Bracelet antistatique (ESD) et tapis de travail",
  "Multimètre, fer à souder",
  "Bagues d'étanchéité, membranes, filtres et joints neufs",
  "Solution de nettoyage/désinfection validée par le constructeur",
];

// ---------------------------------------------------------------------
// Guides de remplacement
// ---------------------------------------------------------------------
export const repairGuides: RepairGuide[] = [
  {
    id: "capteur-debit",
    title: "Capteur de débit expiratoire",
    symptoms: [
      "Mesure de débit/volume expiratoire erronée",
      "Alarme de débit",
      "Condensation sur le capteur",
      "Fuite au raccord",
    ],
    parts: ["Plaque d'étanchéité (élément chauffant)", "Bague d'étanchéité du capteur"],
    figures: [
      { file: "img04_capteur_debit_plaque_chauffante.jpg", caption: "Plaque de l'élément chauffant" },
      { file: "img01_capteur_debit_bague_marquage.jpg", caption: "Bague d'étanchéité et grille interne" },
      { file: "img02_capteur_debit_bague_detail.jpg", caption: "Détail de la bague" },
    ],
    notes: [{ level: "attention", text: "Veiller à ce que toutes les pièces soient parfaitement sèches." }],
    steps: [
      "Retirer le bloc de valves de l'appareil et extraire le capteur de débit expiratoire.",
      "Déposer la plaque d'étanchéité de l'élément chauffant et la bague d'étanchéité.",
      "Inspecter : pièce fissurée, déformée, jaunie ou sale → remplacement.",
      "Monter la bague neuve en veillant à son bon positionnement ; remettre la plaque.",
      "Remonter, puis test de fuite et calibration du capteur de débit.",
    ],
  },
  {
    id: "valve-expiratoire",
    title: "Valve expiratoire (membrane PEP)",
    symptoms: ["PEP instable ou non maintenue", "Fuite expiratoire", "Autotest valve en échec"],
    parts: ["Membrane PEP (membrane + plaque + disque silicone)", "Bague d'étanchéité"],
    figures: [
      { file: "img06_valve_membrane_vue_dessus.jpg", caption: "Valve expiratoire, vue de dessus" },
      { file: "img09_manuel_p4_valve_expiratoire.jpg", caption: "Repères du manuel" },
      { file: "img03_valve_vue_laterale_bague.jpg", caption: "Position de la bague d'étanchéité" },
    ],
    notes: [
      {
        level: "avertissement",
        text:
          "Il est interdit de démonter la membrane PEP en trois parties : elle se remplace en bloc.",
      },
    ],
    steps: [
      "Extraire la valve expiratoire du bloc de valves.",
      "Retirer la membrane PEP complète et la bague d'étanchéité.",
      "Contrôler l'état de la membrane (déchirure, déformation) et de l'assise.",
      "Poser la membrane PEP neuve, puis la bague neuve correctement positionnée.",
      "Remonter et effectuer le test de fuite.",
    ],
  },
  {
    id: "valve-inspiratoire",
    title: "Valve inspiratoire",
    symptoms: ["Volume/pression inspiratoire incorrects", "Fuite inspiratoire", "Bruit anormal"],
    parts: [
      "Membrane avec plaque métallique",
      "Membrane de respiration libre",
      "Cage de soupape avec soupape en champignon",
    ],
    figures: [
      { file: "img10_manuel_p37_inserts_usage_multiple.jpg", caption: "Inserts à usage multiple (manuel)" },
      { file: "img19_manuel_p10_nettoyage_composants.jpg", caption: "Composants (manuel)" },
      { file: "img18_manuel_p12_inspection_visuelle.jpg", caption: "Inspection visuelle après traitement" },
    ],
    notes: [
      { level: "avertissement", text: "Ne pas retirer la plaque métallique de la membrane pour le nettoyage." },
    ],
    steps: [
      "Retirer la cage de soupape et la membrane de respiration libre.",
      "Déposer la membrane avec plaque métallique.",
      "Contrôle visuel de chaque pièce ; remplacer toute pièce douteuse.",
      "Remonter dans l'ordre inverse, puis test de fuite.",
    ],
  },
  {
    id: "batterie",
    title: "Batterie",
    symptoms: ["Autonomie réduite", "Alarme batterie", "Arrêt dès que le secteur est coupé"],
    parts: ["Batterie Li-ion RRC2054-2, 14,4 V, 6900 mAh, 99,4 Wh (réf. Löwenstein ES-370800)"],
    figures: [
      { file: "img16_batterie_face.jpg", caption: "Batterie, face avant" },
      { file: "img15_batterie_dos.jpg", caption: "Batterie, dos" },
      { file: "img20_manuel_p4_remplacement_batterie.jpg", caption: "Remplacement (manuel)" },
    ],
    notes: [
      { level: "remarque", text: "Une seule batterie peut être placée dans l'un ou l'autre des deux compartiments." },
    ],
    steps: [
      "Appareil éteint et débranché, dévisser les deux vis moletées et ouvrir le couvercle de la face arrière.",
      "Retirer l'ancienne batterie par la languette.",
      "Insérer la batterie neuve jusqu'à la butée (le guidage empêche de se tromper de position).",
      "Refermer le couvercle, brancher le secteur, vérifier charge et indication de niveau.",
    ],
  },
  {
    id: "grille-ventilation",
    title: "Filtre / grille de ventilation (face arrière)",
    symptoms: ["Échauffement", "Alarme température", "Ventilateur bruyant", "Grille encrassée"],
    parts: ["Grille de ventilation / filtre"],
    figures: [{ file: "img14_face_arriere_grille_ventilation.jpg", caption: "Face arrière" }],
    notes: [],
    steps: [
      "Mettre hors tension et débrancher.",
      "Déposer la grille, nettoyer ou remplacer le filtre selon son état.",
      "Remonter la grille ; vérifier que l'air circule librement.",
    ],
    toVerify: ["Méthode de dépose de la grille"],
  },
  {
    id: "raccords-gaz",
    title: "Raccords d'entrée AIR / O2 et filtres frittés",
    symptoms: ["Alarme alimentation gaz", "Débit insuffisant", "Mélange O2 incorrect", "Particules ou humidité dans le circuit"],
    parts: ["Filtre fritté", "Joint torique"],
    figures: [{ file: "img13_raccords_air_o2_filtre_fritte.jpg", caption: "Raccords AIR et O2" }],
    notes: [],
    steps: [
      "Couper l'arrivée des gaz et purger la pression.",
      "Dévisser le raccord (clé plate), retirer le filtre fritté et le joint torique.",
      "Remplacer le filtre fritté s'il est colmaté et changer le joint torique.",
      "Remonter, ouvrir les gaz et contrôler l'étanchéité.",
    ],
  },
  {
    id: "capteurs-electrovannes",
    title: "Capteurs de pression et électrovannes",
    symptoms: ["Erreurs de pression", "Dérive de mesure", "Valve pneumatique qui ne commute pas"],
    parts: ["Capteur différentiel All Sensors DLVR (SAL08)", "Électrovanne Bürkert 6144 (24 V, 0,8 W)"],
    figures: [{ file: "img17_capteurs_pression_electrovannes.jpg", caption: "Modules capteur et électrovanne" }],
    notes: [],
    steps: [
      "Déconnecter le connecteur du module et les tuyaux (repérer leur position).",
      "Dévisser la vis de fixation et déposer le module.",
      "Monter le module neuf, rebrancher tuyaux et connecteur.",
      "Lancer l'autotest et la calibration des capteurs.",
    ],
  },
  {
    id: "cartes",
    title: "Cartes électroniques",
    symptoms: ["Démarrage impossible", "Écran noir", "Redémarrages", "Erreurs de communication ou d'alimentation"],
    parts: ["Carte d'alimentation", "Carte mère (microcontrôleur ARM, pile bouton)"],
    figures: [
      { file: "img11_carte_alimentation.jpg", caption: "Carte d'alimentation" },
      { file: "img12_carte_mere.jpg", caption: "Carte mère" },
    ],
    notes: [
      {
        level: "avertissement",
        text:
          "Bracelet ESD obligatoire. Photographier le câblage avant déconnexion ; ne jamais débrancher un connecteur sous tension.",
      },
    ],
    steps: [
      "Mesurer les tensions d'alimentation pour isoler la carte défaillante (alimentation avant carte mère).",
      "Débrancher les connecteurs repérés, retirer les vis de fixation.",
      "Remplacer la carte, remettre la pile bouton si nécessaire, refixer les câbles (ferrite et serre-câble).",
      "Contrôle/mise à jour logicielle puis calibration.",
    ],
  },
];

// ---------------------------------------------------------------------
// Maintenance préventive (périodicités indicatives)
// ---------------------------------------------------------------------
export const preventiveMaintenance: MaintenanceTask[] = [
  { item: "Membranes, bagues (valves, capteur de débit)", action: "Contrôle visuel, remplacement si endommagées", frequency: "À chaque cycle de traitement", toVerify: false },
  { item: "Inserts à usage multiple", action: "Nettoyage/désinfection/stérilisation avant chaque emploi", frequency: "À chaque patient", toVerify: false },
  { item: "Inserts à usage unique", action: "Remplacement (ne pas retraiter)", frequency: "Selon manuel", toVerify: true },
  { item: "Batterie", action: "Test de charge / autonomie", frequency: "Annuel", toVerify: true },
  { item: "Grille / filtre de ventilation", action: "Nettoyage ou remplacement", frequency: "Annuel", toVerify: true },
  { item: "Filtres frittés AIR/O2", action: "Contrôle, remplacement si colmatés", frequency: "Annuel", toVerify: true },
  { item: "Capteurs et valves", action: "Calibration et test de fuite", frequency: "Annuel", toVerify: true },
  { item: "Pile bouton carte mère", action: "Contrôle / remplacement", frequency: "Selon constructeur", toVerify: true },
  { item: "Sécurité électrique", action: "Mesures de conformité", frequency: "Annuel", toVerify: true },
];

// ---------------------------------------------------------------------
// Codes d'erreur : MODÈLE. Remplacer "XXX-n" par les vrais codes du manuel de service.
// ---------------------------------------------------------------------
export const errorCodes: ErrorCodeEntry[] = [
  { code: "XXX-1", message: "Défaut capteur de débit", probableCause: "Bague/plaque usée, condensation, capteur défectueux", action: "Remplacer bague et plaque, recalibrer", guide: "capteur-debit" },
  { code: "XXX-2", message: "Fuite valve expiratoire", probableCause: "Membrane PEP ou bague endommagée", action: "Remplacer membrane PEP / bague", guide: "valve-expiratoire" },
  { code: "XXX-3", message: "Défaut valve inspiratoire", probableCause: "Membrane ou soupape usée", action: "Remplacer les pièces, test de fuite", guide: "valve-inspiratoire" },
  { code: "XXX-4", message: "Défaut batterie", probableCause: "Batterie usée ou mal insérée", action: "Réinsérer ou remplacer la batterie", guide: "batterie" },
  { code: "XXX-5", message: "Température élevée", probableCause: "Grille/filtre encrassé", action: "Nettoyer ou remplacer le filtre", guide: "grille-ventilation" },
  { code: "XXX-6", message: "Pression gaz AIR/O2", probableCause: "Filtre fritté colmaté", action: "Remplacer filtre et joint", guide: "raccords-gaz" },
  { code: "XXX-7", message: "Erreur capteur de pression", probableCause: "Capteur dérivé ou déconnecté", action: "Remplacer/recalibrer le module", guide: "capteurs-electrovannes" },
  { code: "XXX-8", message: "Défaut carte / alimentation", probableCause: "Carte défaillante", action: "Mesures puis remplacement", guide: "cartes" },
];

export const postRepairChecks: string[] = [
  "Contrôle visuel : pièces présentes, intactes et sèches",
  "Autotest et test de fuite du circuit respiratoire",
  "Calibration des capteurs concernés",
  "Test de sécurité électrique puis consignation (date, pièces remplacées, code d'erreur initial)",
];

// ---------------------------------------------------------------------
// Fonctions utilitaires
// ---------------------------------------------------------------------
export const imageUrl = (file: string): string => IMAGE_BASE + file;

export const getGuide = (id: SectionId): RepairGuide | undefined =>
  repairGuides.find((g) => g.id === id);

const normalize = (s: string): string => s.trim().toUpperCase().replace(/\s+/g, "");

/** Saisir le code affiché à l'écran → fiche d'erreur + guide de réparation associé. */
export function lookupErrorCode(
  input: string
): { entry: ErrorCodeEntry; guide: RepairGuide } | null {
  const entry = errorCodes.find((e) => normalize(e.code) === normalize(input));
  if (!entry) return null;
  const guide = getGuide(entry.guide);
  return guide ? { entry, guide } : null;
}

/** Recherche libre dans les symptômes, titres et pièces. */
export function searchGuides(query: string): RepairGuide[] {
  const q = query.trim().toLowerCase();
  if (!q) return repairGuides;
  return repairGuides.filter((g) =>
    [g.title, ...g.symptoms, ...g.parts].some((t) => t.toLowerCase().includes(q))
  );
}

// Exemple d'utilisation :
// const r = lookupErrorCode("XXX-4");
// if (r) { console.log(r.guide.title); r.guide.steps.forEach((s, i) => console.log(`${i + 1}. ${s}`)); }
