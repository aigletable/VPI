import { LSU_CYCLE2_LABELS, LSU_PERIODIC_LABELS } from './ce2Curriculum';
import { createId } from './defaultWorkspace';
import type {
  AcquisitionLevel,
  ClassEvaluation,
  ClassEvaluationResult,
  ClassHouse,
  EvaluationSettings,
  GradingLevelConfig,
  LegalGuardian,
  SchoolPeriodId,
  StudentEvaluation,
  StudentNoteCategory,
  StudentProfile,
  SupportTag,
} from '../types/workspace';

export interface EvaluationSubject {
  id: string;
  label: string;
  shortLabel: string;
  group: 'Français' | 'Mathématiques' | 'Autres';
}

export const EVALUATION_SUBJECTS: EvaluationSubject[] = [
  // Français (6 axes)
  { id: 'fr_lecture', label: 'Lecture & Compréhension', shortLabel: 'Lecture', group: 'Français' },
  { id: 'fr_ecrit', label: 'Écriture & Production d’écrits', shortLabel: 'Écriture', group: 'Français' },
  { id: 'fr_grammaire', label: 'Grammaire & Phrase', shortLabel: 'Grammaire', group: 'Français' },
  { id: 'fr_ortho', label: 'Orthographe & Conjugaison', shortLabel: 'Orthographe', group: 'Français' },
  { id: 'fr_vocab', label: 'Vocabulaire & Lexique', shortLabel: 'Vocabulaire', group: 'Français' },
  { id: 'fr_oral', label: 'Langage oral', shortLabel: 'Oral', group: 'Français' },

  // Mathématiques (5 axes)
  { id: 'math_nombres', label: 'Nombres & Numération', shortLabel: 'Nombres', group: 'Mathématiques' },
  { id: 'math_calcul', label: 'Calcul mental & posé', shortLabel: 'Calcul', group: 'Mathématiques' },
  { id: 'math_prob', label: 'Résolution de problèmes', shortLabel: 'Problèmes', group: 'Mathématiques' },
  { id: 'math_mesures', label: 'Grandeurs & Mesures', shortLabel: 'Mesures', group: 'Mathématiques' },
  { id: 'math_geom', label: 'Espace & Géométrie', shortLabel: 'Géométrie', group: 'Mathématiques' },

  // QLM & Autres disciplines CE2 (6 axes)
  { id: 'qlm_vivant', label: 'QLM — Vivant, Matière & Objets', shortLabel: 'QLM Vivant', group: 'Autres' },
  { id: 'qlm_temps', label: 'QLM — Espace & Temps', shortLabel: 'QLM Temps/Esp.', group: 'Autres' },
  { id: 'emc', label: 'EMC (Moral & Civique)', shortLabel: 'EMC', group: 'Autres' },
  { id: 'anglais', label: 'Langues vivantes', shortLabel: 'Langue viv.', group: 'Autres' },
  { id: 'eps', label: 'Éducation physique (EPS)', shortLabel: 'EPS', group: 'Autres' },
  { id: 'arts', label: 'Arts plastiques & Musique', shortLabel: 'Arts', group: 'Autres' },
];

export const ACQUISITION_LEVELS: AcquisitionLevel[] = ['A', 'PA', 'NA', 'NE'];

export interface RadarDisciplineGroup {
  id: string;
  label: string;
  shortLabel: string;
  colorHex: string;
  subjectIds: string[];
}

export const RADAR_DISCIPLINE_GROUPS: RadarDisciplineGroup[] = [
  {
    id: 'disc_francais',
    label: 'Français',
    shortLabel: 'Français',
    colorHex: '#4f46e5',
    subjectIds: ['fr_lecture', 'fr_ecrit', 'fr_grammaire', 'fr_ortho', 'fr_vocab', 'fr_oral'],
  },
  {
    id: 'disc_maths',
    label: 'Mathématiques',
    shortLabel: 'Maths',
    colorHex: '#0284c7',
    subjectIds: ['math_nombres', 'math_calcul', 'math_prob', 'math_mesures', 'math_geom'],
  },
  {
    id: 'disc_qlm',
    label: 'Questionner le monde',
    shortLabel: 'QLM',
    colorHex: '#0d9488',
    subjectIds: ['qlm_vivant', 'qlm_temps'],
  },
  {
    id: 'disc_emc',
    label: 'EMC (Moral & Civique)',
    shortLabel: 'EMC',
    colorHex: '#d97706',
    subjectIds: ['emc'],
  },
  {
    id: 'disc_lve',
    label: 'Langues vivantes',
    shortLabel: 'Langues',
    colorHex: '#7c3aed',
    subjectIds: ['anglais'],
  },
  {
    id: 'disc_eps',
    label: 'Éducation physique (EPS)',
    shortLabel: 'EPS',
    colorHex: '#10b981',
    subjectIds: ['eps'],
  },
  {
    id: 'disc_arts',
    label: 'Arts plastiques & Musique',
    shortLabel: 'Arts',
    colorHex: '#e11d48',
    subjectIds: ['arts'],
  },
];

export const DEFAULT_EVALUATION_SETTINGS: EvaluationSettings = {
  activePeriod: 'P2',
  displayMode: 'levels',
  levels: {
    A: {
      code: 'A',
      label: 'Acquis',
      shortLabel: 'Acquis',
      minPercent: 75,
      hex: '#10b981',
      lsuPeriodic: 'atteints',
      lsuCycle2: 'satisfaisante',
    },
    PA: {
      code: 'PA',
      label: 'Partiellement Acquis',
      shortLabel: 'Part. Acquis',
      minPercent: 45,
      hex: '#f59e0b',
      lsuPeriodic: 'partiellement_atteints',
      lsuCycle2: 'fragile',
    },
    NA: {
      code: 'NA',
      label: 'Non Acquis',
      shortLabel: 'Non Acquis',
      minPercent: 0,
      hex: '#f43f5e',
      lsuPeriodic: 'non_atteints',
      lsuCycle2: 'insuffisante',
    },
    NE: {
      code: 'NE',
      label: 'Non Évalué',
      shortLabel: 'Non Évalué',
      minPercent: -1,
      hex: '#94a3b8',
      lsuPeriodic: 'partiellement_atteints',
      lsuCycle2: 'fragile',
    },
  },
  radarPresets: [
    {
      id: 'global',
      label: 'Vue globale CE2 (Matières)',
      subjectIds: [
        'disc_francais',
        'disc_maths',
        'disc_qlm',
        'disc_emc',
        'disc_lve',
        'disc_eps',
        'disc_arts',
      ],
      strokeHex: '#4f46e5',
      compareStrokeHex: '#f97316',
    },
    {
      id: 'francais',
      label: 'Français',
      subjectIds: ['fr_lecture', 'fr_ecrit', 'fr_grammaire', 'fr_ortho', 'fr_vocab', 'fr_oral'],
      strokeHex: '#4f46e5',
      compareStrokeHex: '#ec4899',
    },
    {
      id: 'maths',
      label: 'Mathématiques',
      subjectIds: ['math_nombres', 'math_calcul', 'math_prob', 'math_mesures', 'math_geom'],
      strokeHex: '#0284c7',
      compareStrokeHex: '#f59e0b',
    },
    {
      id: 'autres',
      label: 'QLM, EMC, Arts & EPS',
      subjectIds: ['qlm_vivant', 'qlm_temps', 'emc', 'anglais', 'eps', 'arts'],
      strokeHex: '#0d9488',
      compareStrokeHex: '#8b5cf6',
    },
  ],
};

export const DEFAULT_HOUSES: ClassHouse[] = [
  {
    id: 'house_lions',
    name: 'Les Lions d’Or',
    colorHex: '#d97706',
    emblem: 'lion',
    points: 0,
    motto: 'Courage, entraide et persévérance',
    goalPoints: 100,
  },
  {
    id: 'house_aigles',
    name: 'Les Aigles d’Azur',
    colorHex: '#0284c7',
    emblem: 'eagle',
    points: 0,
    motto: 'Curiosité, écoute et hauteur de vue',
    goalPoints: 100,
  },
  {
    id: 'house_renards',
    name: 'Les Renards d’Émeraude',
    colorHex: '#059669',
    emblem: 'fox',
    points: 0,
    motto: 'Astuce, esprit d’équipe et calme',
    goalPoints: 100,
  },
  {
    id: 'house_hiboux',
    name: 'Les Hiboux de Rubis',
    colorHex: '#e11d48',
    emblem: 'owl',
    points: 0,
    motto: 'Sagesse, créativité et respect',
    goalPoints: 100,
  },
];

export function getVpiStudentDisplayName(
  student: StudentProfile,
  allStudents: StudentProfile[]
): string {
  const first = student.firstName.trim();
  const normalized = first.toLowerCase();
  let duplicates = 0;
  for (const s of allStudents) {
    if (s.firstName.trim().toLowerCase() === normalized) {
      duplicates += 1;
      if (duplicates > 1) break;
    }
  }
  if (duplicates > 1 && student.lastName.trim()) {
    return `${first} ${student.lastName.trim()[0].toUpperCase()}.`;
  }
  return first || student.lastName;
}

export const SUPPORT_TAG_OPTIONS: {
  id: SupportTag;
  label: string;
  description: string;
  badgeClass: string;
}[] = [
  { id: 'PPRE', label: 'PPRE', description: 'Programme Personnalisé de Réussite Éducative', badgeClass: 'bg-amber-100 text-amber-950 border-amber-200' },
  { id: 'PAP', label: 'PAP', description: 'Plan d’Accompagnement Personnalisé', badgeClass: 'bg-violet-100 text-violet-900 border-violet-200' },
  { id: 'PPS', label: 'PPS', description: 'Projet Personnalisé de Scolarisation (MDPH / AESH / ULIS)', badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200' },
  { id: 'PAI', label: 'PAI', description: 'Projet d’Accueil Individualisé (santé / allergies)', badgeClass: 'bg-rose-100 text-rose-900 border-rose-200' },
  { id: 'RASED', label: 'RASED', description: 'Suivi réseau d’aides spécialisées', badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-200' },
  { id: 'APC', label: 'APC', description: 'Activités Pédagogiques Complémentaires', badgeClass: 'bg-sky-100 text-sky-900 border-sky-200' },
  { id: 'Dys', label: 'Dys', description: 'Troubles spécifiques (dyslexie, dyspraxie…)', badgeClass: 'bg-purple-100 text-purple-900 border-purple-200' },
  { id: 'TDAH', label: 'TDAH', description: 'Trouble de l’attention', badgeClass: 'bg-orange-100 text-orange-950 border-orange-200' },
  { id: 'Allophone', label: 'Allophone', description: 'Élève nouvellement arrivé / FLE', badgeClass: 'bg-teal-100 text-teal-900 border-teal-200' },
];

export const NOTE_CATEGORY_OPTIONS: {
  id: StudentNoteCategory;
  label: string;
  badgeClass: string;
}[] = [
  { id: 'difficulte', label: 'Difficulté', badgeClass: 'bg-rose-100 text-rose-800' },
  { id: 'progres', label: 'Progrès', badgeClass: 'bg-emerald-100 text-emerald-800' },
  { id: 'amenagement', label: 'Aménagement', badgeClass: 'bg-violet-100 text-violet-800' },
  { id: 'comportement', label: 'Comportement', badgeClass: 'bg-amber-100 text-amber-900' },
  { id: 'parents', label: 'Parents', badgeClass: 'bg-sky-100 text-sky-800' },
];

export function cloneDefaultEvaluationSettings(): EvaluationSettings {
  return {
    activePeriod: DEFAULT_EVALUATION_SETTINGS.activePeriod,
    displayMode: DEFAULT_EVALUATION_SETTINGS.displayMode,
    levels: {
      A: { ...DEFAULT_EVALUATION_SETTINGS.levels.A },
      PA: { ...DEFAULT_EVALUATION_SETTINGS.levels.PA },
      NA: { ...DEFAULT_EVALUATION_SETTINGS.levels.NA },
      NE: { ...DEFAULT_EVALUATION_SETTINGS.levels.NE },
    },
    radarPresets: DEFAULT_EVALUATION_SETTINGS.radarPresets.map((p) => ({
      ...p,
      subjectIds: [...p.subjectIds],
    })),
  };
}

export function ensureEvaluationSettings(settings?: EvaluationSettings): EvaluationSettings {
  const base = cloneDefaultEvaluationSettings();
  if (!settings) return base;

  const mergedLevels: Record<AcquisitionLevel, GradingLevelConfig> = {
    A: { ...base.levels.A, ...settings.levels?.A, code: 'A' },
    PA: { ...base.levels.PA, ...settings.levels?.PA, code: 'PA' },
    NA: { ...base.levels.NA, ...settings.levels?.NA, code: 'NA' },
    NE: { ...base.levels.NE, ...settings.levels?.NE, code: 'NE' },
  };

  const validSubjectIds = new Set(EVALUATION_SUBJECTS.map((s) => s.id));
  const validDisciplineIds = new Set(RADAR_DISCIPLINE_GROUPS.map((g) => g.id));
  const mergedPresets =
    settings.radarPresets && settings.radarPresets.length > 0
      ? settings.radarPresets.map((preset) => {
          const fallbackPreset =
            base.radarPresets.find((p) => p.id === preset.id) ?? base.radarPresets[0];
          if (preset.id === 'global') {
            const cleanedDiscs = preset.subjectIds.filter((id) => validDisciplineIds.has(id));
            return {
              ...fallbackPreset,
              ...preset,
              label:
                preset.label === 'Vue globale CE2'
                  ? fallbackPreset.label
                  : preset.label,
              subjectIds:
                cleanedDiscs.length >= 3 ? cleanedDiscs : [...fallbackPreset.subjectIds],
            };
          }
          const cleanedSubjects = preset.subjectIds
            .map(normalizeLegacySubjectId)
            .filter((id) => validSubjectIds.has(id));
          return {
            ...fallbackPreset,
            ...preset,
            subjectIds:
              cleanedSubjects.length >= 3 ? cleanedSubjects : [...fallbackPreset.subjectIds],
          };
        })
      : base.radarPresets;

  return {
    activePeriod: settings.activePeriod ?? base.activePeriod,
    displayMode: settings.displayMode ?? base.displayMode,
    levels: mergedLevels,
    radarPresets: mergedPresets,
  };
}

export function normalizeAcquisitionLevel(raw: string): AcquisitionLevel {
  switch (raw) {
    case 'A':
    case 'B':
      return 'A';
    case 'C':
    case 'PA':
      return 'PA';
    case 'D':
    case 'NA':
      return 'NA';
    case 'NE':
      return 'NE';
    default:
      return 'PA';
  }
}

export function normalizeLegacySubjectId(subjectId: string): string {
  switch (subjectId) {
    case 'fr_langue':
      return 'fr_grammaire';
    case 'hist_geo':
      return 'qlm_temps';
    case 'sciences':
      return 'qlm_vivant';
    default:
      return subjectId;
  }
}

export function normalizeStudentsForCe2(students: StudentProfile[]): StudentProfile[] {
  return students.map((stu, idx) => ({
    ...stu,
    level: stu.level || 'CE2',
    houseId: stu.houseId ?? DEFAULT_HOUSES[idx % DEFAULT_HOUSES.length].id,
    keyFollowUpPoints: stu.keyFollowUpPoints ?? stu.difficultiesSummary ?? '',
    parentMeetings: Array.isArray(stu.parentMeetings) ? stu.parentMeetings : [],
    evaluations: stu.evaluations.map((ev) => ({
      ...ev,
      subjectId: normalizeLegacySubjectId(ev.subjectId),
      level: normalizeAcquisitionLevel(ev.level as unknown as string),
      period: ev.period ?? 'P2',
    })),
  }));
}

export function defaultPercentForLevel(level: AcquisitionLevel): number | null {
  switch (level) {
    case 'A':
      return 90;
    case 'PA':
      return 60;
    case 'NA':
      return 25;
    case 'NE':
      return null;
  }
}

export function percentToAcquisitionLevel(
  percent: number,
  settings: EvaluationSettings = DEFAULT_EVALUATION_SETTINGS
): AcquisitionLevel {
  if (percent >= settings.levels.A.minPercent) return 'A';
  if (percent >= settings.levels.PA.minPercent) return 'PA';
  return 'NA';
}

export function getLevelBadgeStyle(
  level: AcquisitionLevel,
  settings: EvaluationSettings = DEFAULT_EVALUATION_SETTINGS
): {
  code: AcquisitionLevel;
  label: string;
  shortLabel: string;
  hex: string;
  textColor: string;
} {
  const cfg = settings.levels[level] ?? DEFAULT_EVALUATION_SETTINGS.levels[level];
  return {
    code: cfg.code,
    label: cfg.label,
    shortLabel: cfg.shortLabel,
    hex: cfg.hex,
    textColor: level === 'PA' ? '#451a03' : '#ffffff',
  };
}

export function getLsuSynthesis(
  level: AcquisitionLevel,
  percent: number | null,
  settings: EvaluationSettings = DEFAULT_EVALUATION_SETTINGS
): {
  periodicLabel: string;
  cycle2Label: string;
} {
  const cfg = settings.levels[level] ?? DEFAULT_EVALUATION_SETTINGS.levels.PA;
  if (level === 'A' && percent !== null && percent >= 90) {
    return {
      periodicLabel: LSU_PERIODIC_LABELS.depasses,
      cycle2Label: LSU_CYCLE2_LABELS.tres_bonne,
    };
  }
  return {
    periodicLabel: LSU_PERIODIC_LABELS[cfg.lsuPeriodic],
    cycle2Label: LSU_CYCLE2_LABELS[cfg.lsuCycle2],
  };
}

function summarizeMatchedEvaluations(
  matching: StudentEvaluation[],
  settings: EvaluationSettings
): {
  level: AcquisitionLevel | null;
  score: number | null;
  avgPercent: number | null;
  count: number;
} {
  if (matching.length === 0) {
    return { level: null, score: null, avgPercent: null, count: 0 };
  }

  const gradable = matching.filter(
    (ev) => normalizeAcquisitionLevel(ev.level as unknown as string) !== 'NE'
  );

  if (gradable.length === 0) {
    return { level: 'NE', score: null, avgPercent: null, count: matching.length };
  }

  const sumPct = gradable.reduce((acc, ev) => {
    if (typeof ev.percentage === 'number' && !Number.isNaN(ev.percentage)) {
      return acc + Math.max(0, Math.min(100, ev.percentage));
    }
    const lvl = normalizeAcquisitionLevel(ev.level as unknown as string);
    return acc + (defaultPercentForLevel(lvl) ?? 60);
  }, 0);

  const avgPercent = Math.round(sumPct / gradable.length);
  const level = percentToAcquisitionLevel(avgPercent, settings);
  const score = 1 + (avgPercent / 100) * 3;

  return {
    level,
    score,
    avgPercent,
    count: matching.length,
  };
}

export function computeSubjectSummary(
  student: StudentProfile,
  subjectId: string,
  options?: {
    period?: SchoolPeriodId | 'all';
    settings?: EvaluationSettings;
  }
): {
  level: AcquisitionLevel | null;
  score: number | null; // échelle 1..4 pour compatibilité groupes & radar
  avgPercent: number | null;
  count: number;
} {
  const period = options?.period ?? 'all';
  const settings = options?.settings ?? DEFAULT_EVALUATION_SETTINGS;

  const matching = student.evaluations.filter((ev) => {
    const normalizedSub = normalizeLegacySubjectId(ev.subjectId);
    if (normalizedSub !== subjectId) return false;
    if (period !== 'all' && (ev.period ?? 'P2') !== period) return false;
    return true;
  });

  return summarizeMatchedEvaluations(matching, settings);
}

export function computeDisciplineGroupSummary(
  student: StudentProfile,
  group: RadarDisciplineGroup,
  options?: {
    period?: SchoolPeriodId | 'all';
    settings?: EvaluationSettings;
  }
): {
  level: AcquisitionLevel | null;
  score: number | null;
  avgPercent: number | null;
  count: number;
} {
  const period = options?.period ?? 'all';
  const settings = options?.settings ?? DEFAULT_EVALUATION_SETTINGS;
  const subSet = new Set(group.subjectIds);

  const matching = student.evaluations.filter((ev) => {
    const normalizedSub = normalizeLegacySubjectId(ev.subjectId);
    if (!subSet.has(normalizedSub)) return false;
    if (period !== 'all' && (ev.period ?? 'P2') !== period) return false;
    return true;
  });

  return summarizeMatchedEvaluations(matching, settings);
}

export function computeCompetencySummary(
  student: StudentProfile,
  subjectId: string,
  competencyId: string,
  options?: {
    period?: SchoolPeriodId | 'all';
    settings?: EvaluationSettings;
  }
): {
  level: AcquisitionLevel | null;
  score: number | null;
  avgPercent: number | null;
  count: number;
} {
  const period = options?.period ?? 'all';
  const settings = options?.settings ?? DEFAULT_EVALUATION_SETTINGS;

  const matching = student.evaluations.filter((ev) => {
    const normalizedSub = normalizeLegacySubjectId(ev.subjectId);
    if (normalizedSub !== subjectId) return false;
    if (ev.competencyId !== competencyId) return false;
    if (period !== 'all' && (ev.period ?? 'P2') !== period) return false;
    return true;
  });

  return summarizeMatchedEvaluations(matching, settings);
}

export function computeStudentStrengthsAndWeaknesses(
  student: StudentProfile,
  options?: {
    period?: SchoolPeriodId | 'all';
    settings?: EvaluationSettings;
  }
): {
  strengths: {
    subject: EvaluationSubject;
    level: AcquisitionLevel;
    score: number;
    avgPercent: number;
  }[];
  weaknesses: {
    subject: EvaluationSubject;
    level: AcquisitionLevel;
    score: number;
    avgPercent: number;
  }[];
  averageScore: number | null;
  averagePercent: number | null;
  evaluatedCount: number;
} {
  const strengths: {
    subject: EvaluationSubject;
    level: AcquisitionLevel;
    score: number;
    avgPercent: number;
  }[] = [];
  const weaknesses: {
    subject: EvaluationSubject;
    level: AcquisitionLevel;
    score: number;
    avgPercent: number;
  }[] = [];

  let sumScores = 0;
  let sumPercents = 0;
  let evaluatedCount = 0;

  for (const subject of EVALUATION_SUBJECTS) {
    const summary = computeSubjectSummary(student, subject.id, options);
    if (
      summary.level !== null &&
      summary.level !== 'NE' &&
      summary.score !== null &&
      summary.avgPercent !== null
    ) {
      evaluatedCount += 1;
      sumScores += summary.score;
      sumPercents += summary.avgPercent;
      if (summary.level === 'A') {
        strengths.push({
          subject,
          level: summary.level,
          score: summary.score,
          avgPercent: summary.avgPercent,
        });
      } else {
        weaknesses.push({
          subject,
          level: summary.level,
          score: summary.score,
          avgPercent: summary.avgPercent,
        });
      }
    }
  }

  strengths.sort((a, b) => b.avgPercent - a.avgPercent);
  weaknesses.sort((a, b) => a.avgPercent - b.avgPercent);

  return {
    strengths,
    weaknesses,
    averageScore: evaluatedCount > 0 ? sumScores / evaluatedCount : null,
    averagePercent: evaluatedCount > 0 ? Math.round(sumPercents / evaluatedCount) : null,
    evaluatedCount,
  };
}

export function formatGuardianFullName(g: LegalGuardian): string {
  const full = `${g.firstName.trim()} ${g.lastName.trim().toUpperCase()}`.trim();
  return full || 'Responsable légal';
}

export function summarizeLegalGuardians(guardians: LegalGuardian[]): {
  guardiansSummary?: string;
  contactSummary?: string;
} {
  const clean = guardians.filter(
    (g) => g.firstName.trim() || g.lastName.trim() || g.phone?.trim() || g.address?.trim()
  );
  if (clean.length === 0) return {};

  const guardiansSummary = clean
    .map((g) => {
      const name = formatGuardianFullName(g);
      return g.relation?.trim() ? `${name} (${g.relation.trim()})` : name;
    })
    .join(' · ');

  const firstPhone = clean.map((g) => g.phone?.trim()).find(Boolean);
  const firstEmail = clean.map((g) => g.email?.trim()).find(Boolean);
  const contactSummary = [firstPhone, firstEmail].filter(Boolean).join(' · ') || undefined;

  return { guardiansSummary, contactSummary };
}

export function createDemoStudents(): StudentProfile[] {
  const today = new Date().toISOString().slice(0, 10);

  const mkEval = (
    subjectId: string,
    level: AcquisitionLevel,
    percentage: number | undefined,
    period: SchoolPeriodId = 'P2',
    title = period === 'P1' ? 'Éval. diagnostique CE2' : 'Bilan Période 2'
  ) => ({
    id: createId('ev'),
    subjectId,
    period,
    title,
    date: today,
    level,
    percentage,
    isMajorAssessment: period === 'P2',
  });

  return [
    {
      id: createId('stu'),
      firstName: 'Lina',
      lastName: 'BENALI',
      birthDate: '14/03/2017',
      level: 'CE2',
      gender: 'F',
      houseId: 'house_lions',
      legalGuardians: [
        {
          id: createId('grd'),
          firstName: 'Samira',
          lastName: 'BENALI',
          relation: 'Mère',
          phone: '06 12 34 56 78',
          email: 'samira.benali@exemple.fr',
          address: '14 rue des Écoles, 69003 Lyon',
        },
        {
          id: createId('grd'),
          firstName: 'Karim',
          lastName: 'BENALI',
          relation: 'Père',
          phone: '06 14 25 36 47',
          address: '14 rue des Écoles, 69003 Lyon',
        },
      ],
      guardians: 'Samira BENALI (Mère) · Karim BENALI (Père)',
      contactInfo: '06 12 34 56 78 · samira.benali@exemple.fr',
      tags: [],
      keyFollowUpPoints:
        'Excellente fluence en lecture (115 mots/min). Tutorat apprécié en atelier de géométrie.',
      parentMeetings: [
        {
          id: createId('mtg'),
          date: '2026-10-15',
          attendees: 'Mère & Enseignante',
          summary: 'Bilan de rentrée très positif, élève motrice dans les échanges oraux.',
          decisions: 'Proposer des lectures longues en autonomie et des défis problèmes.',
          followUp: 'Point rapide fin P3.',
          pinned: true,
        },
      ],
      notes: [
        {
          id: createId('note'),
          date: today,
          category: 'progres',
          text: 'Excellente fluence en lecture à voix haute, aide souvent ses camarades.',
        },
      ],
      evaluations: [
        mkEval('fr_lecture', 'A', 92, 'P2'),
        mkEval('fr_ecrit', 'A', 84, 'P2'),
        mkEval('fr_grammaire', 'A', 88, 'P2'),
        mkEval('fr_ortho', 'A', 80, 'P2'),
        mkEval('fr_vocab', 'A', 86, 'P2'),
        mkEval('fr_oral', 'A', 94, 'P2'),
        mkEval('math_nombres', 'A', 85, 'P2'),
        mkEval('math_calcul', 'PA', 70, 'P2'),
        mkEval('math_prob', 'A', 82, 'P2'),
        mkEval('math_mesures', 'A', 78, 'P2'),
        mkEval('math_geom', 'A', 90, 'P2'),
        mkEval('qlm_vivant', 'A', 88, 'P2'),
        mkEval('qlm_temps', 'A', 84, 'P2'),
        mkEval('emc', 'A', 95, 'P2'),
        mkEval('anglais', 'A', 88, 'P2'),
        mkEval('fr_lecture', 'A', 85, 'P1'),
        mkEval('fr_grammaire', 'PA', 68, 'P1'),
        mkEval('math_calcul', 'PA', 58, 'P1'),
      ],
    },
    {
      id: createId('stu'),
      firstName: 'Lucas',
      lastName: 'MOREAU',
      birthDate: '22/09/2017',
      level: 'CE2',
      gender: 'M',
      houseId: 'house_renards',
      legalGuardians: [
        {
          id: createId('grd'),
          firstName: 'Céline',
          lastName: 'MOREAU',
          relation: 'Mère',
          phone: '06 45 78 90 12',
          email: 'c.moreau@exemple.fr',
          address: '8 impasse des Cerisiers, 69007 Lyon',
        },
      ],
      guardians: 'Céline MOREAU (Mère)',
      contactInfo: '06 45 78 90 12 · c.moreau@exemple.fr',
      tags: ['PPRE', 'APC', 'Dys'],
      keyFollowUpPoints:
        'Supports aérés Andika 14pt + temps majoré en dictée. Progresse nettement en calcul et en géométrie depuis P1.',
      parentMeetings: [
        {
          id: createId('mtg'),
          date: '2026-11-12',
          attendees: 'Mère, Orthophoniste (CR écrit) & Enseignante',
          summary: 'Mise en place du PPRE fluence + adaptation des fiches sans copie longue.',
          decisions: 'APC lecture le mardi + dictées à trous pour soulager l’encodage.',
          followUp: 'Vérifier la fatigue visuelle avant les vacances de février.',
          pinned: true,
        },
      ],
      notes: [
        {
          id: createId('note'),
          date: today,
          category: 'amenagement',
          text: 'Supports imprimés en Andika 14pt + temps supplémentaire en dictée.',
        },
      ],
      evaluations: [
        mkEval('fr_lecture', 'NA', 38, 'P2'),
        mkEval('fr_ecrit', 'NA', 35, 'P2'),
        mkEval('fr_grammaire', 'PA', 54, 'P2'),
        mkEval('fr_ortho', 'NA', 32, 'P2'),
        mkEval('fr_vocab', 'PA', 62, 'P2'),
        mkEval('fr_oral', 'A', 82, 'P2'),
        mkEval('math_nombres', 'PA', 68, 'P2'),
        mkEval('math_calcul', 'A', 78, 'P2'),
        mkEval('math_prob', 'PA', 52, 'P2'),
        mkEval('math_mesures', 'PA', 64, 'P2'),
        mkEval('math_geom', 'A', 88, 'P2'),
        mkEval('qlm_vivant', 'A', 86, 'P2'),
        mkEval('qlm_temps', 'PA', 66, 'P2'),
        mkEval('emc', 'A', 84, 'P2'),
        mkEval('fr_lecture', 'NA', 28, 'P1'),
        mkEval('fr_grammaire', 'NA', 40, 'P1'),
        mkEval('math_calcul', 'PA', 64, 'P1'),
      ],
    },
    {
      id: createId('stu'),
      firstName: 'Chloé',
      lastName: 'DURAND',
      birthDate: '05/06/2017',
      level: 'CE2',
      gender: 'F',
      houseId: 'house_aigles',
      guardians: 'M. & Mme Durand',
      contactInfo: '06 22 11 44 55',
      tags: ['PAI'],
      keyFollowUpPoints:
        'PAI allergie alimentaire (trousse d’urgence vérifiée en classe). Travail soigné et régulier.',
      parentMeetings: [],
      notes: [],
      evaluations: [
        mkEval('fr_lecture', 'A', 82, 'P2'),
        mkEval('fr_ecrit', 'A', 88, 'P2'),
        mkEval('fr_grammaire', 'A', 76, 'P2'),
        mkEval('fr_ortho', 'A', 79, 'P2'),
        mkEval('math_nombres', 'A', 86, 'P2'),
        mkEval('math_calcul', 'A', 91, 'P2'),
        mkEval('math_prob', 'PA', 69, 'P2'),
        mkEval('math_geom', 'A', 80, 'P2'),
        mkEval('qlm_vivant', 'A', 77, 'P2'),
        mkEval('qlm_temps', 'A', 81, 'P2'),
        mkEval('anglais', 'A', 90, 'P2'),
        mkEval('eps', 'A', 85, 'P2'),
      ],
    },
    {
      id: createId('stu'),
      firstName: 'Noah',
      lastName: 'PETIT',
      birthDate: '11/11/2017',
      level: 'CE2',
      gender: 'M',
      houseId: 'house_hiboux',
      guardians: 'Mme Petit',
      contactInfo: '06 98 76 54 32',
      tags: ['PAP', 'TDAH'],
      keyFollowUpPoints:
        'Premier rang + casque antibruit efficace. Très vif en calcul mental ; veiller à la relecture en orthographe.',
      parentMeetings: [
        {
          id: createId('mtg'),
          date: '2026-10-20',
          attendees: 'Mère & Enseignante',
          summary: 'Coordination du PAP : fractionnement des exercices longs.',
          decisions: 'Autoriser une balle anti-stress silencieuse et séquencer les consignes.',
          pinned: true,
        },
      ],
      notes: [
        {
          id: createId('note'),
          date: today,
          category: 'amenagement',
          text: 'Placé au premier rang, casque antibruit disponible en travail individuel.',
        },
      ],
      evaluations: [
        mkEval('fr_lecture', 'A', 76, 'P2'),
        mkEval('fr_ecrit', 'PA', 58, 'P2'),
        mkEval('fr_grammaire', 'PA', 61, 'P2'),
        mkEval('fr_ortho', 'NA', 42, 'P2'),
        mkEval('math_nombres', 'A', 92, 'P2'),
        mkEval('math_calcul', 'A', 95, 'P2'),
        mkEval('math_prob', 'A', 78, 'P2'),
        mkEval('math_geom', 'A', 86, 'P2'),
        mkEval('qlm_vivant', 'A', 90, 'P2'),
        mkEval('anglais', 'PA', 60, 'P2'),
        mkEval('fr_ortho', 'NA', 34, 'P1'),
        mkEval('math_calcul', 'A', 88, 'P1'),
      ],
    },
    {
      id: createId('stu'),
      firstName: 'Inès',
      lastName: 'ROUSSEAU',
      birthDate: '19/01/2017',
      level: 'CE2',
      gender: 'F',
      houseId: 'house_lions',
      legalGuardians: [
        {
          id: createId('grd'),
          firstName: 'Thomas',
          lastName: 'ROUSSEAU',
          relation: 'Père',
          phone: '06 31 52 74 96',
          address: '22 avenue Jean Jaurès, 69007 Lyon',
        },
        {
          id: createId('grd'),
          firstName: 'Sophie',
          lastName: 'MARTIN',
          relation: 'Mère',
          phone: '06 88 99 11 22',
          address: '5 rue Victor Hugo, 69002 Lyon',
        },
      ],
      guardians: 'Thomas ROUSSEAU (Père) · Sophie MARTIN (Mère)',
      contactInfo: '06 31 52 74 96',
      tags: ['APC'],
      keyFollowUpPoints:
        'Blocage sur les problèmes à 2 étapes et retenues ; manipule en APC avec matériel base 10.',
      parentMeetings: [],
      notes: [
        {
          id: createId('note'),
          date: today,
          category: 'difficulte',
          text: 'En APC le mardi pour manipuler les cubes base 10.',
        },
      ],
      evaluations: [
        mkEval('fr_lecture', 'A', 89, 'P2'),
        mkEval('fr_ecrit', 'A', 85, 'P2'),
        mkEval('fr_grammaire', 'A', 78, 'P2'),
        mkEval('fr_ortho', 'A', 77, 'P2'),
        mkEval('math_nombres', 'PA', 62, 'P2'),
        mkEval('math_calcul', 'PA', 55, 'P2'),
        mkEval('math_prob', 'NA', 36, 'P2'),
        mkEval('math_mesures', 'PA', 58, 'P2'),
        mkEval('math_geom', 'PA', 72, 'P2'),
        mkEval('qlm_temps', 'A', 84, 'P2'),
        mkEval('arts', 'A', 92, 'P2'),
      ],
    },
    {
      id: createId('stu'),
      firstName: 'Adam',
      lastName: 'KHELIFI',
      birthDate: '28/04/2017',
      level: 'CE2',
      gender: 'M',
      houseId: 'house_aigles',
      guardians: 'M. & Mme Khelifi',
      contactInfo: '07 11 22 33 44',
      tags: ['Allophone', 'RASED'],
      keyFollowUpPoints:
        'Enrichissement lexical en cours (+14 % en lecture depuis P1). Très solide en mathématiques.',
      parentMeetings: [],
      notes: [
        {
          id: createId('note'),
          date: today,
          category: 'progres',
          text: 'Très motivé en calcul mental et en géométrie ; participe de plus en plus à l’oral.',
        },
      ],
      evaluations: [
        mkEval('fr_lecture', 'PA', 58, 'P2'),
        mkEval('fr_ecrit', 'PA', 50, 'P2'),
        mkEval('fr_grammaire', 'NA', 39, 'P2'),
        mkEval('fr_ortho', 'NA', 35, 'P2'),
        mkEval('fr_vocab', 'PA', 52, 'P2'),
        mkEval('fr_oral', 'PA', 68, 'P2'),
        mkEval('math_nombres', 'A', 90, 'P2'),
        mkEval('math_calcul', 'A', 94, 'P2'),
        mkEval('math_prob', 'PA', 56, 'P2'),
        mkEval('math_geom', 'A', 91, 'P2'),
        mkEval('qlm_temps', 'PA', 54, 'P2'),
        mkEval('eps', 'A', 90, 'P2'),
        mkEval('fr_lecture', 'NA', 42, 'P1'),
      ],
    },
    {
      id: createId('stu'),
      firstName: 'Emma',
      lastName: 'GARCIA',
      birthDate: '02/08/2017',
      level: 'CE2',
      gender: 'F',
      houseId: 'house_renards',
      guardians: 'Mme Garcia',
      contactInfo: '06 55 44 33 22',
      tags: [],
      keyFollowUpPoints: 'Profil régulier et autonome. Consolidations légères attendues en géométrie.',
      parentMeetings: [],
      notes: [],
      evaluations: [
        mkEval('fr_lecture', 'A', 80, 'P2'),
        mkEval('fr_ecrit', 'A', 76, 'P2'),
        mkEval('fr_grammaire', 'A', 77, 'P2'),
        mkEval('fr_ortho', 'PA', 71, 'P2'),
        mkEval('math_nombres', 'A', 82, 'P2'),
        mkEval('math_calcul', 'A', 79, 'P2'),
        mkEval('math_prob', 'A', 76, 'P2'),
        mkEval('math_geom', 'PA', 64, 'P2'),
        mkEval('qlm_vivant', 'A', 81, 'P2'),
        mkEval('anglais', 'A', 84, 'P2'),
        mkEval('arts', 'A', 89, 'P2'),
      ],
    },
    {
      id: createId('stu'),
      firstName: 'Gabriel',
      lastName: 'LEFEBVRE',
      birthDate: '17/12/2017',
      level: 'CE2',
      gender: 'M',
      houseId: 'house_hiboux',
      guardians: 'M. Lefebvre',
      contactInfo: '06 77 88 99 00',
      tags: [],
      keyFollowUpPoints: 'Très à l’aise sur l’ensemble du socle CE2. Absent lors de l’éval. d’EPS.',
      parentMeetings: [],
      notes: [],
      evaluations: [
        mkEval('fr_lecture', 'A', 86, 'P2'),
        mkEval('fr_ecrit', 'A', 82, 'P2'),
        mkEval('fr_grammaire', 'A', 91, 'P2'),
        mkEval('fr_ortho', 'A', 88, 'P2'),
        mkEval('math_nombres', 'A', 95, 'P2'),
        mkEval('math_calcul', 'A', 96, 'P2'),
        mkEval('math_prob', 'A', 92, 'P2'),
        mkEval('math_geom', 'A', 90, 'P2'),
        mkEval('qlm_vivant', 'A', 89, 'P2'),
        mkEval('anglais', 'A', 85, 'P2'),
        mkEval('eps', 'NE', undefined, 'P2', 'Parcours endurance'),
      ],
    },
  ];
}

export function syncClassEvaluationToStudents(
  students: StudentProfile[],
  evaluation: ClassEvaluation,
  settings: EvaluationSettings = DEFAULT_EVALUATION_SETTINGS
): StudentProfile[] {
  return students.map((stu) => {
    const filtered = stu.evaluations.filter((ev) => ev.evaluationId !== evaluation.id);
    const res = evaluation.results[stu.id];

    if (!res || (!res.level && typeof res.percentage !== 'number')) {
      return filtered.length === stu.evaluations.length
        ? stu
        : { ...stu, evaluations: filtered };
    }

    let finalLevel: AcquisitionLevel = 'PA';
    let finalPercentage: number | undefined;

    if (evaluation.gradingMode === 'percent') {
      if (res.level === 'NE') {
        finalLevel = 'NE';
        finalPercentage = undefined;
      } else if (typeof res.percentage === 'number' && !Number.isNaN(res.percentage)) {
        const clamped = Math.max(0, Math.min(100, Math.round(res.percentage)));
        finalPercentage = clamped;
        finalLevel = percentToAcquisitionLevel(clamped, settings);
      } else {
        finalLevel = res.level ?? 'PA';
      }
    } else {
      finalLevel = res.level ?? 'PA';
      finalPercentage = undefined;
    }

    const newEval: StudentEvaluation = {
      id: createId('ev'),
      evaluationId: evaluation.id,
      subjectId: evaluation.subjectId,
      competencyId: evaluation.competencyId,
      notion: evaluation.notion.trim() || undefined,
      period: evaluation.period,
      title: evaluation.title.trim() || 'Évaluation',
      date: evaluation.date,
      level: finalLevel,
      percentage: finalPercentage,
      gradingMode: evaluation.gradingMode,
      isMajorAssessment: evaluation.isMajorAssessment,
    };

    return {
      ...stu,
      evaluations: [newEval, ...filtered],
    };
  });
}

export function removeClassEvaluationFromStudents(
  students: StudentProfile[],
  evaluationId: string
): StudentProfile[] {
  return students.map((stu) => {
    const remaining = stu.evaluations.filter((ev) => ev.evaluationId !== evaluationId);
    return remaining.length === stu.evaluations.length
      ? stu
      : { ...stu, evaluations: remaining };
  });
}

const DEMO_NOTIONS_BY_SUBJECT: Record<string, { title: string; notion: string; competencyId?: string; isPercent?: boolean }> = {
  fr_ortho: {
    title: 'Dictée n°3 — Les accords dans le GN',
    notion: 'Accord déterminant + nom + adjectif, pluriel en -s',
    competencyId: 'ce2_fr_ort_1',
  },
  fr_lecture: {
    title: 'Fluence & compréhension de récit',
    notion: 'Lire avec fluidité un texte narratif et repérer les indices',
    competencyId: 'ce2_fr_lec_1',
  },
  fr_grammaire: {
    title: 'Identifier verbe, sujet et GN',
    notion: 'Repérage du verbe conjugué, du sujet et des groupes nominaux',
    competencyId: 'ce2_fr_gram_1',
  },
  math_calcul: {
    title: 'Calcul posé & tables (2 à 6)',
    notion: 'Addition, soustraction avec retenue et tables de multiplication',
    competencyId: 'ce2_m_cal_2',
    isPercent: true,
  },
  math_geom: {
    title: 'Angle droit, équerre & symétrie',
    notion: 'Tracer un angle droit à l’équerre et compléter par symétrie',
    competencyId: 'ce2_m_geo_1',
    isPercent: true,
  },
  math_prob: {
    title: 'Problèmes à deux étapes',
    notion: 'Schématiser et résoudre un problème additif ou multiplicatif',
    competencyId: 'ce2_m_prb_1',
  },
};

export function ensureClassEvaluationsAndSync(
  students: StudentProfile[],
  existingEvaluations?: ClassEvaluation[],
  isDemo = false
): { evaluations: ClassEvaluation[]; students: StudentProfile[] } {
  if (existingEvaluations && existingEvaluations.length > 0) {
    return { evaluations: existingEvaluations, students };
  }
  if (students.length === 0) {
    return { evaluations: existingEvaluations ?? [], students };
  }

  const groups = new Map<
    string,
    {
      evalObj: ClassEvaluation;
      memberKeys: Set<string>; // studentId::studentEvalId
    }
  >();

  for (const stu of students) {
    for (const ev of stu.evaluations) {
      if (ev.evaluationId) continue;
      const subjectId = normalizeLegacySubjectId(ev.subjectId);
      const period = ev.period ?? 'P2';
      const demoMeta = isDemo ? DEMO_NOTIONS_BY_SUBJECT[subjectId] : undefined;
      const title = demoMeta && period === 'P2' ? demoMeta.title : ev.title;
      const key = `${subjectId}::${period}::${title}::${ev.date}`;

      let grp = groups.get(key);
      if (!grp) {
        const usePercent =
          demoMeta?.isPercent ?? (typeof ev.percentage === 'number' && ev.gradingMode === 'percent');
        grp = {
          evalObj: {
            id: createId('ceval'),
            title,
            notion: ev.notion ?? demoMeta?.notion ?? '',
            subjectId,
            competencyId: ev.competencyId ?? demoMeta?.competencyId,
            period,
            date: ev.date,
            gradingMode: usePercent ? 'percent' : 'levels',
            isMajorAssessment: ev.isMajorAssessment,
            results: {},
          },
          memberKeys: new Set(),
        };
        groups.set(key, grp);
      }

      const normLvl = normalizeAcquisitionLevel(ev.level as unknown as string);
      const res: ClassEvaluationResult =
        grp.evalObj.gradingMode === 'percent'
          ? normLvl === 'NE'
            ? { level: 'NE' }
            : { percentage: ev.percentage ?? (defaultPercentForLevel(normLvl) ?? 60) }
          : { level: normLvl };

      grp.evalObj.results[stu.id] = res;
      grp.memberKeys.add(`${stu.id}::${ev.id}`);
    }
  }

  const derivedEvaluations = Array.from(groups.values()).map((g) => g.evalObj);
  const evalByMemberKey = new Map<string, ClassEvaluation>();
  for (const grp of groups.values()) {
    for (const mk of grp.memberKeys) {
      evalByMemberKey.set(mk, grp.evalObj);
    }
  }

  const syncedStudents = students.map((stu) => ({
    ...stu,
    evaluations: stu.evaluations.map((ev) => {
      const matched = evalByMemberKey.get(`${stu.id}::${ev.id}`);
      if (!matched) return ev;
      return {
        ...ev,
        evaluationId: matched.id,
        title: matched.title,
        notion: matched.notion || ev.notion,
        competencyId: matched.competencyId ?? ev.competencyId,
        gradingMode: matched.gradingMode,
      };
    }),
  }));

  return {
    evaluations: derivedEvaluations,
    students: syncedStudents,
  };
}
