import { useMemo, useState, type DragEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  FileText,
  Forward,
  Image as ImageIcon,
  Layers,
  ListTree,
  NotebookPen,
  Pencil,
  Plus,
  Presentation,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getAllCe2Competencies } from '../../data/ce2Curriculum';
import { SESSION_COLORS } from '../../data/defaultWorkspace';
import {
  computeDurationMinutes,
  formatMinutesLabel,
  getCe2CompetenciesForDiscipline,
  getDisciplineMeta,
  inferDisciplineIdFromSession,
  JOURNAL_DISCIPLINES,
  sortSessionsByStartTime,
} from '../../data/journalData';
import { analyzeRealWeekQuotas } from '../../data/sessionSyncEngine';
import type {
  PeriodTimetable,
  SchoolDay,
  SessionItem,
  TeachingSequence,
} from '../../types/workspace';
import {
  addDays,
  formatDayLabelFromDateKey,
  formatWeekRangeLabel,
  getMondayOfWeek,
  getPeriodInfoForDateKey,
  getSchoolWeekDays,
  getTodayDateKey,
  parseDateKey,
  toDateKey,
} from '../../utils/calendar';
import { SessionBreakdownModal } from '../SessionBreakdownModal';
import { SessionIconGlyph } from '../SessionIconBadge';

interface JournalDayWeekTabProps {
  days: SchoolDay[];
  sequences: TeachingSequence[];
  activeTimetable: PeriodTimetable;
  selectedDateKey: string;
  viewMode: 'day' | 'week';
  includeWednesday: boolean;
  onChangeViewMode: (mode: 'day' | 'week') => void;
  onChangeSelectedDateKey: (dateKey: string) => void;
  onToggleWednesday: () => void;
  onUpdateDay: (dateKey: string, updater: (day: SchoolDay) => SchoolDay) => void;
  onAddSessionForDate: (dateKey: string) => void;
  onEditSessionForDate: (dateKey: string, session: SessionItem) => void;
  onDeleteSessionForDate: (dateKey: string, sessionId: string) => void;
  onDropFilesOnSession: (dateKey: string, sessionId: string, files: FileList) => void;
  onPickFilesForSession: (dateKey: string, sessionId: string) => void;
  onOpenSessionInCockpit: (dateKey: string, sessionId: string) => void;
  onPostponeSession: (fromDateKey: string, sessionId: string, targetDateKey: string) => void;
  onMoveSessionBetweenDays: (
    fromDateKey: string,
    sessionId: string,
    targetDateKey: string
  ) => void;
  onApplyTimetableToWeek: (
    timetable: PeriodTimetable,
    mondayDateKey: string,
    strategy: 'merge' | 'replace'
  ) => void;
  onAdoptWeekAsTimetable?: (mondayDateKey: string) => void;
  onOpenSequencesTab: (sequenceId?: string, sequenceSessionId?: string) => void;
  onOpenPrepSheetForSession?: (dateKey: string, session: SessionItem) => void;
}

const STATUS_BADGES: Record<
  NonNullable<SessionItem['journalStatus']>,
  { label: string; cls: string }
> = {
  planned: {
    label: 'Prévu',
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  done: {
    label: 'Fait',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  partial: {
    label: 'Partiel',
    cls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  postponed: {
    label: 'Reporté',
    cls: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

function getNextSchoolDateKey(fromDateKey: string, includeWednesday: boolean): string {
  let cursor = parseDateKey(fromDateKey);
  for (let i = 0; i < 7; i += 1) {
    cursor = addDays(cursor, 1);
    const dow = cursor.getDay();
    if (dow === 0 || dow === 6) continue;
    if (dow === 3 && !includeWednesday) continue;
    return toDateKey(cursor);
  }
  return toDateKey(addDays(parseDateKey(fromDateKey), 1));
}

export function JournalDayWeekTab({
  days,
  sequences,
  activeTimetable,
  selectedDateKey,
  viewMode,
  includeWednesday,
  onChangeViewMode,
  onChangeSelectedDateKey,
  onToggleWednesday,
  onUpdateDay,
  onAddSessionForDate,
  onEditSessionForDate,
  onDeleteSessionForDate,
  onDropFilesOnSession,
  onPickFilesForSession,
  onOpenSessionInCockpit,
  onPostponeSession,
  onMoveSessionBetweenDays,
  onApplyTimetableToWeek,
  onAdoptWeekAsTimetable,
  onOpenSequencesTab,
  onOpenPrepSheetForSession,
}: JournalDayWeekTabProps) {
  const [compPickerSessionId, setCompPickerSessionId] = useState<string | null>(null);
  const [postponeSessionTarget, setPostponeSessionTarget] = useState<{
    fromDateKey: string;
    session: SessionItem;
  } | null>(null);
  const [customPostponeDate, setCustomPostponeDate] = useState<string>('');
  const [dragTargetKey, setDragTargetKey] = useState<string | null>(null);
  const [weekDragTargetDateKey, setWeekDragTargetDateKey] = useState<string | null>(null);
  const [breakdownTarget, setBreakdownTarget] = useState<{
    dateKey: string;
    session: SessionItem;
  } | null>(null);

  const dayByDateKey = useMemo(() => {
    const map = new Map<string, SchoolDay>();
    for (const d of days) {
      if (d.dateKey) map.set(d.dateKey, d);
    }
    return map;
  }, [days]);

  const sequencesById = useMemo(
    () => new Map(sequences.map((s) => [s.id, s])),
    [sequences]
  );

  const allCompetenciesById = useMemo(() => {
    const map = new Map<string, { id: string; label: string; subdomain: string }>();
    for (const c of getAllCe2Competencies()) {
      map.set(c.id, c);
    }
    return map;
  }, []);

  const selectedDay = dayByDateKey.get(selectedDateKey) ?? null;
  const sortedDaySessions = useMemo(
    () => sortSessionsByStartTime(selectedDay?.sessions ?? []),
    [selectedDay]
  );

  const selectedMonday = useMemo(
    () => getMondayOfWeek(parseDateKey(selectedDateKey)),
    [selectedDateKey]
  );
  const selectedMondayKey = toDateKey(selectedMonday);
  const weekDays = useMemo(
    () => getSchoolWeekDays(selectedMonday, includeWednesday),
    [selectedMonday, includeWednesday]
  );

  const periodInfo = useMemo(
    () => getPeriodInfoForDateKey(viewMode === 'day' ? selectedDateKey : selectedMondayKey),
    [viewMode, selectedDateKey, selectedMondayKey]
  );

  const realWeekQuotas = useMemo(
    () => analyzeRealWeekQuotas(days, selectedMondayKey, includeWednesday),
    [days, selectedMondayKey, includeWednesday]
  );

  const shiftSelectedDay = (deltaDays: number) => {
    let cursor = addDays(parseDateKey(selectedDateKey), deltaDays);
    while (cursor.getDay() === 0 || cursor.getDay() === 6) {
      cursor = addDays(cursor, deltaDays > 0 ? 1 : -1);
    }
    onChangeSelectedDateKey(toDateKey(cursor));
  };

  const shiftSelectedWeek = (deltaWeeks: number) => {
    const nextDate = addDays(parseDateKey(selectedDateKey), deltaWeeks * 7);
    onChangeSelectedDateKey(toDateKey(nextDate));
  };

  const updateSessionField = (
    dateKey: string,
    sessionId: string,
    patch: Partial<SessionItem>
  ) => {
    onUpdateDay(dateKey, (day) => ({
      ...day,
      sessions: day.sessions.map((s) => (s.id === sessionId ? { ...s, ...patch } : s)),
    }));
  };

  const toggleCompetencyOnSession = (
    dateKey: string,
    session: SessionItem,
    compId: string
  ) => {
    const existing = session.competencyIds ?? [];
    const next = existing.includes(compId)
      ? existing.filter((id) => id !== compId)
      : [...existing, compId];
    updateSessionField(dateKey, session.id, { competencyIds: next });
  };

  const handleCardFileDragOver = (e: DragEvent<HTMLElement>, cardKey: string) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (dragTargetKey !== cardKey) setDragTargetKey(cardKey);
  };

  const handleCardFileDrop = (
    e: DragEvent<HTMLElement>,
    dateKey: string,
    sessionId: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragTargetKey(null);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFilesOnSession(dateKey, sessionId, e.dataTransfer.files);
    }
  };

  const totalDayMinutes = sortedDaySessions.reduce((acc, s) => {
    const discId = inferDisciplineIdFromSession(s);
    if (getDisciplineMeta(discId).countsToward24h === false) return acc;
    return acc + computeDurationMinutes(s.startTime, s.endTime);
  }, 0);

  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 md:p-6 gap-4 overflow-y-auto">
      {/* Barre de navigation Cahier Journal */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/90 p-3.5 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80">
            <button
              type="button"
              onClick={() => onChangeViewMode('day')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === 'day'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Vue Jour</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === 'week'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Vue Semaine</span>
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
            <button
              type="button"
              onClick={() => (viewMode === 'day' ? shiftSelectedDay(-1) : shiftSelectedWeek(-1))}
              className="p-1.5 rounded-lg hover:bg-white text-slate-700 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs sm:text-sm font-extrabold text-slate-900 capitalize whitespace-nowrap">
              {viewMode === 'day'
                ? formatDayLabelFromDateKey(selectedDateKey)
                : formatWeekRangeLabel(selectedMonday, includeWednesday)}
            </span>
            <button
              type="button"
              onClick={() => (viewMode === 'day' ? shiftSelectedDay(1) : shiftSelectedWeek(1))}
              className="p-1.5 rounded-lg hover:bg-white text-slate-700 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onChangeSelectedDateKey(getTodayDateKey())}
            className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold cursor-pointer"
          >
            Aujourd&apos;hui
          </button>

          <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black">
            {periodInfo.periodId} · Semaine {periodInfo.weekInPeriod}
          </span>

          {viewMode === 'week' && (
            <button
              type="button"
              onClick={onToggleWednesday}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                includeWednesday
                  ? 'bg-sky-50 border-sky-200 text-sky-900'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {includeWednesday ? '5 j (avec Mer.)' : '4 j (sans Mer.)'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onApplyTimetableToWeek(activeTimetable, selectedMondayKey, 'merge')}
            title={`Compléter la semaine avec la trame EDT ${activeTimetable.periodId}`}
            className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5 text-sky-600" />
            <span>Remplir depuis trame ({activeTimetable.periodId})</span>
          </button>

          {viewMode === 'week' && onAdoptWeekAsTimetable && (
            <button
              type="button"
              onClick={() => onAdoptWeekAsTimetable(selectedMondayKey)}
              title="Enregistrer cette semaine réelle comme nouvelle trame type de la période"
              className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Adopter comme trame type</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onAddSessionForDate(selectedDateKey)}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Séance</span>
          </button>
        </div>
      </div>

      {/* VUE JOUR */}
      {viewMode === 'day' ? (
        <div className="max-w-5xl w-full mx-auto space-y-4">
          {/* En-tête de journée */}
          <div className="bg-white rounded-3xl border border-slate-200/90 p-5 shadow-2xs flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600">
                Cahier Journal du jour
              </div>
              <h2 className="text-xl font-black text-slate-900 capitalize">
                {formatDayLabelFromDateKey(selectedDateKey)}
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                {sortedDaySessions.length} séance{sortedDaySessions.length > 1 ? 's' : ''} ·{' '}
                {formatMinutesLabel(totalDayMinutes)} d&apos;enseignement comptabilisées
              </p>
            </div>

            {sortedDaySessions.length === 0 && (
              <button
                type="button"
                onClick={() =>
                  onApplyTimetableToWeek(activeTimetable, selectedMondayKey, 'merge')
                }
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer"
              >
                <Clock className="w-4 h-4" />
                <span>Générer la semaine depuis la trame {activeTimetable.periodId}</span>
              </button>
            )}
          </div>

          {sortedDaySessions.length === 0 ? (
            <div className="rounded-3xl bg-white border-2 border-dashed border-slate-300 p-10 text-center space-y-3">
              <BookOpen className="w-10 h-10 text-indigo-300 mx-auto" />
              <div className="text-base font-extrabold text-slate-800">
                Aucune séance sur cette journée
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Ajoutez une séance libre ou remplissez automatiquement la semaine avec votre trame
                d&apos;emploi du temps {activeTimetable.periodId}.
              </p>
              <div className="pt-2 flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onAddSessionForDate(selectedDateKey)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  + Créer une séance
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {sortedDaySessions.map((session) => {
                const theme = SESSION_COLORS[session.color];
                const discId = inferDisciplineIdFromSession(session);
                const discMeta = getDisciplineMeta(discId);
                const dur = computeDurationMinutes(session.startTime, session.endTime);
                const status = session.journalStatus ?? 'planned';
                const linkedSeq = session.sequenceId
                  ? sequencesById.get(session.sequenceId)
                  : undefined;
                const compIds = session.competencyIds ?? [];
                const availableComps = getCe2CompetenciesForDiscipline(discId);
                const isCompPickerOpen = compPickerSessionId === session.id;
                const cardKey = `${selectedDateKey}::${session.id}`;
                const isDragFileOver = dragTargetKey === cardKey;

                const pdfCount = session.supports.filter((s) => s.kind === 'pdf').length;
                const imgCount = session.supports.filter((s) => s.kind === 'image').length;
                const nbCount = session.supports.filter((s) => s.kind === 'notebook').length;

                return (
                  <article
                    key={session.id}
                    onDragOver={(e) => handleCardFileDragOver(e, cardKey)}
                    onDragLeave={() => setDragTargetKey((p) => (p === cardKey ? null : p))}
                    onDrop={(e) => handleCardFileDrop(e, selectedDateKey, session.id)}
                    className={`rounded-3xl bg-white border p-5 shadow-2xs space-y-3.5 transition-all ${
                      isDragFileOver
                        ? 'border-indigo-500 ring-4 ring-indigo-500/15 bg-indigo-50/20'
                        : 'border-slate-200/90'
                    }`}
                  >
                    {/* Ligne 1 : Horaire, titre, discipline, statut */}
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${theme.iconBg} ${theme.iconText}`}
                        >
                          <SessionIconGlyph icon={session.icon} className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-extrabold text-slate-600 tabular-nums">
                              {session.startTime} – {session.endTime} · {formatMinutesLabel(dur)}
                            </span>

                            <select
                              value={discId}
                              onChange={(e) =>
                                updateSessionField(selectedDateKey, session.id, {
                                  disciplineId: e.target.value,
                                })
                              }
                              style={{ backgroundColor: discMeta.colorHex }}
                              className="px-2 py-0.5 rounded-md text-white text-[11px] font-extrabold cursor-pointer focus:outline-none"
                            >
                              {JOURNAL_DISCIPLINES.map((d) => (
                                <option
                                  key={d.id}
                                  value={d.id}
                                  className="bg-white text-slate-900"
                                >
                                  {d.shortLabel}
                                </option>
                              ))}
                            </select>

                            {linkedSeq && (
                              <button
                                type="button"
                                onClick={() => onOpenSequencesTab(linkedSeq.id)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-50 border border-violet-200 text-violet-800 text-[11px] font-extrabold hover:bg-violet-100 cursor-pointer"
                              >
                                <Layers className="w-3 h-3" />
                                <span className="truncate max-w-52">{linkedSeq.title}</span>
                              </button>
                            )}

                            {session.postponedToDateKey && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-bold">
                                Reportée au {formatDayLabelFromDateKey(session.postponedToDateKey)}
                              </span>
                            )}
                          </div>

                          <h3 className="text-base font-black text-slate-900">
                            {session.title}
                          </h3>
                        </div>
                      </div>

                      {/* Statuts 1 clic */}
                      <div className="no-print flex items-center gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200/80 shrink-0">
                        {(['planned', 'done', 'partial', 'postponed'] as const).map((st) => {
                          const meta = STATUS_BADGES[st];
                          const active = status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                updateSessionField(selectedDateKey, session.id, {
                                  journalStatus: st,
                                })
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-all ${
                                active
                                  ? st === 'done'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : st === 'partial'
                                      ? 'bg-amber-500 text-white shadow-xs'
                                      : st === 'postponed'
                                        ? 'bg-rose-600 text-white shadow-xs'
                                        : 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {meta.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Ligne 2 : Compétences CE2 visées */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {compIds.map((cid) => {
                        const comp = allCompetenciesById.get(cid);
                        if (!comp) return null;
                        return (
                          <span
                            key={cid}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200/80 text-indigo-900 text-[11px] font-bold"
                          >
                            <span>{comp.label}</span>
                            <button
                              type="button"
                              onClick={() =>
                                toggleCompetencyOnSession(selectedDateKey, session, cid)
                              }
                              className="no-print text-indigo-500 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() =>
                          setCompPickerSessionId(isCompPickerOpen ? null : session.id)
                        }
                        className="no-print px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 border border-slate-200 text-slate-700 hover:text-indigo-800 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Compétence CE2</span>
                      </button>
                    </div>

                    {isCompPickerOpen && (
                      <div className="no-print rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs font-extrabold text-indigo-950">
                          <span>
                            Référentiel CE2 ({discMeta.label}) — cliquez pour associer
                          </span>
                          <button
                            type="button"
                            onClick={() => setCompPickerSessionId(null)}
                            className="p-1 rounded-lg hover:bg-white text-slate-500 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                          {availableComps.map((c) => {
                            const selected = compIds.includes(c.id);
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() =>
                                  toggleCompetencyOnSession(selectedDateKey, session, c.id)
                                }
                                className={`text-left px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors ${
                                  selected
                                    ? 'bg-indigo-600 border-indigo-600 text-white'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
                                }`}
                              >
                                {c.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Ligne 3 : Objectif / Contenu & Bilan séance */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                          Objectif &amp; déroulement prévu
                        </label>
                        <textarea
                          rows={2}
                          value={session.objective ?? ''}
                          onChange={(e) =>
                            updateSessionField(selectedDateKey, session.id, {
                              objective: e.target.value,
                            })
                          }
                          placeholder="Ex. Manipulation en îlots puis exercices 1 à 3 p. 42…"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400 resize-y"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                          Bilan / À retenir pour la suite
                        </label>
                        <textarea
                          rows={2}
                          value={session.journalLog ?? ''}
                          onChange={(e) =>
                            updateSessionField(selectedDateKey, session.id, {
                              journalLog: e.target.value,
                            })
                          }
                          placeholder="Ex. Bien compris, ex. 3 non fini → à reprendre demain…"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-amber-50/40 focus:bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-amber-400 resize-y"
                        />
                      </div>
                    </div>

                    {/* Sous-blocs minutés de la séance */}
                    {session.steps && session.steps.length > 0 && (
                      <div className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-3 space-y-1.5">
                        <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                          Découpage minuté ({session.steps.length} temps)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {session.steps.map((st, idx) => (
                            <span
                              key={st.id}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
                            >
                              <span className="text-indigo-600 font-black">{idx + 1}.</span>
                              <span>{st.title}</span>
                              <span className="px-1.5 py-0.2 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-extrabold tabular-nums">
                                {st.durationMin} min
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Ligne 4 : Supports & Actions */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {pdfCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200/70 text-[11px] font-bold">
                            <FileText className="w-3 h-3" />
                            {pdfCount} PDF
                          </span>
                        )}
                        {imgCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200/70 text-[11px] font-bold">
                            <ImageIcon className="w-3 h-3" />
                            {imgCount} Image{imgCount > 1 ? 's' : ''}
                          </span>
                        )}
                        {nbCount > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200/70 text-[11px] font-bold">
                            <NotebookPen className="w-3 h-3" />
                            {nbCount} Cahier
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => onPickFilesForSession(selectedDateKey, session.id)}
                          className="no-print px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <span>+ PDF / Image (ou glisser ici)</span>
                        </button>
                      </div>

                      <div className="no-print flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            linkedSeq
                              ? onOpenSequencesTab(linkedSeq.id, session.sequenceSessionId)
                              : onOpenPrepSheetForSession?.(selectedDateKey, session)
                          }
                          title={
                            linkedSeq
                              ? `Ouvrir la fiche de prép (${linkedSeq.title})`
                              : 'Générer et ouvrir automatiquement la fiche de prép CE2'
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <FileCheck2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Fiche prép</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setBreakdownTarget({ dateKey: selectedDateKey, session })
                          }
                          title="Découper cette séance en sous-blocs de 10, 15, 20 min…"
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 border border-slate-200 text-slate-800 hover:text-indigo-800 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <ListTree className="w-3.5 h-3.5" />
                          <span>Découper ({session.steps?.length ?? 0})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setPostponeSessionTarget({ fromDateKey: selectedDateKey, session });
                            setCustomPostponeDate(
                              getNextSchoolDateKey(selectedDateKey, includeWednesday)
                            );
                          }}
                          title="Reporter cette séance (et ses supports) à un autre jour"
                          className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <Forward className="w-3.5 h-3.5" />
                          <span>Reporter</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenSessionInCockpit(selectedDateKey, session.id)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                        >
                          <Presentation className="w-3.5 h-3.5" />
                          <span>Ouvrir au VPI</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onEditSessionForDate(selectedDateKey, session)}
                          title="Modifier l'horaire ou le titre"
                          className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-indigo-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSessionForDate(selectedDateKey, session.id)}
                          title="Supprimer cette séance"
                          className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Journal de bord / Bilan global de fin de journée */}
          <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-2xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-black text-slate-900">
                  Journal de bord — Bilan de fin de journée
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                Enregistrement automatique
              </span>
            </div>
            <textarea
              rows={3}
              value={selectedDay?.dailySummary ?? ''}
              onChange={(e) => {
                const text = e.target.value;
                onUpdateDay(selectedDateKey, (day) => ({
                  ...day,
                  dailySummary: text,
                }));
              }}
              placeholder="Notez ici le bilan global du jour : ce qui a bien fonctionné, les notions à retravailler, les infos de vie de classe ou matériel à préparer pour demain…"
              className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm font-medium text-slate-800 focus:outline-none focus:border-indigo-400"
            />
          </section>
        </div>
      ) : (
        /* VUE SEMAINE : EDT réel 24h en direct + glisser-déposer inter-jours */
        <div className="space-y-3.5">
          {/* Jauge en direct des quotas horaires 24h CE2 sur la semaine réelle */}
          <div className="no-print bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black text-slate-900">
                  Équilibre horaire réel de la semaine ({periodInfo.periodId} · Semaine{' '}
                  {periodInfo.weekInPeriod})
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                    Math.abs(realWeekQuotas.totalWeeklyMinutes - 1440) <= 60
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  {formatMinutesLabel(realWeekQuotas.totalWeeklyMinutes)} / 24 h CE2
                </span>
              </div>
              <span className="text-[11px] font-semibold text-slate-500">
                Se met à jour automatiquement à chaque ajout / modification
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {realWeekQuotas.byDiscipline.map((q) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold">
                    <span className="truncate" style={{ color: q.colorHex }}>
                      {getDisciplineMeta(q.id).shortLabel}
                    </span>
                    <span className="tabular-nums text-slate-700">
                      {formatMinutesLabel(q.actualMinutes)}/{formatMinutesLabel(q.targetMinutes)}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      style={{
                        width: `${Math.min(100, q.percent)}%`,
                        backgroundColor: q.colorHex,
                      }}
                      className="h-full rounded-full transition-all"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div
            className={`grid grid-cols-1 gap-3.5 ${
              includeWednesday ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
            }`}
          >
          {weekDays.map((wd) => {
            const foundDay = dayByDateKey.get(wd.dateKey);
            const daySessions = sortSessionsByStartTime(foundDay?.sessions ?? []);
            const isToday = wd.dateKey === getTodayDateKey();
            const isDropTarget = weekDragTargetDateKey === wd.dateKey;

            return (
              <section
                key={wd.dateKey}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('text/journal-move')) {
                    e.preventDefault();
                    setWeekDragTargetDateKey(wd.dateKey);
                  }
                }}
                onDragLeave={() =>
                  setWeekDragTargetDateKey((p) => (p === wd.dateKey ? null : p))
                }
                onDrop={(e) => {
                  e.preventDefault();
                  setWeekDragTargetDateKey(null);
                  const raw = e.dataTransfer.getData('text/journal-move');
                  if (!raw) return;
                  const [fromDateKey, sessionId] = raw.split('::');
                  if (fromDateKey && sessionId && fromDateKey !== wd.dateKey) {
                    onMoveSessionBetweenDays(fromDateKey, sessionId, wd.dateKey);
                  }
                }}
                className={`rounded-3xl bg-white border p-3.5 flex flex-col gap-2.5 shadow-2xs transition-all ${
                  isDropTarget
                    ? 'border-indigo-500 ring-4 ring-indigo-500/15 bg-indigo-50/20'
                    : isToday
                      ? 'border-indigo-400 ring-2 ring-indigo-100'
                      : 'border-slate-200/90'
                }`}
              >
                <header className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      onChangeSelectedDateKey(wd.dateKey);
                      onChangeViewMode('day');
                    }}
                    className="text-left group cursor-pointer"
                  >
                    <div className="text-sm font-black text-slate-900 group-hover:text-indigo-700 capitalize flex items-center gap-1.5">
                      <span>{wd.fullDayName}</span>
                      <span className="text-slate-500">{wd.dayNumber}</span>
                    </div>
                    <div className="text-[11px] font-bold text-slate-400">
                      {daySessions.length} séance{daySessions.length > 1 ? 's' : ''} · Voir le jour →
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onAddSessionForDate(wd.dateKey)}
                    className="no-print p-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </header>

                {daySessions.length === 0 ? (
                  <div className="flex-1 min-h-32 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 flex items-center justify-center p-4 text-center text-xs text-slate-400 font-semibold">
                    Glissez une séance ici ou ajoutez-en une
                  </div>
                ) : (
                  <div className="space-y-2">
                    {daySessions.map((sess) => {
                      const theme = SESSION_COLORS[sess.color];
                      const discId = inferDisciplineIdFromSession(sess);
                      const discMeta = getDisciplineMeta(discId);
                      const status = sess.journalStatus ?? 'planned';
                      const statusMeta = STATUS_BADGES[status];

                      return (
                        <div
                          key={sess.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(
                              'text/journal-move',
                              `${wd.dateKey}::${sess.id}`
                            );
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          className="rounded-2xl border border-slate-200/90 hover:border-indigo-300 bg-slate-50/60 hover:bg-white p-2.5 space-y-1.5 cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10px] font-extrabold text-slate-500 tabular-nums">
                              {sess.startTime} – {sess.endTime}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-extrabold ${statusMeta.cls}`}
                            >
                              {statusMeta.label}
                            </span>
                          </div>

                          <div className="flex items-start gap-2">
                            <span
                              className={`w-6 h-6 rounded-lg shrink-0 flex items-center justify-center ${theme.iconBg} ${theme.iconText}`}
                            >
                              <SessionIconGlyph icon={sess.icon} className="w-3.5 h-3.5" />
                            </span>
                            <div className="text-xs font-extrabold text-slate-900 leading-snug line-clamp-2">
                              {sess.title}
                            </div>
                          </div>

                          {sess.objective && (
                            <p className="text-[11px] font-medium text-slate-500 line-clamp-2">
                              {sess.objective}
                            </p>
                          )}

                          <div className="flex items-center justify-between gap-1 pt-1">
                            <span
                              style={{ backgroundColor: discMeta.colorHex }}
                              className="px-1.5 py-0.5 rounded text-white text-[10px] font-extrabold"
                            >
                              {discMeta.shortLabel}
                            </span>

                            <div className="no-print flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  sess.sequenceId
                                    ? onOpenSequencesTab(sess.sequenceId, sess.sequenceSessionId)
                                    : onOpenPrepSheetForSession?.(wd.dateKey, sess)
                                }
                                title="Ouvrir la fiche de prép liée"
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold cursor-pointer ${
                                  sess.sequenceId
                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                    : 'bg-slate-100 hover:bg-emerald-50 text-slate-600'
                                }`}
                              >
                                Prép
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onChangeSelectedDateKey(wd.dateKey);
                                  onChangeViewMode('day');
                                }}
                                className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                              >
                                Jour
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenSessionInCockpit(wd.dateKey, sess.id)}
                                title="Ouvrir au VPI"
                                className="px-2 py-0.5 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-extrabold flex items-center gap-0.5 cursor-pointer"
                              >
                                <ArrowRight className="w-3 h-3" />
                                <span>VPI</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
          </div>
        </div>
      )}

      {/* Modale de report de séance */}
      {postponeSessionTarget && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">Reporter la séance</h2>
              <button
                type="button"
                onClick={() => setPostponeSessionTarget(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-xs font-bold text-slate-500">
                  {postponeSessionTarget.session.startTime} –{' '}
                  {postponeSessionTarget.session.endTime}
                </div>
                <div className="text-sm font-extrabold text-slate-900">
                  {postponeSessionTarget.session.title}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  La séance et tous ses supports (PDF, cahier…) seront copiés sur la date cible
                  sans modifier votre trame d&apos;emploi du temps.
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextKey = getNextSchoolDateKey(
                      postponeSessionTarget.fromDateKey,
                      includeWednesday
                    );
                    onPostponeSession(
                      postponeSessionTarget.fromDateKey,
                      postponeSessionTarget.session.id,
                      nextKey
                    );
                    setPostponeSessionTarget(null);
                  }}
                  className="w-full px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-extrabold text-left flex items-center justify-between cursor-pointer"
                >
                  <span>Jour de classe suivant</span>
                  <span className="capitalize">
                    {formatDayLabelFromDateKey(
                      getNextSchoolDateKey(postponeSessionTarget.fromDateKey, includeWednesday)
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const nextWeekKey = toDateKey(
                      addDays(parseDateKey(postponeSessionTarget.fromDateKey), 7)
                    );
                    onPostponeSession(
                      postponeSessionTarget.fromDateKey,
                      postponeSessionTarget.session.id,
                      nextWeekKey
                    );
                    setPostponeSessionTarget(null);
                  }}
                  className="w-full px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-900 text-xs font-extrabold text-left flex items-center justify-between cursor-pointer"
                >
                  <span>Même jour la semaine prochaine</span>
                  <span className="capitalize">
                    {formatDayLabelFromDateKey(
                      toDateKey(addDays(parseDateKey(postponeSessionTarget.fromDateKey), 7))
                    )}
                  </span>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Ou choisir une autre date :
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={customPostponeDate}
                    onChange={(e) => setCustomPostponeDate(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                  <button
                    type="button"
                    disabled={!customPostponeDate}
                    onClick={() => {
                      if (!customPostponeDate) return;
                      onPostponeSession(
                        postponeSessionTarget.fromDateKey,
                        postponeSessionTarget.session.id,
                        customPostponeDate
                      );
                      setPostponeSessionTarget(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Reporter
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {breakdownTarget && (
        <SessionBreakdownModal
          session={breakdownTarget.session}
          dayLabel={formatDayLabelFromDateKey(breakdownTarget.dateKey)}
          onClose={() => setBreakdownTarget(null)}
          onSave={(patch) => {
            updateSessionField(breakdownTarget.dateKey, breakdownTarget.session.id, patch);
            setBreakdownTarget(null);
          }}
        />
      )}
    </div>
  );
}
