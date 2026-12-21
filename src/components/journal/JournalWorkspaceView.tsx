import { useEffect, useMemo, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  BookOpenCheck,
  CalendarDays,
  CalendarRange,
  Clock,
  FileDown,
  Layers,
  LayoutGrid,
} from 'lucide-react';
import { getAllCe2Competencies } from '../../data/ce2Curriculum';
import {
  analyzeTimetableQuotas,
  formatMinutesLabel,
  getDisciplineMeta,
  inferDisciplineIdFromSession,
  sortSessionsByStartTime,
  WEEKDAY_LABELS,
} from '../../data/journalData';
import type {
  AssetMeta,
  ClassHouse,
  NeedsGroupSet,
  PeriodTimetable,
  PlannerZoom,
  SchoolDay,
  SchoolPeriodId,
  SchoolWeekdayIndex,
  SessionItem,
  TeachingSequence,
} from '../../types/workspace';
import {
  formatDayLabelFromDateKey,
  formatWeekRangeLabel,
  getMondayOfWeek,
  getPeriodInfoForDateKey,
  getSchoolWeekDays,
  getTodayDateKey,
  parseDateKey,
  toDateKey,
} from '../../utils/calendar';
import { AgendaPeriodsMonthView } from './AgendaPeriodsMonthView';
import { JournalDayWeekTab } from './JournalDayWeekTab';
import { SequencesPrepTab } from './SequencesPrepTab';
import { TimetableBuilderTab } from './TimetableBuilderTab';

interface JournalWorkspaceViewProps {
  days: SchoolDay[];
  timetables: Partial<Record<SchoolPeriodId, PeriodTimetable>>;
  sequences: TeachingSequence[];
  houses: ClassHouse[];
  needsGroupSets: NeedsGroupSet[];
  activePeriodId: SchoolPeriodId;
  includeWednesday: boolean;
  requestedZoom?: PlannerZoom;
  requestedZoomNonce?: number;
  onToggleWednesday: () => void;
  onChangeTimetables: (next: Partial<Record<SchoolPeriodId, PeriodTimetable>>) => void;
  onChangeSequences: (next: TeachingSequence[]) => void;
  onUpdateDay: (dateKey: string, updater: (day: SchoolDay) => SchoolDay) => void;
  onAddSessionForDate: (dateKey: string) => void;
  onEditSessionForDate: (dateKey: string, session: SessionItem) => void;
  onDeleteSessionForDate: (dateKey: string, sessionId: string) => void;
  onDropFilesOnSession: (dateKey: string, sessionId: string, files: FileList) => void;
  onPickFilesForSession: (dateKey: string, sessionId: string) => void;
  onOpenSessionInCockpit: (dateKey: string, sessionId: string) => void;
  onApplyTimetableToWeek: (
    timetable: PeriodTimetable,
    mondayDateKey: string,
    strategy: 'merge' | 'replace'
  ) => void;
  onAdoptWeekAsTimetable?: (mondayDateKey: string) => void;
  onEnsureAndOpenPrepSheet?: (
    dateKey: string,
    session: SessionItem
  ) => { sequenceId: string; sequenceSessionId: string } | null;
  onExportSessionPack?: (dateKey: string, sessionId: string) => void;
  onPostponeSession: (fromDateKey: string, sessionId: string, targetDateKey: string) => void;
  onMoveSessionBetweenDays: (
    fromDateKey: string,
    sessionId: string,
    targetDateKey: string
  ) => void;
  onScheduleSequenceSession: (args: {
    sequenceId: string;
    sequenceSessionId: string;
    dateKey: string;
    startTime: string;
    endTime: string;
    attachPrepPdf: boolean;
  }) => void;
  onAttachPdfToPlannedSession: (dateKey: string, sessionId: string, asset: AssetMeta) => void;
  onExportPdf: (suggestedName: string) => Promise<void> | void;
  onToast: (kind: 'info' | 'error', text: string) => void;
}

type JournalSubTab = 'journal' | 'timetable' | 'sequences';
type SequencePrintScope = 'sequence' | 'session' | 'all';

export function JournalWorkspaceView({
  days,
  timetables,
  sequences,
  houses,
  needsGroupSets,
  activePeriodId,
  includeWednesday,
  requestedZoom,
  requestedZoomNonce,
  onToggleWednesday,
  onChangeTimetables,
  onChangeSequences,
  onUpdateDay,
  onAddSessionForDate,
  onEditSessionForDate,
  onDeleteSessionForDate,
  onDropFilesOnSession,
  onPickFilesForSession,
  onOpenSessionInCockpit,
  onApplyTimetableToWeek,
  onAdoptWeekAsTimetable,
  onEnsureAndOpenPrepSheet,
  onExportSessionPack,
  onPostponeSession,
  onMoveSessionBetweenDays,
  onScheduleSequenceSession,
  onAttachPdfToPlannedSession,
  onExportPdf,
  onToast,
}: JournalWorkspaceViewProps) {
  const [subTab, setSubTab] = useState<JournalSubTab>('journal');
  const [periodId, setPeriodId] = useState<SchoolPeriodId>(activePeriodId);
  const [agendaZoom, setAgendaZoom] = useState<PlannerZoom>('week');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getTodayDateKey());
  const [selectedSequenceId, setSelectedSequenceId] = useState<string>(
    () => sequences[0]?.id ?? ''
  );
  const [selectedSequenceSessionId, setSelectedSequenceSessionId] = useState<string>(
    () => sequences[0]?.sessions[0]?.id ?? ''
  );
  const [seqPrintScope, setSeqPrintScope] = useState<SequencePrintScope>('sequence');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!requestedZoom) return;
    setSubTab('journal');
    setAgendaZoom(requestedZoom);
  }, [requestedZoom, requestedZoomNonce]);

  // Aligner automatiquement la période active de la trame si on change de semaine
  const selectedPeriodInfo = useMemo(
    () => getPeriodInfoForDateKey(selectedDateKey),
    [selectedDateKey]
  );
  void selectedPeriodInfo;

  const activeTimetable: PeriodTimetable = useMemo(
    () =>
      timetables[periodId] ?? {
        periodId,
        stepMinutes: 15,
        includeWednesday: false,
        slots: [],
        updatedAt: '',
      },
    [timetables, periodId]
  );

  const handleUpdatePeriodTimetable = (next: PeriodTimetable) => {
    onChangeTimetables({
      ...timetables,
      [next.periodId]: next,
    });
  };

  const dayByDateKey = useMemo(() => {
    const map = new Map<string, SchoolDay>();
    for (const d of days) {
      if (d.dateKey) map.set(d.dateKey, d);
    }
    return map;
  }, [days]);

  const allCompetenciesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of getAllCe2Competencies()) {
      map.set(c.id, c.label);
    }
    return map;
  }, []);

  const selectedMonday = useMemo(
    () => getMondayOfWeek(parseDateKey(selectedDateKey)),
    [selectedDateKey]
  );
  const selectedMondayKey = toDateKey(selectedMonday);
  const weekDays = useMemo(
    () => getSchoolWeekDays(selectedMonday, includeWednesday),
    [selectedMonday, includeWednesday]
  );

  const activeSequence = useMemo(
    () => sequences.find((s) => s.id === selectedSequenceId) ?? sequences[0] ?? null,
    [sequences, selectedSequenceId]
  );
  const activeSeqSession = useMemo(() => {
    if (!activeSequence) return null;
    return (
      activeSequence.sessions.find((ss) => ss.id === selectedSequenceSessionId) ??
      activeSequence.sessions[0] ??
      null
    );
  }, [activeSequence, selectedSequenceSessionId]);

  const handlePrintTabPdf = async (overrideScope?: SequencePrintScope) => {
    if (exporting) return;
    const effectiveScope = overrideScope ?? (subTab === 'sequences' ? seqPrintScope : 'sequence');
    if (overrideScope) {
      flushSync(() => {
        setSeqPrintScope(overrideScope);
      });
    }
    setExporting(true);
    document.body.classList.add('printing-student-sheet');
    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      const safeSeqTitle = activeSequence
        ? activeSequence.title
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-zA-Z0-9._-]+/g, '_')
            .slice(0, 40)
        : 'Sequence_CE2';
      const nameMap: Record<JournalSubTab, string> = {
        journal:
          agendaZoom === 'day'
            ? `Cahier_Journal_${selectedDateKey}`
            : `Cahier_Journal_Semaine_${selectedMondayKey}`,
        timetable: `Emploi_Du_Temps_CE2_${periodId}`,
        sequences:
          effectiveScope === 'all'
            ? 'Dossier_Toutes_Les_Sequences_CE2'
            : effectiveScope === 'session' && activeSeqSession
            ? `Fiche_Prep_${safeSeqTitle}_Seance_${activeSeqSession.order}`
            : `Sequence_Complete_${safeSeqTitle}`,
      };
      await onExportPdf(nameMap[subTab]);
    } finally {
      document.body.classList.remove('printing-student-sheet');
      setExporting(false);
    }
  };

  const quotaPrint = useMemo(
    () => analyzeTimetableQuotas(activeTimetable.slots, activeTimetable.includeWednesday),
    [activeTimetable]
  );

  const selectedDay = dayByDateKey.get(selectedDateKey);
  const sortedDaySessions = sortSessionsByStartTime(selectedDay?.sessions ?? []);

  const renderSequencePrintSection = (
    seq: TeachingSequence,
    onlySessionId?: string,
    breakBefore = false
  ) => {
    const disc = getDisciplineMeta(seq.disciplineId);
    const orderedSessions = [...seq.sessions].sort((a, b) => a.order - b.order);
    const sessionsToRender = onlySessionId
      ? orderedSessions.filter((s) => s.id === onlySessionId)
      : orderedSessions;
    const totalMinutes = orderedSessions.reduce((sum, s) => sum + (s.durationMin || 0), 0);

    return (
      <div key={seq.id} className={`space-y-4 ${breakBefore ? 'break-before-page pt-2' : ''}`}>
        {/* En-tête de séquence */}
        <div className="rounded-2xl border-2 border-slate-800 p-4 space-y-2 bg-slate-50/70 break-inside-avoid">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-black uppercase tracking-wider" style={{ color: disc.colorHex }}>
              {onlySessionId ? 'Fiche de préparation de séance' : 'Dossier de séquence complète'} ·{' '}
              {disc.label} ({seq.periodId})
            </span>
            <span className="text-xs font-extrabold text-slate-700">
              {orderedSessions.length} séance{orderedSessions.length > 1 ? 's' : ''} ·{' '}
              {formatMinutesLabel(totalMinutes)} au total
            </span>
          </div>

          <h2 className="text-xl font-black text-slate-950">{seq.title}</h2>

          {seq.description && (
            <div className="text-xs text-slate-700">
              <strong>Objectif général de la séquence :</strong> {seq.description}
            </div>
          )}

          {seq.competencyIds.length > 0 && (
            <div className="text-xs text-indigo-950">
              <strong>Compétences CE2 travaillées :</strong>{' '}
              {seq.competencyIds
                .map((id) => allCompetenciesById.get(id))
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}

          {seq.pdfAsset && (
            <div className="text-xs text-slate-600">
              <strong>Document global de séquence :</strong> {seq.pdfAsset.originalName}
            </div>
          )}
        </div>

        {/* Toutes les séances (faites, planifiées ou en préparation) */}
        {sessionsToRender.map((ss) => {
          const linkedDay = ss.scheduledDateKey ? dayByDateKey.get(ss.scheduledDateKey) : undefined;
          const linkedSess =
            linkedDay && ss.linkedSessionId
              ? linkedDay.sessions.find((x) => x.id === ss.linkedSessionId)
              : undefined;

          const effectiveStatus = linkedSess?.journalStatus ?? ss.status;
          const statusLabel =
            effectiveStatus === 'done'
              ? 'Fait ✓'
              : effectiveStatus === 'partial'
              ? 'Partiel (en cours)'
              : effectiveStatus === 'postponed'
              ? 'Reportée'
              : ss.scheduledDateKey
              ? `Prévue le ${formatDayLabelFromDateKey(ss.scheduledDateKey)}`
              : 'En préparation';

          const effectiveObjective =
            linkedSess?.objective || ss.prepSheet.objectives || ss.objective;
          const effectiveAssessment = linkedSess?.journalLog || ss.prepSheet.assessment;

          const phasesToPrint =
            (ss.prepSheet.phases ?? []).length > 0
              ? ss.prepSheet.phases ?? []
              : (linkedSess?.steps ?? []).map((st) => ({
                  id: st.id,
                  title: st.title,
                  durationMin: st.durationMin,
                  modality: st.modality ?? 'collectif',
                  teacherRole: st.notes || (st.done ? 'Étape réalisée en classe.' : 'Animation prévue.'),
                  studentActivity: st.done ? 'Réalisé par les élèves.' : 'Activité prévue.',
                }));

          const supportNames = new Set<string>();
          if (ss.prepSheet.pdfAsset) supportNames.add(`PDF : ${ss.prepSheet.pdfAsset.originalName}`);
          for (const a of ss.prepSheet.attachedPdfs ?? []) {
            supportNames.add(`PDF : ${a.originalName}`);
          }
          for (const sup of linkedSess?.supports ?? []) {
            if (sup.asset?.originalName) {
              supportNames.add(`${sup.kind === 'pdf' ? 'PDF' : 'Image'} : ${sup.asset.originalName}`);
            } else if (sup.kind === 'notebook') {
              supportNames.add(`Tableau Seyès VPI : ${sup.title}`);
            } else if (sup.kind === 'homework') {
              supportNames.add(`Cahier de texte : ${sup.title}`);
            } else if (sup.kind === 'rituals') {
              supportNames.add(`Rituels : ${sup.title}`);
            }
          }
          const supportsList = Array.from(supportNames);

          return (
            <section
              key={ss.id}
              className="break-inside-avoid rounded-2xl border border-slate-300 p-4 space-y-2.5 bg-white"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <div className="font-black text-slate-950 text-sm">
                  Séance {ss.order}/{orderedSessions.length} — {ss.title}
                </div>
                <div className="flex items-center gap-2 text-xs font-bold shrink-0">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                    {ss.durationMin} min
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      effectiveStatus === 'done'
                        ? 'bg-emerald-100 text-emerald-900'
                        : ss.scheduledDateKey
                        ? 'bg-indigo-100 text-indigo-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>
              </div>

              {effectiveObjective && (
                <div className="text-xs text-slate-800">
                  <strong>Objectif :</strong> {effectiveObjective}
                </div>
              )}

              {ss.prepSheet.material && (
                <div className="text-xs text-slate-700">
                  <strong>Matériel :</strong> {ss.prepSheet.material}
                </div>
              )}

              {ss.prepSheet.differentiation && (
                <div className="text-xs text-slate-700">
                  <strong>Différenciation :</strong> {ss.prepSheet.differentiation}
                </div>
              )}

              {phasesToPrint.length > 0 && (
                <table className="w-full border-collapse text-xs mt-1">
                  <thead>
                    <tr className="bg-slate-100 text-left">
                      <th className="border border-slate-300 p-1.5">Déroulement / Phase</th>
                      <th className="border border-slate-300 p-1.5 w-16">Durée</th>
                      <th className="border border-slate-300 p-1.5">Rôle enseignant</th>
                      <th className="border border-slate-300 p-1.5">Activité élèves</th>
                    </tr>
                  </thead>
                  <tbody>
                    {phasesToPrint.map((ph) => (
                      <tr key={ph.id}>
                        <td className="border border-slate-300 p-1.5 font-bold">
                          {ph.title} ({ph.modality})
                        </td>
                        <td className="border border-slate-300 p-1.5 tabular-nums">
                          {ph.durationMin} min
                        </td>
                        <td className="border border-slate-300 p-1.5">{ph.teacherRole}</td>
                        <td className="border border-slate-300 p-1.5">{ph.studentActivity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {effectiveAssessment && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/50 p-2.5 text-xs">
                  <strong>Ce qui a été fait / Bilan :</strong> {effectiveAssessment}
                </div>
              )}

              {supportsList.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
                  <strong>Supports &amp; PDF préparés :</strong> {supportsList.join(' · ')}
                </div>
              )}
            </section>
          );
        })}
      </div>
    );
  };

  // Feuille d'impression A4 fidèle (selon l'onglet actif)
  const printSheet = (
    <div id="student-pdf-print-sheet" className="p-6 text-slate-900 space-y-5 text-sm">
      <header className="border-b-2 border-slate-800 pb-3 flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-wider text-indigo-700">
            Poste de pilotage CE2 — Cycle 2
          </div>
          <h1 className="text-2xl font-black text-slate-950 capitalize">
            {subTab === 'journal'
              ? agendaZoom === 'day'
                ? `Cahier Journal — ${formatDayLabelFromDateKey(selectedDateKey)}`
                : `Agenda & EDT réel — ${formatWeekRangeLabel(selectedMonday, includeWednesday)}`
              : subTab === 'timetable'
                ? `Emploi du temps CE2 — Période ${periodId} (24 h)`
                : seqPrintScope === 'all'
                  ? `Dossier complet des Séquences CE2 (${sequences.length})`
                  : activeSequence
                    ? activeSequence.title
                    : 'Séquences & Fiches de préparation CE2'}
          </h1>
        </div>
        <div className="text-right text-xs font-semibold text-slate-500">
          <div>Édité le {new Date().toLocaleDateString('fr-FR')}</div>
        </div>
      </header>

      {subTab === 'journal' && agendaZoom === 'day' && (
        <div className="space-y-4">
          {sortedDaySessions.map((sess) => {
            const disc = getDisciplineMeta(inferDisciplineIdFromSession(sess));
            const comps = (sess.competencyIds ?? [])
              .map((id) => allCompetenciesById.get(id))
              .filter(Boolean);
            return (
              <section
                key={sess.id}
                className="break-inside-avoid rounded-2xl border border-slate-300 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-black text-slate-900">
                    {sess.startTime} – {sess.endTime} ·{' '}
                    <span style={{ color: disc.colorHex }}>{disc.shortLabel}</span> · {sess.title}
                  </div>
                  <span className="text-xs font-bold uppercase text-slate-500">
                    {sess.journalStatus === 'done'
                      ? 'Fait'
                      : sess.journalStatus === 'partial'
                        ? 'Partiel'
                        : sess.journalStatus === 'postponed'
                          ? 'Reporté'
                          : 'Prévu'}
                  </span>
                </div>
                {comps.length > 0 && (
                  <div className="text-xs text-indigo-900 font-semibold">
                    Compétences CE2 : {comps.join(' · ')}
                  </div>
                )}
                {sess.objective && (
                  <div className="text-xs text-slate-700">
                    <strong>Objectif / Déroulement :</strong> {sess.objective}
                  </div>
                )}
                {sess.steps && sess.steps.length > 0 && (
                  <div className="text-xs text-slate-700 space-y-0.5 pl-2 border-l-2 border-indigo-200">
                    {sess.steps.map((st, idx) => (
                      <div key={st.id}>
                        {idx + 1}. <strong>{st.title}</strong> ({st.durationMin} min
                        {st.modality ? ` · ${st.modality}` : ''})
                        {st.notes ? ` — ${st.notes}` : ''}
                      </div>
                    ))}
                  </div>
                )}
                {sess.journalLog && (
                  <div className="text-xs text-slate-700 bg-slate-50 p-2 rounded-lg border border-slate-200">
                    <strong>Bilan :</strong> {sess.journalLog}
                  </div>
                )}
              </section>
            );
          })}

          {selectedDay?.dailySummary && (
            <section className="break-inside-avoid rounded-2xl border-2 border-slate-300 p-3.5">
              <div className="text-xs font-black uppercase text-slate-500 mb-1">
                Journal de bord — Bilan de fin de journée
              </div>
              <div className="text-xs whitespace-pre-wrap">{selectedDay.dailySummary}</div>
            </section>
          )}
        </div>
      )}

      {subTab === 'journal' && agendaZoom !== 'day' && (
        <div className="space-y-4">
          {weekDays.map((wd) => {
            const d = dayByDateKey.get(wd.dateKey);
            const list = sortSessionsByStartTime(d?.sessions ?? []);
            return (
              <section
                key={wd.dateKey}
                className="break-inside-avoid rounded-2xl border border-slate-300 p-3.5 space-y-2"
              >
                <h2 className="text-sm font-black capitalize border-b border-slate-200 pb-1">
                  {wd.fullLabel} ({list.length} séances)
                </h2>
                {list.length === 0 ? (
                  <p className="text-xs text-slate-400">Aucune séance planifiée.</p>
                ) : (
                  <div className="space-y-1">
                    {list.map((s) => {
                      const disc = getDisciplineMeta(inferDisciplineIdFromSession(s));
                      return (
                        <div key={s.id} className="text-xs flex gap-2">
                          <span className="font-bold tabular-nums w-24 shrink-0">
                            {s.startTime} – {s.endTime}
                          </span>
                          <span style={{ color: disc.colorHex }} className="font-extrabold w-16 shrink-0">
                            {disc.shortLabel}
                          </span>
                          <span className="font-bold">{s.title}</span>
                          {s.objective && (
                            <span className="text-slate-500 truncate">— {s.objective}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {subTab === 'timetable' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            {(
              (activeTimetable.includeWednesday
                ? [0, 1, 2, 3, 4]
                : [0, 1, 3, 4]) as SchoolWeekdayIndex[]
            ).map((dayIdx) => {
              const slots = sortSessionsByStartTime(
                activeTimetable.slots.filter((s) => s.dayIndex === dayIdx)
              );
              return (
                <section
                  key={dayIdx}
                  className="break-inside-avoid rounded-2xl border border-slate-300 p-3 space-y-1.5"
                >
                  <div className="text-sm font-black border-b border-slate-200 pb-1">
                    {WEEKDAY_LABELS[dayIdx]}
                  </div>
                  {slots.map((sl) => {
                    const disc = getDisciplineMeta(sl.disciplineId);
                    return (
                      <div key={sl.id} className="text-xs flex items-center gap-2">
                        <span className="font-bold tabular-nums w-24 shrink-0">
                          {sl.startTime}–{sl.endTime}
                        </span>
                        <span
                          style={{ color: disc.colorHex }}
                          className="font-extrabold w-16 shrink-0"
                        >
                          {disc.shortLabel}
                        </span>
                        <span className="font-semibold">{sl.title}</span>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>

          <section className="break-inside-avoid rounded-2xl border border-slate-300 p-3.5 space-y-2">
            <div className="text-xs font-black uppercase text-slate-600">
              Récapitulatif horaire hebdomadaire (
              {formatMinutesLabel(quotaPrint.totalWeeklyMinutes)} / 24 h CE2)
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              {quotaPrint.byDiscipline.map((d) => (
                <div key={d.id} className="rounded-lg border border-slate-200 p-2">
                  <div className="font-black" style={{ color: d.colorHex }}>
                    {getDisciplineMeta(d.id).shortLabel}
                  </div>
                  <div>
                    {formatMinutesLabel(d.actualMinutes)} / {formatMinutesLabel(d.targetMinutes)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {subTab === 'sequences' && (
        seqPrintScope === 'all' ? (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-300 p-4 space-y-2 bg-slate-50">
              <div className="text-xs font-black uppercase tracking-wider text-indigo-700">
                Sommaire annuel — Toutes les séquences préparées ({sequences.length})
              </div>
              <div className="grid grid-cols-1 gap-1 text-xs">
                {sequences.map((seq, idx) => {
                  const doneCount = seq.sessions.filter(
                    (ss) =>
                      ss.status === 'done' ||
                      Boolean(
                        ss.scheduledDateKey &&
                          ss.linkedSessionId &&
                          dayByDateKey
                            .get(ss.scheduledDateKey)
                            ?.sessions.find((x) => x.id === ss.linkedSessionId)?.journalStatus ===
                            'done'
                      )
                  ).length;
                  return (
                    <div key={seq.id} className="flex items-center justify-between gap-2 py-1 border-b border-slate-200 last:border-0">
                      <span className="font-bold">
                        {idx + 1}. [{seq.periodId} · {getDisciplineMeta(seq.disciplineId).shortLabel}]{' '}
                        {seq.title}
                      </span>
                      <span className="text-slate-600 tabular-nums shrink-0">
                        {seq.sessions.length} séances ({doneCount} faite{doneCount > 1 ? 's' : ''})
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            {sequences.map((seq, idx) => renderSequencePrintSection(seq, undefined, idx > 0))}
          </div>
        ) : activeSequence ? (
          renderSequencePrintSection(
            activeSequence,
            seqPrintScope === 'session' ? activeSeqSession?.id : undefined
          )
        ) : null
      )}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F6F4EF] overflow-hidden">
      {/* Barre d'onglets unifiée */}
      <div className="no-print shrink-0 bg-white/95 border-b border-slate-200/80 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80 flex-wrap">
            <button
              type="button"
              onClick={() => setSubTab('journal')}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                subTab === 'journal'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>Agenda &amp; Cahier Journal</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('sequences')}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                subTab === 'sequences'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Séquences &amp; Fiches de prép ({sequences.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('timetable')}
              className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                subTab === 'timetable'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Trame type (24h)</span>
            </button>
          </div>

          {/* Sélecteur de zoom unifié quand Agenda & Cahier Journal est actif */}
          {subTab === 'journal' && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setAgendaZoom('periods')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                  agendaZoom === 'periods'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Périodes</span>
              </button>
              <button
                type="button"
                onClick={() => setAgendaZoom('month')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                  agendaZoom === 'month'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Mois</span>
              </button>
              <button
                type="button"
                onClick={() => setAgendaZoom('week')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                  agendaZoom === 'week'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                <span>Semaine (EDT réel)</span>
              </button>
              <button
                type="button"
                onClick={() => setAgendaZoom('day')}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                  agendaZoom === 'day'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span>Jour</span>
              </button>
            </div>
          )}
        </div>

        {subTab === 'sequences' ? (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={exporting || !activeSequence}
              onClick={() => void handlePrintTabPdf('sequence')}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>{exporting ? 'Export…' : 'Imprimer la séquence (PDF)'}</span>
            </button>
            <button
              type="button"
              disabled={exporting || sequences.length === 0}
              onClick={() => void handlePrintTabPdf('all')}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>Toutes les séquences</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handlePrintTabPdf()}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileDown className="w-4 h-4" />
            <span>{exporting ? 'Export…' : 'Exporter PDF'}</span>
          </button>
        )}
      </div>

      {subTab === 'journal' ? (
        agendaZoom === 'periods' || agendaZoom === 'month' ? (
          <AgendaPeriodsMonthView
            mode={agendaZoom}
            days={days}
            sequences={sequences}
            selectedDateKey={selectedDateKey}
            includeWednesday={includeWednesday}
            onSelectDateAndZoom={(dateKey, nextZoom) => {
              setSelectedDateKey(dateKey);
              setAgendaZoom(nextZoom);
            }}
            onAddSessionForDate={onAddSessionForDate}
            onToggleWednesday={onToggleWednesday}
          />
        ) : (
          <JournalDayWeekTab
            days={days}
            sequences={sequences}
            activeTimetable={activeTimetable}
            selectedDateKey={selectedDateKey}
            viewMode={agendaZoom === 'day' ? 'day' : 'week'}
            includeWednesday={includeWednesday}
            onChangeViewMode={(m) => setAgendaZoom(m)}
            onChangeSelectedDateKey={setSelectedDateKey}
            onToggleWednesday={onToggleWednesday}
            onUpdateDay={onUpdateDay}
            onAddSessionForDate={onAddSessionForDate}
            onEditSessionForDate={onEditSessionForDate}
            onDeleteSessionForDate={onDeleteSessionForDate}
            onDropFilesOnSession={onDropFilesOnSession}
            onPickFilesForSession={onPickFilesForSession}
            onOpenSessionInCockpit={onOpenSessionInCockpit}
            onPostponeSession={onPostponeSession}
            onMoveSessionBetweenDays={onMoveSessionBetweenDays}
            onApplyTimetableToWeek={onApplyTimetableToWeek}
            onAdoptWeekAsTimetable={onAdoptWeekAsTimetable}
            onOpenSequencesTab={(seqId, seqSessId) => {
              if (seqId) {
                const found = sequences.find((s) => s.id === seqId);
                setSelectedSequenceId(seqId);
                setSelectedSequenceSessionId(seqSessId ?? found?.sessions[0]?.id ?? '');
              }
              setSubTab('sequences');
            }}
            onOpenPrepSheetForSession={(dateKey, sess) => {
              const res = onEnsureAndOpenPrepSheet?.(dateKey, sess);
              if (res) {
                setSelectedSequenceId(res.sequenceId);
                setSelectedSequenceSessionId(res.sequenceSessionId);
                setSubTab('sequences');
              }
            }}
          />
        )
      ) : subTab === 'timetable' ? (
        <TimetableBuilderTab
          activePeriodId={periodId}
          timetable={activeTimetable}
          allTimetables={timetables}
          defaultWeekMondayKey={selectedMondayKey}
          onChangePeriodId={setPeriodId}
          onUpdateTimetable={handleUpdatePeriodTimetable}
          onApplyToWeek={onApplyTimetableToWeek}
          onToast={onToast}
        />
      ) : (
        <SequencesPrepTab
          sequences={sequences}
          days={days}
          houses={houses}
          needsGroupSets={needsGroupSets}
          selectedSequenceId={activeSequence?.id ?? ''}
          selectedSequenceSessionId={activeSeqSession?.id ?? ''}
          onSelectSequence={(seqId, sessId) => {
            setSelectedSequenceId(seqId);
            if (sessId) setSelectedSequenceSessionId(sessId);
          }}
          onChangeSequences={onChangeSequences}
          onScheduleSequenceSession={onScheduleSequenceSession}
          onAttachPdfToPlannedSession={onAttachPdfToPlannedSession}
          onOpenSessionInCockpit={onOpenSessionInCockpit}
          onExportSessionPack={onExportSessionPack}
          onExportPrepPdf={(scope) => void handlePrintTabPdf(scope)}
          onToast={onToast}
        />
      )}

      {typeof document !== 'undefined' && createPortal(printSheet, document.body)}
    </div>
  );
}
