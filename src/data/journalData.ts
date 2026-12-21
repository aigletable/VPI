import { CE2_CURRICULUM_DOMAINS, CE2_SCHEDULE_GUARDRAILS, CE2_WEEKLY_QUOTAS, getAllCe2Competencies, type Ce2Competency } from './ce2Curriculum';
import { createId } from './defaultWorkspace';
import type {
  PeriodTimetable,
  SchoolPeriodId,
  SchoolWeekdayIndex,
  SessionColor,
  SessionIcon,
  SessionItem,
  TeachingSequence,
  TimetableSlot,
  TimetableStepMinutes,
} from '../types/workspace';

export interface JournalDisciplineMeta {
  id: string;
  label: string;
  shortLabel: string;
  colorHex: string;
  sessionColor: SessionColor;
  sessionIcon: SessionIcon;
  countsToward24h: boolean;
  weeklyTargetMinutes: number;
  curriculumDomainId?: string;
}

export const JOURNAL_DISCIPLINES: JournalDisciplineMeta[] = [
  {
    id: 'francais',
    label: 'Français',
    shortLabel: 'Français',
    colorHex: '#4f46e5',
    sessionColor: 'indigo',
    sessionIcon: 'book',
    countsToward24h: true,
    weeklyTargetMinutes: 480,
    curriculumDomainId: 'dom_francais',
  },
  {
    id: 'maths',
    label: 'Mathématiques',
    shortLabel: 'Maths',
    colorHex: '#0284c7',
    sessionColor: 'sky',
    sessionIcon: 'calculator',
    countsToward24h: true,
    weeklyTargetMinutes: 300,
    curriculumDomainId: 'dom_maths',
  },
  {
    id: 'eps',
    label: 'Éducation physique et sportive (EPS)',
    shortLabel: 'EPS',
    colorHex: '#10b981',
    sessionColor: 'emerald',
    sessionIcon: 'dumbbell',
    countsToward24h: true,
    weeklyTargetMinutes: 180,
    curriculumDomainId: 'dom_eps',
  },
  {
    id: 'qlm',
    label: 'Questionner le monde',
    shortLabel: 'QLM',
    colorHex: '#0d9488',
    sessionColor: 'emerald',
    sessionIcon: 'globe',
    countsToward24h: true,
    weeklyTargetMinutes: 150,
    curriculumDomainId: 'dom_qlm',
  },
  {
    id: 'emc',
    label: 'Enseignement moral et civique (EMC)',
    shortLabel: 'EMC',
    colorHex: '#d97706',
    sessionColor: 'amber',
    sessionIcon: 'sparkles',
    countsToward24h: true,
    weeklyTargetMinutes: 60,
    curriculumDomainId: 'dom_emc',
  },
  {
    id: 'arts',
    label: 'Enseignements artistiques',
    shortLabel: 'Arts',
    colorHex: '#e11d48',
    sessionColor: 'rose',
    sessionIcon: 'palette',
    countsToward24h: true,
    weeklyTargetMinutes: 120,
    curriculumDomainId: 'dom_arts',
  },
  {
    id: 'lve',
    label: 'Langues vivantes (Anglais)',
    shortLabel: 'LVE',
    colorHex: '#7c3aed',
    sessionColor: 'violet',
    sessionIcon: 'music',
    countsToward24h: true,
    weeklyTargetMinutes: 90,
    curriculumDomainId: 'dom_lve',
  },
  {
    id: 'rituels',
    label: 'Rituels & Accueil',
    shortLabel: 'Rituels',
    colorHex: '#f59e0b',
    sessionColor: 'amber',
    sessionIcon: 'sun',
    countsToward24h: true,
    weeklyTargetMinutes: 60,
  },
  {
    id: 'recreation',
    label: 'Récréation / Pause',
    shortLabel: 'Récré',
    colorHex: '#64748b',
    sessionColor: 'slate',
    sessionIcon: 'coffee',
    countsToward24h: false,
    weeklyTargetMinutes: 0,
  },
  {
    id: 'autre',
    label: 'Atelier / APC / Autre',
    shortLabel: 'Autre',
    colorHex: '#475569',
    sessionColor: 'slate',
    sessionIcon: 'clipboard',
    countsToward24h: true,
    weeklyTargetMinutes: 0,
  },
];

export const WEEKDAY_LABELS: string[] = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
];

export function getDisciplineMeta(disciplineId?: string): JournalDisciplineMeta {
  return (
    JOURNAL_DISCIPLINES.find((d) => d.id === disciplineId) ??
    JOURNAL_DISCIPLINES[JOURNAL_DISCIPLINES.length - 1]
  );
}

export function getCe2CompetenciesForDiscipline(disciplineId?: string): Ce2Competency[] {
  const meta = getDisciplineMeta(disciplineId);
  if (!meta.curriculumDomainId) {
    return getAllCe2Competencies();
  }
  const domain = CE2_CURRICULUM_DOMAINS.find((d) => d.id === meta.curriculumDomainId);
  if (!domain) return getAllCe2Competencies();
  return domain.subdomains.flatMap((s) => s.competencies);
}

export function inferDisciplineIdFromSession(session: Pick<SessionItem, 'disciplineId' | 'title' | 'icon'>): string {
  if (session.disciplineId) return session.disciplineId;
  const text = session.title.toLowerCase();
  if (
    text.includes('français') ||
    text.includes('francais') ||
    text.includes('lecture') ||
    text.includes('dictée') ||
    text.includes('dictee') ||
    text.includes('grammaire') ||
    text.includes('orthographe') ||
    text.includes('conjugaison') ||
    text.includes('vocabulaire') ||
    text.includes('écriture') ||
    text.includes('ecriture') ||
    text.includes('rédaction') ||
    text.includes('poésie')
  ) {
    return 'francais';
  }
  if (
    text.includes('math') ||
    text.includes('calcul') ||
    text.includes('numération') ||
    text.includes('numeration') ||
    text.includes('géométrie') ||
    text.includes('geometrie') ||
    text.includes('mesure') ||
    text.includes('problème')
  ) {
    return 'maths';
  }
  if (text.includes('eps') || text.includes('sport') || text.includes('natation') || text.includes('motric')) {
    return 'eps';
  }
  if (
    text.includes('qlm') ||
    text.includes('questionner') ||
    text.includes('sciences') ||
    text.includes('vivant') ||
    text.includes('matière') ||
    text.includes('espace') ||
    text.includes('temps')
  ) {
    return 'qlm';
  }
  if (text.includes('emc') || text.includes('moral') || text.includes('civique') || text.includes('débat') || text.includes('conseil')) {
    return 'emc';
  }
  if (text.includes('art') || text.includes('musique') || text.includes('chant') || text.includes('dessin')) {
    return 'arts';
  }
  if (text.includes('anglais') || text.includes('english') || text.includes('lve') || text.includes('langue')) {
    return 'lve';
  }
  if (text.includes('rituel') || text.includes('accueil')) {
    return 'rituels';
  }
  if (text.includes('récré') || text.includes('recre')) {
    return 'recreation';
  }
  if (session.icon === 'calculator') return 'maths';
  if (session.icon === 'dumbbell') return 'eps';
  if (session.icon === 'globe') return 'qlm';
  if (session.icon === 'palette' || session.icon === 'music') return 'arts';
  if (session.icon === 'sun') return 'rituels';
  if (session.icon === 'coffee') return 'recreation';
  if (session.icon === 'book') return 'francais';
  return 'autre';
}

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return 0;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMin: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeDurationMinutes(startTime: string, endTime: string): number {
  return Math.max(0, timeToMinutes(endTime) - timeToMinutes(startTime));
}

export function formatMinutesLabel(totalMin: number): string {
  const abs = Math.max(0, Math.round(totalMin));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${String(m).padStart(2, '0')}`;
}

export function buildTimeOptions(
  stepMinutes: TimetableStepMinutes,
  minTime = '08:00',
  maxTime = '17:30'
): string[] {
  const start = timeToMinutes(minTime);
  const end = timeToMinutes(maxTime);
  const list: string[] = [];
  for (let t = start; t <= end; t += stepMinutes) {
    list.push(minutesToTime(t));
  }
  return list;
}

export function sortSessionsByStartTime<T extends { startTime: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
}

export interface DisciplineQuotaCheck {
  id: string;
  discipline: string;
  colorHex: string;
  actualMinutes: number;
  targetMinutes: number;
  deltaMinutes: number;
  percent: number;
}

export interface DayGuardrailCheck {
  dayIndex: SchoolWeekdayIndex;
  dayLabel: string;
  totalMinutes: number;
  morningMinutes: number;
  afternoonMinutes: number;
  lunchBreakMinutes: number | null;
  warnings: string[];
}

export interface TimetableQuotaAnalysis {
  totalWeeklyMinutes: number;
  targetWeeklyMinutes: number;
  byDiscipline: DisciplineQuotaCheck[];
  dayChecks: DayGuardrailCheck[];
}

export function analyzeTimetableQuotas(
  slots: TimetableSlot[],
  includeWednesday: boolean
): TimetableQuotaAnalysis {
  const activeIndices: SchoolWeekdayIndex[] = includeWednesday ? [0, 1, 2, 3, 4] : [0, 1, 3, 4];
  const activeSet = new Set<number>(activeIndices);

  const minutesByDiscipline = new Map<string, number>();
  let totalWeeklyMinutes = 0;

  for (const slot of slots) {
    if (!activeSet.has(slot.dayIndex)) continue;
    const meta = getDisciplineMeta(slot.disciplineId);
    if (!meta.countsToward24h) continue;
    const dur = computeDurationMinutes(slot.startTime, slot.endTime);
    totalWeeklyMinutes += dur;
    minutesByDiscipline.set(slot.disciplineId, (minutesByDiscipline.get(slot.disciplineId) ?? 0) + dur);
  }

  const byDiscipline: DisciplineQuotaCheck[] = CE2_WEEKLY_QUOTAS.map((q) => {
    const actualMinutes = minutesByDiscipline.get(q.id) ?? 0;
    const targetMinutes = q.weeklyMinutes;
    return {
      id: q.id,
      discipline: q.discipline,
      colorHex: q.colorHex,
      actualMinutes,
      targetMinutes,
      deltaMinutes: actualMinutes - targetMinutes,
      percent: targetMinutes > 0 ? Math.min(140, Math.round((actualMinutes / targetMinutes) * 100)) : 0,
    };
  });

  const dayChecks: DayGuardrailCheck[] = activeIndices.map((dayIndex) => {
    const daySlots = sortSessionsByStartTime(
      slots.filter((s) => s.dayIndex === dayIndex)
    );
    let totalMinutes = 0;
    let morningMinutes = 0;
    let afternoonMinutes = 0;
    let morningLastEnd: number | null = null;
    let afternoonFirstStart: number | null = null;

    for (const s of daySlots) {
      const meta = getDisciplineMeta(s.disciplineId);
      const start = timeToMinutes(s.startTime);
      const end = timeToMinutes(s.endTime);
      const dur = Math.max(0, end - start);

      if (meta.countsToward24h) {
        totalMinutes += dur;
        if (start < 12 * 60 + 30) {
          morningMinutes += dur;
          morningLastEnd = morningLastEnd === null ? end : Math.max(morningLastEnd, end);
        } else {
          afternoonMinutes += dur;
          afternoonFirstStart = afternoonFirstStart === null ? start : Math.min(afternoonFirstStart, start);
        }
      }
    }

    const lunchBreakMinutes =
      morningLastEnd !== null && afternoonFirstStart !== null
        ? afternoonFirstStart - morningLastEnd
        : null;

    const warnings: string[] = [];
    if (totalMinutes > CE2_SCHEDULE_GUARDRAILS.maxDailyMinutes) {
      warnings.push(
        `Journée ${formatMinutesLabel(totalMinutes)} (> repère ${formatMinutesLabel(
          CE2_SCHEDULE_GUARDRAILS.maxDailyMinutes
        )} sur rythme 5 j)`
      );
    }
    if (morningMinutes > CE2_SCHEDULE_GUARDRAILS.maxHalfDayMinutes) {
      warnings.push(
        `Matinée ${formatMinutesLabel(morningMinutes)} (> ${formatMinutesLabel(
          CE2_SCHEDULE_GUARDRAILS.maxHalfDayMinutes
        )})`
      );
    }
    if (afternoonMinutes > CE2_SCHEDULE_GUARDRAILS.maxHalfDayMinutes) {
      warnings.push(
        `Après-midi ${formatMinutesLabel(afternoonMinutes)} (> ${formatMinutesLabel(
          CE2_SCHEDULE_GUARDRAILS.maxHalfDayMinutes
        )})`
      );
    }
    if (
      lunchBreakMinutes !== null &&
      lunchBreakMinutes < CE2_SCHEDULE_GUARDRAILS.minLunchBreakMinutes
    ) {
      warnings.push(
        `Pause méridienne ${formatMinutesLabel(lunchBreakMinutes)} (< 1 h 30)`
      );
    }

    return {
      dayIndex,
      dayLabel: WEEKDAY_LABELS[dayIndex],
      totalMinutes,
      morningMinutes,
      afternoonMinutes,
      lunchBreakMinutes,
      warnings,
    };
  });

  return {
    totalWeeklyMinutes,
    targetWeeklyMinutes: CE2_SCHEDULE_GUARDRAILS.weeklyHours * 60,
    byDiscipline,
    dayChecks,
  };
}

function makeSlot(
  dayIndex: SchoolWeekdayIndex,
  startTime: string,
  endTime: string,
  disciplineId: string,
  title: string,
  notes?: string
): TimetableSlot {
  const meta = getDisciplineMeta(disciplineId);
  return {
    id: createId('tslot'),
    dayIndex,
    startTime,
    endTime,
    disciplineId,
    title,
    color: meta.sessionColor,
    icon: meta.sessionIcon,
    notes,
  };
}

export function createDefaultCe2Timetable(periodId: SchoolPeriodId): PeriodTimetable {
  const slots: TimetableSlot[] = [
    // Lundi (6h)
    makeSlot(0, '08:30', '08:45', 'rituels', 'Rituels du matin (date, météo, appel)'),
    makeSlot(0, '08:45', '10:15', 'francais', 'Français — Grammaire & Dictée flash'),
    makeSlot(0, '10:15', '11:30', 'maths', 'Mathématiques — Nombres & Calcul mental'),
    makeSlot(0, '13:30', '14:15', 'francais', 'Français — Lecture & Compréhension'),
    makeSlot(0, '14:15', '15:00', 'lve', 'Anglais — Comprendre et parler à l’oral'),
    makeSlot(0, '15:00', '16:30', 'eps', 'EPS — Jeux collectifs / Athlétisme'),

    // Mardi (6h)
    makeSlot(1, '08:30', '08:45', 'rituels', 'Rituels du matin & calcul flash'),
    makeSlot(1, '08:45', '10:15', 'francais', 'Français — Orthographe & Conjugaison'),
    makeSlot(1, '10:15', '11:30', 'maths', 'Mathématiques — Calcul & Problèmes'),
    makeSlot(1, '13:30', '14:00', 'francais', 'Français — Production d’écrits'),
    makeSlot(1, '14:00', '15:15', 'qlm', 'Questionner le monde — Le vivant & la matière'),
    makeSlot(1, '15:15', '16:30', 'arts', 'Arts plastiques — Expérimentation & création'),

    // Jeudi (6h)
    makeSlot(3, '08:30', '08:45', 'rituels', 'Rituels du matin & phrase du jour'),
    makeSlot(3, '08:45', '10:15', 'francais', 'Français — Vocabulaire & Étude de la langue'),
    makeSlot(3, '10:15', '11:30', 'maths', 'Mathématiques — Grandeurs & Mesures'),
    makeSlot(3, '13:30', '14:15', 'lve', 'Anglais — Dialogues & Culture'),
    makeSlot(3, '14:15', '15:00', 'qlm', 'Questionner le monde — Espace & Temps'),
    makeSlot(3, '15:00', '16:30', 'eps', 'EPS — Parcours / Activités artistiques'),

    // Vendredi (6h)
    makeSlot(4, '08:30', '08:45', 'rituels', 'Rituels du matin & bilan semaine'),
    makeSlot(4, '08:45', '10:15', 'francais', 'Français — Dictée bilan & Atelier lecture'),
    makeSlot(4, '10:15', '11:30', 'maths', 'Mathématiques — Espace & Géométrie'),
    makeSlot(4, '13:30', '14:15', 'francais', 'Français — Oral & Culture littéraire'),
    makeSlot(4, '14:15', '14:45', 'qlm', 'Questionner le monde — Objets & Numérique'),
    makeSlot(4, '14:45', '15:45', 'emc', 'EMC — Débat & Conseil de classe'),
    makeSlot(4, '15:45', '16:30', 'arts', 'Éducation musicale — Chant & Écoute'),
  ];

  return {
    periodId,
    stepMinutes: 15,
    includeWednesday: false,
    slots,
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultCe2Sequences(periodId: SchoolPeriodId = 'P1'): TeachingSequence[] {
  const now = new Date().toISOString();
  const frComps = getCe2CompetenciesForDiscipline('francais');
  const mathComps = getCe2CompetenciesForDiscipline('maths');

  const gnCompId =
    frComps.find((c) => c.id === 'ce2_fr_gram_1')?.id ?? frComps[0]?.id;
  const nomCompId =
    mathComps.find((c) => c.id === 'ce2_math_num_1')?.id ?? mathComps[0]?.id;

  return [
    {
      id: createId('seq'),
      title: 'Séquence 4 — Le groupe nominal et les accords',
      disciplineId: 'francais',
      periodId,
      competencyIds: gnCompId ? [gnCompId] : [],
      description:
        'Identifier le nom noyau, le déterminant et l’adjectif qualificatif, et réaliser les accords en genre et en nombre.',
      sessions: [
        {
          id: createId('seqsess'),
          order: 1,
          title: 'Découverte : trier les noms et les déterminants',
          durationMin: 45,
          objective: 'Distinguer nom commun, nom propre et déterminant dans des phrases simples.',
          status: 'draft',
          prepSheet: {
            mode: 'auto',
            objectives: 'Repérer les noms et leurs déterminants dans un court texte.',
            material: 'Étiquettes-mots, ardoises, texte projeté au VPI.',
            differentiation:
              'Groupe de besoin : étiquettes avec code couleur ; autonomie : ajout d’un adjectif.',
            phases: [
              {
                id: createId('phase'),
                durationMin: 10,
                title: 'Mise en situation & tri collectif',
                modality: 'collectif',
                teacherRole: 'Projette les étiquettes et guide le classement.',
                studentActivity: 'Proposent des catégories sur l’ardoise.',
              },
              {
                id: createId('phase'),
                durationMin: 20,
                title: 'Manipulation en binômes',
                modality: 'binome',
                teacherRole: 'Circule et relance les groupes en difficulté.',
                studentActivity: 'Associent déterminants et noms dans le cahier de brouillon.',
              },
              {
                id: createId('phase'),
                durationMin: 15,
                title: 'Mise en commun & trace écrite',
                modality: 'collectif',
                teacherRole: 'Synthétise la règle au tableau Seyès.',
                studentActivity: 'Copient l’exemple retenu.',
              },
            ],
          },
        },
        {
          id: createId('seqsess'),
          order: 2,
          title: 'Enrichir le groupe nominal avec l’adjectif',
          durationMin: 45,
          objective: 'Ajouter et accorder un adjectif avant ou après le nom.',
          status: 'draft',
          prepSheet: { mode: 'auto' },
        },
        {
          id: createId('seqsess'),
          order: 3,
          title: 'Entraînement différencié sur les accords (genre/nombre)',
          durationMin: 45,
          objective: 'Maîtriser les accords dans le GN lors de courtes dictées.',
          status: 'draft',
          prepSheet: { mode: 'auto' },
        },
        {
          id: createId('seqsess'),
          order: 4,
          title: 'Réinvestissement & évaluation flash',
          durationMin: 30,
          objective: 'Réinvestir les accords du GN en production d’écrits.',
          status: 'draft',
          prepSheet: { mode: 'auto' },
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: createId('seq'),
      title: 'Séquence 3 — Les nombres jusqu’à 10 000',
      disciplineId: 'maths',
      periodId,
      competencyIds: nomCompId ? [nomCompId] : [],
      description:
        'Lire, écrire, décomposer, comparer et placer les nombres jusqu’à 10 000 sur la droite graduée.',
      sessions: [
        {
          id: createId('seqsess'),
          order: 1,
          title: 'Le millier : manipuler avec le matériel de numération',
          durationMin: 45,
          objective: 'Comprendre que 10 centaines forment 1 millier (1 000).',
          status: 'draft',
          prepSheet: { mode: 'auto' },
        },
        {
          id: createId('seqsess'),
          order: 2,
          title: 'Décomposer et comparer les nombres à 4 chiffres',
          durationMin: 45,
          objective: 'Utiliser les signes <, > et la décomposition canonique (m + c + d + u).',
          status: 'draft',
          prepSheet: { mode: 'auto' },
        },
        {
          id: createId('seqsess'),
          order: 3,
          title: 'Encadrer et placer sur une droite graduée',
          durationMin: 45,
          objective: 'Encadrer à la centaine et au millier près.',
          status: 'draft',
          prepSheet: { mode: 'auto' },
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
