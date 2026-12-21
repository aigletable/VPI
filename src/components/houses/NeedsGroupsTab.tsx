import { useMemo, useState, type DragEvent } from 'react';
import {
  Eye,
  EyeOff,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { SCHOOL_PERIODS } from '../../data/ce2Curriculum';
import { createId } from '../../data/defaultWorkspace';
import {
  generateSmartGroups,
  type SmartGroupingStrategy,
} from '../../data/needsGroupingEngine';
import {
  computeDisciplineGroupSummary,
  computeStudentStrengthsAndWeaknesses,
  computeSubjectSummary,
  defaultPercentForLevel,
  EVALUATION_SUBJECTS,
  getLevelBadgeStyle,
  getVpiStudentDisplayName,
  normalizeAcquisitionLevel,
  percentToAcquisitionLevel,
  RADAR_DISCIPLINE_GROUPS,
} from '../../data/studentsData';
import type {
  AcquisitionLevel,
  ClassEvaluation,
  ClassHouse,
  EvaluationSettings,
  NeedsGroupSet,
  SchoolPeriodId,
  StudentProfile,
} from '../../types/workspace';
import { StudentAvatar } from './HouseEmblem';

interface NeedsGroupsTabProps {
  students: StudentProfile[];
  houses: ClassHouse[];
  evaluations: ClassEvaluation[];
  evaluationSettings: EvaluationSettings;
  groupSets: NeedsGroupSet[];
  activeSetId: string;
  vpiProjection: boolean;
  onChangeActiveSetId: (id: string) => void;
  onToggleVpiProjection: () => void;
  onChangeGroupSets: (next: NeedsGroupSet[]) => void;
}

const GROUP_PALETTE = [
  '#4f46e5',
  '#0284c7',
  '#059669',
  '#d97706',
  '#e11d48',
  '#7c3aed',
];

const STRATEGY_LABELS: Record<SmartGroupingStrategy, string> = {
  needs_thresholds: 'Groupes de besoin (seuils NA / PA / A)',
  homogeneous: 'Paliers homogènes (ruptures naturelles)',
  heterogeneous: 'Équipes d’entraide équilibrées',
  pairs_tutoring: 'Binômes de tutorat (ZPD)',
};

export function NeedsGroupsTab({
  students,
  houses,
  evaluations,
  evaluationSettings,
  groupSets,
  activeSetId,
  vpiProjection,
  onChangeActiveSetId,
  onToggleVpiProjection,
  onChangeGroupSets,
}: NeedsGroupsTabProps) {
  const [sourceKey, setSourceKey] = useState<string>('global');
  const [period, setPeriod] = useState<SchoolPeriodId | 'all'>('all');
  const [strategy, setStrategy] = useState<SmartGroupingStrategy>('needs_thresholds');
  const [groupCount, setGroupCount] = useState<number>(3);
  const [maxRemediationSize, setMaxRemediationSize] = useState<number>(5);
  const [prioritizeSupportTags, setPrioritizeSupportTags] = useState<boolean>(true);
  const [isolateUnevaluated, setIsolateUnevaluated] = useState<boolean>(true);
  const [mixHouses, setMixHouses] = useState<boolean>(true);
  const [dragOverGroupId, setDragOverGroupId] = useState<string | null>(null);

  const activeSet = useMemo(
    () => groupSets.find((s) => s.id === activeSetId) ?? groupSets[0] ?? null,
    [groupSets, activeSetId]
  );

  const studentsById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const displayMode = evaluationSettings.displayMode ?? 'levels';

  const getStudentMetricForSource = (
    stu: StudentProfile
  ): { avgPercent: number | null; level: AcquisitionLevel | null } => {
    if (sourceKey === 'global') {
      const sum = computeStudentStrengthsAndWeaknesses(stu, {
        period,
        settings: evaluationSettings,
      });
      const lvl =
        sum.averagePercent !== null
          ? percentToAcquisitionLevel(sum.averagePercent, evaluationSettings)
          : null;
      return { avgPercent: sum.averagePercent, level: lvl };
    }

    if (sourceKey.startsWith('disc:')) {
      const discId = sourceKey.slice(5);
      const grp = RADAR_DISCIPLINE_GROUPS.find((g) => g.id === discId);
      if (!grp) return { avgPercent: null, level: null };
      const sum = computeDisciplineGroupSummary(stu, grp, {
        period,
        settings: evaluationSettings,
      });
      return { avgPercent: sum.avgPercent, level: sum.level };
    }

    if (sourceKey.startsWith('sub:')) {
      const subId = sourceKey.slice(4);
      const sum = computeSubjectSummary(stu, subId, {
        period,
        settings: evaluationSettings,
      });
      return { avgPercent: sum.avgPercent, level: sum.level };
    }

    if (sourceKey.startsWith('eval:')) {
      const evalId = sourceKey.slice(5);
      const classEval = evaluations.find((ev) => ev.id === evalId);
      if (!classEval) return { avgPercent: null, level: null };
      const res = classEval.results[stu.id];
      if (!res) return { avgPercent: null, level: null };
      if (res.level === 'NE') return { avgPercent: null, level: 'NE' };
      if (typeof res.percentage === 'number') {
        return {
          avgPercent: res.percentage,
          level: percentToAcquisitionLevel(res.percentage, evaluationSettings),
        };
      }
      if (res.level) {
        const normLvl = normalizeAcquisitionLevel(res.level as unknown as string);
        return {
          avgPercent: defaultPercentForLevel(normLvl),
          level: normLvl,
        };
      }
    }

    return { avgPercent: null, level: null };
  };

  const getSourceLabel = (): string => {
    if (sourceKey === 'global') return 'Bilan global CE2';
    if (sourceKey.startsWith('disc:')) {
      return (
        RADAR_DISCIPLINE_GROUPS.find((g) => g.id === sourceKey.slice(5))?.label ??
        'Discipline'
      );
    }
    if (sourceKey.startsWith('sub:')) {
      return (
        EVALUATION_SUBJECTS.find((s) => s.id === sourceKey.slice(4))?.label ??
        'Sous-domaine'
      );
    }
    if (sourceKey.startsWith('eval:')) {
      return (
        evaluations.find((ev) => ev.id === sourceKey.slice(5))?.title ??
        'Évaluation'
      );
    }
    return 'Résultats CE2';
  };

  const handleGenerateSet = () => {
    if (students.length === 0) return;

    const result = generateSmartGroups(students, evaluations, evaluationSettings, {
      sourceKey,
      period,
      strategy,
      groupCount,
      maxRemediationSize,
      prioritizeSupportTags,
      isolateUnevaluated,
      mixHouses,
    });

    const srcLabel = getSourceLabel();
    const shortTag =
      strategy === 'needs_thresholds'
        ? 'Besoins'
        : strategy === 'homogeneous'
          ? 'Paliers'
          : strategy === 'heterogeneous'
            ? 'Équipes'
            : 'Tutorat';

    const newSet: NeedsGroupSet = {
      id: createId('gset'),
      title: `${shortTag} · ${srcLabel}`,
      strategy,
      sourceLabel: `${srcLabel}${
        !sourceKey.startsWith('eval:') && period !== 'all' ? ` (${period})` : ''
      }`,
      groups: result.groups,
      rationaleByStudentId: result.rationaleByStudentId,
      summaryNote: result.summaryNote,
      createdAt: new Date().toISOString(),
    };

    onChangeGroupSets([newSet, ...groupSets]);
    onChangeActiveSetId(newSet.id);
  };

  const updateActiveSet = (updater: (prev: NeedsGroupSet) => NeedsGroupSet) => {
    if (!activeSet) return;
    onChangeGroupSets(
      groupSets.map((s) => (s.id === activeSet.id ? updater(s) : s))
    );
  };

  const handleMoveStudentToGroup = (studentId: string, targetGroupId: string) => {
    updateActiveSet((prev) => ({
      ...prev,
      groups: prev.groups.map((grp) => {
        const without = grp.studentIds.filter((id) => id !== studentId);
        if (grp.id !== targetGroupId) return { ...grp, studentIds: without };
        return { ...grp, studentIds: [...without, studentId] };
      }),
    }));
  };

  const handleAddEmptyGroup = () => {
    if (!activeSet) return;
    const idx = activeSet.groups.length;
    updateActiveSet((prev) => ({
      ...prev,
      groups: [
        ...prev.groups,
        {
          id: createId('grp'),
          name: `Groupe ${idx + 1}`,
          colorHex: GROUP_PALETTE[idx % GROUP_PALETTE.length],
          note: '',
          studentIds: [],
        },
      ],
    }));
  };

  const handleDeleteGroup = (groupId: string) => {
    if (!activeSet || activeSet.groups.length <= 1) return;
    const target = activeSet.groups.find((g) => g.id === groupId);
    const orphans = target?.studentIds ?? [];
    const remaining = activeSet.groups.filter((g) => g.id !== groupId);
    if (orphans.length > 0 && remaining[0]) {
      remaining[0] = {
        ...remaining[0],
        studentIds: [...remaining[0].studentIds, ...orphans],
      };
    }
    updateActiveSet((prev) => ({ ...prev, groups: remaining }));
  };

  const handleDeleteSet = (setId: string) => {
    const remaining = groupSets.filter((s) => s.id !== setId);
    onChangeGroupSets(remaining);
    if (activeSet?.id === setId) {
      onChangeActiveSetId(remaining[0]?.id ?? '');
    }
  };

  const handleDragStartStudent = (e: DragEvent, studentId: string) => {
    e.dataTransfer.setData('text/plain', studentId);
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 md:p-6 gap-4 overflow-y-auto">
      {/* Panneau Générateur métier connecté aux évaluations CE2 (masqué en Projection VPI) */}
      {!vpiProjection && (
        <section className="no-print bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <Wand2 className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Moteur de répartition pédagogique CE2
                </h3>
                <p className="text-xs text-slate-500">
                  Pondération récence/bilans, seuils A/PA/NA, dispositifs PPRE/PAP/PPS et plafond
                  d&apos;atelier dirigé — ajustable ensuite à la souris.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleVpiProjection}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <EyeOff className="w-4 h-4 text-amber-300" />
              <span>Projection VPI (masquer niveaux &amp; raisons)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-4">
              <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                Base d&apos;évaluation
              </label>
              <select
                value={sourceKey}
                onChange={(e) => setSourceKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                <option value="global">Bilan global CE2</option>
                <optgroup label="Par discipline">
                  {RADAR_DISCIPLINE_GROUPS.map((g) => (
                    <option key={g.id} value={`disc:${g.id}`}>
                      Discipline · {g.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Par sous-domaine">
                  {EVALUATION_SUBJECTS.map((s) => (
                    <option key={s.id} value={`sub:${s.id}`}>
                      {s.group} · {s.shortLabel}
                    </option>
                  ))}
                </optgroup>
                {evaluations.length > 0 && (
                  <optgroup label="D’après une évaluation précise">
                    {evaluations.map((ev) => (
                      <option key={ev.id} value={`eval:${ev.id}`}>
                        Éval. · {ev.title} ({ev.period})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            {!sourceKey.startsWith('eval:') && (
              <div className="md:col-span-2">
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                  Période
                </label>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value as SchoolPeriodId | 'all')}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-extrabold text-slate-800"
                >
                  <option value="all">Toutes</option>
                  {SCHOOL_PERIODS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={sourceKey.startsWith('eval:') ? 'md:col-span-4' : 'md:col-span-3'}>
              <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                Logique de répartition
              </label>
              <select
                value={strategy}
                onChange={(e) => setStrategy(e.target.value as SmartGroupingStrategy)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800"
              >
                {Object.entries(STRATEGY_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>

            {strategy === 'needs_thresholds' ? (
              <div className="md:col-span-1">
                <label
                  className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1"
                  title="Nombre maximal d'élèves dans un atelier dirigé"
                >
                  Max/atelier
                </label>
                <select
                  value={maxRemediationSize}
                  onChange={(e) => setMaxRemediationSize(Number(e.target.value))}
                  className="w-full px-2 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-extrabold text-slate-800"
                >
                  {[4, 5, 6, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} él.
                    </option>
                  ))}
                </select>
              </div>
            ) : strategy !== 'pairs_tutoring' ? (
              <div className="md:col-span-1">
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                  Groupes
                </label>
                <select
                  value={groupCount}
                  onChange={(e) => setGroupCount(Number(e.target.value))}
                  className="w-full px-2 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-extrabold text-slate-800"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="md:col-span-1" />
            )}

            <div className="md:col-span-2">
              <button
                type="button"
                onClick={handleGenerateSet}
                disabled={students.length === 0}
                className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Calculer</span>
              </button>
            </div>
          </div>

          {/* Options métier fines */}
          <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-slate-100 text-xs font-bold text-slate-700">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={prioritizeSupportTags}
                onChange={(e) => setPrioritizeSupportTags(e.target.checked)}
                className="accent-indigo-600"
              />
              <span>Tenir compte des dispositifs PPRE / PAP / PPS / RASED</span>
            </label>

            {(strategy === 'needs_thresholds' || strategy === 'homogeneous') && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isolateUnevaluated}
                  onChange={(e) => setIsolateUnevaluated(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Isoler les élèves NE (« À diagnostiquer »)</span>
              </label>
            )}

            {strategy === 'heterogeneous' && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mixHouses}
                  onChange={(e) => setMixHouses(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Mixer les Maisons dans chaque équipe</span>
              </label>
            )}
          </div>
        </section>
      )}

      {/* Bandeau Projection VPI quand actif */}
      {vpiProjection && (
        <div className="no-print bg-indigo-950 text-white rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold">
            <EyeOff className="w-4 h-4 text-amber-300" />
            <span>
              Mode Projection VPI actif : les notes, dispositifs PPRE/PAP et raisons de placement
              sont masqués.
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleVpiProjection}
            className="px-3 py-1 rounded-xl bg-white text-indigo-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Revenir en vue enseignant</span>
          </button>
        </div>
      )}

      {/* Sélecteur des jeux de groupes sauvegardés */}
      {groupSets.length > 0 && (
        <div className="no-print flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Layers className="w-4 h-4 text-slate-500" />
            {groupSets.map((set) => (
              <button
                key={set.id}
                type="button"
                onClick={() => onChangeActiveSetId(set.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                  activeSet?.id === set.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {set.title}
              </button>
            ))}
          </div>

          {activeSet && !vpiProjection && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddEmptyGroup}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Groupe</span>
              </button>
              <button
                type="button"
                onClick={() => handleDeleteSet(activeSet.id)}
                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Supprimer ce jeu</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Contenu du jeu de groupes actif */}
      {!activeSet ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="max-w-md rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900">
              Aucun groupe de besoin généré
            </h3>
            <p className="text-sm text-slate-600">
              Choisissez une base d&apos;évaluation et la logique souhaitée ci-dessus, puis
              cliquez sur <span className="font-bold">Calculer</span>.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* En-tête éditable du jeu de groupes */}
          <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            {vpiProjection ? (
              <h2 className="text-lg font-black text-slate-900">{activeSet.title}</h2>
            ) : (
              <input
                value={activeSet.title}
                onChange={(e) =>
                  updateActiveSet((prev) => ({ ...prev, title: e.target.value }))
                }
                className="flex-1 min-w-48 text-base font-black text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-indigo-500 outline-none py-0.5"
              />
            )}
            <div className="flex items-center gap-2 flex-wrap text-xs font-bold text-slate-500">
              <span>Source : {activeSet.sourceLabel}</span>
              {!vpiProjection && activeSet.summaryNote && (
                <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200/70">
                  {activeSet.summaryNote}
                </span>
              )}
            </div>
          </div>

          {/* Cartes des groupes */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeSet.groups.map((grp) => {
              const isDropOver = dragOverGroupId === grp.id;
              const members = grp.studentIds
                .map((id) => studentsById.get(id))
                .filter((s): s is StudentProfile => Boolean(s));

              // Diagnostic réel du groupe (vue enseignant uniquement)
              const metrics = members.map((m) => getStudentMetricForSource(m));
              const validScores = metrics
                .map((m) => m.avgPercent)
                .filter((v): v is number => v !== null);
              const groupAvg =
                validScores.length > 0
                  ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)
                  : null;
              const naCount = metrics.filter((m) => m.level === 'NA').length;
              const paCount = metrics.filter((m) => m.level === 'PA').length;
              const aCount = metrics.filter((m) => m.level === 'A').length;
              const tagCount = members.filter((m) => m.tags.length > 0).length;

              return (
                <section
                  key={grp.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverGroupId(grp.id);
                  }}
                  onDragLeave={() => setDragOverGroupId((p) => (p === grp.id ? null : p))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverGroupId(null);
                    const sid = e.dataTransfer.getData('text/plain');
                    if (sid) handleMoveStudentToGroup(sid, grp.id);
                  }}
                  style={{ borderTopColor: grp.colorHex }}
                  className={`rounded-3xl bg-white border border-t-4 p-4 shadow-xs flex flex-col gap-3 transition ${
                    isDropOver
                      ? 'ring-4 ring-indigo-400/25 border-indigo-400 bg-indigo-50/20'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      {vpiProjection ? (
                        <h3
                          style={{ color: grp.colorHex }}
                          className="text-base font-black"
                        >
                          {grp.name}
                        </h3>
                      ) : (
                        <input
                          value={grp.name}
                          onChange={(e) =>
                            updateActiveSet((prev) => ({
                              ...prev,
                              groups: prev.groups.map((g) =>
                                g.id === grp.id ? { ...g, name: e.target.value } : g
                              ),
                            }))
                          }
                          style={{ color: grp.colorHex }}
                          className="flex-1 text-sm font-black bg-transparent border-b border-transparent hover:border-slate-200 focus:border-indigo-500 outline-none"
                        />
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-extrabold">
                          {members.length}
                        </span>
                        {!vpiProjection && activeSet.groups.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteGroup(grp.id)}
                            className="no-print p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Supprimer ce groupe"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Indicateurs métier du groupe (hors VPI) */}
                    {!vpiProjection && members.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                        {groupAvg !== null && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            Moy. {groupAvg}%
                          </span>
                        )}
                        {naCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800">
                            {naCount} NA
                          </span>
                        )}
                        {paCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800">
                            {paCount} PA
                          </span>
                        )}
                        {aCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                            {aCount} A
                          </span>
                        )}
                        {tagCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-800">
                            {tagCount} disp.
                          </span>
                        )}
                      </div>
                    )}

                    {vpiProjection ? (
                      grp.note && (
                        <p className="text-xs font-semibold text-slate-600">{grp.note}</p>
                      )
                    ) : (
                      <input
                        value={grp.note ?? ''}
                        onChange={(e) =>
                          updateActiveSet((prev) => ({
                            ...prev,
                            groups: prev.groups.map((g) =>
                              g.id === grp.id ? { ...g, note: e.target.value } : g
                            ),
                          }))
                        }
                        placeholder="Atelier / consigne pour ce groupe…"
                        className="w-full px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 focus:outline-none focus:bg-white focus:border-indigo-400"
                      />
                    )}
                  </div>

                  <div className="space-y-1.5 flex-1">
                    {members.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400 font-semibold">
                        Déposer un élève ici
                      </div>
                    ) : (
                      members.map((stu) => {
                        const house = houses.find((h) => h.id === stu.houseId);
                        const metric = getStudentMetricForSource(stu);
                        const st = metric.level
                          ? getLevelBadgeStyle(metric.level, evaluationSettings)
                          : null;
                        const rationale = activeSet.rationaleByStudentId?.[stu.id];

                        return (
                          <div
                            key={stu.id}
                            draggable={!vpiProjection}
                            onDragStart={(e) => handleDragStartStudent(e, stu.id)}
                            className={`flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 ${
                              !vpiProjection
                                ? 'cursor-grab active:cursor-grabbing hover:border-indigo-300'
                                : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <StudentAvatar
                                student={stu}
                                allStudents={students}
                                house={house}
                                size={vpiProjection ? 'md' : 'sm'}
                              />
                              <div className="min-w-0">
                                <div
                                  className={`font-extrabold text-slate-900 truncate ${
                                    vpiProjection ? 'text-base' : 'text-xs sm:text-sm'
                                  }`}
                                >
                                  {getVpiStudentDisplayName(stu, students)}
                                </div>
                                {!vpiProjection && rationale && (
                                  <div className="text-[10px] font-semibold text-slate-500 truncate">
                                    {rationale}
                                  </div>
                                )}
                              </div>
                            </div>

                            {!vpiProjection && st && (
                              <span
                                style={{ backgroundColor: st.hex, color: st.textColor }}
                                className="px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0"
                              >
                                {displayMode === 'percent' && metric.avgPercent !== null
                                  ? `${metric.avgPercent}%`
                                  : metric.level}
                              </span>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
