import type {
  HomeworkData,
  InkColor,
  MaterialKey,
  NoiseLevel,
  NotebookPageData,
  PaperStyle,
  PeriodTimetable,
  RitualsData,
  SchoolDay,
  SchoolPeriodId,
  SessionClimate,
  SessionColor,
  SessionIcon,
  SessionItem,
  SupportItem,
  TeachingSequence,
  TextFontStyle,
  WeatherKind,
  WorkMode,
  WorkspaceData,
} from '../types/workspace';
import { addDays, getMondayOfWeek, toDateKey } from '../utils/calendar';

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export interface SessionColorTheme {
  label: string;
  swatch: string;
  rail: string;
  badgeBg: string;
  badgeText: string;
  activeBorder: string;
  activeBg: string;
  iconBg: string;
  iconText: string;
}

export const SESSION_COLORS: Record<SessionColor, SessionColorTheme> = {
  indigo: {
    label: 'Indigo',
    swatch: 'bg-indigo-500',
    rail: 'bg-indigo-500',
    badgeBg: 'bg-indigo-100',
    badgeText: 'text-indigo-800',
    activeBorder: 'border-indigo-500',
    activeBg: 'bg-indigo-50/90',
    iconBg: 'bg-indigo-100',
    iconText: 'text-indigo-700',
  },
  emerald: {
    label: 'Émeraude',
    swatch: 'bg-emerald-500',
    rail: 'bg-emerald-500',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-800',
    activeBorder: 'border-emerald-500',
    activeBg: 'bg-emerald-50/90',
    iconBg: 'bg-emerald-100',
    iconText: 'text-emerald-700',
  },
  amber: {
    label: 'Ambre',
    swatch: 'bg-amber-500',
    rail: 'bg-amber-500',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-900',
    activeBorder: 'border-amber-500',
    activeBg: 'bg-amber-50/90',
    iconBg: 'bg-amber-100',
    iconText: 'text-amber-800',
  },
  rose: {
    label: 'Rose',
    swatch: 'bg-rose-500',
    rail: 'bg-rose-500',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-800',
    activeBorder: 'border-rose-500',
    activeBg: 'bg-rose-50/90',
    iconBg: 'bg-rose-100',
    iconText: 'text-rose-700',
  },
  sky: {
    label: 'Bleu ciel',
    swatch: 'bg-sky-500',
    rail: 'bg-sky-500',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-800',
    activeBorder: 'border-sky-500',
    activeBg: 'bg-sky-50/90',
    iconBg: 'bg-sky-100',
    iconText: 'text-sky-700',
  },
  violet: {
    label: 'Violet',
    swatch: 'bg-violet-500',
    rail: 'bg-violet-500',
    badgeBg: 'bg-violet-100',
    badgeText: 'text-violet-800',
    activeBorder: 'border-violet-500',
    activeBg: 'bg-violet-50/90',
    iconBg: 'bg-violet-100',
    iconText: 'text-violet-700',
  },
  slate: {
    label: 'Ardoise',
    swatch: 'bg-slate-600',
    rail: 'bg-slate-600',
    badgeBg: 'bg-slate-200',
    badgeText: 'text-slate-800',
    activeBorder: 'border-slate-600',
    activeBg: 'bg-slate-100/90',
    iconBg: 'bg-slate-200',
    iconText: 'text-slate-700',
  },
};

export const SESSION_ICON_OPTIONS: { id: SessionIcon; label: string }[] = [
  { id: 'sun', label: 'Accueil / Rituels' },
  { id: 'book', label: 'Français / Lecture' },
  { id: 'calculator', label: 'Mathématiques' },
  { id: 'coffee', label: 'Récréation / Pause' },
  { id: 'palette', label: 'Arts plastiques' },
  { id: 'globe', label: 'Découverte / Histoire-Géo' },
  { id: 'music', label: 'Musique' },
  { id: 'dumbbell', label: 'EPS / Sport' },
  { id: 'clipboard', label: 'Devoirs / Bilan' },
  { id: 'sparkles', label: 'Atelier / Projet' },
];

export const PAPER_STYLE_OPTIONS: { id: PaperStyle; label: string; shortLabel: string }[] = [
  { id: 'seyes', label: 'Grands carreaux (Seyès)', shortLabel: 'Seyès' },
  { id: 'grid', label: 'Petits carreaux (5×5)', shortLabel: 'Carreaux' },
  { id: 'lined', label: 'Lignes simples', shortLabel: 'Lignes' },
  { id: 'blank', label: 'Page blanche', shortLabel: 'Blanc' },
  { id: 'chalkboard', label: 'Tableau vert', shortLabel: 'Tableau' },
];

export const FONT_STYLE_OPTIONS: {
  id: TextFontStyle;
  label: string;
  className: string;
}[] = [
  { id: 'cursive', label: 'Cursive', className: 'font-classroom-cursive' },
  { id: 'script', label: 'Script', className: 'font-classroom-script' },
  { id: 'uppercase', label: 'MAJ', className: 'font-classroom-uppercase' },
];

export const INK_COLORS: Record<
  InkColor,
  { label: string; textClass: string; swatchClass: string; caretClass: string }
> = {
  blue: {
    label: 'Bleu stylo',
    textClass: 'text-blue-700',
    swatchClass: 'bg-blue-700',
    caretClass: 'caret-blue-700',
  },
  black: {
    label: 'Noir',
    textClass: 'text-slate-900',
    swatchClass: 'bg-slate-900',
    caretClass: 'caret-slate-900',
  },
  red: {
    label: 'Rouge correction',
    textClass: 'text-rose-600',
    swatchClass: 'bg-rose-600',
    caretClass: 'caret-rose-600',
  },
  green: {
    label: 'Vert',
    textClass: 'text-emerald-700',
    swatchClass: 'bg-emerald-700',
    caretClass: 'caret-emerald-700',
  },
  violet: {
    label: 'Violet',
    textClass: 'text-violet-700',
    swatchClass: 'bg-violet-700',
    caretClass: 'caret-violet-700',
  },
  white: {
    label: 'Craie blanche',
    textClass: 'text-white',
    swatchClass: 'bg-white border border-slate-300',
    caretClass: 'caret-white',
  },
};

export function getFrenchTodayLabel(): string {
  const raw = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export function createDefaultNotebookData(paperStyle: PaperStyle = 'seyes'): NotebookPageData {
  return {
    content: '',
    fontStyle: 'cursive',
    color: paperStyle === 'chalkboard' ? 'white' : 'blue',
    scale: 'normal',
    showHeader: true,
    dateText: getFrenchTodayLabel(),
    titleText: 'Écriture / Copie',
  };
}

export const NOISE_LEVEL_OPTIONS: {
  id: NoiseLevel;
  label: string;
  shortLabel: string;
  description: string;
  dotClass: string;
  badgeBg: string;
  badgeText: string;
  activeCard: string;
}[] = [
  {
    id: 'silence',
    label: 'Silence complet',
    shortLabel: 'Silence',
    description: 'Chacun travaille sans bruit',
    dotClass: 'bg-sky-500',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-900',
    activeCard: 'border-sky-500 bg-sky-50 text-sky-950',
  },
  {
    id: 'whisper',
    label: 'Chuchotement',
    shortLabel: 'Chuchoter',
    description: 'Voix toute douce avec son voisin',
    dotClass: 'bg-emerald-500',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-900',
    activeCard: 'border-emerald-500 bg-emerald-50 text-emerald-950',
  },
  {
    id: 'group',
    label: 'Travail de groupe',
    shortLabel: 'Groupe',
    description: 'Voix calme à l’intérieur de l’îlot',
    dotClass: 'bg-amber-500',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-950',
    activeCard: 'border-amber-500 bg-amber-50 text-amber-950',
  },
  {
    id: 'class',
    label: 'Échange collectif',
    shortLabel: 'Collectif',
    description: 'On lève la main et on s’écoute',
    dotClass: 'bg-violet-500',
    badgeBg: 'bg-violet-100',
    badgeText: 'text-violet-900',
    activeCard: 'border-violet-500 bg-violet-50 text-violet-950',
  },
];

export const WORK_MODE_OPTIONS: {
  id: WorkMode;
  label: string;
  description: string;
}[] = [
  { id: 'individual', label: 'Seul', description: 'Travail autonome individuel' },
  { id: 'pair', label: 'Binôme', description: 'À deux, en entraide' },
  { id: 'group', label: 'Groupe', description: 'En îlot ou atelier' },
  { id: 'teacher', label: 'Avec l’enseignant', description: 'Écoute ou atelier dirigé' },
];

export const MATERIAL_OPTIONS: { id: MaterialKey; label: string }[] = [
  { id: 'notebook', label: 'Cahier' },
  { id: 'pencil', label: 'Trousse / Stylo' },
  { id: 'slate', label: 'Ardoise' },
  { id: 'book', label: 'Manuel / Livre' },
  { id: 'sheet', label: 'Fiche / Feuille' },
  { id: 'ruler', label: 'Règle' },
  { id: 'scissors', label: 'Ciseaux' },
  { id: 'glue', label: 'Colle' },
  { id: 'colored_pencils', label: 'Couleurs' },
  { id: 'headphones', label: 'Casque' },
];

export const DEFAULT_SESSION_CLIMATE: SessionClimate = {
  noiseLevel: 'whisper',
  workMode: 'individual',
  materials: ['notebook', 'pencil'],
};

export const WEATHER_OPTIONS: {
  id: WeatherKind;
  label: string;
  activeClass: string;
  badgeClass: string;
}[] = [
  {
    id: 'sunny',
    label: 'Soleil',
    activeClass: 'border-amber-400 bg-amber-50 text-amber-900 shadow-sm',
    badgeClass: 'bg-amber-100 text-amber-800',
  },
  {
    id: 'partly_cloudy',
    label: 'Éclaircies',
    activeClass: 'border-yellow-400 bg-yellow-50 text-yellow-900 shadow-sm',
    badgeClass: 'bg-yellow-100 text-yellow-800',
  },
  {
    id: 'cloudy',
    label: 'Nuageux',
    activeClass: 'border-slate-400 bg-slate-100 text-slate-900 shadow-sm',
    badgeClass: 'bg-slate-200 text-slate-800',
  },
  {
    id: 'rainy',
    label: 'Pluie',
    activeClass: 'border-sky-400 bg-sky-50 text-sky-900 shadow-sm',
    badgeClass: 'bg-sky-100 text-sky-800',
  },
  {
    id: 'stormy',
    label: 'Orage',
    activeClass: 'border-violet-400 bg-violet-50 text-violet-900 shadow-sm',
    badgeClass: 'bg-violet-100 text-violet-800',
  },
  {
    id: 'snowy',
    label: 'Neige',
    activeClass: 'border-cyan-400 bg-cyan-50 text-cyan-900 shadow-sm',
    badgeClass: 'bg-cyan-100 text-cyan-800',
  },
  {
    id: 'windy',
    label: 'Vent',
    activeClass: 'border-teal-400 bg-teal-50 text-teal-900 shadow-sm',
    badgeClass: 'bg-teal-100 text-teal-800',
  },
];

export function createDefaultRitualsData(): RitualsData {
  return {
    dateOffsetDays: 0,
    dateFontStyle: 'cursive',
    weather: 'partly_cloudy',
    temperature: '18°C',
    seasonOverride: 'auto',
    attendance: {},
    morningMessage: 'Bonjour à tous ! Installez-vous dans le calme et préparez votre ardoise.',
    canteenMenu: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultHomeworkData(): HomeworkData {
  return {
    dateLabel: getFrenchTodayLabel(),
    fontStyle: 'cursive',
    viewMode: 'cards',
    entries: [
      {
        id: createId('hw'),
        subject: 'Français',
        subjectColor: 'indigo',
        dueDate: 'Pour demain',
        content: 'Relire la fiche de lecture à voix haute.',
      },
      {
        id: createId('hw'),
        subject: 'Mathématiques',
        subjectColor: 'sky',
        dueDate: 'Pour jeudi',
        content: 'Revoir les tables de 2 et 5.',
      },
    ],
  };
}

export const QUICK_SUBJECT_TEMPLATES: {
  code: string;
  title: string;
  color: SessionColor;
  icon: SessionIcon;
}[] = [
  { code: 'FR', title: 'Français', color: 'indigo', icon: 'book' },
  { code: 'MATH', title: 'Mathématiques', color: 'sky', icon: 'calculator' },
  { code: 'LECT', title: 'Lecture / Littérature', color: 'indigo', icon: 'book' },
  { code: 'RITUELS', title: 'Accueil & Rituels', color: 'amber', icon: 'sun' },
  { code: 'HIST-GÉO', title: 'Histoire-Géo / QLM', color: 'emerald', icon: 'globe' },
  { code: 'SCI', title: 'Sciences', color: 'emerald', icon: 'sparkles' },
  { code: 'ARTS', title: 'Arts / Musique', color: 'rose', icon: 'palette' },
  { code: 'EPS', title: 'EPS / Sport', color: 'amber', icon: 'dumbbell' },
  { code: 'DEVOIRS', title: 'Cahier de texte & Bilan', color: 'violet', icon: 'clipboard' },
];

export function createDefaultWorkspace(): WorkspaceData {
  const nowDate = new Date();
  const now = nowDate.toISOString();
  const todayId = 'day_today';

  return {
    version: 1,
    activeDayId: todayId,
    updatedAt: now,
    days: [
      {
        id: todayId,
        label: getFrenchTodayLabel(),
        dateKey: toDateKey(nowDate),
        sessions: [],
      },
    ],
    students: [],
    evaluations: [],
    sequences: [],
    timetables: {},
    needsGroupSets: [],
    quickNotes: '',
  };
}

export function cloneSupportWithFreshIds(support: SupportItem): SupportItem {
  return {
    ...support,
    id: createId('sup'),
    asset: support.asset ? { ...support.asset } : undefined,
    masks: support.masks?.map((m) => ({ ...m, id: createId('mask') })),
    textAnnotations: support.textAnnotations?.map((t) => ({ ...t, id: createId('txt') })),
    notebookData: support.notebookData ? { ...support.notebookData } : undefined,
    homeworkData: support.homeworkData
      ? {
          ...support.homeworkData,
          entries: support.homeworkData.entries.map((e) => ({ ...e, id: createId('hw') })),
        }
      : undefined,
    ritualsData: support.ritualsData
      ? {
          ...support.ritualsData,
          attendance: Object.fromEntries(
            Object.entries(support.ritualsData.attendance).map(([studentId, rec]) => [
              studentId,
              { ...rec },
            ])
          ),
          blocks: support.ritualsData.blocks?.map((b) => ({ ...b, id: createId('rblk') })),
        }
      : undefined,
  };
}

export function cloneSessionWithFreshIds(
  session: SessionItem,
  overrideTitle?: string
): SessionItem {
  return {
    ...session,
    id: createId('sess'),
    title: overrideTitle ?? session.title,
    climate: session.climate
      ? { ...session.climate, materials: [...session.climate.materials] }
      : undefined,
    competencyIds: session.competencyIds ? [...session.competencyIds] : undefined,
    steps: session.steps?.map((st) => ({ ...st, id: createId('step') })),
    supports: session.supports.map(cloneSupportWithFreshIds),
  };
}

export function cloneDayWithFreshIds(day: SchoolDay, overrideLabel?: string): SchoolDay {
  return {
    ...day,
    id: createId('day'),
    label: overrideLabel ?? day.label,
    sessions: day.sessions.map((s) => cloneSessionWithFreshIds(s)),
  };
}

export function cloneWorkspaceWithFreshIds(workspace: WorkspaceData): WorkspaceData {
  const clonedDays = workspace.days.map((d) => cloneDayWithFreshIds(d));
  const studentIdMap = new Map<string, string>();
  const clonedStudents = workspace.students?.map((stu) => {
    const newId = createId('stu');
    studentIdMap.set(stu.id, newId);
    return {
      ...stu,
      id: newId,
      tags: [...stu.tags],
      legalGuardians: stu.legalGuardians?.map((g) => ({ ...g, id: createId('grd') })),
      parentMeetings: stu.parentMeetings?.map((m) => ({ ...m, id: createId('mtg') })),
      notes: stu.notes.map((n) => ({ ...n, id: createId('note') })),
      evaluations: stu.evaluations.map((e) => ({ ...e, id: createId('ev') })),
    };
  });
  const evalIdMap = new Map<string, string>();
  const clonedEvaluations = workspace.evaluations?.map((ce) => {
    const newEvalId = createId('ceval');
    evalIdMap.set(ce.id, newEvalId);
    const remappedResults: Record<string, { level?: typeof ce.results[string]['level']; percentage?: number }> = {};
    for (const [oldStuId, res] of Object.entries(ce.results)) {
      const mappedStuId = studentIdMap.get(oldStuId) ?? oldStuId;
      remappedResults[mappedStuId] = { ...res };
    }
    return {
      ...ce,
      id: newEvalId,
      results: remappedResults,
    };
  });
  const finalStudents = clonedStudents?.map((stu) => ({
    ...stu,
    evaluations: stu.evaluations.map((ev) => ({
      ...ev,
      evaluationId: ev.evaluationId ? (evalIdMap.get(ev.evaluationId) ?? ev.evaluationId) : undefined,
    })),
  }));
  const clonedHouses = workspace.houses?.map((h) => ({ ...h }));
  const clonedSeatingPlan = workspace.seatingPlan
    ? {
        ...workspace.seatingPlan,
        desks: workspace.seatingPlan.desks.map((desk) => ({
          ...desk,
          id: createId('desk'),
          studentIds: desk.studentIds.map((id) => studentIdMap.get(id) ?? id),
        })),
      }
    : undefined;
  const clonedNeedsGroupSets = workspace.needsGroupSets?.map((set) => ({
    ...set,
    id: createId('gset'),
    rationaleByStudentId: set.rationaleByStudentId
      ? { ...set.rationaleByStudentId }
      : undefined,
    groups: set.groups.map((grp) => ({
      ...grp,
      id: createId('grp'),
      studentIds: grp.studentIds.map((id) => studentIdMap.get(id) ?? id),
    })),
  }));
  const clonedSettings = workspace.evaluationSettings
    ? {
        ...workspace.evaluationSettings,
        levels: { ...workspace.evaluationSettings.levels },
        radarPresets: workspace.evaluationSettings.radarPresets.map((p) => ({
          ...p,
          subjectIds: [...p.subjectIds],
        })),
      }
    : undefined;

  const clonedTimetables = workspace.timetables
    ? (Object.fromEntries(
        Object.entries(workspace.timetables).map(([pid, tt]) => [
          pid as SchoolPeriodId,
          tt
            ? {
                ...tt,
                slots: tt.slots.map((slot) => ({
                  ...slot,
                  id: createId('tslot'),
                })),
              }
            : undefined,
        ])
      ) as Partial<Record<SchoolPeriodId, PeriodTimetable>>)
    : undefined;

  const clonedSequences: TeachingSequence[] | undefined = workspace.sequences
    ? workspace.sequences.map((seq) => ({
        ...seq,
        id: createId('seq'),
        competencyIds: [...seq.competencyIds],
        pdfAsset: seq.pdfAsset ? { ...seq.pdfAsset } : undefined,
        sessions: seq.sessions.map((ss) => ({
          ...ss,
          id: createId('seqsess'),
          prepSheet: {
            ...ss.prepSheet,
            pdfAsset: ss.prepSheet.pdfAsset ? { ...ss.prepSheet.pdfAsset } : undefined,
            phases: ss.prepSheet.phases?.map((ph) => ({
              ...ph,
              id: createId('phase'),
            })),
          },
        })),
      }))
    : undefined;

  return {
    ...workspace,
    activeDayId: clonedDays[0]?.id ?? createId('day'),
    days: clonedDays,
    students: finalStudents,
    evaluations: clonedEvaluations,
    houses: clonedHouses,
    seatingPlan: clonedSeatingPlan,
    needsGroupSets: clonedNeedsGroupSets,
    evaluationSettings: clonedSettings,
    timetables: clonedTimetables,
    sequences: clonedSequences,
    updatedAt: new Date().toISOString(),
  };
}

const WEEKDAY_OFFSET_BY_NAME: Record<string, number> = {
  lundi: 0,
  mardi: 1,
  mercredi: 2,
  jeudi: 3,
  vendredi: 4,
};

export function normalizeWorkspaceDates(ws: WorkspaceData): WorkspaceData {
  const monday = getMondayOfWeek(new Date());
  const usedDateKeys = new Set<string>();
  for (const d of ws.days) {
    if (d.dateKey) usedDateKeys.add(d.dateKey);
  }

  let changed = false;
  const nextDays = ws.days.map((day) => {
    if (day.dateKey) return day;

    const firstWord = day.label.trim().toLowerCase().split(/\s+/)[0];
    const offset = WEEKDAY_OFFSET_BY_NAME[firstWord];
    if (offset !== undefined) {
      const candidateKey = toDateKey(addDays(monday, offset));
      if (!usedDateKeys.has(candidateKey)) {
        usedDateKeys.add(candidateKey);
        changed = true;
        return { ...day, dateKey: candidateKey };
      }
    }
    return day;
  });

  return changed ? { ...ws, days: nextDays } : ws;
}
