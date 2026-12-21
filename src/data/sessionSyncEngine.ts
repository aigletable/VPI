import { getAllCe2Competencies, type Ce2Competency } from './ce2Curriculum';
import { createId } from './defaultWorkspace';
import {
  analyzeTimetableQuotas,
  computeDurationMinutes,
  getDisciplineMeta,
  inferDisciplineIdFromSession,
  type TimetableQuotaAnalysis,
} from './journalData';
import type {
  AssetMeta,
  PeriodTimetable,
  PrepSheetData,
  PrepSheetPhase,
  SchoolDay,
  SchoolPeriodId,
  SchoolWeekdayIndex,
  SequenceSessionPlan,
  SessionItem,
  SessionStep,
  TeachingSequence,
  TimetableSlot,
  WorkspaceData,
} from '../types/workspace';
import { getPeriodInfoForDateKey, getSchoolWeekDays, parseDateKey } from '../utils/calendar';

export function normalizeFrenchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'`]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

interface CompetencyRule {
  competencyId: string;
  disciplineId: string;
  keywords: string[];
}

const COMPETENCY_DETECTION_RULES: CompetencyRule[] = [
  // Français — Lecture
  {
    competencyId: 'ce2_fr_lec_1',
    disciplineId: 'francais',
    keywords: ['fluence', 'fluidite', 'lecture a voix haute', 'prosodie', 'gamme de lecture', 'chrono lecture'],
  },
  {
    competencyId: 'ce2_fr_lec_2',
    disciplineId: 'francais',
    keywords: ['comprehension', 'implicite', 'texte documentaire', 'questionnaire lecture', 'inférence', 'inference', 'lecture', 'lire'],
  },
  {
    competencyId: 'ce2_fr_lec_3',
    disciplineId: 'francais',
    keywords: ['litterature', 'conte', 'poeme', 'poesie', 'album', 'roman', 'reseau', 'auteur', 'fable'],
  },
  // Français — Écriture
  {
    competencyId: 'ce2_fr_ecr_1',
    disciplineId: 'francais',
    keywords: ['copie', 'cursive', 'graphisme', 'ecriture soignee', 'calligraphie', 'majuscule'],
  },
  {
    competencyId: 'ce2_fr_ecr_2',
    disciplineId: 'francais',
    keywords: ['production d ecrit', 'production ecrit', 'redaction', 'rediger', 'ecrire un recit', 'lettre', 'dialogue', 'portrait', 'reviser son ecrit', 'jogging d ecriture'],
  },
  // Français — Grammaire
  {
    competencyId: 'ce2_fr_gram_1',
    disciplineId: 'francais',
    keywords: ['verbe conjugue', 'verbe', 'sujet', 'complement du verbe', 'complement de phrase', 'cod', 'coi', 'nature des mots', 'infinitif'],
  },
  {
    competencyId: 'ce2_fr_gram_2',
    disciplineId: 'francais',
    keywords: ['groupe nominal', 'determinant', 'nom commun', 'nom propre', 'adjectif', 'groupe verbal', 'gn'],
  },
  {
    competencyId: 'ce2_fr_gram_3',
    disciplineId: 'francais',
    keywords: ['manipulation de phrase', 'types de phrases', 'forme negative', 'forme affirmative', 'interrogative', 'exclamative', 'ponctuation', 'expansion', 'phrase'],
  },
  // Français — Orthographe & Conjugaison
  {
    competencyId: 'ce2_fr_ort_1',
    disciplineId: 'francais',
    keywords: ['accord', 'accords', 'genre', 'nombre', 'feminin', 'pluriel', 'chaine d accord', 'sujet verbe'],
  },
  {
    competencyId: 'ce2_fr_ort_2',
    disciplineId: 'francais',
    keywords: ['conjugaison', 'conjuguer', 'present', 'futur', 'imparfait', 'passe compose', 'temps simples', 'terminaison', 'avoir', 'etre'],
  },
  {
    competencyId: 'ce2_fr_ort_3',
    disciplineId: 'francais',
    keywords: ['dictee', 'orthographe', 'homophone', 'a/a', 'on/ont', 'son/sont', 'et/est', 'm devant m b p', 'son g', 'son s', 'mots invariables'],
  },
  // Français — Vocabulaire
  {
    competencyId: 'ce2_fr_voc_1',
    disciplineId: 'francais',
    keywords: ['synonyme', 'synonymes', 'antonyme', 'antonymes', 'contraire', 'contraires', 'famille de mots', 'prefixe', 'suffixe', 'radical', 'vocabulaire', 'lexique', 'champ lexical', 'polysetmie', 'sens propre'],
  },
  {
    competencyId: 'ce2_fr_voc_2',
    disciplineId: 'francais',
    keywords: ['dictionnaire', 'ordre alphabetique', 'article de dictionnaire', 'mot repere'],
  },
  // Français — Oral
  {
    competencyId: 'ce2_fr_ora_1',
    disciplineId: 'francais',
    keywords: ['ecoute', 'ecouter', 'message oral', 'consigne orale'],
  },
  {
    competencyId: 'ce2_fr_ora_2',
    disciplineId: 'francais',
    keywords: ['oral', 'prise de parole', 'expose', 'reciter', 'recitation', 'theatralisation', 'justifier son point de vue'],
  },
  // Maths — Nombres
  {
    competencyId: 'ce2_m_nb_1',
    disciplineId: 'maths',
    keywords: ['numeration', 'nombres jusqu a', '10 000', '1000', 'millier', 'decomposer', 'comparer', 'ranger', 'encadrer', 'droite graduee', 'fraction'],
  },
  {
    competencyId: 'ce2_m_nb_2',
    disciplineId: 'maths',
    keywords: ['valeur des chiffres', 'rang', 'unite', 'dizaine', 'centaine', 'tableau de numeration', 'chiffre des'],
  },
  // Maths — Calcul
  {
    competencyId: 'ce2_m_cal_1',
    disciplineId: 'maths',
    keywords: ['tables de multiplication', 'table de', 'faits numeriques', 'tables d addition', 'repertoire multiplicatif'],
  },
  {
    competencyId: 'ce2_m_cal_2',
    disciplineId: 'maths',
    keywords: ['calcul pose', 'addition posee', 'soustraction', 'retenue', 'multiplication posee', 'technique operatoire', 'poser'],
  },
  {
    competencyId: 'ce2_m_cal_3',
    disciplineId: 'maths',
    keywords: ['calcul mental', 'calcul flash', 'calcul reflechi', 'double', 'moitie', 'complement a 100', 'ajouter 9', 'multiplier par 10'],
  },
  // Maths — Problèmes & Données
  {
    competencyId: 'ce2_m_prb_1',
    disciplineId: 'maths',
    keywords: ['probleme', 'problemes', 'resolution de problemes', 'partage', 'etapes', 'enonce', 'schema en barre'],
  },
  {
    competencyId: 'ce2_m_prb_2',
    disciplineId: 'maths',
    keywords: ['organisation de donnees', 'tableau', 'graphique', 'diagramme', 'histogramme'],
  },
  // Maths — Grandeurs & Mesures
  {
    competencyId: 'ce2_m_mes_1',
    disciplineId: 'maths',
    keywords: ['longueur', 'masse', 'contenance', 'litre', 'kilogramme', 'gramme', 'centimetre', 'millimetre', 'kilometre', 'metre', 'convertir', 'mesure', 'perimetre'],
  },
  {
    competencyId: 'ce2_m_mes_2',
    disciplineId: 'maths',
    keywords: ['heure', 'heures', 'duree', 'horloge', 'monnaie', 'euro', 'euros', 'centimes', 'rendre la monnaie'],
  },
  // Maths — Géométrie
  {
    competencyId: 'ce2_m_geo_1',
    disciplineId: 'maths',
    keywords: ['geometrie', 'angle droit', 'equerre', 'regle', 'compas', 'cercle', 'carre', 'rectangle', 'triangle', 'polygone', 'segment', 'milieu', 'alignement'],
  },
  {
    competencyId: 'ce2_m_geo_2',
    disciplineId: 'maths',
    keywords: ['solide', 'solides', 'cube', 'pave droit', 'symetrie', 'axe de symetrie', 'patron', 'face', 'sommet', 'arete'],
  },
  // QLM
  {
    competencyId: 'ce2_qlm_viv_1',
    disciplineId: 'qlm',
    keywords: ['vivant', 'matiere', 'etats de l eau', 'solide liquide gaz', 'plante', 'germination', 'animal', 'regime alimentaire', 'chaine alimentaire', 'alimentation', 'corps humain'],
  },
  {
    competencyId: 'ce2_qlm_viv_2',
    disciplineId: 'qlm',
    keywords: ['objet technique', 'circuit electrique', 'ampoule', 'pile', 'levier', 'outil numerique', 'codage', 'programmation', 'robot'],
  },
  {
    competencyId: 'ce2_qlm_tps_1',
    disciplineId: 'qlm',
    keywords: ['temps long', 'frise chronologique', 'prehistoire', 'antiquite', 'moyen age', 'epoque', 'generation', 'calendrier', 'siecle', 'passe'],
  },
  {
    competencyId: 'ce2_qlm_tps_2',
    disciplineId: 'qlm',
    keywords: ['espace', 'plan', 'carte', 'globe', 'continent', 'ocean', 'france', 'ville', 'paysage', 'boussole', 'quartier'],
  },
  // EMC
  {
    competencyId: 'ce2_emc_1',
    disciplineId: 'emc',
    keywords: ['conseil de classe', 'regles de vie', 'debat', 'ecouter autrui', 'democratie', 'voter', 'reglement'],
  },
  {
    competencyId: 'ce2_emc_2',
    disciplineId: 'emc',
    keywords: ['republique', 'laicite', 'valeurs', 'evar', 'emi', 'harcelement', 'respect', 'egalite', 'fraternite', 'medias', 'droits de l enfant'],
  },
  // LVE
  {
    competencyId: 'ce2_lve_1',
    disciplineId: 'lve',
    keywords: ['anglais', 'english', 'lve', 'langue vivante', 'consigne en anglais', 'vocabulary', 'colours', 'numbers', 'weather', 'feelings'],
  },
  {
    competencyId: 'ce2_lve_2',
    disciplineId: 'lve',
    keywords: ['dialogue anglais', 'parler anglais', 'chanson anglaise', 'culture', 'halloween', 'christmas', 'london', 'presentation'],
  },
  // EPS
  {
    competencyId: 'ce2_eps_1',
    disciplineId: 'eps',
    keywords: ['athletisme', 'course longue', 'endurance', 'vitesse', 'saut', 'lancer', 'natation', 'piscine', 'parcours moteur', 'eps'],
  },
  {
    competencyId: 'ce2_eps_2',
    disciplineId: 'eps',
    keywords: ['jeux collectifs', 'handball', 'basket', 'foot', 'balle au prisonnier', 'arbitre', 'danse', 'acrosport', 'regles du jeu'],
  },
  // Arts
  {
    competencyId: 'ce2_art_1',
    disciplineId: 'arts',
    keywords: ['arts plastiques', 'peinture', 'dessin', 'collage', 'sculpture', 'portrait', 'couleur', 'matiere', 'oeuvre'],
  },
  {
    competencyId: 'ce2_art_2',
    disciplineId: 'arts',
    keywords: ['education musicale', 'musique', 'chant', 'chorale', 'rythme', 'ecoute musicale', 'instrument', 'orchestre'],
  },
];

export function detectCe2Competencies(input: {
  title: string;
  objective?: string;
  disciplineId?: string;
  steps?: SessionStep[];
  journalLog?: string;
  supportNames?: string[];
}): Ce2Competency[] {
  const all = getAllCe2Competencies();
  const byId = new Map(all.map((c) => [c.id, c]));

  const normTitle = ` ${normalizeFrenchText(input.title)} `;
  const normObj = ` ${normalizeFrenchText(input.objective ?? '')} `;
  const normExtra = ` ${normalizeFrenchText(
    [
      ...(input.steps ?? []).map((s) => `${s.title} ${s.notes ?? ''}`),
      input.journalLog ?? '',
      ...(input.supportNames ?? []),
    ].join(' ')
  )} `;

  const scores = new Map<string, number>();

  for (const rule of COMPETENCY_DETECTION_RULES) {
    let score = 0;
    for (const rawKw of rule.keywords) {
      const kw = normalizeFrenchText(rawKw);
      if (!kw) continue;
      if (normTitle.includes(` ${kw} `) || (kw.length >= 5 && normTitle.includes(kw))) {
        score += 3.5;
      }
      if (normObj.includes(` ${kw} `) || (kw.length >= 5 && normObj.includes(kw))) {
        score += 2.2;
      }
      if (normExtra.includes(` ${kw} `) || (kw.length >= 5 && normExtra.includes(kw))) {
        score += 1.0;
      }
    }

    if (score > 0) {
      if (input.disciplineId && rule.disciplineId === input.disciplineId) {
        score *= 1.6;
      }
      scores.set(rule.competencyId, score);
    }
  }

  return Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id]) => byId.get(id))
    .filter((c): c is Ce2Competency => Boolean(c));
}

export interface ParsedSessionHeading {
  sessionNumber: number | null;
  topicTitle: string;
  disciplineId: string;
  hasSpecificTopic: boolean;
}

const GENERIC_TITLES = new Set([
  'francais',
  'mathematiques',
  'maths',
  'math',
  'eps',
  'sport',
  'qlm',
  'questionner le monde',
  'emc',
  'arts',
  'arts plastiques',
  'musique',
  'education musicale',
  'anglais',
  'lve',
  'langues vivantes',
  'rituels',
  'rituels du matin',
  'recreation',
  'pause',
  'atelier',
  'apc',
  'nouvelle seance',
  'seance',
]);

function capitalizeFirst(s: string): string {
  const t = s.trim();
  if (!t) return '';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function parseSessionHeading(
  title: string,
  objective?: string,
  fallbackDisciplineId?: string
): ParsedSessionHeading {
  const disciplineId =
    fallbackDisciplineId ??
    inferDisciplineIdFromSession({
      disciplineId: fallbackDisciplineId,
      title: `${title} ${objective ?? ''}`,
      icon: 'book',
    });

  let work = title.trim();

  // Extraire un numéro éventuel : "Séance 2", "S2", "Séance n°3"
  let sessionNumber: number | null = null;
  const numMatch = work.match(/(?:s[eé]ance|s)\s*(?:n°|#|num\.?)?\s*(\d{1,2})\b/i);
  if (numMatch) {
    sessionNumber = Number(numMatch[1]);
  }

  // Retirer préfixe discipline éventuel : "Français — ...", "Maths : ..."
  work = work.replace(
    /^(?:français|francais|mathématiques|mathematiques|maths|eps|qlm|questionner le monde|emc|arts(?:\s+plastiques)?|éducation\s+musicale|musique|anglais|lve)\s*[:—–\-·|]+\s*/i,
    ''
  );

  // Retirer "Séance X sur / de / du / d' / :" pour isoler le thème de séquence
  let stripped = work
    .replace(
      /^(?:s[eé]ance|s)\s*(?:n°|#|num\.?)?\s*\d*\s*(?:[:—–\-·|]+|\b(?:sur|à propos de|a propos de|de|du|des|d')\b)\s*/i,
      ''
    )
    .replace(/^[-—–:\s]+/, '')
    .trim();

  if (!stripped && objective?.trim()) {
    stripped = objective.trim().split(/[.!?\n]/)[0].trim();
  }

  const normStripped = normalizeFrenchText(stripped);
  const hasSpecificTopic =
    normStripped.length >= 3 && !GENERIC_TITLES.has(normStripped);

  const topicTitle = hasSpecificTopic
    ? capitalizeFirst(stripped)
    : getDisciplineMeta(disciplineId).label;

  return {
    sessionNumber,
    topicTitle,
    disciplineId,
    hasSpecificTopic,
  };
}

export function analyzeRealWeekQuotas(
  days: SchoolDay[],
  mondayDateKey: string,
  includeWednesday: boolean
): TimetableQuotaAnalysis {
  const monday = parseDateKey(mondayDateKey);
  const weekDays = getSchoolWeekDays(monday, includeWednesday);
  const dayByDateKey = new Map<string, SchoolDay>();
  for (const d of days) {
    if (d.dateKey) dayByDateKey.set(d.dateKey, d);
  }

  const slots: TimetableSlot[] = [];
  for (const wd of weekDays) {
    const jsDay = wd.date.getDay(); // 1=Lun .. 5=Ven
    const dayIndex = (jsDay - 1) as SchoolWeekdayIndex;
    const day = dayByDateKey.get(wd.dateKey);
    if (!day) continue;
    for (const sess of day.sessions) {
      slots.push({
        id: sess.id,
        dayIndex,
        startTime: sess.startTime,
        endTime: sess.endTime,
        disciplineId: inferDisciplineIdFromSession(sess),
        title: sess.title,
        color: sess.color,
        icon: sess.icon,
      });
    }
  }

  return analyzeTimetableQuotas(slots, includeWednesday);
}

export function buildTimetableFromRealWeek(
  days: SchoolDay[],
  mondayDateKey: string,
  periodId: SchoolPeriodId,
  includeWednesday: boolean
): PeriodTimetable {
  const monday = parseDateKey(mondayDateKey);
  const weekDays = getSchoolWeekDays(monday, includeWednesday);
  const dayByDateKey = new Map<string, SchoolDay>();
  for (const d of days) {
    if (d.dateKey) dayByDateKey.set(d.dateKey, d);
  }

  const slots: TimetableSlot[] = [];
  for (const wd of weekDays) {
    const jsDay = wd.date.getDay();
    const dayIndex = (jsDay - 1) as SchoolWeekdayIndex;
    const day = dayByDateKey.get(wd.dateKey);
    if (!day) continue;
    for (const sess of day.sessions) {
      slots.push({
        id: createId('slot'),
        dayIndex,
        startTime: sess.startTime,
        endTime: sess.endTime,
        disciplineId: inferDisciplineIdFromSession(sess),
        title: sess.title,
        color: sess.color,
        icon: sess.icon,
        notes: sess.objective,
      });
    }
  }

  return {
    periodId,
    stepMinutes: 15,
    includeWednesday,
    slots,
    updatedAt: new Date().toISOString(),
  };
}

function mapJournalStatusToSeqStatus(
  status?: SessionItem['journalStatus']
): SequenceSessionPlan['status'] {
  switch (status) {
    case 'done':
      return 'done';
    case 'postponed':
      return 'postponed';
    default:
      return 'scheduled';
  }
}

function buildPhasesFromStepsOrDuration(
  steps: SessionStep[] | undefined,
  durationMin: number,
  objectiveText: string
): PrepSheetPhase[] {
  if (steps && steps.length > 0) {
    return steps.map((st) => ({
      id: st.id,
      durationMin: Math.max(1, st.durationMin || 10),
      title: st.title,
      modality: st.modality ?? 'collectif',
      teacherRole:
        st.notes?.trim() ||
        `Anime l’étape « ${st.title} » et accompagne les élèves.`,
      studentActivity: st.done
        ? 'Étape réalisée en classe.'
        : 'Participent activement selon la modalité prévue.',
    }));
  }

  const total = Math.max(15, durationMin || 45);
  const p1 = Math.max(5, Math.round((total * 0.25) / 5) * 5);
  const p3 = Math.max(5, Math.round((total * 0.25) / 5) * 5);
  const p2 = Math.max(5, total - p1 - p3);

  return [
    {
      id: createId('phase'),
      durationMin: p1,
      title: 'Découverte / Rappel collectif',
      modality: 'collectif',
      teacherRole: `Présente la notion : ${objectiveText || 'mise en situation au VPI'}.`,
      studentActivity: 'Observent, formulent des hypothèses sur l’ardoise.',
    },
    {
      id: createId('phase'),
      durationMin: p2,
      title: 'Manipulation & Entraînement guidé',
      modality: 'individuel',
      teacherRole: 'Guide le groupe de besoin et vérifie la compréhension.',
      studentActivity: 'Réalisent les exercices ou manipulations demandées.',
    },
    {
      id: createId('phase'),
      durationMin: p3,
      title: 'Mise en commun & Synthèse',
      modality: 'collectif',
      teacherRole: 'Valide les procédures et formule ce qu’il faut retenir.',
      studentActivity: 'Corrigent collectivement et verbalisent la règle.',
    },
  ];
}

function mergeAssetsUnique(existing: AssetMeta[] | undefined, incoming: AssetMeta[]): AssetMeta[] {
  const map = new Map<string, AssetMeta>();
  for (const a of existing ?? []) {
    map.set(a.storedFileName, a);
  }
  for (const a of incoming) {
    map.set(a.storedFileName, a);
  }
  return Array.from(map.values());
}

function buildMaterialSummary(sess: SessionItem): string | undefined {
  const parts: string[] = [];
  for (const sup of sess.supports) {
    if (sup.kind === 'pdf') parts.push(`PDF : ${sup.asset?.originalName ?? sup.title}`);
    else if (sup.kind === 'image') parts.push(`Image : ${sup.asset?.originalName ?? sup.title}`);
    else if (sup.kind === 'notebook') parts.push('Tableau / Cahier Seyès VPI');
    else if (sup.kind === 'homework') parts.push('Cahier de texte VPI');
    else if (sup.kind === 'rituals') parts.push('Écran Rituels du matin');
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

export interface SyncSessionOptions {
  explicitSequenceId?: string | 'auto' | 'none';
  autoCreateSequence?: boolean;
  forceCreateIfMissing?: boolean;
  preserveCustomCompetencies?: boolean;
}

export function syncSessionWithSequences(
  workspace: WorkspaceData,
  dateKey: string,
  sessionId: string,
  options: SyncSessionOptions = {}
): {
  workspace: WorkspaceData;
  syncedSequenceId?: string;
  syncedSequenceSessionId?: string;
  syncedSequenceTitle?: string;
  detectedCompetencyCount: number;
} {
  const day = workspace.days.find((d) => d.dateKey === dateKey);
  const sess = day?.sessions.find((s) => s.id === sessionId);
  if (!day || !sess) {
    return { workspace, detectedCompetencyCount: 0 };
  }

  const periodInfo = getPeriodInfoForDateKey(dateKey);
  const parsed = parseSessionHeading(sess.title, sess.objective, sess.disciplineId);
  const discMeta = getDisciplineMeta(parsed.disciplineId);

  const supportNames = sess.supports.map((s) => `${s.title} ${s.asset?.originalName ?? ''}`);
  const detectedComps = detectCe2Competencies({
    title: sess.title,
    objective: sess.objective,
    disciplineId: parsed.disciplineId,
    steps: sess.steps,
    journalLog: sess.journalLog,
    supportNames,
  });

  const mergedCompetencyIds = options.preserveCustomCompetencies
    ? Array.from(new Set(sess.competencyIds ?? []))
    : Array.from(
        new Set([...(sess.competencyIds ?? []), ...detectedComps.map((c) => c.id)])
      );

  const durationMin = Math.max(10, computeDurationMinutes(sess.startTime, sess.endTime) || 45);
  const assetSupports: AssetMeta[] = sess.supports
    .filter((s) => (s.kind === 'pdf' || s.kind === 'image') && s.asset)
    .map((s) => s.asset as AssetMeta);
  const firstPdf = sess.supports.find((s) => s.kind === 'pdf' && s.asset)?.asset;

  const existingSequences = [...(workspace.sequences ?? [])];
  let targetSeq: TeachingSequence | undefined;

  if (options.explicitSequenceId === 'none') {
    // Détacher explicitement la séance
    const updatedDay: SchoolDay = {
      ...day,
      sessions: day.sessions.map((s) =>
        s.id !== sess.id
          ? s
          : {
              ...s,
              disciplineId: parsed.disciplineId,
              competencyIds: mergedCompetencyIds,
              sequenceId: undefined,
              sequenceSessionId: undefined,
            }
      ),
    };
    return {
      workspace: {
        ...workspace,
        days: workspace.days.map((d) => (d.id === day.id ? updatedDay : d)),
      },
      detectedCompetencyCount: detectedComps.length,
    };
  }

  if (options.explicitSequenceId && options.explicitSequenceId !== 'auto') {
    targetSeq = existingSequences.find((q) => q.id === options.explicitSequenceId);
  } else if (sess.sequenceId) {
    targetSeq = existingSequences.find((q) => q.id === sess.sequenceId);
  }

  const canAutoCreate =
    options.forceCreateIfMissing ||
    (options.autoCreateSequence !== false &&
      discMeta.countsToward24h &&
      parsed.disciplineId !== 'rituels' &&
      parsed.hasSpecificTopic);

  if (!targetSeq && canAutoCreate) {
    const normTopic = normalizeFrenchText(parsed.topicTitle);
    // Chercher une séquence existante sur le même thème et la même discipline/période
    targetSeq = existingSequences.find((q) => {
      if (q.disciplineId !== parsed.disciplineId || q.periodId !== periodInfo.periodId) {
        return false;
      }
      const normSeqTitle = normalizeFrenchText(q.title);
      return (
        normSeqTitle.includes(normTopic) ||
        normTopic.includes(normSeqTitle)
      );
    });

    if (!targetSeq) {
      const now = new Date().toISOString();
      const newSeq: TeachingSequence = {
        id: createId('seq'),
        title: parsed.hasSpecificTopic
          ? `${discMeta.shortLabel} — ${parsed.topicTitle}`
          : `${discMeta.label} (${periodInfo.periodId} · Semaine ${periodInfo.weekInPeriod})`,
        disciplineId: parsed.disciplineId,
        periodId: periodInfo.periodId,
        competencyIds: mergedCompetencyIds,
        description: `Séquence créée automatiquement depuis l’agenda (${periodInfo.periodId} · Semaine ${periodInfo.weekInPeriod}).`,
        sessions: [],
        createdAt: now,
        updatedAt: now,
      };
      existingSequences.unshift(newSeq);
      targetSeq = newSeq;
    }
  }

  if (!targetSeq) {
    // Juste enrichir disciplineId & compétences sur la séance sans créer de séquence vide
    const updatedDay: SchoolDay = {
      ...day,
      sessions: day.sessions.map((s) =>
        s.id !== sess.id
          ? s
          : {
              ...s,
              disciplineId: parsed.disciplineId,
              competencyIds: mergedCompetencyIds,
            }
      ),
    };
    return {
      workspace: {
        ...workspace,
        days: workspace.days.map((d) => (d.id === day.id ? updatedDay : d)),
      },
      detectedCompetencyCount: detectedComps.length,
    };
  }

  // Mettre à jour ou créer la séance dans targetSeq
  const existingSeqSess =
    targetSeq.sessions.find((ss) => ss.id === sess.sequenceSessionId) ??
    targetSeq.sessions.find(
      (ss) => ss.linkedSessionId === sess.id && ss.scheduledDateKey === dateKey
    ) ??
    (parsed.sessionNumber !== null
      ? targetSeq.sessions.find(
          (ss) => ss.order === parsed.sessionNumber && !ss.linkedSessionId
        )
      : undefined);

  const now = new Date().toISOString();
  const autoObjective =
    sess.objective?.trim() ||
    (detectedComps.length > 0 ? detectedComps[0].label : parsed.topicTitle);
  const materialAuto = buildMaterialSummary(sess);

  let finalSeqSessId: string;
  let updatedSeqSessions: SequenceSessionPlan[];

  if (existingSeqSess) {
    finalSeqSessId = existingSeqSess.id;
    const prevPrep = existingSeqSess.prepSheet;
    const mergedPdfs = mergeAssetsUnique(prevPrep.attachedPdfs, assetSupports);
    const nextPhases =
      sess.steps && sess.steps.length > 0 && prevPrep.mode !== 'custom'
        ? buildPhasesFromStepsOrDuration(sess.steps, durationMin, autoObjective)
        : prevPrep.phases && prevPrep.phases.length > 0
        ? prevPrep.phases
        : buildPhasesFromStepsOrDuration(sess.steps, durationMin, autoObjective);

    const nextPrep: PrepSheetData = {
      ...prevPrep,
      objectives:
        prevPrep.mode === 'custom' && prevPrep.objectives
          ? prevPrep.objectives
          : autoObjective || prevPrep.objectives,
      material: materialAuto
        ? prevPrep.material && !prevPrep.material.includes(materialAuto)
          ? `${prevPrep.material} · ${materialAuto}`
          : prevPrep.material || materialAuto
        : prevPrep.material,
      assessment: sess.journalLog?.trim()
        ? sess.journalLog.trim()
        : prevPrep.assessment,
      phases: nextPhases,
      pdfAsset: prevPrep.pdfAsset ?? firstPdf,
      attachedPdfs: mergedPdfs,
      updatedAt: now,
    };

    updatedSeqSessions = targetSeq.sessions.map((ss) =>
      ss.id !== existingSeqSess.id
        ? ss
        : {
            ...ss,
            order: parsed.sessionNumber ?? ss.order,
            title: sess.title,
            durationMin,
            objective: sess.objective?.trim() || ss.objective || autoObjective,
            scheduledDateKey: dateKey,
            linkedSessionId: sess.id,
            status: mapJournalStatusToSeqStatus(sess.journalStatus),
            prepSheet: nextPrep,
          }
    );
  } else {
    finalSeqSessId = createId('seqsess');
    const nextOrder =
      parsed.sessionNumber ??
      targetSeq.sessions.reduce((m, s) => Math.max(m, s.order), 0) + 1;

    const newSeqSess: SequenceSessionPlan = {
      id: finalSeqSessId,
      order: nextOrder,
      title: sess.title,
      durationMin,
      objective: autoObjective,
      scheduledDateKey: dateKey,
      linkedSessionId: sess.id,
      status: mapJournalStatusToSeqStatus(sess.journalStatus),
      prepSheet: {
        mode: firstPdf && !sess.steps?.length ? 'pdf' : 'auto',
        objectives: autoObjective,
        material: materialAuto,
        assessment: sess.journalLog?.trim() || undefined,
        phases: buildPhasesFromStepsOrDuration(sess.steps, durationMin, autoObjective),
        pdfAsset: firstPdf,
        attachedPdfs: assetSupports,
        updatedAt: now,
      },
    };
    updatedSeqSessions = [...targetSeq.sessions, newSeqSess];
  }

  updatedSeqSessions.sort((a, b) => a.order - b.order);

  const updatedSeq: TeachingSequence = {
    ...targetSeq,
    competencyIds: Array.from(new Set([...targetSeq.competencyIds, ...mergedCompetencyIds])),
    sessions: updatedSeqSessions,
    updatedAt: now,
  };

  const finalSequences = existingSequences.map((q) => (q.id === updatedSeq.id ? updatedSeq : q));

  const updatedDay: SchoolDay = {
    ...day,
    sessions: day.sessions.map((s) =>
      s.id !== sess.id
        ? s
        : {
            ...s,
            disciplineId: parsed.disciplineId,
            competencyIds: mergedCompetencyIds,
            sequenceId: updatedSeq.id,
            sequenceSessionId: finalSeqSessId,
          }
    ),
  };

  return {
    workspace: {
      ...workspace,
      days: workspace.days.map((d) => (d.id === day.id ? updatedDay : d)),
      sequences: finalSequences,
    },
    syncedSequenceId: updatedSeq.id,
    syncedSequenceSessionId: finalSeqSessId,
    syncedSequenceTitle: updatedSeq.title,
    detectedCompetencyCount: detectedComps.length,
  };
}
