import { useMemo, useState, type DragEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Copy,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { SCHOOL_PERIODS } from '../../data/ce2Curriculum';
import { createId, SESSION_COLORS } from '../../data/defaultWorkspace';
import {
  analyzeTimetableQuotas,
  buildTimeOptions,
  computeDurationMinutes,
  createDefaultCe2Timetable,
  formatMinutesLabel,
  getDisciplineMeta,
  JOURNAL_DISCIPLINES,
  minutesToTime,
  sortSessionsByStartTime,
  timeToMinutes,
  WEEKDAY_LABELS,
} from '../../data/journalData';
import type {
  PeriodTimetable,
  SchoolPeriodId,
  SchoolWeekdayIndex,
  TimetableSlot,
  TimetableStepMinutes,
} from '../../types/workspace';
import {
  addDays,
  formatWeekRangeLabel,
  getMondayOfWeek,
  parseDateKey,
  toDateKey,
} from '../../utils/calendar';
import { SessionIconGlyph } from '../SessionIconBadge';

interface TimetableBuilderTabProps {
  activePeriodId: SchoolPeriodId;
  timetable: PeriodTimetable;
  allTimetables: Partial<Record<SchoolPeriodId, PeriodTimetable>>;
  defaultWeekMondayKey: string;
  onChangePeriodId: (periodId: SchoolPeriodId) => void;
  onUpdateTimetable: (next: PeriodTimetable) => void;
  onApplyToWeek: (
    timetable: PeriodTimetable,
    mondayDateKey: string,
    strategy: 'merge' | 'replace'
  ) => void;
  onToast: (kind: 'info' | 'error', text: string) => void;
}

const STEP_OPTIONS: TimetableStepMinutes[] = [10, 15, 30, 60];

export function TimetableBuilderTab({
  activePeriodId,
  timetable,
  allTimetables,
  defaultWeekMondayKey,
  onChangePeriodId,
  onUpdateTimetable,
  onApplyToWeek,
  onToast,
}: TimetableBuilderTabProps) {
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [modalDefaultDay, setModalDefaultDay] = useState<SchoolWeekdayIndex>(0);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [targetWeekMondayKey, setTargetWeekMondayKey] = useState<string>(defaultWeekMondayKey);
  const [applyStrategy, setApplyStrategy] = useState<'merge' | 'replace'>('merge');
  const [dragOverDay, setDragOverDay] = useState<SchoolWeekdayIndex | null>(null);

  const activeDayIndices: SchoolWeekdayIndex[] = useMemo(
    () => (timetable.includeWednesday ? [0, 1, 2, 3, 4] : [0, 1, 3, 4]),
    [timetable.includeWednesday]
  );

  const quotaAnalysis = useMemo(
    () => analyzeTimetableQuotas(timetable.slots, timetable.includeWednesday),
    [timetable.slots, timetable.includeWednesday]
  );

  const slotsByDay = useMemo(() => {
    const map = new Map<SchoolWeekdayIndex, TimetableSlot[]>();
    for (const idx of [0, 1, 2, 3, 4] as SchoolWeekdayIndex[]) {
      map.set(idx, []);
    }
    for (const slot of timetable.slots) {
      map.get(slot.dayIndex)?.push(slot);
    }
    for (const [idx, list] of map.entries()) {
      map.set(idx, sortSessionsByStartTime(list));
    }
    return map;
  }, [timetable.slots]);

  const updateSlots = (nextSlots: TimetableSlot[]) => {
    onUpdateTimetable({
      ...timetable,
      slots: nextSlots,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleOpenAddSlot = (dayIndex: SchoolWeekdayIndex) => {
    setEditingSlot(null);
    setModalDefaultDay(dayIndex);
    setSlotModalOpen(true);
  };

  const handleOpenEditSlot = (slot: TimetableSlot) => {
    setEditingSlot(slot);
    setModalDefaultDay(slot.dayIndex);
    setSlotModalOpen(true);
  };

  const handleSaveSlot = (slot: TimetableSlot) => {
    const exists = timetable.slots.some((s) => s.id === slot.id);
    const nextSlots = exists
      ? timetable.slots.map((s) => (s.id === slot.id ? slot : s))
      : [...timetable.slots, slot];
    updateSlots(nextSlots);
    setSlotModalOpen(false);
    setEditingSlot(null);
  };

  const handleDuplicateSlot = (slot: TimetableSlot) => {
    const dur = Math.max(timetable.stepMinutes, computeDurationMinutes(slot.startTime, slot.endTime));
    const daySlots = slotsByDay.get(slot.dayIndex) ?? [];
    const lastEnd = daySlots.reduce(
      (max, s) => Math.max(max, timeToMinutes(s.endTime)),
      timeToMinutes(slot.endTime)
    );
    const nextStart = Math.min(lastEnd, 16 * 60 + 30);
    const copy: TimetableSlot = {
      ...slot,
      id: createId('tslot'),
      startTime: minutesToTime(nextStart),
      endTime: minutesToTime(Math.min(18 * 60, nextStart + dur)),
    };
    updateSlots([...timetable.slots, copy]);
  };

  const handleDeleteSlot = (slotId: string) => {
    updateSlots(timetable.slots.filter((s) => s.id !== slotId));
  };

  const handleAdjustSlotDuration = (slot: TimetableSlot, deltaSteps: -1 | 1) => {
    const currentDur = computeDurationMinutes(slot.startTime, slot.endTime);
    const step = timetable.stepMinutes;
    const nextDur = Math.max(step, currentDur + deltaSteps * step);
    const nextEndMin = Math.min(18 * 60, timeToMinutes(slot.startTime) + nextDur);
    updateSlots(
      timetable.slots.map((s) =>
        s.id === slot.id ? { ...s, endTime: minutesToTime(nextEndMin) } : s
      )
    );
  };

  const handleDragStartSlot = (e: DragEvent, slotId: string) => {
    e.dataTransfer.setData('text/timetable-slot-id', slotId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDropOnDay = (e: DragEvent, targetDayIndex: SchoolWeekdayIndex) => {
    e.preventDefault();
    setDragOverDay(null);
    const slotId = e.dataTransfer.getData('text/timetable-slot-id');
    if (!slotId) return;
    const slot = timetable.slots.find((s) => s.id === slotId);
    if (!slot || slot.dayIndex === targetDayIndex) return;
    updateSlots(
      timetable.slots.map((s) => (s.id === slotId ? { ...s, dayIndex: targetDayIndex } : s))
    );
  };

  const handleCopyFromPeriod = (sourcePeriodId: SchoolPeriodId) => {
    const source = allTimetables[sourcePeriodId];
    if (!source) {
      onToast('error', `Aucune trame enregistrée pour ${sourcePeriodId}.`);
      return;
    }
    onUpdateTimetable({
      ...source,
      periodId: activePeriodId,
      slots: source.slots.map((s) => ({ ...s, id: createId('tslot') })),
      updatedAt: new Date().toISOString(),
    });
    onToast('info', `Trame copiée depuis ${sourcePeriodId} vers ${activePeriodId}.`);
  };

  const handleLoadCe2Template = () => {
    const tpl = createDefaultCe2Timetable(activePeriodId);
    onUpdateTimetable({
      ...tpl,
      stepMinutes: timetable.stepMinutes,
      includeWednesday: timetable.includeWednesday,
    });
    onToast('info', `Modèle officiel CE2 (24 h) chargé pour ${activePeriodId}.`);
  };

  const weekPct = Math.min(
    100,
    Math.round((quotaAnalysis.totalWeeklyMinutes / quotaAnalysis.targetWeeklyMinutes) * 100)
  );
  const allWarnings = quotaAnalysis.dayChecks.flatMap((d) =>
    d.warnings.map((w) => `${d.dayLabel} : ${w}`)
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 md:p-6 gap-4 overflow-y-auto">
      {/* Barre de contrôle : Période, Pas (10/15/30/60 min), 4j/5j, Appliquer */}
      <div className="no-print bg-white rounded-2xl border border-slate-200/90 p-3.5 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Périodes P1-P5 */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80">
            {SCHOOL_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onChangePeriodId(p.id)}
                title={p.label}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                  activePeriodId === p.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.shortLabel}
              </button>
            ))}
          </div>

          {/* Pas temporel 10 / 15 / 30 / 60 min */}
          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 border border-slate-200/80">
            <span className="px-2 text-[11px] font-extrabold text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              <span>Pas :</span>
            </span>
            {STEP_OPTIONS.map((step) => (
              <button
                key={step}
                type="button"
                onClick={() =>
                  onUpdateTimetable({
                    ...timetable,
                    stepMinutes: step,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-all tabular-nums ${
                  timetable.stepMinutes === step
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {step} min
              </button>
            ))}
          </div>

          {/* Toggle 4 jours / 5 jours */}
          <button
            type="button"
            onClick={() =>
              onUpdateTimetable({
                ...timetable,
                includeWednesday: !timetable.includeWednesday,
                updatedAt: new Date().toISOString(),
              })
            }
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
              timetable.includeWednesday
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {timetable.includeWednesday ? '5 jours (avec Mer.)' : '4 jours (Lun-Mar-Jeu-Ven)'}
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) {
                handleCopyFromPeriod(e.target.value as SchoolPeriodId);
              }
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
          >
            <option value="">Copier depuis…</option>
            {SCHOOL_PERIODS.filter((p) => p.id !== activePeriodId && allTimetables[p.id]).map(
              (p) => (
                <option key={p.id} value={p.id}>
                  Trame {p.shortLabel}
                </option>
              )
            )}
          </select>

          <button
            type="button"
            onClick={handleLoadCe2Template}
            title="Charger une trame CE2 équilibrée (24h par semaine)"
            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>Modèle 24h CE2</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddSlot(0)}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Créneau</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTargetWeekMondayKey(defaultWeekMondayKey);
              setApplyModalOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            <span>Appliquer à une semaine…</span>
          </button>
        </div>
      </div>

      {/* Panneau de contrôle horaire officiel CE2 (24 h / semaine) */}
      <section className="bg-white rounded-3xl border border-slate-200/90 p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="text-sm font-black text-slate-900">
              Volume hebdomadaire {activePeriodId} :{' '}
              <span className="text-indigo-700 tabular-nums">
                {formatMinutesLabel(quotaAnalysis.totalWeeklyMinutes)}
              </span>{' '}
              <span className="text-slate-400 font-bold">/ 24 h (repère CE2)</span>
            </div>
            {Math.abs(quotaAnalysis.totalWeeklyMinutes - 1440) <= 30 ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Équilibré
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                Écart :{' '}
                {quotaAnalysis.totalWeeklyMinutes > 1440 ? '+' : '-'}
                {formatMinutesLabel(Math.abs(quotaAnalysis.totalWeeklyMinutes - 1440))}
              </span>
            )}
          </div>

          <div className="w-48 h-2.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              style={{ width: `${weekPct}%` }}
              className="h-full bg-indigo-600 rounded-full transition-all"
            />
          </div>
        </div>

        {/* 7 disciplines officielles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {quotaAnalysis.byDiscipline.map((item) => {
            const onTarget = Math.abs(item.deltaMinutes) <= 15;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    style={{ color: item.colorHex }}
                    className="text-[11px] font-black truncate"
                    title={item.discipline}
                  >
                    {getDisciplineMeta(item.id).shortLabel}
                  </span>
                  <span
                    className={`text-[10px] font-extrabold tabular-nums ${
                      onTarget ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {formatMinutesLabel(item.actualMinutes)} / {formatMinutesLabel(item.targetMinutes)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    style={{
                      width: `${Math.min(100, item.percent)}%`,
                      backgroundColor: item.colorHex,
                    }}
                    className="h-full rounded-full transition-all"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Garde-fous souples (jamais bloquants) */}
        {allWarnings.length > 0 && (
          <div className="flex items-start gap-2 rounded-2xl bg-amber-50/80 border border-amber-200/80 px-3 py-2 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              <span className="font-extrabold">Repères souples Éducation nationale :</span>
              {allWarnings.map((w, i) => (
                <span key={i} className="font-semibold">
                  • {w}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Grille hebdomadaire par jour (drag & drop entre jours) */}
      <div
        className={`grid grid-cols-1 gap-3.5 ${
          timetable.includeWednesday ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
        }`}
      >
        {activeDayIndices.map((dayIndex) => {
          const daySlots = slotsByDay.get(dayIndex) ?? [];
          const dayCheck = quotaAnalysis.dayChecks.find((d) => d.dayIndex === dayIndex);
          const isDragOver = dragOverDay === dayIndex;

          return (
            <section
              key={dayIndex}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes('text/timetable-slot-id')) {
                  e.preventDefault();
                  setDragOverDay(dayIndex);
                }
              }}
              onDragLeave={() => setDragOverDay((prev) => (prev === dayIndex ? null : prev))}
              onDrop={(e) => handleDropOnDay(e, dayIndex)}
              className={`rounded-3xl bg-white border p-3.5 flex flex-col gap-2.5 shadow-2xs transition-all ${
                isDragOver
                  ? 'border-indigo-500 ring-4 ring-indigo-500/15 bg-indigo-50/20'
                  : 'border-slate-200/90'
              }`}
            >
              <header className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-black text-slate-900">{WEEKDAY_LABELS[dayIndex]}</h3>
                  <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                    {formatMinutesLabel(dayCheck?.totalMinutes ?? 0)} · {daySlots.length} créneau
                    {daySlots.length > 1 ? 'x' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenAddSlot(dayIndex)}
                  title={`Ajouter un créneau le ${WEEKDAY_LABELS[dayIndex]}`}
                  className="no-print p-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </header>

              {daySlots.length === 0 ? (
                <div className="flex-1 min-h-32 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 flex flex-col items-center justify-center p-4 text-center text-xs text-slate-400 font-semibold">
                  <span>Aucun créneau</span>
                  <button
                    type="button"
                    onClick={() => handleOpenAddSlot(dayIndex)}
                    className="no-print mt-2 text-indigo-600 font-bold hover:underline cursor-pointer"
                  >
                    + Ajouter
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {daySlots.map((slot) => {
                    const theme = SESSION_COLORS[slot.color];
                    const discMeta = getDisciplineMeta(slot.disciplineId);
                    const dur = computeDurationMinutes(slot.startTime, slot.endTime);

                    return (
                      <div
                        key={slot.id}
                        draggable
                        onDragStart={(e) => handleDragStartSlot(e, slot.id)}
                        className="group rounded-2xl border border-slate-200/90 hover:border-indigo-300 bg-slate-50/50 hover:bg-white p-2.5 transition-all cursor-grab active:cursor-grabbing space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center ${theme.iconBg} ${theme.iconText}`}
                            >
                              <SessionIconGlyph icon={slot.icon} className="w-3.5 h-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-extrabold text-slate-500 tabular-nums">
                                {slot.startTime} – {slot.endTime} · {formatMinutesLabel(dur)}
                              </div>
                              <div className="text-xs font-extrabold text-slate-900 leading-snug line-clamp-2">
                                {slot.title}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <span
                            style={{ backgroundColor: discMeta.colorHex }}
                            className="px-2 py-0.5 rounded-md text-white text-[10px] font-extrabold"
                          >
                            {discMeta.shortLabel}
                          </span>

                          <div className="no-print flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() => handleAdjustSlotDuration(slot, -1)}
                              title={`-${timetable.stepMinutes} min`}
                              className="p-1 rounded-md text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustSlotDuration(slot, 1)}
                              title={`+${timetable.stepMinutes} min`}
                              className="p-1 rounded-md text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditSlot(slot)}
                              title="Modifier"
                              className="p-1 rounded-md text-slate-500 hover:bg-indigo-100 hover:text-indigo-700 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateSlot(slot)}
                              title="Dupliquer"
                              className="p-1 rounded-md text-slate-500 hover:bg-indigo-100 hover:text-indigo-700 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slot.id)}
                              title="Supprimer"
                              className="p-1 rounded-md text-slate-500 hover:bg-rose-100 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {slot.notes && (
                          <div className="text-[11px] font-medium text-slate-500 italic line-clamp-2">
                            {slot.notes}
                          </div>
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

      {/* Modale Création / Édition de créneau EDT */}
      {slotModalOpen && (
        <TimetableSlotModal
          initialSlot={editingSlot}
          defaultDayIndex={modalDefaultDay}
          stepMinutes={timetable.stepMinutes}
          includeWednesday={timetable.includeWednesday}
          existingDaySlots={slotsByDay.get(editingSlot?.dayIndex ?? modalDefaultDay) ?? []}
          onClose={() => {
            setSlotModalOpen(false);
            setEditingSlot(null);
          }}
          onSave={handleSaveSlot}
        />
      )}

      {/* Modale Appliquer cette trame à une semaine */}
      {applyModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Appliquer la trame {activePeriodId} à une semaine
              </h2>
              <button
                type="button"
                onClick={() => setApplyModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Semaine cible (date quelconque de la semaine)
                </label>
                <input
                  type="date"
                  value={targetWeekMondayKey}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const mon = getMondayOfWeek(parseDateKey(e.target.value));
                    setTargetWeekMondayKey(toDateKey(mon));
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                />
                <div className="mt-1.5 flex items-center justify-between text-xs font-semibold text-indigo-700">
                  <span>
                    {formatWeekRangeLabel(
                      parseDateKey(targetWeekMondayKey),
                      timetable.includeWednesday
                    )}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setTargetWeekMondayKey(
                          toDateKey(addDays(parseDateKey(targetWeekMondayKey), -7))
                        )
                      }
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      -1 sem.
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTargetWeekMondayKey(
                          toDateKey(addDays(parseDateKey(targetWeekMondayKey), 7))
                        )
                      }
                      className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                    >
                      +1 sem.
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase text-slate-500">
                  Mode d&apos;application
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                  <input
                    type="radio"
                    checked={applyStrategy === 'merge'}
                    onChange={() => setApplyStrategy('merge')}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      Compléter sans écraser (recommandé)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Ajoute les créneaux manquants et conserve vos séances ou PDF déjà préparés.
                    </div>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                  <input
                    type="radio"
                    checked={applyStrategy === 'replace'}
                    onChange={() => setApplyStrategy('replace')}
                    className="mt-1"
                  />
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      Réinitialiser les créneaux issus de la trame
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Remplace les séances de cette semaine par la trame {activePeriodId}.
                    </div>
                  </div>
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onApplyToWeek(timetable, targetWeekMondayKey, applyStrategy);
                    setApplyModalOpen(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold cursor-pointer"
                >
                  Appliquer au Cahier Journal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TimetableSlotModal({
  initialSlot,
  defaultDayIndex,
  stepMinutes,
  includeWednesday,
  existingDaySlots,
  onClose,
  onSave,
}: {
  initialSlot: TimetableSlot | null;
  defaultDayIndex: SchoolWeekdayIndex;
  stepMinutes: TimetableStepMinutes;
  includeWednesday: boolean;
  existingDaySlots: TimetableSlot[];
  onClose: () => void;
  onSave: (slot: TimetableSlot) => void;
}) {
  const suggestedStart = useMemo(() => {
    if (initialSlot) return initialSlot.startTime;
    if (existingDaySlots.length === 0) return '08:30';
    const maxEnd = existingDaySlots.reduce(
      (max, s) => Math.max(max, timeToMinutes(s.endTime)),
      8 * 60 + 30
    );
    return minutesToTime(Math.min(maxEnd, 16 * 60));
  }, [initialSlot, existingDaySlots]);

  const [dayIndex, setDayIndex] = useState<SchoolWeekdayIndex>(
    initialSlot?.dayIndex ?? defaultDayIndex
  );
  const [disciplineId, setDisciplineId] = useState<string>(
    initialSlot?.disciplineId ?? 'francais'
  );
  const [title, setTitle] = useState<string>(initialSlot?.title ?? '');
  const [startTime, setStartTime] = useState<string>(suggestedStart);
  const [endTime, setEndTime] = useState<string>(() => {
    if (initialSlot) return initialSlot.endTime;
    return minutesToTime(timeToMinutes(suggestedStart) + Math.max(stepMinutes, 45));
  });
  const [notes, setNotes] = useState<string>(initialSlot?.notes ?? '');

  const timeOptions = useMemo(() => {
    const base = buildTimeOptions(stepMinutes, '08:00', '17:30');
    if (!base.includes(startTime)) base.push(startTime);
    if (!base.includes(endTime)) base.push(endTime);
    return base.sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
  }, [stepMinutes, startTime, endTime]);

  const activeIndices: SchoolWeekdayIndex[] = includeWednesday ? [0, 1, 2, 3, 4] : [0, 1, 3, 4];

  const handleApplyQuickDuration = (minutes: number) => {
    const nextEnd = Math.min(18 * 60, timeToMinutes(startTime) + minutes);
    setEndTime(minutesToTime(nextEnd));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const meta = getDisciplineMeta(disciplineId);
    const startMin = timeToMinutes(startTime);
    const endMin = Math.max(startMin + stepMinutes, timeToMinutes(endTime));

    onSave({
      id: initialSlot?.id ?? createId('tslot'),
      dayIndex,
      startTime: minutesToTime(startMin),
      endTime: minutesToTime(endMin),
      disciplineId,
      title: title.trim() || meta.label,
      color: meta.sessionColor,
      icon: meta.sessionIcon,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">
            {initialSlot ? 'Modifier le créneau' : 'Ajouter un créneau EDT'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Jour</label>
              <select
                value={dayIndex}
                onChange={(e) => setDayIndex(Number(e.target.value) as SchoolWeekdayIndex)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              >
                {activeIndices.map((idx) => (
                  <option key={idx} value={idx}>
                    {WEEKDAY_LABELS[idx]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Discipline CE2
              </label>
              <select
                value={disciplineId}
                onChange={(e) => setDisciplineId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              >
                {JOURNAL_DISCIPLINES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Intitulé du créneau
            </label>
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Ex. ${getDisciplineMeta(disciplineId).label} — Atelier / Séance`}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Début (pas {stepMinutes} min)
              </label>
              <select
                value={startTime}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  const oldDur = Math.max(stepMinutes, computeDurationMinutes(startTime, endTime));
                  setStartTime(nextStart);
                  setEndTime(minutesToTime(Math.min(18 * 60, timeToMinutes(nextStart) + oldDur)));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
              >
                {timeOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Fin ({formatMinutesLabel(computeDurationMinutes(startTime, endTime))})
              </label>
              <select
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
              >
                {timeOptions
                  .filter((t) => timeToMinutes(t) > timeToMinutes(startTime))
                  .map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 mr-1">Durée rapide :</span>
            {[10, 15, 20, 30, 45, 60, 75, 90].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleApplyQuickDuration(m)}
                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 hover:text-indigo-800 text-[11px] font-extrabold text-slate-700 cursor-pointer"
              >
                {m} min
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Note rapide (optionnelle)
            </label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex. Rituels calcul mental + dictée flash sur ardoise"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold cursor-pointer"
            >
              {initialSlot ? 'Enregistrer' : 'Ajouter à la trame'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
