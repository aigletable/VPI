import { createId } from './defaultWorkspace';
import {
  defaultPercentForLevel,
  normalizeAcquisitionLevel,
  percentToAcquisitionLevel,
  RADAR_DISCIPLINE_GROUPS,
} from './studentsData';
import type {
  AcquisitionLevel,
  ClassEvaluation,
  EvaluationSettings,
  NeedsGroup,
  SchoolPeriodId,
  StudentEvaluation,
  StudentProfile,
  SupportTag,
} from '../types/workspace';

export type SmartGroupingStrategy =
  | 'needs_thresholds'
  | 'homogeneous'
  | 'heterogeneous'
  | 'pairs_tutoring';

export interface SmartGroupingOptions {
  sourceKey: string;
  period: SchoolPeriodId | 'all';
  strategy: SmartGroupingStrategy;
  groupCount: number;
  maxRemediationSize: number;
  prioritizeSupportTags: boolean;
  isolateUnevaluated: boolean;
  mixHouses: boolean;
}

export interface StudentGroupingProfile {
  student: StudentProfile;
  score: number | null;
  level: AcquisitionLevel | null;
  naCount: number;
  paCount: number;
  aCount: number;
  hasPriorityTag: boolean;
  priorityTags: SupportTag[];
}

export interface SmartGroupingResult {
  groups: NeedsGroup[];
  rationaleByStudentId: Record<string, string>;
  summaryNote: string;
}

const GROUP_PALETTE = [
  '#4f46e5',
  '#0284c7',
  '#059669',
  '#d97706',
  '#e11d48',
  '#7c3aed',
];

const PRIORITY_SUPPORT_TAGS = new Set<SupportTag>([
  'PPRE',
  'PAP',
  'PPS',
  'RASED',
  'APC',
  'Dys',
  'TDAH',
  'Allophone',
]);

function filterEvaluationsForSource(
  stu: StudentProfile,
  sourceKey: string,
  period: SchoolPeriodId | 'all'
): StudentEvaluation[] {
  let subjectSet: Set<string> | null = null;
  if (sourceKey.startsWith('disc:')) {
    const discId = sourceKey.slice(5);
    const grp = RADAR_DISCIPLINE_GROUPS.find((g) => g.id === discId);
    if (grp) subjectSet = new Set(grp.subjectIds);
  } else if (sourceKey.startsWith('sub:')) {
    subjectSet = new Set([sourceKey.slice(4)]);
  }

  return stu.evaluations.filter((ev) => {
    if (period !== 'all' && ev.period && ev.period !== period) return false;
    if (subjectSet && !subjectSet.has(ev.subjectId)) return false;
    return true;
  });
}

export function buildStudentGroupingProfiles(
  students: StudentProfile[],
  evaluations: ClassEvaluation[],
  settings: EvaluationSettings,
  sourceKey: string,
  period: SchoolPeriodId | 'all'
): StudentGroupingProfile[] {
  const exactClassEval = sourceKey.startsWith('eval:')
    ? evaluations.find((ev) => ev.id === sourceKey.slice(5))
    : undefined;

  return students.map((stu) => {
    const priorityTags = stu.tags.filter((t) => PRIORITY_SUPPORT_TAGS.has(t));
    const hasPriorityTag = priorityTags.length > 0;

    if (exactClassEval) {
      const res = exactClassEval.results[stu.id];
      if (!res || res.level === 'NE') {
        return {
          student: stu,
          score: null,
          level: res?.level === 'NE' ? 'NE' : null,
          naCount: 0,
          paCount: 0,
          aCount: 0,
          hasPriorityTag,
          priorityTags,
        };
      }
      let score: number | null;
      let level: AcquisitionLevel;
      if (typeof res.percentage === 'number') {
        score = res.percentage;
        level = percentToAcquisitionLevel(score, settings);
      } else {
        level = normalizeAcquisitionLevel(res.level as unknown as string);
        score = defaultPercentForLevel(level);
      }
      return {
        student: stu,
        score: score === null ? null : Math.round(score),
        level,
        naCount: level === 'NA' ? 1 : 0,
        paCount: level === 'PA' ? 1 : 0,
        aCount: level === 'A' ? 1 : 0,
        hasPriorityTag,
        priorityTags,
      };
    }

    const matching = filterEvaluationsForSource(stu, sourceKey, period).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    const total = matching.length;
    if (total === 0) {
      return {
        student: stu,
        score: null,
        level: null,
        naCount: 0,
        paCount: 0,
        aCount: 0,
        hasPriorityTag,
        priorityTags,
      };
    }

    let weightedSum = 0;
    let weightTotal = 0;
    let naCount = 0;
    let paCount = 0;
    let aCount = 0;

    matching.forEach((ev, idx) => {
      const normLvl = normalizeAcquisitionLevel(ev.level as unknown as string);
      if (normLvl === 'NE') return;
      if (normLvl === 'NA') naCount += 1;
      else if (normLvl === 'PA') paCount += 1;
      else if (normLvl === 'A') aCount += 1;

      const pct =
        typeof ev.percentage === 'number' ? ev.percentage : defaultPercentForLevel(normLvl);
      if (pct === null) return;
      // Récence : de 0.85 (plus ancien) à 1.35 (plus récent)
      const recencyWeight = total > 1 ? 0.85 + (0.5 * idx) / (total - 1) : 1;
      const majorWeight = ev.isMajorAssessment ? 1.5 : 1;
      const w = recencyWeight * majorWeight;
      weightedSum += pct * w;
      weightTotal += w;
    });

    if (weightTotal === 0) {
      return {
        student: stu,
        score: null,
        level: 'NE',
        naCount: 0,
        paCount: 0,
        aCount: 0,
        hasPriorityTag,
        priorityTags,
      };
    }

    const score = Math.round(weightedSum / weightTotal);
    const level = percentToAcquisitionLevel(score, settings);
    return {
      student: stu,
      score,
      level,
      naCount,
      paCount,
      aCount,
      hasPriorityTag,
      priorityTags,
    };
  });
}

function formatStudentRationale(
  p: StudentGroupingProfile,
  suffix: string,
  displayMode: 'levels' | 'percent'
): string {
  const scoreTxt =
    p.score === null
      ? 'NE'
      : displayMode === 'percent'
        ? `${p.score}%`
        : `${p.level} (${p.score}%)`;
  const tagTxt = p.priorityTags.length > 0 ? ` · ${p.priorityTags[0]}` : '';
  return `${scoreTxt}${tagTxt} → ${suffix}`;
}

/**
 * Partitionnement 1D exact (Fisher-Jenks / minimisation de variance intra-groupe)
 * sur un tableau trié par score croissant.
 */
function cluster1DOptimal(sorted: StudentGroupingProfile[], k: number): StudentGroupingProfile[][] {
  const n = sorted.length;
  if (n === 0) return [];
  const groups = Math.max(1, Math.min(k, n));
  if (groups === 1) return [sorted];
  if (groups === n) return sorted.map((item) => [item]);

  const values = sorted.map((p) => p.score ?? 50);
  const prefix = new Array<number>(n + 1).fill(0);
  const prefixSq = new Array<number>(n + 1).fill(0);
  for (let i = 0; i < n; i += 1) {
    prefix[i + 1] = prefix[i] + values[i];
    prefixSq[i + 1] = prefixSq[i] + values[i] * values[i];
  }

  const sse = (l: number, r: number): number => {
    const len = r - l + 1;
    if (len <= 1) return 0;
    const sum = prefix[r + 1] - prefix[l];
    const sq = prefixSq[r + 1] - prefixSq[l];
    return sq - (sum * sum) / len;
  };

  const dp = Array.from({ length: groups + 1 }, () => new Array<number>(n).fill(Infinity));
  const split = Array.from({ length: groups + 1 }, () => new Array<number>(n).fill(0));

  for (let i = 0; i < n; i += 1) {
    dp[1][i] = sse(0, i);
  }

  for (let g = 2; g <= groups; g += 1) {
    for (let i = g - 1; i < n; i += 1) {
      for (let j = g - 2; j < i; j += 1) {
        const candidate = dp[g - 1][j] + sse(j + 1, i);
        if (candidate < dp[g][i]) {
          dp[g][i] = candidate;
          split[g][i] = j;
        }
      }
    }
  }

  const result: StudentGroupingProfile[][] = new Array(groups);
  let end = n - 1;
  for (let g = groups; g >= 1; g -= 1) {
    const start = g === 1 ? 0 : split[g][end] + 1;
    result[g - 1] = sorted.slice(start, end + 1);
    end = start - 1;
  }
  return result;
}

export function generateSmartGroups(
  students: StudentProfile[],
  evaluations: ClassEvaluation[],
  settings: EvaluationSettings,
  options: SmartGroupingOptions
): SmartGroupingResult {
  const displayMode = settings.displayMode ?? 'levels';
  const profiles = buildStudentGroupingProfiles(
    students,
    evaluations,
    settings,
    options.sourceKey,
    options.period
  );

  const rationaleByStudentId: Record<string, string> = {};
  const evaluated = profiles.filter((p) => p.score !== null);
  const unevaluated = profiles.filter((p) => p.score === null);

  // 1. GROUPES DE BESOIN PAR SEUILS RÉELS (NA / PA / A + PPRE/PAP + plafond effectif)
  if (options.strategy === 'needs_thresholds') {
    const paMin = settings.levels.PA.minPercent;
    const maxRem = Math.max(3, options.maxRemediationSize || 5);

    const remediation: StudentGroupingProfile[] = [];
    const consolidation: StudentGroupingProfile[] = [];
    const deepening: StudentGroupingProfile[] = [];

    const sortedEval = [...evaluated].sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
    for (const p of sortedEval) {
      if (p.level === 'NA') {
        remediation.push(p);
      } else if (
        options.prioritizeSupportTags &&
        p.level === 'PA' &&
        p.hasPriorityTag &&
        (p.score ?? 100) <= paMin + 12 &&
        remediation.length < maxRem
      ) {
        remediation.push(p);
      } else if (p.level === 'PA') {
        consolidation.push(p);
      } else {
        deepening.push(p);
      }
    }

    if (!options.isolateUnevaluated && unevaluated.length > 0) {
      consolidation.push(...unevaluated);
    }

    const groups: NeedsGroup[] = [];
    let colorIdx = 0;

    // Scinder l'atelier dirigé s'il dépasse maxRemediationSize
    if (remediation.length > 0) {
      const chunks = Math.ceil(remediation.length / maxRem);
      const perChunk = Math.ceil(remediation.length / chunks);
      for (let i = 0; i < chunks; i += 1) {
        const slice = remediation.slice(i * perChunk, (i + 1) * perChunk);
        const suffix = chunks > 1 ? ` ${String.fromCharCode(65 + i)}` : '';
        const grpName = `Atelier dirigé${suffix} — Étayage prioritaire`;
        groups.push({
          id: createId('grp'),
          name: grpName,
          colorHex: '#e11d48',
          note: `Petit groupe (max ${maxRem}) avec manipulation guidée par l’enseignante`,
          studentIds: slice.map((p) => p.student.id),
        });
        for (const p of slice) {
          rationaleByStudentId[p.student.id] = formatStudentRationale(
            p,
            'Atelier dirigé',
            displayMode
          );
        }
      }
      colorIdx += 1;
    }

    if (consolidation.length > 0) {
      const chunks = consolidation.length > 10 ? 2 : 1;
      const perChunk = Math.ceil(consolidation.length / chunks);
      for (let i = 0; i < chunks; i += 1) {
        const slice = consolidation.slice(i * perChunk, (i + 1) * perChunk);
        const suffix = chunks > 1 ? ` ${i + 1}` : '';
        groups.push({
          id: createId('grp'),
          name: `Consolidation${suffix} — Entraînement guidé`,
          colorHex: GROUP_PALETTE[(colorIdx + i) % GROUP_PALETTE.length],
          note: 'Aides méthodologiques, affichage référent et validation régulière',
          studentIds: slice.map((p) => p.student.id),
        });
        for (const p of slice) {
          rationaleByStudentId[p.student.id] = formatStudentRationale(
            p,
            'Consolidation',
            displayMode
          );
        }
      }
      colorIdx += chunks;
    }

    if (deepening.length > 0) {
      const chunks = deepening.length > 10 ? 2 : 1;
      const perChunk = Math.ceil(deepening.length / chunks);
      for (let i = 0; i < chunks; i += 1) {
        const slice = deepening.slice(i * perChunk, (i + 1) * perChunk);
        const suffix = chunks > 1 ? ` ${i + 1}` : '';
        groups.push({
          id: createId('grp'),
          name: `Approfondissement${suffix} — Autonomie & défis`,
          colorHex: '#059669',
          note: 'Exercices en autonomie, défis et tutorat éventuel',
          studentIds: slice.map((p) => p.student.id),
        });
        for (const p of slice) {
          rationaleByStudentId[p.student.id] = formatStudentRationale(
            p,
            'Autonomie',
            displayMode
          );
        }
      }
    }

    if (options.isolateUnevaluated && unevaluated.length > 0) {
      groups.push({
        id: createId('grp'),
        name: 'À diagnostiquer (NE)',
        colorHex: '#64748b',
        note: 'Élèves sans évaluation sur cette compétence',
        studentIds: unevaluated.map((p) => p.student.id),
      });
      for (const p of unevaluated) {
        rationaleByStudentId[p.student.id] = 'Non évalué (NE) → Diagnostic';
      }
    }

    const summaryNote = `${remediation.length} en étayage · ${consolidation.length} en consolidation · ${deepening.length} en approfondissement${
      unevaluated.length > 0 ? ` · ${unevaluated.length} NE` : ''
    }`;
    return { groups, rationaleByStudentId, summaryNote };
  }

  // 2. HOMOGÈNES PAR CLUSTERING 1D À VARIANCE MINIMALE
  if (options.strategy === 'homogeneous') {
    const sorted = [...evaluated].sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
    const targetGroups = Math.max(
      2,
      Math.min(
        options.groupCount,
        Math.max(2, sorted.length)
      )
    );
    const clusters = cluster1DOptimal(sorted, targetGroups);

    const groups: NeedsGroup[] = clusters.map((cluster, idx) => {
      const avg =
        cluster.length > 0
          ? Math.round(
              cluster.reduce((s, p) => s + (p.score ?? 50), 0) / cluster.length
            )
          : 0;
      const lbl =
        idx === 0
          ? `Palier 1 — Besoins ciblés (~${avg}%)`
          : idx === clusters.length - 1
            ? `Palier ${idx + 1} — Autonomie (~${avg}%)`
            : `Palier ${idx + 1} — Consolidation (~${avg}%)`;

      for (const p of cluster) {
        rationaleByStudentId[p.student.id] = formatStudentRationale(
          p,
          `Palier ${idx + 1}`,
          displayMode
        );
      }

      return {
        id: createId('grp'),
        name: lbl,
        colorHex: GROUP_PALETTE[idx % GROUP_PALETTE.length],
        note:
          idx === 0
            ? 'Reprise en atelier dirigé'
            : idx === clusters.length - 1
              ? 'Défis / approfondissement'
              : 'Entraînement différencié',
        studentIds: cluster.map((p) => p.student.id),
      };
    });

    if (unevaluated.length > 0) {
      if (options.isolateUnevaluated || groups.length === 0) {
        groups.push({
          id: createId('grp'),
          name: 'À diagnostiquer (NE)',
          colorHex: '#64748b',
          note: 'Élèves non encore évalués',
          studentIds: unevaluated.map((p) => p.student.id),
        });
        for (const p of unevaluated) {
          rationaleByStudentId[p.student.id] = 'Non évalué (NE)';
        }
      } else {
        const mid = Math.floor(groups.length / 2);
        unevaluated.forEach((p) => {
          groups[mid].studentIds.push(p.student.id);
          rationaleByStudentId[p.student.id] = 'NE → Placé en consolidation';
        });
      }
    }

    return {
      groups,
      rationaleByStudentId,
      summaryNote: `${clusters.length} paliers homogènes calculés par rupture naturelle de score`,
    };
  }

  // 3. HÉTÉROGÈNES ÉQUILIBRÉES (dispersion dispositifs PPRE/PAP/PPS + variance min entre équipes + mixité Maisons)
  if (options.strategy === 'heterogeneous') {
    const count = Math.max(2, Math.min(options.groupCount, Math.max(2, students.length)));
    const teams: {
      group: NeedsGroup;
      items: StudentGroupingProfile[];
      scoreSum: number;
      priorityCount: number;
      housesSeen: Set<string>;
    }[] = Array.from({ length: count }, (_, idx) => ({
      group: {
        id: createId('grp'),
        name: `Équipe entraide ${idx + 1}`,
        colorHex: GROUP_PALETTE[idx % GROUP_PALETTE.length],
        note: 'Équipe équilibrée · tutorat et coopération',
        studentIds: [],
      },
      items: [],
      scoreSum: 0,
      priorityCount: 0,
      housesSeen: new Set<string>(),
    }));

    // Ordre de placement : d'abord ceux avec dispositifs prioritaires (pour les répartir), puis par score décroissant
    const ordered = [...profiles].sort((a, b) => {
      if (options.prioritizeSupportTags && a.hasPriorityTag !== b.hasPriorityTag) {
        return a.hasPriorityTag ? -1 : 1;
      }
      return (b.score ?? 55) - (a.score ?? 55);
    });

    for (const p of ordered) {
      const minSize = Math.min(...teams.map((t) => t.items.length));
      // Équipes ayant le plus petit effectif (ou +1 max)
      const candidates = teams.filter((t) => t.items.length === minSize);
      candidates.sort((tA, tB) => {
        if (options.prioritizeSupportTags && p.hasPriorityTag && tA.priorityCount !== tB.priorityCount) {
          return tA.priorityCount - tB.priorityCount;
        }
        const avgA = tA.items.length > 0 ? tA.scoreSum / tA.items.length : 0;
        const avgB = tB.items.length > 0 ? tB.scoreSum / tB.items.length : 0;
        const housePenA =
          options.mixHouses && p.student.houseId && tA.housesSeen.has(p.student.houseId) ? 18 : 0;
        const housePenB =
          options.mixHouses && p.student.houseId && tB.housesSeen.has(p.student.houseId) ? 18 : 0;
        // Si élève fort -> équipe au score le plus bas ; si fragile -> équipe la plus haute
        const targetFactor = (p.score ?? 55) >= 60 ? 1 : -1;
        return (avgA * targetFactor + housePenA) - (avgB * targetFactor + housePenB);
      });

      const chosen = candidates[0];
      chosen.items.push(p);
      chosen.group.studentIds.push(p.student.id);
      chosen.scoreSum += p.score ?? 55;
      if (p.hasPriorityTag) chosen.priorityCount += 1;
      if (p.student.houseId) chosen.housesSeen.add(p.student.houseId);

      rationaleByStudentId[p.student.id] = formatStudentRationale(
        p,
        chosen.group.name,
        displayMode
      );
    }

    const teamAvgs = teams
      .filter((t) => t.items.length > 0)
      .map((t) => Math.round(t.scoreSum / t.items.length));
    const spread =
      teamAvgs.length > 1 ? Math.max(...teamAvgs) - Math.min(...teamAvgs) : 0;

    return {
      groups: teams.map((t) => t.group),
      rationaleByStudentId,
      summaryNote: `Écart moyen entre équipes : ${spread}% · Dispositifs et niveaux équilibrés`,
    };
  }

  // 4. BINÔMES DE TUTORAT ZPD (Appariement i avec i + half : tuteur modéré + camarade, évite NA+NA et écarts extrêmes)
  const sortedDesc = [...profiles].sort((a, b) => (b.score ?? 50) - (a.score ?? 50));
  const half = Math.ceil(sortedDesc.length / 2);
  const pairCount = Math.floor(sortedDesc.length / 2);
  const pairGroups: NeedsGroup[] = [];

  for (let i = 0; i < pairCount; i += 1) {
    const tutor = sortedDesc[i];
    const tutee = sortedDesc[i + half] ?? null;
    const grp: NeedsGroup = {
      id: createId('grp'),
      name: `Binôme ${i + 1}`,
      colorHex: GROUP_PALETTE[i % GROUP_PALETTE.length],
      note: 'Tutorat coopératif (zone proximale)',
      studentIds: tutee ? [tutor.student.id, tutee.student.id] : [tutor.student.id],
    };
    rationaleByStudentId[tutor.student.id] = formatStudentRationale(
      tutor,
      `Tuteur (Binôme ${i + 1})`,
      displayMode
    );
    if (tutee) {
      rationaleByStudentId[tutee.student.id] = formatStudentRationale(
        tutee,
        `Binôme ${i + 1}`,
        displayMode
      );
    }
    pairGroups.push(grp);
  }

  // Effectif impair : l'élève du milieu rejoint le dernier binôme pour faire un trio équilibré
  if (sortedDesc.length % 2 === 1 && pairCount > 0) {
    const middle = sortedDesc[half - 1];
    const targetPair = pairGroups[pairGroups.length - 1];
    if (middle && targetPair && !targetPair.studentIds.includes(middle.student.id)) {
      targetPair.studentIds.push(middle.student.id);
      targetPair.name = `${targetPair.name} (Trio)`;
      rationaleByStudentId[middle.student.id] = formatStudentRationale(
        middle,
        targetPair.name,
        displayMode
      );
    }
  } else if (sortedDesc.length === 1) {
    const only = sortedDesc[0];
    pairGroups.push({
      id: createId('grp'),
      name: 'Binôme 1',
      colorHex: GROUP_PALETTE[0],
      studentIds: [only.student.id],
    });
  }

  return {
    groups: pairGroups,
    rationaleByStudentId,
    summaryNote: `${pairGroups.length} binôme(s)/trio(s) de tutorat ZPD créés`,
  };
}
