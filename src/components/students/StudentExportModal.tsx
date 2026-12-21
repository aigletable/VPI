import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckSquare,
  FileDown,
  FileText,
  Printer,
  Shield,
  Square,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { getAllCe2Competencies, SCHOOL_PERIODS } from '../../data/ce2Curriculum';
import {
  ACQUISITION_LEVELS,
  computeDisciplineGroupSummary,
  computeStudentStrengthsAndWeaknesses,
  computeSubjectSummary,
  EVALUATION_SUBJECTS,
  formatGuardianFullName,
  getLevelBadgeStyle,
  getLsuSynthesis,
  NOTE_CATEGORY_OPTIONS,
  normalizeAcquisitionLevel,
  normalizeLegacySubjectId,
  percentToAcquisitionLevel,
  RADAR_DISCIPLINE_GROUPS,
  SUPPORT_TAG_OPTIONS,
} from '../../data/studentsData';
import * as storageClient from '../../services/storageClient';
import type {
  AcquisitionLevel,
  ClassHouse,
  EvaluationSettings,
  GradingDisplayMode,
  SchoolPeriodId,
  StudentProfile,
} from '../../types/workspace';

export interface StudentExportSections {
  identity: boolean;
  guardians: boolean;
  tags: boolean;
  keyPoints: boolean;
  radar: boolean;
  lsuAndStrengths: boolean;
  meetings: boolean;
  evaluations: boolean;
  notes: boolean;
  rgpd: boolean;
}

type RadarExportChoice = 'all3' | 'global' | 'francais' | 'maths';

interface StudentExportModalProps {
  student: StudentProfile;
  house?: ClassHouse;
  evaluationSettings: EvaluationSettings;
  activePeriod: SchoolPeriodId | 'all';
  onClose: () => void;
  onExportPdf: (suggestedName: string) => Promise<void> | void;
}

function formatAxisBadge(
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

interface PrintRadarAxis {
  id: string;
  shortLabel: string;
  avgPercent: number | null;
  level: AcquisitionLevel | null;
}

function PrintRadarSvg({
  title,
  axes,
  strokeHex,
  settings,
}: {
  title: string;
  axes: PrintRadarAxis[];
  strokeHex: string;
  settings: EvaluationSettings;
}) {
  const cx = 180;
  const cy = 148;
  const maxR = 88;
  const count = axes.length;
  const displayMode: GradingDisplayMode = settings.displayMode ?? 'levels';

  const pointAt = (idx: number, pct: number) => {
    const angle = (idx / count) * 2 * Math.PI - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * maxR;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      angle,
    };
  };

  const hasData = axes.some((a) => a.avgPercent !== null);
  const polygonPoints = axes
    .map((a, idx) => {
      const val = a.avgPercent !== null ? Math.max(8, a.avgPercent) : 0;
      const pt = pointAt(idx, val);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const rings = [
    {
      pct: Math.max(20, Math.min(35, settings.levels.PA.minPercent - 10)),
      label: displayMode === 'percent' ? '' : 'NA',
      stroke: '#fca5a5',
    },
    {
      pct: settings.levels.PA.minPercent,
      label: displayMode === 'percent' ? `${settings.levels.PA.minPercent}%` : 'PA',
      stroke: '#fcd34d',
    },
    {
      pct: settings.levels.A.minPercent,
      label: displayMode === 'percent' ? `${settings.levels.A.minPercent}%` : 'A',
      stroke: '#6ee7b7',
    },
    { pct: 100, label: displayMode === 'percent' ? '100%' : '', stroke: '#cbd5e1' },
  ];

  return (
    <div className="border border-slate-200 rounded-2xl p-3 bg-white break-inside-avoid flex flex-col items-center">
      <div className="text-xs font-black uppercase tracking-wider text-slate-700 mb-1">
        {title}
      </div>
      <svg viewBox="0 0 360 295" className="w-full max-w-[300px] h-auto">
        {rings.map((ring, idx) => {
          const pts = Array.from({ length: count }, (_, i) => {
            const p = pointAt(i, ring.pct);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          const lp = pointAt(0, ring.pct);
          return (
            <g key={`r_${idx}`}>
              <polygon points={pts} fill="none" stroke={ring.stroke} strokeWidth="1.2" />
              {ring.label && (
                <text x={lp.x + 4} y={lp.y + 3} fontSize="8" fontWeight="800" fill="#64748b">
                  {ring.label}
                </text>
              )}
            </g>
          );
        })}

        {axes.map((ax, idx) => {
          const outer = pointAt(idx, 100);
          const lbl = pointAt(idx, 123);
          const cos = Math.cos(outer.angle);
          const anchor = Math.abs(cos) < 0.22 ? 'middle' : cos > 0 ? 'start' : 'end';
          return (
            <g key={ax.id}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#e2e8f0" strokeWidth="1" />
              <text
                x={lbl.x}
                y={lbl.y + 3}
                textAnchor={anchor}
                fontSize="9"
                fontWeight="700"
                fill={ax.avgPercent !== null ? '#0f172a' : '#94a3b8'}
              >
                {ax.shortLabel}
              </text>
            </g>
          );
        })}

        {hasData && (
          <polygon
            points={polygonPoints}
            fill={strokeHex}
            fillOpacity={0.18}
            stroke={strokeHex}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}

        {axes.map((ax, idx) => {
          const val = ax.avgPercent !== null ? Math.max(8, ax.avgPercent) : 0;
          const pt = pointAt(idx, val);
          const st = ax.level ? getLevelBadgeStyle(ax.level, settings) : null;
          return (
            <circle
              key={`pt_${ax.id}`}
              cx={pt.x}
              cy={pt.y}
              r={ax.level && ax.level !== 'NE' ? 4.2 : 2.5}
              fill={st ? st.hex : '#ffffff'}
              stroke={st ? '#ffffff' : '#94a3b8'}
              strokeWidth="1.5"
            />
          );
        })}
      </svg>
    </div>
  );
}

const SECTION_LABELS: {
  key: keyof StudentExportSections;
  label: string;
  hint: string;
}[] = [
  {
    key: 'identity',
    label: 'Identité & Photo',
    hint: 'Nom, prénom, classe, date de naissance, INE, Maison',
  },
  {
    key: 'guardians',
    label: 'Responsables légaux & Adresses',
    hint: 'Nom, prénom, lien, téléphone, email, adresse postale',
  },
  {
    key: 'tags',
    label: 'Dispositifs officiels',
    hint: 'Badges PPRE, PAP, PPS, PAI, RASED, APC, Dys…',
  },
  {
    key: 'keyPoints',
    label: 'Infos les plus suivies / Points clés',
    hint: 'Encart prioritaire + décisions épinglées',
  },
  {
    key: 'radar',
    label: 'Diagramme(s) araignée',
    hint: 'Profil global par matière et/ou Français & Maths',
  },
  {
    key: 'lsuAndStrengths',
    label: 'Synthèse LSU, Points forts & À renforcer',
    hint: 'Correspondance LSU périodique + Cycle 2 et axes prioritaires',
  },
  {
    key: 'meetings',
    label: 'Historique des réunions parents',
    hint: 'Dates, participants, résumés, décisions et suivis',
  },
  {
    key: 'evaluations',
    label: 'Tableau des évaluations',
    hint: 'Libellé, notion vue, compétence CE2, période et résultats',
  },
  {
    key: 'notes',
    label: 'Notes d’observation enseignant',
    hint: 'Remarques datées (difficultés, progrès, aménagements)',
  },
  {
    key: 'rgpd',
    label: 'Mention de confidentialité RGPD',
    hint: 'Pied de page réglementaire',
  },
];

export function StudentExportModal({
  student,
  house,
  evaluationSettings,
  activePeriod,
  onClose,
  onExportPdf,
}: StudentExportModalProps) {
  const [sections, setSections] = useState<StudentExportSections>({
    identity: true,
    guardians: true,
    tags: true,
    keyPoints: true,
    radar: true,
    lsuAndStrengths: true,
    meetings: true,
    evaluations: true,
    notes: true,
    rgpd: true,
  });
  const [radarChoice, setRadarChoice] = useState<RadarExportChoice>('all3');
  const [exportPeriod, setExportPeriod] = useState<SchoolPeriodId | 'all'>(activePeriod);
  const [exporting, setExporting] = useState(false);

  const displayMode: GradingDisplayMode = evaluationSettings.displayMode ?? 'levels';

  const applyPreset = (preset: 'full' | 'family' | 'admin') => {
    if (preset === 'full') {
      setSections({
        identity: true,
        guardians: true,
        tags: true,
        keyPoints: true,
        radar: true,
        lsuAndStrengths: true,
        meetings: true,
        evaluations: true,
        notes: true,
        rgpd: true,
      });
      setRadarChoice('all3');
      return;
    }
    if (preset === 'family') {
      setSections({
        identity: true,
        guardians: false,
        tags: false,
        keyPoints: false,
        radar: true,
        lsuAndStrengths: true,
        meetings: false,
        evaluations: true,
        notes: false,
        rgpd: true,
      });
      setRadarChoice('all3');
      return;
    }
    setSections({
      identity: true,
      guardians: true,
      tags: true,
      keyPoints: true,
      radar: false,
      lsuAndStrengths: false,
      meetings: false,
      evaluations: false,
      notes: false,
      rgpd: true,
    });
  };

  const toggleSection = (key: keyof StudentExportSections) => {
    setSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectedCount = Object.values(sections).filter(Boolean).length;

  const stats = useMemo(
    () =>
      computeStudentStrengthsAndWeaknesses(student, {
        period: exportPeriod,
        settings: evaluationSettings,
      }),
    [student, exportPeriod, evaluationSettings]
  );

  const overallLevel =
    stats.averagePercent !== null
      ? percentToAcquisitionLevel(stats.averagePercent, evaluationSettings)
      : null;
  const overallLsu =
    overallLevel !== null
      ? getLsuSynthesis(overallLevel, stats.averagePercent, evaluationSettings)
      : null;

  const allCompetenciesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of getAllCe2Competencies()) {
      map.set(c.id, c.label);
    }
    return map;
  }, []);

  const filteredEvaluations = useMemo(
    () =>
      student.evaluations.filter((ev) => {
        if (exportPeriod !== 'all' && (ev.period ?? 'P2') !== exportPeriod) return false;
        return true;
      }),
    [student.evaluations, exportPeriod]
  );

  const sortedMeetings = useMemo(
    () => [...(student.parentMeetings ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    [student.parentMeetings]
  );

  const radarChartsData = useMemo(() => {
    const charts: { id: string; title: string; strokeHex: string; axes: PrintRadarAxis[] }[] = [];

    if (radarChoice === 'all3' || radarChoice === 'global') {
      charts.push({
        id: 'global',
        title: 'Vue globale (Matières CE2)',
        strokeHex: evaluationSettings.radarPresets[0]?.strokeHex ?? '#4f46e5',
        axes: RADAR_DISCIPLINE_GROUPS.map((g) => {
          const sum = computeDisciplineGroupSummary(student, g, {
            period: exportPeriod,
            settings: evaluationSettings,
          });
          return {
            id: g.id,
            shortLabel: g.shortLabel,
            avgPercent: sum.avgPercent,
            level: sum.level,
          };
        }),
      });
    }

    if (radarChoice === 'all3' || radarChoice === 'francais') {
      const fr = RADAR_DISCIPLINE_GROUPS.find((g) => g.id === 'disc_francais');
      if (fr) {
        charts.push({
          id: 'fr',
          title: 'Français (sous-domaines)',
          strokeHex: fr.colorHex,
          axes: fr.subjectIds.map((sid) => {
            const sub = EVALUATION_SUBJECTS.find((s) => s.id === sid);
            const sum = computeSubjectSummary(student, sid, {
              period: exportPeriod,
              settings: evaluationSettings,
            });
            return {
              id: sid,
              shortLabel: sub?.shortLabel ?? sid,
              avgPercent: sum.avgPercent,
              level: sum.level,
            };
          }),
        });
      }
    }

    if (radarChoice === 'all3' || radarChoice === 'maths') {
      const ma = RADAR_DISCIPLINE_GROUPS.find((g) => g.id === 'disc_maths');
      if (ma) {
        charts.push({
          id: 'maths',
          title: 'Mathématiques (sous-domaines)',
          strokeHex: ma.colorHex,
          axes: ma.subjectIds.map((sid) => {
            const sub = EVALUATION_SUBJECTS.find((s) => s.id === sid);
            const sum = computeSubjectSummary(student, sid, {
              period: exportPeriod,
              settings: evaluationSettings,
            });
            return {
              id: sid,
              shortLabel: sub?.shortLabel ?? sid,
              avgPercent: sum.avgPercent,
              level: sum.level,
            };
          }),
        });
      }
    }

    return charts;
  }, [radarChoice, student, exportPeriod, evaluationSettings]);

  const handleRunExport = async () => {
    if (selectedCount === 0 || exporting) return;
    setExporting(true);
    document.body.classList.add('printing-student-sheet');
    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      const suffix =
        selectedCount === SECTION_LABELS.length ? 'Fiche_Complete' : 'Fiche_Personnalisee';
      await onExportPdf(`${suffix}_${student.lastName}_${student.firstName}`);
      onClose();
    } finally {
      document.body.classList.remove('printing-student-sheet');
      setExporting(false);
    }
  };

  const initials = `${student.firstName.trim()[0] ?? ''}${
    student.lastName.trim()[0] ?? ''
  }`.toUpperCase();

  const printSheet = (
    <div id="student-pdf-print-sheet" className="p-6 text-slate-900 space-y-5 text-sm">
      {/* Bandeau titre */}
      <header className="border-b-2 border-slate-800 pb-3 flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-wider text-indigo-700">
            Poste de pilotage CE2 (Cycle 2) — Fiche de suivi élève
          </div>
          <h1 className="text-2xl font-black text-slate-950">
            {student.firstName} {student.lastName}
          </h1>
        </div>
        <div className="text-right text-xs font-semibold text-slate-500">
          <div>
            Période :{' '}
            <span className="font-extrabold text-slate-900">
              {exportPeriod === 'all' ? 'Toutes périodes' : exportPeriod}
            </span>
          </div>
          <div>Édité le {new Date().toLocaleDateString('fr-FR')}</div>
        </div>
      </header>

      {/* Identité & Photo */}
      {sections.identity && (
        <section className="break-inside-avoid rounded-2xl border border-slate-300 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {student.photoFileName ? (
              <img
                src={storageClient.getAssetUrl(student.photoFileName)}
                alt={student.firstName}
                className="w-16 h-16 rounded-2xl object-cover border border-slate-300"
              />
            ) : (
              <div
                style={{ backgroundColor: house?.colorHex ?? '#4f46e5' }}
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-black"
              >
                {initials || 'CE2'}
              </div>
            )}
            <div className="space-y-1 text-xs">
              <div className="text-base font-black text-slate-900">
                {student.firstName} {student.lastName} ({student.level || 'CE2'})
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-slate-700 font-semibold">
                {student.birthDate && <span>Né(e) le : {student.birthDate}</span>}
                {student.gender && <span>Sexe : {student.gender}</span>}
                {student.ine && <span>INE : {student.ine}</span>}
                {house && (
                  <span style={{ color: house.colorHex }} className="font-extrabold">
                    Maison : {house.name}
                  </span>
                )}
              </div>
            </div>
          </div>

          {overallLevel && (
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase text-slate-500">Bilan global</div>
              <div
                style={{
                  backgroundColor: getLevelBadgeStyle(overallLevel, evaluationSettings).hex,
                  color: getLevelBadgeStyle(overallLevel, evaluationSettings).textColor,
                }}
                className="mt-0.5 inline-block px-3 py-1 rounded-xl text-sm font-black"
              >
                {displayMode === 'percent' && stats.averagePercent !== null
                  ? `${stats.averagePercent} %`
                  : overallLevel}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Responsables légaux & Adresses */}
      {sections.guardians && (
        <section className="break-inside-avoid rounded-2xl border border-slate-300 p-4 space-y-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">
            Responsables légaux & Coordonnées
          </h2>
          {student.legalGuardians && student.legalGuardians.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {student.legalGuardians.map((g, idx) => (
                <div
                  key={g.id || idx}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
                >
                  <div className="font-black text-slate-900">
                    {formatGuardianFullName(g)}
                    {g.relation ? ` (${g.relation})` : ''}
                  </div>
                  {g.phone && <div>Tél. : {g.phone}</div>}
                  {g.email && <div>Email : {g.email}</div>}
                  {g.address && <div className="text-slate-700">Adresse : {g.address}</div>}
                </div>
              ))}
            </div>
          ) : student.guardians || student.contactInfo ? (
            <div className="text-xs font-semibold text-slate-800 space-y-0.5">
              {student.guardians && <div>Responsables : {student.guardians}</div>}
              {student.contactInfo && <div>Contact : {student.contactInfo}</div>}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Aucun responsable légal renseigné.</p>
          )}
        </section>
      )}

      {/* Dispositifs officiels */}
      {sections.tags && (
        <section className="break-inside-avoid rounded-2xl border border-slate-300 p-4 space-y-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">
            Dispositifs d’accompagnement
          </h2>
          {student.tags.length === 0 ? (
            <p className="text-xs text-slate-500">Aucun dispositif particulier activé.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {student.tags.map((tag) => {
                const opt = SUPPORT_TAG_OPTIONS.find((t) => t.id === tag);
                return (
                  <span
                    key={tag}
                    className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${
                      opt?.badgeClass ?? 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {tag} — {opt?.description ?? ''}
                  </span>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Points clés */}
      {sections.keyPoints && (
        <section className="break-inside-avoid rounded-2xl border-2 border-amber-400 bg-amber-50/50 p-4 space-y-1.5">
          <h2 className="text-xs font-black uppercase tracking-wider text-amber-950">
            Infos les plus suivies / Points clés
          </h2>
          <p className="text-xs font-semibold text-slate-800 whitespace-pre-line">
            {(student.keyFollowUpPoints ?? student.difficultiesSummary)?.trim() ||
              'Aucun point clé renseigné.'}
          </p>
        </section>
      )}

      {/* Diagrammes araignée */}
      {sections.radar && radarChartsData.length > 0 && (
        <section className="space-y-2 break-inside-avoid">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">
              Profils araignée CE2
            </h2>
            <div className="flex items-center gap-2">
              {ACQUISITION_LEVELS.map((lvl) => {
                const st = getLevelBadgeStyle(lvl, evaluationSettings);
                return (
                  <span key={lvl} className="inline-flex items-center gap-1 text-[10px] font-bold">
                    <span
                      style={{ backgroundColor: st.hex, color: st.textColor }}
                      className="px-1.5 rounded text-[9px] font-black"
                    >
                      {lvl}
                    </span>
                    <span>{st.shortLabel}</span>
                  </span>
                );
              })}
            </div>
          </div>
          <div
            className={`grid gap-3 ${
              radarChartsData.length >= 2 ? 'grid-cols-2' : 'grid-cols-1 max-w-md mx-auto'
            }`}
          >
            {radarChartsData.map((chart) => (
              <PrintRadarSvg
                key={chart.id}
                title={chart.title}
                axes={chart.axes}
                strokeHex={chart.strokeHex}
                settings={evaluationSettings}
              />
            ))}
          </div>
        </section>
      )}

      {/* Synthèse LSU + Points forts / À renforcer */}
      {sections.lsuAndStrengths && (
        <section className="break-inside-avoid grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-1.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-indigo-950">
              Synthèse Pont LSU
            </h2>
            {overallLsu ? (
              <div className="text-xs space-y-1">
                <div>
                  <span className="font-bold text-slate-600">Bilan périodique : </span>
                  <span className="font-extrabold text-slate-900">
                    {overallLsu.periodicLabel}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-600">Fin de Cycle 2 : </span>
                  <span className="font-extrabold text-indigo-900">
                    {overallLsu.cycle2Label}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Aucune donnée chiffrée sur la période.</p>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
            <div>
              <span className="font-black text-emerald-800 uppercase">Points forts : </span>
              <span className="font-semibold text-slate-800">
                {stats.strengths.length > 0
                  ? stats.strengths
                      .map(
                        (s) =>
                          `${s.subject.shortLabel} (${formatAxisBadge(
                            s.level,
                            s.avgPercent,
                            displayMode
                          )})`
                      )
                      .join(', ')
                  : '—'}
              </span>
            </div>
            <div>
              <span className="font-black text-rose-800 uppercase">À renforcer : </span>
              <span className="font-semibold text-slate-800">
                {stats.weaknesses.length > 0
                  ? stats.weaknesses
                      .map(
                        (w) =>
                          `${w.subject.shortLabel} (${formatAxisBadge(
                            w.level,
                            w.avgPercent,
                            displayMode
                          )})`
                      )
                      .join(', ')
                  : 'Aucune fragilité'}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Réunions parents */}
      {sections.meetings && (
        <section className="space-y-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">
            Historique des réunions parents ({sortedMeetings.length})
          </h2>
          {sortedMeetings.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune réunion enregistrée.</p>
          ) : (
            <div className="space-y-2">
              {sortedMeetings.map((m) => (
                <div
                  key={m.id}
                  className="break-inside-avoid rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                >
                  <div className="font-black text-slate-900">
                    {m.date} — {m.attendees}
                  </div>
                  {m.summary && <div className="text-slate-700">{m.summary}</div>}
                  {m.decisions && (
                    <div className="font-bold text-slate-900">Décisions : {m.decisions}</div>
                  )}
                  {m.followUp && (
                    <div className="text-indigo-800 font-semibold">À suivre : {m.followUp}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Tableau complet des évaluations */}
      {sections.evaluations && (
        <section className="space-y-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">
            Détail des évaluations ({filteredEvaluations.length})
          </h2>
          {filteredEvaluations.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune évaluation sur la période.</p>
          ) : (
            <table className="w-full border-collapse text-xs border border-slate-200">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-left font-black text-slate-700">
                  <th className="py-1.5 px-2">Pér.</th>
                  <th className="py-1.5 px-2">Axe</th>
                  <th className="py-1.5 px-2">Évaluation & Notion / Compétence</th>
                  <th className="py-1.5 px-2 text-center">Résultat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEvaluations.map((ev) => {
                  const normSubId = normalizeLegacySubjectId(ev.subjectId);
                  const sub = EVALUATION_SUBJECTS.find((s) => s.id === normSubId);
                  const normLvl = normalizeAcquisitionLevel(ev.level as unknown as string);
                  const st = getLevelBadgeStyle(normLvl, evaluationSettings);
                  const compLabel = ev.competencyId
                    ? allCompetenciesById.get(ev.competencyId)
                    : undefined;
                  const showPercent =
                    (ev.gradingMode === 'percent' ||
                      (ev.gradingMode === undefined && typeof ev.percentage === 'number')) &&
                    normLvl !== 'NE' &&
                    typeof ev.percentage === 'number';

                  return (
                    <tr key={ev.id} className="break-inside-avoid">
                      <td className="py-1.5 px-2 font-bold text-slate-600 whitespace-nowrap">
                        {ev.period ?? 'P2'}
                      </td>
                      <td className="py-1.5 px-2 font-bold text-slate-800 whitespace-nowrap">
                        {sub?.shortLabel ?? normSubId}
                      </td>
                      <td className="py-1.5 px-2">
                        <div className="font-extrabold text-slate-900">{ev.title}</div>
                        {ev.notion && (
                          <div className="text-[11px] text-indigo-800">Notion : {ev.notion}</div>
                        )}
                        {compLabel && (
                          <div className="text-[10px] text-slate-500">{compLabel}</div>
                        )}
                      </td>
                      <td className="py-1.5 px-2 text-center">
                        <span
                          style={{ backgroundColor: st.hex, color: st.textColor }}
                          className="inline-block px-2 py-0.5 rounded font-black text-[11px]"
                        >
                          {showPercent ? `${ev.percentage}%` : normLvl}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      {/* Notes d'observation */}
      {sections.notes && (
        <section className="space-y-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">
            Notes d’observation ({student.notes.length})
          </h2>
          {student.notes.length === 0 ? (
            <p className="text-xs text-slate-500">Aucune note enregistrée.</p>
          ) : (
            <div className="space-y-1.5">
              {student.notes.map((n) => {
                const cat =
                  NOTE_CATEGORY_OPTIONS.find((c) => c.id === n.category) ??
                  NOTE_CATEGORY_OPTIONS[0];
                return (
                  <div
                    key={n.id}
                    className="break-inside-avoid rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span className="font-extrabold text-slate-900">
                      [{cat.label}] {n.date} :
                    </span>{' '}
                    <span className="text-slate-800">{n.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* RGPD */}
      {sections.rgpd && (
        <footer className="break-inside-avoid border-t border-slate-300 pt-2 flex items-center gap-2 text-[10px] text-slate-500">
          <Shield className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>
            Document confidentiel généré localement pour le suivi pédagogique CE2 (conforme RGPD —
            ne pas diffuser hors cadre scolaire ou responsables légaux).
          </span>
        </footer>
      )}
    </div>
  );

  return (
    <>
      <Modal
        isOpen={true}
        onClose={onClose}
        title={`Exporter la fiche de ${student.firstName} ${student.lastName}`}
        subtitle="Choisissez la fiche complète ou sélectionnez exactement les informations à sortir en PDF."
        icon={
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDEEEE] text-[#C23B3B]">
            <Printer className="w-5 h-5" />
          </span>
        }
        maxWidthClass="max-w-2xl"
        bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
        footer={
          <div className="w-full flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#535E70]">
              {selectedCount} rubrique{selectedCount > 1 ? 's' : ''} sélectionnée
              {selectedCount > 1 ? 's' : ''}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#D1C9BC] hover:bg-[#EFECE5] text-[#1A2230] text-sm font-medium cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={selectedCount === 0 || exporting}
                onClick={() => void handleRunExport()}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#C23B3B] hover:bg-[#A62F2F] disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>{exporting ? 'Préparation PDF…' : 'Exporter en PDF'}</span>
              </button>
            </div>
          </div>
        }
      >
            {/* Pré-sélections rapides + Période */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => applyPreset('full')}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Fiche complète (tout)
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('family')}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  Livret famille / LSU
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('admin')}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  Fiche administrative & urgence
                </button>
              </div>

              <select
                value={exportPeriod}
                onChange={(e) => setExportPeriod(e.target.value as SchoolPeriodId | 'all')}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-extrabold text-slate-800"
              >
                <option value="all">Toutes périodes</option>
                {SCHOOL_PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            {/* Choix à la carte */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SECTION_LABELS.map((item) => {
                const checked = sections[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => toggleSection(item.key)}
                    className={`text-left rounded-2xl border-2 p-3 flex items-start gap-2.5 cursor-pointer transition ${
                      checked
                        ? 'border-indigo-500 bg-indigo-50/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900">{item.label}</div>
                      <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                        {item.hint}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Option des diagrammes araignée si cochée */}
            {sections.radar && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3.5 space-y-2">
                <div className="text-xs font-extrabold text-indigo-950 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Diagrammes araignée inclus dans le PDF :</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all3', label: 'Les 3 radars (Global + FR + Maths)' },
                      { id: 'global', label: 'Vue globale (Matières)' },
                      { id: 'francais', label: 'Français uniquement' },
                      { id: 'maths', label: 'Maths uniquement' },
                    ] as { id: RadarExportChoice; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRadarChoice(opt.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                        radarChoice === opt.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
      </Modal>

      {typeof document !== 'undefined' && createPortal(printSheet, document.body)}
    </>
  );
}
