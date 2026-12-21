import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Layers,
  Palette,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { getAllCe2Competencies, SCHOOL_PERIODS } from '../../data/ce2Curriculum';
import {
  ACQUISITION_LEVELS,
  computeCompetencySummary,
  computeDisciplineGroupSummary,
  computeSubjectSummary,
  DEFAULT_EVALUATION_SETTINGS,
  EVALUATION_SUBJECTS,
  getLevelBadgeStyle,
  normalizeAcquisitionLevel,
  normalizeLegacySubjectId,
  RADAR_DISCIPLINE_GROUPS,
} from '../../data/studentsData';
import type {
  AcquisitionLevel,
  EvaluationSettings,
  GradingDisplayMode,
  RadarPresetConfig,
  SchoolPeriodId,
  StudentProfile,
} from '../../types/workspace';

interface CompetencyRadarProps {
  student: StudentProfile;
  settings: EvaluationSettings;
  onChangeSettings: (next: EvaluationSettings) => void;
  activePeriod: SchoolPeriodId | 'all';
  onChangeActivePeriod: (period: SchoolPeriodId | 'all') => void;
}

type RadarDrillState =
  | { level: 'global' }
  | { level: 'discipline'; disciplineId: string }
  | { level: 'subject'; disciplineId: string; subjectId: string };

interface RadarAxisItem {
  id: string;
  shortLabel: string;
  fullLabel: string;
  avgPercent: number | null;
  level: AcquisitionLevel | null;
  count: number;
  clickable: boolean;
}

const COLOR_SWATCHES = [
  '#4f46e5',
  '#0284c7',
  '#059669',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#ec4899',
  '#0d9488',
];

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const parsed = Number.parseInt(full, 16);
  if (Number.isNaN(parsed)) return `rgba(79, 70, 229, ${alpha})`;
  const r = (parsed >> 16) & 255;
  const g = (parsed >> 8) & 255;
  const b = parsed & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function truncateLabel(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

function formatAxisBadgeText(
  level: AcquisitionLevel | null,
  avgPercent: number | null,
  displayMode: GradingDisplayMode
): string {
  if (!level) return '—';
  if (displayMode === 'percent') {
    if (level === 'NE') return 'NE';
    return avgPercent !== null ? `${avgPercent}%` : '—';
  }
  return level;
}

interface RadarSvgProps {
  items: RadarAxisItem[];
  compareItems?: { id: string; avgPercent: number | null }[] | null;
  strokeHex: string;
  compareStrokeHex: string;
  displayMode: GradingDisplayMode;
  settings: EvaluationSettings;
  activePeriod: SchoolPeriodId | 'all';
  comparePeriod: SchoolPeriodId | 'none';
  onClickAxis?: (axisId: string) => void;
}

function RadarSvg({
  items,
  compareItems,
  strokeHex,
  compareStrokeHex,
  displayMode,
  settings,
  activePeriod,
  comparePeriod,
  onClickAxis,
}: RadarSvgProps) {
  const cx = 215;
  const cy = 175;
  const maxR = 110;
  const count = items.length;

  const pointAt = (index: number, value0to100: number) => {
    const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, value0to100)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      angle,
    };
  };

  const hasMainData = items.some((s) => s.avgPercent !== null);
  const hasCompareData = Boolean(compareItems?.some((s) => s.avgPercent !== null));

  const mainPolygonPoints = items
    .map((s, idx) => {
      const val = s.avgPercent !== null ? Math.max(8, s.avgPercent) : 0;
      const pt = pointAt(idx, val);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const comparePolygonPoints = compareItems
    ? compareItems
        .map((s, idx) => {
          const val = s.avgPercent !== null ? Math.max(8, s.avgPercent) : 0;
          const pt = pointAt(idx, val);
          return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
        })
        .join(' ')
    : '';

  const ringThresholds = [
    {
      key: 'NA',
      pct: Math.max(20, Math.min(35, settings.levels.PA.minPercent - 10)),
      label: displayMode === 'percent' ? `${Math.max(20, settings.levels.PA.minPercent - 10)}%` : 'NA',
      stroke: hexToRgba(settings.levels.NA.hex, 0.55),
    },
    {
      key: 'PA',
      pct: settings.levels.PA.minPercent,
      label: displayMode === 'percent' ? `${settings.levels.PA.minPercent}%` : 'PA',
      stroke: hexToRgba(settings.levels.PA.hex, 0.65),
    },
    {
      key: 'A',
      pct: settings.levels.A.minPercent,
      label: displayMode === 'percent' ? `${settings.levels.A.minPercent}%` : 'A',
      stroke: hexToRgba(settings.levels.A.hex, 0.7),
    },
    {
      key: '100',
      pct: 100,
      label: displayMode === 'percent' ? '100%' : '',
      stroke: '#cbd5e1',
    },
  ];

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 430 350" className="w-full max-w-[420px] h-auto select-none">
        {/* Polygones concentriques */}
        {ringThresholds.map((ring) => {
          const pts = Array.from({ length: count }, (_, idx) => {
            const p = pointAt(idx, ring.pct);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          const labelPt = pointAt(0, ring.pct);
          return (
            <g key={ring.key}>
              <polygon
                points={pts}
                fill={ring.key === '100' ? 'rgba(248, 250, 252, 0.55)' : 'none'}
                stroke={ring.stroke}
                strokeWidth={ring.key === 'A' || ring.key === '100' ? '1.6' : '1.1'}
                strokeDasharray={ring.key === 'PA' || ring.key === 'NA' ? '3 2' : undefined}
              />
              {ring.label && (
                <text
                  x={labelPt.x + 5}
                  y={labelPt.y + 3}
                  fontSize="8.5"
                  fontWeight="800"
                  fill="#64748b"
                >
                  {ring.label}
                </text>
              )}
            </g>
          );
        })}

        {/* Axes et libellés cliquables */}
        {items.map((item, idx) => {
          const outer = pointAt(idx, 100);
          const labelPos = pointAt(idx, 122);
          const cos = Math.cos(outer.angle);
          const textAnchor =
            Math.abs(cos) < 0.22 ? 'middle' : cos > 0 ? 'start' : 'end';

          return (
            <g
              key={item.id}
              onClick={item.clickable && onClickAxis ? () => onClickAxis(item.id) : undefined}
              className={item.clickable ? 'cursor-pointer group' : undefined}
            >
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <text
                x={labelPos.x}
                y={labelPos.y + 3}
                textAnchor={textAnchor}
                fontSize="10"
                fontWeight="800"
                fill={
                  item.clickable
                    ? '#312e81'
                    : item.avgPercent !== null
                      ? '#0f172a'
                      : '#94a3b8'
                }
              >
                <title>
                  {`${item.fullLabel} : ${formatAxisBadgeText(
                    item.level,
                    item.avgPercent,
                    displayMode
                  )}${item.clickable ? ' (cliquer pour ouvrir)' : ''}`}
                </title>
                {item.clickable ? `${item.shortLabel} ›` : item.shortLabel}
              </text>
            </g>
          );
        })}

        {/* Polygone période comparée */}
        {hasCompareData && compareItems && (
          <polygon
            points={comparePolygonPoints}
            fill={hexToRgba(compareStrokeHex, 0.1)}
            stroke={compareStrokeHex}
            strokeWidth="2"
            strokeDasharray="5 3"
            strokeLinejoin="round"
          />
        )}

        {/* Polygone principal */}
        {hasMainData && (
          <polygon
            points={mainPolygonPoints}
            fill={hexToRgba(strokeHex, 0.2)}
            stroke={strokeHex}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        )}

        {/* Points de la période comparée */}
        {hasCompareData &&
          compareItems?.map((item, idx) => {
            if (item.avgPercent === null) return null;
            const pt = pointAt(idx, Math.max(8, item.avgPercent));
            return (
              <circle
                key={`cmp_${item.id}`}
                cx={pt.x}
                cy={pt.y}
                r={3.2}
                fill="#ffffff"
                stroke={compareStrokeHex}
                strokeWidth="1.8"
              />
            );
          })}

        {/* Points principaux cliquables */}
        {items.map((item, idx) => {
          const val = item.avgPercent !== null ? Math.max(8, item.avgPercent) : 0;
          const pt = pointAt(idx, val);
          const badge = item.level ? getLevelBadgeStyle(item.level, settings) : null;
          return (
            <g
              key={`pt_${item.id}`}
              onClick={item.clickable && onClickAxis ? () => onClickAxis(item.id) : undefined}
              className={item.clickable ? 'cursor-pointer' : undefined}
            >
              <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={item.level && item.level !== 'NE' ? 5.2 : 3.2}
                fill={badge ? badge.hex : '#ffffff'}
                stroke={badge ? '#ffffff' : '#94a3b8'}
                strokeWidth="1.8"
              >
                <title>
                  {`${item.fullLabel} : ${formatAxisBadgeText(
                    item.level,
                    item.avgPercent,
                    displayMode
                  )}${item.clickable ? ' — cliquer pour zoomer' : ''}`}
                </title>
              </circle>
            </g>
          );
        })}
      </svg>

      {/* Légende A / PA / NA / NE + comparaison */}
      <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
        {ACQUISITION_LEVELS.map((lvl) => {
          const st = getLevelBadgeStyle(lvl, settings);
          return (
            <div
              key={lvl}
              className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600"
            >
              <span
                style={{ backgroundColor: st.hex, color: st.textColor }}
                className="px-1.5 h-4 rounded-md inline-flex items-center justify-center text-[10px] font-black"
              >
                {lvl}
              </span>
              <span>{st.shortLabel}</span>
            </div>
          );
        })}
      </div>

      {comparePeriod !== 'none' && (
        <div className="mt-1.5 flex items-center justify-center gap-4 text-[11px] font-bold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span
              style={{ backgroundColor: strokeHex }}
              className="inline-block h-2 w-4 rounded-full"
            />
            {activePeriod === 'all' ? 'Toutes périodes' : activePeriod}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              style={{ borderColor: compareStrokeHex }}
              className="inline-block h-0.5 w-4 border-b-2 border-dashed"
            />
            Comparé : {comparePeriod}
          </span>
        </div>
      )}
    </div>
  );
}

export function CompetencyRadar({
  student,
  settings,
  onChangeSettings,
  activePeriod,
  onChangeActivePeriod,
}: CompetencyRadarProps) {
  const [drill, setDrill] = useState<RadarDrillState>({ level: 'global' });
  const [comparePeriod, setComparePeriod] = useState<SchoolPeriodId | 'none'>('none');
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const displayMode: GradingDisplayMode = settings.displayMode ?? 'levels';

  const currentDiscipline =
    drill.level === 'global'
      ? null
      : RADAR_DISCIPLINE_GROUPS.find((g) => g.id === drill.disciplineId) ?? null;

  const currentSubject =
    drill.level === 'subject'
      ? EVALUATION_SUBJECTS.find((s) => s.id === drill.subjectId) ?? null
      : null;

  // Preset modifiable associé au niveau courant
  const editablePresetId =
    drill.level === 'global'
      ? 'global'
      : drill.level === 'discipline' && drill.disciplineId === 'disc_francais'
        ? 'francais'
        : drill.level === 'discipline' && drill.disciplineId === 'disc_maths'
          ? 'maths'
          : null;

  const activePreset: RadarPresetConfig =
    (editablePresetId && settings.radarPresets.find((p) => p.id === editablePresetId)) ||
    settings.radarPresets[0];

  const updateActivePreset = (updater: (prev: RadarPresetConfig) => RadarPresetConfig) => {
    if (!editablePresetId) return;
    onChangeSettings({
      ...settings,
      radarPresets: settings.radarPresets.map((p) =>
        p.id === editablePresetId ? updater(p) : p
      ),
    });
  };

  const togglePresetAxis = (axisId: string) => {
    if (!editablePresetId) return;
    const exists = activePreset.subjectIds.includes(axisId);
    if (exists && activePreset.subjectIds.length <= 3) return;
    updateActivePreset((prev) => ({
      ...prev,
      subjectIds: exists
        ? prev.subjectIds.filter((id) => id !== axisId)
        : [...prev.subjectIds, axisId],
    }));
  };

  const resetActivePreset = () => {
    if (!editablePresetId) return;
    const fallback =
      DEFAULT_EVALUATION_SETTINGS.radarPresets.find((p) => p.id === editablePresetId) ??
      DEFAULT_EVALUATION_SETTINGS.radarPresets[0];
    updateActivePreset(() => ({
      ...fallback,
      subjectIds: [...fallback.subjectIds],
    }));
  };

  // --- DONNÉES NIVEAU 1 : VUE GLOBALE MATIÈRES ---
  const globalGroups = useMemo(() => {
    const globalPreset =
      settings.radarPresets.find((p) => p.id === 'global') ?? settings.radarPresets[0];
    const picked = globalPreset.subjectIds
      .map((id) => RADAR_DISCIPLINE_GROUPS.find((g) => g.id === id))
      .filter((g): g is NonNullable<typeof g> => Boolean(g));
    return picked.length >= 3 ? picked : RADAR_DISCIPLINE_GROUPS;
  }, [settings.radarPresets]);

  const globalItems: RadarAxisItem[] = useMemo(
    () =>
      globalGroups.map((g) => {
        const sum = computeDisciplineGroupSummary(student, g, {
          period: activePeriod,
          settings,
        });
        return {
          id: g.id,
          shortLabel: g.shortLabel,
          fullLabel: g.label,
          ...sum,
          clickable: true,
        };
      }),
    [globalGroups, student, activePeriod, settings]
  );

  const globalCompareItems = useMemo(() => {
    if (comparePeriod === 'none') return null;
    return globalGroups.map((g) => {
      const sum = computeDisciplineGroupSummary(student, g, {
        period: comparePeriod,
        settings,
      });
      return { id: g.id, avgPercent: sum.avgPercent };
    });
  }, [comparePeriod, globalGroups, student, settings]);

  // --- DONNÉES NIVEAU 2 : DANS UNE MATIÈRE (ex. Français, Maths, QLM) ---
  const disciplineSubjects = useMemo(() => {
    if (!currentDiscipline) return [];
    if (currentDiscipline.id === 'disc_francais' || currentDiscipline.id === 'disc_maths') {
      const presetId = currentDiscipline.id === 'disc_francais' ? 'francais' : 'maths';
      const preset = settings.radarPresets.find((p) => p.id === presetId);
      const validIds = new Set(currentDiscipline.subjectIds);
      const picked = (preset?.subjectIds ?? currentDiscipline.subjectIds)
        .filter((id) => validIds.has(id))
        .map((id) => EVALUATION_SUBJECTS.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
      if (picked.length >= 3) return picked;
    }
    return currentDiscipline.subjectIds
      .map((id) => EVALUATION_SUBJECTS.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [currentDiscipline, settings.radarPresets]);

  const disciplineItems: RadarAxisItem[] = useMemo(() => {
    if (!currentDiscipline) return [];
    if (disciplineSubjects.length >= 3) {
      return disciplineSubjects.map((sub) => {
        const sum = computeSubjectSummary(student, sub.id, {
          period: activePeriod,
          settings,
        });
        return {
          id: sub.id,
          shortLabel: sub.shortLabel,
          fullLabel: sub.label,
          ...sum,
          clickable: true,
        };
      });
    }
    // Exemple QLM (2 sous-axes, 4 compétences officielles) -> compétences officielles sur le radar
    const comps = currentDiscipline.subjectIds.flatMap((sid) => getAllCe2Competencies(sid));
    return comps.map((comp) => {
      const compSum = computeCompetencySummary(student, comp.subjectId, comp.id, {
        period: activePeriod,
        settings,
      });
      const fallbackSubSum =
        compSum.count > 0
          ? compSum
          : computeSubjectSummary(student, comp.subjectId, {
              period: activePeriod,
              settings,
            });
      return {
        id: comp.subjectId,
        shortLabel: comp.subdomain,
        fullLabel: comp.label,
        ...fallbackSubSum,
        clickable: true,
      };
    });
  }, [currentDiscipline, disciplineSubjects, student, activePeriod, settings]);

  const disciplineCompareItems = useMemo(() => {
    if (comparePeriod === 'none' || !currentDiscipline) return null;
    if (disciplineSubjects.length >= 3) {
      return disciplineSubjects.map((sub) => ({
        id: sub.id,
        avgPercent: computeSubjectSummary(student, sub.id, {
          period: comparePeriod,
          settings,
        }).avgPercent,
      }));
    }
    const comps = currentDiscipline.subjectIds.flatMap((sid) => getAllCe2Competencies(sid));
    return comps.map((comp) => {
      const compSum = computeCompetencySummary(student, comp.subjectId, comp.id, {
        period: comparePeriod,
        settings,
      });
      const avg =
        compSum.count > 0
          ? compSum.avgPercent
          : computeSubjectSummary(student, comp.subjectId, {
              period: comparePeriod,
              settings,
            }).avgPercent;
      return { id: comp.id, avgPercent: avg };
    });
  }, [comparePeriod, currentDiscipline, disciplineSubjects, student, settings]);

  // --- DONNÉES NIVEAU 3 : SOUS-DOMAINE & COMPÉTENCES OFFICIELLES CE2 ---
  const subjectCompetencies = useMemo(() => {
    if (drill.level !== 'subject') return [];
    return getAllCe2Competencies(drill.subjectId);
  }, [drill]);

  const subjectCompetencyItems: RadarAxisItem[] = useMemo(() => {
    if (drill.level !== 'subject') return [];
    return subjectCompetencies.map((comp, idx) => {
      const sum = computeCompetencySummary(student, comp.subjectId, comp.id, {
        period: activePeriod,
        settings,
      });
      return {
        id: comp.id,
        shortLabel: truncateLabel(comp.label, 22) || `Comp. ${idx + 1}`,
        fullLabel: comp.label,
        ...sum,
        clickable: false,
      };
    });
  }, [drill, subjectCompetencies, student, activePeriod, settings]);

  const subjectEvaluations = useMemo(() => {
    if (drill.level !== 'subject') return [];
    return student.evaluations.filter((ev) => {
      const normSub = normalizeLegacySubjectId(ev.subjectId);
      if (normSub !== drill.subjectId) return false;
      if (activePeriod !== 'all' && (ev.period ?? 'P2') !== activePeriod) return false;
      return true;
    });
  }, [drill, student.evaluations, activePeriod]);

  const subjectOverall = useMemo(() => {
    if (drill.level !== 'subject') return null;
    return computeSubjectSummary(student, drill.subjectId, {
      period: activePeriod,
      settings,
    });
  }, [drill, student, activePeriod, settings]);

  const handleOpenDiscipline = (disciplineId: string) => {
    const group = RADAR_DISCIPLINE_GROUPS.find((g) => g.id === disciplineId);
    if (!group) return;
    setCustomizeOpen(false);
    if (group.subjectIds.length <= 1 && group.subjectIds[0]) {
      setDrill({
        level: 'subject',
        disciplineId: group.id,
        subjectId: group.subjectIds[0],
      });
      return;
    }
    setDrill({ level: 'discipline', disciplineId: group.id });
  };

  const handleOpenSubject = (subjectId: string) => {
    if (drill.level !== 'discipline') return;
    setCustomizeOpen(false);
    setDrill({
      level: 'subject',
      disciplineId: drill.disciplineId,
      subjectId,
    });
  };

  const handleGoBack = () => {
    setCustomizeOpen(false);
    if (drill.level === 'subject') {
      const grp = RADAR_DISCIPLINE_GROUPS.find((g) => g.id === drill.disciplineId);
      if (grp && grp.subjectIds.length <= 1) {
        setDrill({ level: 'global' });
      } else {
        setDrill({ level: 'discipline', disciplineId: drill.disciplineId });
      }
      return;
    }
    setDrill({ level: 'global' });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Fil d'Ariane + Retour + Bouton Personnaliser */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap text-xs font-extrabold">
          {drill.level !== 'global' && (
            <button
              type="button"
              onClick={handleGoBack}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-slate-200 px-2 py-1 text-slate-700 mr-1 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setCustomizeOpen(false);
              setDrill({ level: 'global' });
            }}
            className={`rounded-lg px-2 py-1 cursor-pointer transition ${
              drill.level === 'global'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Vue globale (Matières)
          </button>

          {currentDiscipline && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => {
                  setCustomizeOpen(false);
                  if (currentDiscipline.subjectIds.length > 1) {
                    setDrill({ level: 'discipline', disciplineId: currentDiscipline.id });
                  }
                }}
                className={`rounded-lg px-2 py-1 transition ${
                  drill.level === 'discipline'
                    ? 'bg-indigo-600 text-white'
                    : currentDiscipline.subjectIds.length > 1
                      ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer'
                      : 'bg-indigo-600 text-white'
                }`}
              >
                {currentDiscipline.label}
              </button>
            </>
          )}

          {currentSubject && currentDiscipline && currentDiscipline.subjectIds.length > 1 && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="rounded-lg bg-indigo-600 px-2 py-1 text-white">
                {currentSubject.shortLabel}
              </span>
            </>
          )}
        </div>

        {editablePresetId && (
          <button
            type="button"
            onClick={() => setCustomizeOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
              customizeOpen
                ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Personnaliser</span>
          </button>
        )}
      </div>

      {/* Sélecteur Période + Comparaison */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-slate-600">Période :</span>
          <select
            value={activePeriod}
            onChange={(e) => onChangeActivePeriod(e.target.value as SchoolPeriodId | 'all')}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-bold text-slate-800 outline-none focus:border-indigo-400"
          >
            <option value="all">Toutes périodes</option>
            {SCHOOL_PERIODS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.shortLabel}
              </option>
            ))}
          </select>
        </div>

        {drill.level !== 'subject' && (
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-600">Comparer :</span>
            <select
              value={comparePeriod}
              onChange={(e) => setComparePeriod(e.target.value as SchoolPeriodId | 'none')}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-bold text-slate-800 outline-none focus:border-indigo-400"
            >
              <option value="none">Aucune</option>
              {SCHOOL_PERIODS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortLabel}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Panneau de personnalisation sans code */}
      {customizeOpen && editablePresetId && (
        <div className="no-print rounded-2xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold text-indigo-950">
              Axes affichés sur « {activePreset.label} » (min. 3)
            </span>
            <button
              type="button"
              onClick={resetActivePreset}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 font-bold text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Réinit.
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {drill.level === 'global'
              ? RADAR_DISCIPLINE_GROUPS.map((grp) => {
                  const checked = activePreset.subjectIds.includes(grp.id);
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => togglePresetAxis(grp.id)}
                      className={`rounded-lg border px-2 py-1 font-semibold transition cursor-pointer ${
                        checked
                          ? 'border-indigo-400 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {grp.shortLabel}
                    </button>
                  );
                })
              : (currentDiscipline?.subjectIds ?? []).map((sid) => {
                  const sub = EVALUATION_SUBJECTS.find((s) => s.id === sid);
                  if (!sub) return null;
                  const checked = activePreset.subjectIds.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => togglePresetAxis(sub.id)}
                      className={`rounded-lg border px-2 py-1 font-semibold transition cursor-pointer ${
                        checked
                          ? 'border-indigo-400 bg-indigo-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {sub.shortLabel}
                    </button>
                  );
                })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-indigo-100">
            <div className="flex items-center gap-1.5">
              <Palette className="h-3.5 w-3.5 text-indigo-700" />
              <span className="font-bold text-slate-700">Couleur :</span>
              {COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => updateActivePreset((prev) => ({ ...prev, strokeHex: hex }))}
                  style={{ backgroundColor: hex }}
                  className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                    activePreset.strokeHex === hex ? 'border-slate-900 scale-110' : 'border-white'
                  }`}
                />
              ))}
              <input
                type="color"
                value={activePreset.strokeHex}
                onChange={(e) =>
                  updateActivePreset((prev) => ({ ...prev, strokeHex: e.target.value }))
                }
                aria-label="Couleur personnalisée du radar"
                className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              />
            </div>

            {comparePeriod !== 'none' && (
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700">Comparaison :</span>
                <input
                  type="color"
                  value={activePreset.compareStrokeHex}
                  onChange={(e) =>
                    updateActivePreset((prev) => ({
                      ...prev,
                      compareStrokeHex: e.target.value,
                    }))
                  }
                  aria-label="Couleur de la période comparée"
                  className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* CONTENU SELON LE NIVEAU HIÉRARCHIQUE */}
      {drill.level === 'global' && (
        <>
          <p className="no-print text-[11px] font-semibold text-indigo-700 text-center">
            Cliquez sur une matière (sur le graphique ou ci-dessous) pour entrer dans ses
            compétences :
          </p>

          <RadarSvg
            items={globalItems}
            compareItems={globalCompareItems}
            strokeHex={activePreset.strokeHex}
            compareStrokeHex={activePreset.compareStrokeHex}
            displayMode={displayMode}
            settings={settings}
            activePeriod={activePeriod}
            comparePeriod={comparePeriod}
            onClickAxis={handleOpenDiscipline}
          />

          {/* Pastilles matières cliquables */}
          <div className="no-print flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {globalItems.map((item) => {
              const st = item.level ? getLevelBadgeStyle(item.level, settings) : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenDiscipline(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/60 px-2.5 py-1 text-xs font-extrabold text-slate-800 cursor-pointer transition"
                >
                  <span>{item.shortLabel}</span>
                  <span
                    style={st ? { backgroundColor: st.hex, color: st.textColor } : undefined}
                    className={`px-1.5 py-0.2 rounded-md text-[10px] font-black ${
                      st ? '' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {formatAxisBadgeText(item.level, item.avgPercent, displayMode)}
                  </span>
                  <ChevronRight className="w-3 h-3 text-slate-400" />
                </button>
              );
            })}
          </div>
        </>
      )}

      {drill.level === 'discipline' && currentDiscipline && (
        <>
          <p className="no-print text-[11px] font-semibold text-indigo-700 text-center">
            {currentDiscipline.label} — cliquez sur un axe pour voir les compétences CE2 et les
            évaluations :
          </p>

          <RadarSvg
            items={disciplineItems}
            compareItems={disciplineCompareItems}
            strokeHex={
              activePreset.id === editablePresetId
                ? activePreset.strokeHex
                : currentDiscipline.colorHex
            }
            compareStrokeHex={activePreset.compareStrokeHex}
            displayMode={displayMode}
            settings={settings}
            activePeriod={activePeriod}
            comparePeriod={comparePeriod}
            onClickAxis={handleOpenSubject}
          />

          {/* Pastilles sous-domaines cliquables */}
          <div className="no-print flex flex-wrap items-center justify-center gap-1.5 pt-1">
            {currentDiscipline.subjectIds.map((sid) => {
              const sub = EVALUATION_SUBJECTS.find((s) => s.id === sid);
              if (!sub) return null;
              const sum = computeSubjectSummary(student, sid, {
                period: activePeriod,
                settings,
              });
              const st = sum.level ? getLevelBadgeStyle(sum.level, settings) : null;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => handleOpenSubject(sid)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/60 px-2.5 py-1 text-xs font-extrabold text-slate-800 cursor-pointer transition"
                >
                  <span>{sub.shortLabel}</span>
                  <span
                    style={st ? { backgroundColor: st.hex, color: st.textColor } : undefined}
                    className={`px-1.5 py-0.2 rounded-md text-[10px] font-black ${
                      st ? '' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {formatAxisBadgeText(sum.level, sum.avgPercent, displayMode)}
                  </span>
                  <ChevronRight className="w-3 h-3 text-slate-400" />
                </button>
              );
            })}
          </div>
        </>
      )}

      {drill.level === 'subject' && currentSubject && (
        <div className="space-y-3">
          {/* En-tête du sous-domaine */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-2.5">
            <div>
              <div className="text-[11px] font-extrabold uppercase text-indigo-700">
                {currentDiscipline?.label}
              </div>
              <div className="text-sm font-black text-slate-900">{currentSubject.label}</div>
            </div>
            {subjectOverall && (
              <span
                style={
                  subjectOverall.level
                    ? {
                        backgroundColor: getLevelBadgeStyle(subjectOverall.level, settings).hex,
                        color: getLevelBadgeStyle(subjectOverall.level, settings).textColor,
                      }
                    : undefined
                }
                className={`px-2.5 py-1 rounded-xl text-xs font-black ${
                  subjectOverall.level ? '' : 'bg-slate-200 text-slate-500'
                }`}
              >
                {formatAxisBadgeText(
                  subjectOverall.level,
                  subjectOverall.avgPercent,
                  displayMode
                )}
              </span>
            )}
          </div>

          {/* Radar des compétences officielles CE2 (si >= 3 compétences officielles) */}
          {subjectCompetencyItems.length >= 3 &&
            subjectCompetencyItems.some((c) => c.avgPercent !== null) && (
              <RadarSvg
                items={subjectCompetencyItems}
                strokeHex={currentDiscipline?.colorHex ?? '#4f46e5'}
                compareStrokeHex={activePreset.compareStrokeHex}
                displayMode={displayMode}
                settings={settings}
                activePeriod={activePeriod}
                comparePeriod="none"
              />
            )}

          {/* Compétences officielles CE2 de cet axe */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Compétences officielles CE2</span>
            </div>
            {subjectCompetencies.map((comp) => {
              const compSum = computeCompetencySummary(student, comp.subjectId, comp.id, {
                period: activePeriod,
                settings,
              });
              const st = compSum.level ? getLevelBadgeStyle(compSum.level, settings) : null;
              return (
                <div
                  key={comp.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-800">{comp.label}</span>
                  <span
                    style={st ? { backgroundColor: st.hex, color: st.textColor } : undefined}
                    className={`px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${
                      st ? '' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {formatAxisBadgeText(compSum.level, compSum.avgPercent, displayMode)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Évaluations de l'élève dans cet axe */}
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Évaluations enregistrées ({subjectEvaluations.length})
            </div>
            {subjectEvaluations.length === 0 ? (
              <p className="text-xs text-slate-400">
                Aucune évaluation dans ce sous-domaine sur la période sélectionnée.
              </p>
            ) : (
              subjectEvaluations.map((ev) => {
                const normLvl = normalizeAcquisitionLevel(ev.level as unknown as string);
                const st = getLevelBadgeStyle(normLvl, settings);
                const showPercent =
                  (ev.gradingMode === 'percent' ||
                    (ev.gradingMode === undefined && typeof ev.percentage === 'number')) &&
                  normLvl !== 'NE' &&
                  typeof ev.percentage === 'number';

                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 truncate">{ev.title}</div>
                      {ev.notion && (
                        <div className="text-[11px] font-semibold text-indigo-800 truncate">
                          Notion : {ev.notion}
                        </div>
                      )}
                      <div className="text-[10px] font-semibold text-slate-400">
                        {ev.period ?? 'P2'} · {ev.date}
                      </div>
                    </div>
                    <span
                      style={{ backgroundColor: st.hex, color: st.textColor }}
                      className="px-2 py-0.5 rounded-lg text-xs font-black shrink-0"
                    >
                      {showPercent ? `${ev.percentage}%` : normLvl}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
