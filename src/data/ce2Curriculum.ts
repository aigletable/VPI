import type {
  LsuCycle2Level,
  LsuPeriodicLevel,
  SchoolPeriodId,
} from '../types/workspace';

export const SCHOOL_PERIODS: {
  id: SchoolPeriodId;
  label: string;
  shortLabel: string;
}[] = [
  { id: 'P1', label: 'Période 1 (Sept. – Oct.)', shortLabel: 'P1' },
  { id: 'P2', label: 'Période 2 (Nov. – Déc.)', shortLabel: 'P2' },
  { id: 'P3', label: 'Période 3 (Janv. – Fév.)', shortLabel: 'P3' },
  { id: 'P4', label: 'Période 4 (Mars – Avr.)', shortLabel: 'P4' },
  { id: 'P5', label: 'Période 5 (Mai – Juil.)', shortLabel: 'P5' },
];

export const CE2_SCHEDULE_GUARDRAILS = {
  weeklyHours: 24,
  annualHours: 864,
  maxDailyMinutes: 330, // 5h30
  maxHalfDayMinutes: 210, // 3h30
  minLunchBreakMinutes: 90, // 1h30
};

export interface Ce2WeeklyQuota {
  id: string;
  discipline: string;
  weeklyLabel: string;
  weeklyMinutes: number;
  annualHours: number;
  note?: string;
  colorHex: string;
}

export const CE2_WEEKLY_QUOTAS: Ce2WeeklyQuota[] = [
  {
    id: 'francais',
    discipline: 'Français',
    weeklyLabel: '8 h',
    weeklyMinutes: 480,
    annualHours: 288,
    colorHex: '#4f46e5',
  },
  {
    id: 'maths',
    discipline: 'Mathématiques',
    weeklyLabel: '5 h',
    weeklyMinutes: 300,
    annualHours: 180,
    colorHex: '#0284c7',
  },
  {
    id: 'eps',
    discipline: 'Éducation physique et sportive (EPS)',
    weeklyLabel: '3 h',
    weeklyMinutes: 180,
    annualHours: 108,
    colorHex: '#10b981',
  },
  {
    id: 'qlm',
    discipline: 'Questionner le monde',
    weeklyLabel: '2 h 30',
    weeklyMinutes: 150,
    annualHours: 90,
    note: 'Inclut le temps commun avec l’EMC',
    colorHex: '#0d9488',
  },
  {
    id: 'emc',
    discipline: 'Enseignement moral et civique (EMC)',
    weeklyLabel: '1 h',
    weeklyMinutes: 60,
    annualHours: 36,
    note: 'Dont 0 h 30 de pratique orale (débat, conseil de classe)',
    colorHex: '#d97706',
  },
  {
    id: 'arts',
    discipline: 'Enseignements artistiques',
    weeklyLabel: '2 h',
    weeklyMinutes: 120,
    annualHours: 72,
    note: 'Arts plastiques & Éducation musicale',
    colorHex: '#e11d48',
  },
  {
    id: 'lve',
    discipline: 'Langues vivantes (étrangères ou régionales)',
    weeklyLabel: '1 h 30',
    weeklyMinutes: 90,
    annualHours: 54,
    colorHex: '#7c3aed',
  },
];

export interface Ce2Competency {
  id: string;
  subjectId: string;
  label: string;
  subdomain: string;
}

export interface Ce2CurriculumSubdomain {
  id: string;
  title: string;
  competencies: Ce2Competency[];
}

export interface Ce2CurriculumDomain {
  id: string;
  discipline: string;
  weeklyHours: string;
  annualHours: number;
  colorHex: string;
  workedSkills?: string[];
  subdomains: Ce2CurriculumSubdomain[];
}

export const CE2_CURRICULUM_DOMAINS: Ce2CurriculumDomain[] = [
  {
    id: 'dom_francais',
    discipline: 'Français',
    weeklyHours: '8 h',
    annualHours: 288,
    colorHex: '#4f46e5',
    subdomains: [
      {
        id: 'fr_sub_lecture',
        title: 'Lecture & Culture littéraire et artistique',
        competencies: [
          {
            id: 'ce2_fr_lec_1',
            subjectId: 'fr_lecture',
            subdomain: 'Lecture',
            label: 'Lire avec fluidité et justesse un texte adapté au CE2 (fluence et prosodie)',
          },
          {
            id: 'ce2_fr_lec_2',
            subjectId: 'fr_lecture',
            subdomain: 'Lecture',
            label: 'Comprendre un texte littéraire ou documentaire et repérer l’implicite simple',
          },
          {
            id: 'ce2_fr_lec_3',
            subjectId: 'fr_lecture',
            subdomain: 'Culture littéraire',
            label: 'Mettre en réseau des œuvres de littérature jeunesse, contes, récits et poèmes',
          },
        ],
      },
      {
        id: 'fr_sub_ecrit',
        title: 'Écriture & Production d’écrits',
        competencies: [
          {
            id: 'ce2_fr_ecr_1',
            subjectId: 'fr_ecrit',
            subdomain: 'Écriture',
            label: 'Copier sans erreur un texte d’une dizaine de lignes en écriture cursive soignée',
          },
          {
            id: 'ce2_fr_ecr_2',
            subjectId: 'fr_ecrit',
            subdomain: 'Écriture',
            label: 'Rédiger un texte cohérent (récit, lettre, dialogue, portrait) en révisant son écrit',
          },
        ],
      },
      {
        id: 'fr_sub_grammaire',
        title: 'Grammaire & Manipulation de la phrase',
        competencies: [
          {
            id: 'ce2_fr_gram_1',
            subjectId: 'fr_grammaire',
            subdomain: 'Grammaire',
            label: 'Identifier le verbe conjugué, son sujet et les compléments du verbe / de phrase',
          },
          {
            id: 'ce2_fr_gram_2',
            subjectId: 'fr_grammaire',
            subdomain: 'Grammaire',
            label: 'Repérer les groupes nominaux (déterminant, nom, adjectif) et groupes verbaux',
          },
          {
            id: 'ce2_fr_gram_3',
            subjectId: 'fr_grammaire',
            subdomain: 'Grammaire',
            label: 'Manipuler des phrases (types, formes affirmative/négative, expansions, substitutions)',
          },
        ],
      },
      {
        id: 'fr_sub_ortho',
        title: 'Orthographe grammaticale & Conjugaison',
        competencies: [
          {
            id: 'ce2_fr_ort_1',
            subjectId: 'fr_ortho',
            subdomain: 'Orthographe',
            label: 'Respecter les accords dans le groupe nominal (genre et nombre) et sujet-verbe',
          },
          {
            id: 'ce2_fr_ort_2',
            subjectId: 'fr_ortho',
            subdomain: 'Conjugaison',
            label: 'Maîtriser les régularités de conjugaison (présent, futur, imparfait, passé composé)',
          },
          {
            id: 'ce2_fr_ort_3',
            subjectId: 'fr_ortho',
            subdomain: 'Orthographe',
            label: 'Orthographier le lexique courant et les homophones grammaticaux usuels sous la dictée',
          },
        ],
      },
      {
        id: 'fr_sub_vocab',
        title: 'Vocabulaire & Lexique',
        competencies: [
          {
            id: 'ce2_fr_voc_1',
            subjectId: 'fr_vocab',
            subdomain: 'Vocabulaire',
            label: 'Structurer le lexique (familles de mots, préfixes/suffixes, synonymes, antonymes)',
          },
          {
            id: 'ce2_fr_voc_2',
            subjectId: 'fr_vocab',
            subdomain: 'Vocabulaire',
            label: 'Utiliser l’ordre alphabétique et le dictionnaire pour trouver le sens d’un mot',
          },
        ],
      },
      {
        id: 'fr_sub_oral',
        title: 'Langage oral',
        competencies: [
          {
            id: 'ce2_fr_ora_1',
            subjectId: 'fr_oral',
            subdomain: 'Oral',
            label: 'Écouter pour comprendre un message oral, un récit ou une consigne complexe',
          },
          {
            id: 'ce2_fr_ora_2',
            subjectId: 'fr_oral',
            subdomain: 'Oral',
            label: 'Prendre la parole devant la classe, réciter et justifier son point de vue',
          },
        ],
      },
    ],
  },
  {
    id: 'dom_maths',
    discipline: 'Mathématiques',
    weeklyHours: '5 h',
    annualHours: 180,
    colorHex: '#0284c7',
    workedSkills: [
      'Chercher',
      'Modéliser',
      'Représenter',
      'Raisonner',
      'Calculer',
      'Communiquer',
    ],
    subdomains: [
      {
        id: 'math_sub_nombres',
        title: 'Nombres entiers & Numération (jusqu’à 10 000)',
        competencies: [
          {
            id: 'ce2_m_nb_1',
            subjectId: 'math_nombres',
            subdomain: 'Nombres',
            label: 'Lire, écrire, décomposer, comparer et ranger les nombres jusqu’à 10 000',
          },
          {
            id: 'ce2_m_nb_2',
            subjectId: 'math_nombres',
            subdomain: 'Nombres',
            label: 'Comprendre la valeur des chiffres selon leur rang (U, D, C, M)',
          },
        ],
      },
      {
        id: 'math_sub_calcul',
        title: 'Calcul mental, en ligne & posé',
        competencies: [
          {
            id: 'ce2_m_cal_1',
            subjectId: 'math_calcul',
            subdomain: 'Calcul',
            label: 'Mémoriser les faits numériques (tables d’addition et de multiplication 2 à 9)',
          },
          {
            id: 'ce2_m_cal_2',
            subjectId: 'math_calcul',
            subdomain: 'Calcul',
            label: 'Maîtriser le calcul posé (addition, soustraction avec retenue, multiplication)',
          },
          {
            id: 'ce2_m_cal_3',
            subjectId: 'math_calcul',
            subdomain: 'Calcul',
            label: 'Utiliser des procédures de calcul mental et réfléchi sur les grands nombres',
          },
        ],
      },
      {
        id: 'math_sub_prob',
        title: 'Résolution de problèmes & Organisation de données',
        competencies: [
          {
            id: 'ce2_m_prb_1',
            subjectId: 'math_prob',
            subdomain: 'Problèmes',
            label: 'Résoudre des problèmes à une ou plusieurs étapes (additifs, multiplicatifs, partage)',
          },
          {
            id: 'ce2_m_prb_2',
            subjectId: 'math_prob',
            subdomain: 'Données',
            label: 'Lire et exploiter des tableaux et graphiques pour résoudre un problème',
          },
        ],
      },
      {
        id: 'math_sub_mesures',
        title: 'Grandeurs et mesures',
        competencies: [
          {
            id: 'ce2_m_mes_1',
            subjectId: 'math_mesures',
            subdomain: 'Grandeurs & Mesures',
            label: 'Mesurer et convertir longueurs (mm, cm, m, km), masses (g, kg) et contenances (L)',
          },
          {
            id: 'ce2_m_mes_2',
            subjectId: 'math_mesures',
            subdomain: 'Grandeurs & Mesures',
            label: 'Lire l’heure, calculer des durées et manipuler la monnaie (euros et centimes)',
          },
        ],
      },
      {
        id: 'math_sub_geom',
        title: 'Espace et géométrie',
        competencies: [
          {
            id: 'ce2_m_geo_1',
            subjectId: 'math_geom',
            subdomain: 'Géométrie',
            label: 'Utiliser règle, équerre et compas pour tracer angle droit, figures planes et cercles',
          },
          {
            id: 'ce2_m_geo_2',
            subjectId: 'math_geom',
            subdomain: 'Géométrie',
            label: 'Reconnaître, décrire et reproduire solides usuels et axes de symétrie',
          },
        ],
      },
    ],
  },
  {
    id: 'dom_qlm',
    discipline: 'Questionner le monde',
    weeklyHours: '2 h 30',
    annualHours: 90,
    colorHex: '#0d9488',
    workedSkills: [
      'Pratiquer des démarches scientifiques',
      'Imaginer et réaliser',
      'S’approprier des outils et méthodes',
      'Pratiquer des langages',
      'Mobiliser des outils numériques',
      'Adopter un comportement éthique et responsable',
      'Se situer dans l’espace et dans le temps',
    ],
    subdomains: [
      {
        id: 'qlm_sub_vivant',
        title: 'Le vivant, la matière et les objets techniques',
        competencies: [
          {
            id: 'ce2_qlm_viv_1',
            subjectId: 'qlm_vivant',
            subdomain: 'Vivant & Matière',
            label: 'Identifier les changements d’états de la matière et les besoins des êtres vivants',
          },
          {
            id: 'ce2_qlm_viv_2',
            subjectId: 'qlm_vivant',
            subdomain: 'Objets techniques',
            label: 'Réaliser un objet ou un circuit simple et utiliser des outils numériques adaptés',
          },
        ],
      },
      {
        id: 'qlm_sub_temps_espace',
        title: 'L’espace, le temps & Les organisations du monde',
        competencies: [
          {
            id: 'ce2_qlm_tps_1',
            subjectId: 'qlm_temps',
            subdomain: 'Temps',
            label: 'Se repérer dans le temps long et comparer les modes de vie à différentes époques',
          },
          {
            id: 'ce2_qlm_tps_2',
            subjectId: 'qlm_temps',
            subdomain: 'Espace',
            label: 'Lire plans, cartes et globes pour situer son espace vécu, la France et les continents',
          },
        ],
      },
    ],
  },
  {
    id: 'dom_emc',
    discipline: 'EMC & Éducations transversales (EVAR / EMI)',
    weeklyHours: '1 h',
    annualHours: 36,
    colorHex: '#d97706',
    subdomains: [
      {
        id: 'emc_sub_citoyen',
        title: 'Programme renouvelé Cycle 2, EVAR, EMI & Protection de l’enfance',
        competencies: [
          {
            id: 'ce2_emc_1',
            subjectId: 'emc',
            subdomain: 'EMC',
            label: 'Respecter les règles collectives, écouter autrui et participer aux débats/conseils',
          },
          {
            id: 'ce2_emc_2',
            subjectId: 'emc',
            subdomain: 'Valeurs & EVAR/EMI',
            label: 'Connaître les valeurs de la République, respecter autrui (EVAR) et s’informer (EMI)',
          },
        ],
      },
    ],
  },
  {
    id: 'dom_lve',
    discipline: 'Langues vivantes (étrangères ou régionales)',
    weeklyHours: '1 h 30',
    annualHours: 54,
    colorHex: '#7c3aed',
    subdomains: [
      {
        id: 'lve_sub_comm',
        title: 'Compréhension, expression orale & culture',
        competencies: [
          {
            id: 'ce2_lve_1',
            subjectId: 'anglais',
            subdomain: 'Langues vivantes',
            label: 'Comprendre des consignes, mots familiers et expressions courtes à l’oral',
          },
          {
            id: 'ce2_lve_2',
            subjectId: 'anglais',
            subdomain: 'Langues vivantes',
            label: 'S’exprimer oralement en continu, prendre part à un dialogue et découvrir la culture',
          },
        ],
      },
    ],
  },
  {
    id: 'dom_eps',
    discipline: 'Éducation physique et sportive (EPS)',
    weeklyHours: '3 h',
    annualHours: 108,
    colorHex: '#10b981',
    subdomains: [
      {
        id: 'eps_sub_apsa',
        title: 'Activités motrices, règles & santé',
        competencies: [
          {
            id: 'ce2_eps_1',
            subjectId: 'eps',
            subdomain: 'EPS',
            label: 'Produire une performance mesurée, adapter ses déplacements et entretenir sa santé',
          },
          {
            id: 'ce2_eps_2',
            subjectId: 'eps',
            subdomain: 'EPS',
            label: 'Partager des règles, assumer des rôles (arbitre, observateur) et s’exprimer par le corps',
          },
        ],
      },
    ],
  },
  {
    id: 'dom_arts',
    discipline: 'Enseignements artistiques',
    weeklyHours: '2 h',
    annualHours: 72,
    colorHex: '#e11d48',
    subdomains: [
      {
        id: 'arts_sub_plastique',
        title: 'Arts plastiques & Éducation musicale',
        competencies: [
          {
            id: 'ce2_art_1',
            subjectId: 'arts',
            subdomain: 'Arts plastiques',
            label: 'Expérimenter, produire, mettre en œuvre un projet et verbaliser sa démarche',
          },
          {
            id: 'ce2_art_2',
            subjectId: 'arts',
            subdomain: 'Éducation musicale',
            label: 'Chanter, écouter, analyser des œuvres et situer un lieu ou contexte artistique',
          },
        ],
      },
    ],
  },
];

export interface SocleDomain {
  id: string;
  code: string;
  title: string;
  components: string[];
  linkedSubjectIds: string[];
}

export const SOCLE_COMMUN_CYCLE2: SocleDomain[] = [
  {
    id: 'socle_d1',
    code: 'Domaine 1',
    title: 'Les langages pour penser et communiquer',
    components: [
      'Comprendre, s’exprimer en utilisant la langue française à l’oral et à l’écrit',
      'Comprendre, s’exprimer en utilisant une langue étrangère ou régionale',
      'Comprendre, s’exprimer en utilisant les langages mathématiques, scientifiques et informatiques',
      'Comprendre, s’exprimer en utilisant les langages des arts et du corps',
    ],
    linkedSubjectIds: [
      'fr_lecture',
      'fr_ecrit',
      'fr_grammaire',
      'fr_ortho',
      'fr_vocab',
      'fr_oral',
      'anglais',
      'math_nombres',
      'math_calcul',
      'arts',
      'eps',
    ],
  },
  {
    id: 'socle_d2',
    code: 'Domaine 2',
    title: 'Les méthodes et outils pour apprendre',
    components: ['Organisation du travail, coopération, utilisation des outils numériques et de recherche'],
    linkedSubjectIds: ['math_prob', 'qlm_vivant', 'fr_ecrit'],
  },
  {
    id: 'socle_d3',
    code: 'Domaine 3',
    title: 'La formation de la personne et du citoyen',
    components: ['Expression des émotions, respect des règles, jugement moral et responsabilité (EMC / EVAR)'],
    linkedSubjectIds: ['emc', 'eps'],
  },
  {
    id: 'socle_d4',
    code: 'Domaine 4',
    title: 'Les systèmes naturels et les systèmes techniques',
    components: ['Démarches scientifiques, observation du vivant et de la matière, objets techniques'],
    linkedSubjectIds: ['qlm_vivant', 'math_mesures', 'math_geom'],
  },
  {
    id: 'socle_d5',
    code: 'Domaine 5',
    title: 'Les représentations du monde et l’activité humaine',
    components: ['Se situer dans l’espace et dans le temps, œuvres culturelles et organisations humaines'],
    linkedSubjectIds: ['qlm_temps', 'fr_lecture', 'arts'],
  },
];

export const LSU_PERIODIC_LABELS: Record<LsuPeriodicLevel, string> = {
  depasses: 'Objectifs d’apprentissage dépassés',
  atteints: 'Objectifs d’apprentissage atteints',
  partiellement_atteints: 'Objectifs d’apprentissage partiellement atteints',
  non_atteints: 'Objectifs d’apprentissage non atteints',
};

export const LSU_CYCLE2_LABELS: Record<LsuCycle2Level, string> = {
  tres_bonne: 'Très bonne maîtrise',
  satisfaisante: 'Maîtrise satisfaisante',
  fragile: 'Maîtrise fragile',
  insuffisante: 'Maîtrise insuffisante',
};

export function getAllCe2Competencies(subjectId?: string): Ce2Competency[] {
  const all: Ce2Competency[] = [];
  for (const domain of CE2_CURRICULUM_DOMAINS) {
    for (const sub of domain.subdomains) {
      for (const comp of sub.competencies) {
        if (!subjectId || comp.subjectId === subjectId) {
          all.push(comp);
        }
      }
    }
  }
  return all;
}

export type DisciplineCode = 'FR' | 'MATH' | 'QLM' | 'EMC' | 'LVE' | 'EPS' | 'ARTS';

export interface DisciplineBadge {
  code: DisciplineCode;
  label: string;
  colorHex: string;
}

export function getDisciplineBadgeForSubject(subjectId: string): DisciplineBadge {
  if (subjectId.startsWith('fr_')) {
    return { code: 'FR', label: 'Français', colorHex: '#4f46e5' };
  }
  if (subjectId.startsWith('math_')) {
    return { code: 'MATH', label: 'Mathématiques', colorHex: '#0284c7' };
  }
  if (subjectId.startsWith('qlm_')) {
    return { code: 'QLM', label: 'Questionner le monde', colorHex: '#0d9488' };
  }
  if (subjectId === 'emc') {
    return { code: 'EMC', label: 'EMC', colorHex: '#d97706' };
  }
  if (subjectId === 'anglais') {
    return { code: 'LVE', label: 'Langues vivantes', colorHex: '#7c3aed' };
  }
  if (subjectId === 'eps') {
    return { code: 'EPS', label: 'EPS', colorHex: '#10b981' };
  }
  return { code: 'ARTS', label: 'Arts & Musique', colorHex: '#e11d48' };
}

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const KEYWORD_RULES: {
  subjectId: string;
  keywords: string[];
  competencyHints?: { words: string[]; competencyId: string }[];
}[] = [
  {
    subjectId: 'fr_ortho',
    keywords: [
      'dictee',
      'orthographe',
      'homophone',
      'conjugaison',
      'present',
      'futur',
      'imparfait',
      'passe compose',
      'pluriel',
      'feminin',
      'accord',
    ],
    competencyHints: [
      { words: ['dictee', 'homophone', 'son', 'mots'], competencyId: 'ce2_fr_ort_3' },
      {
        words: ['conjugaison', 'present', 'futur', 'imparfait', 'passe compose', 'verbe'],
        competencyId: 'ce2_fr_ort_2',
      },
      { words: ['accord', 'pluriel', 'feminin', 'genre', 'nombre'], competencyId: 'ce2_fr_ort_1' },
    ],
  },
  {
    subjectId: 'fr_grammaire',
    keywords: [
      'grammaire',
      'groupe nominal',
      'gn',
      'gv',
      'sujet',
      'complement',
      'adjectif',
      'determinant',
      'nature',
      'fonction',
      'phrase',
      'negatif',
      'interrogatif',
    ],
    competencyHints: [
      { words: ['gn', 'groupe nominal', 'determinant', 'adjectif'], competencyId: 'ce2_fr_gram_2' },
      { words: ['phrase', 'negative', 'interrogative', 'manipulation'], competencyId: 'ce2_fr_gram_3' },
      { words: ['sujet', 'verbe', 'complement'], competencyId: 'ce2_fr_gram_1' },
    ],
  },
  {
    subjectId: 'fr_lecture',
    keywords: ['lecture', 'fluence', 'comprehension', 'texte', 'conte', 'roman', 'litterature'],
    competencyHints: [
      { words: ['fluence', 'voix haute', 'vitesse'], competencyId: 'ce2_fr_lec_1' },
      { words: ['conte', 'oeuvre', 'litterature', 'poeme'], competencyId: 'ce2_fr_lec_3' },
    ],
  },
  {
    subjectId: 'fr_ecrit',
    keywords: ['ecriture', 'copie', 'redaction', 'production', 'lettre', 'portrait', 'recit'],
    competencyHints: [{ words: ['copie', 'soin', 'cursive'], competencyId: 'ce2_fr_ecr_1' }],
  },
  {
    subjectId: 'fr_vocab',
    keywords: [
      'vocabulaire',
      'lexique',
      'dictionnaire',
      'synonyme',
      'antonyme',
      'contraire',
      'prefixe',
      'suffixe',
      'famille de mots',
      'alphabetique',
    ],
    competencyHints: [{ words: ['dictionnaire', 'alphabetique'], competencyId: 'ce2_fr_voc_2' }],
  },
  {
    subjectId: 'fr_oral',
    keywords: ['oral', 'poesie', 'recitation', 'expose'],
  },
  {
    subjectId: 'math_calcul',
    keywords: [
      'calcul',
      'table',
      'multiplication',
      'addition',
      'soustraction',
      'division',
      'operation',
      'pose',
      'retenue',
      'mental',
    ],
    competencyHints: [
      { words: ['table', 'tables'], competencyId: 'ce2_m_cal_1' },
      { words: ['mental'], competencyId: 'ce2_m_cal_3' },
    ],
  },
  {
    subjectId: 'math_nombres',
    keywords: [
      'numeration',
      'nombre',
      'millier',
      'centaine',
      'dizaine',
      'decomposer',
      'comparer',
      'ranger',
      '10 000',
      '1000',
    ],
  },
  {
    subjectId: 'math_prob',
    keywords: ['probleme', 'problemes', 'tableau', 'graphique', 'donnees', 'partage'],
    competencyHints: [{ words: ['tableau', 'graphique', 'donnees'], competencyId: 'ce2_m_prb_2' }],
  },
  {
    subjectId: 'math_mesures',
    keywords: [
      'mesure',
      'mesures',
      'longueur',
      'masse',
      'contenance',
      'heure',
      'duree',
      'monnaie',
      'euro',
      'centime',
      'perimetre',
      'litre',
      'gramme',
      'kilometre',
    ],
    competencyHints: [{ words: ['heure', 'duree', 'monnaie', 'euro'], competencyId: 'ce2_m_mes_2' }],
  },
  {
    subjectId: 'math_geom',
    keywords: [
      'geometrie',
      'symetrie',
      'equerre',
      'compas',
      'angle droit',
      'cercle',
      'carre',
      'rectangle',
      'triangle',
      'solide',
      'cube',
      'pave',
      'polygone',
      'quadrillage',
    ],
    competencyHints: [{ words: ['symetrie', 'solide', 'cube', 'pave'], competencyId: 'ce2_m_geo_2' }],
  },
  {
    subjectId: 'qlm_vivant',
    keywords: [
      'vivant',
      'matiere',
      'etat',
      'eau',
      'plante',
      'animal',
      'nutrition',
      'science',
      'sciences',
      'circuit',
      'electricite',
      'objet technique',
    ],
  },
  {
    subjectId: 'qlm_temps',
    keywords: [
      'temps',
      'frise',
      'histoire',
      'prehistoire',
      'antiquite',
      'moyen age',
      'epoque',
      'espace',
      'carte',
      'plan',
      'continent',
      'geographie',
      'france',
      'qlm',
    ],
    competencyHints: [{ words: ['carte', 'plan', 'continent', 'espace'], competencyId: 'ce2_qlm_tps_2' }],
  },
  {
    subjectId: 'emc',
    keywords: ['emc', 'citoyen', 'republique', 'debat', 'regle', 'evar', 'emi', 'respect'],
  },
  {
    subjectId: 'anglais',
    keywords: ['anglais', 'english', 'langue vivante', 'lve', 'allemand', 'espagnol'],
  },
  {
    subjectId: 'eps',
    keywords: ['eps', 'sport', 'endurance', 'course', 'natation', 'piscine', 'gym', 'danse', 'balle'],
  },
  {
    subjectId: 'arts',
    keywords: ['art', 'arts', 'peinture', 'dessin', 'musique', 'chant', 'rythme'],
  },
];

export interface InferredCe2Target {
  subjectId: string;
  disciplineCode: DisciplineCode;
  disciplineLabel: string;
  suggestedCompetencyId?: string;
}

export function inferCe2TargetFromText(rawText: string): InferredCe2Target | null {
  const norm = normalizeSearchText(rawText.trim());
  if (!norm) return null;

  for (const rule of KEYWORD_RULES) {
    if (rule.keywords.some((kw) => norm.includes(kw))) {
      const badge = getDisciplineBadgeForSubject(rule.subjectId);
      let suggestedCompetencyId: string | undefined;

      if (rule.competencyHints) {
        for (const hint of rule.competencyHints) {
          if (hint.words.some((w) => norm.includes(w))) {
            suggestedCompetencyId = hint.competencyId;
            break;
          }
        }
      }

      if (!suggestedCompetencyId) {
        suggestedCompetencyId = getAllCe2Competencies(rule.subjectId)[0]?.id;
      }

      return {
        subjectId: rule.subjectId,
        disciplineCode: badge.code,
        disciplineLabel: badge.label,
        suggestedCompetencyId,
      };
    }
  }

  return null;
}
