import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  Plus,
} from 'lucide-react';
import { SESSION_COLORS } from '../../data/defaultWorkspace';
import type { SchoolDay, TeachingSequence } from '../../types/workspace';
import {
  formatFrenchMonthYear,
  getMonthSchoolWeeks,
  getPeriodInfoForDateKey,
  getPeriodLabelForMonth,
  getPeriodWeeks,
  getSchoolWeekDays,
  getSchoolYearPeriods,
  getSchoolYearStartYear,
  getTodayDateKey,
  parseDateKey,
  toDateKey,
} from '../../utils/calendar';
import {
  computeDurationMinutes,
  formatMinutesLabel,
  getDisciplineMeta,
  inferDisciplineIdFromSession,
} from '../../data/journalData';

interface AgendaPeriodsMonthViewProps {
  mode: 'periods' | 'month';
  days: SchoolDay[];
  sequences: TeachingSequence[];
  selectedDateKey: string;
  includeWednesday: boolean;
  onSelectDateAndZoom: (dateKey: string, nextZoom: 'month' | 'week' | 'day') => void;
  onAddSessionForDate: (dateKey: string) => void;
  onToggleWednesday: () => void;
}

export function AgendaPeriodsMonthView({
  mode,
  days,
  sequences,
  selectedDateKey,
  includeWednesday,
  onSelectDateAndZoom,
  onAddSessionForDate,
  onToggleWednesday,
}: AgendaPeriodsMonthViewProps) {
  const selectedDate = useMemo(() => parseDateKey(selectedDateKey), [selectedDateKey]);
  const [schoolYearStart, setSchoolYearStart] = useState<number>(() =>
    getSchoolYearStartYear(selectedDate)
  );
  const [monthCursor, setMonthCursor] = useState<{ year: number; monthIndex: number }>(() => ({
    year: selectedDate.getFullYear(),
    monthIndex: selectedDate.getMonth(),
  }));

  const periods = useMemo(() => getSchoolYearPeriods(schoolYearStart), [schoolYearStart]);
  const todayKey = getTodayDateKey();

  const dayByDateKey = useMemo(() => {
    const map = new Map<string, SchoolDay>();
    for (const d of days) {
      if (d.dateKey) map.set(d.dateKey, d);
    }
    return map;
  }, [days]);

  const monthWeeks = useMemo(
    () => getMonthSchoolWeeks(monthCursor.year, monthCursor.monthIndex),
    [monthCursor.year, monthCursor.monthIndex]
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(monthCursor.year, monthCursor.monthIndex + delta, 1);
    setMonthCursor({ year: next.getFullYear(), monthIndex: next.getMonth() });
  };

  if (mode === 'periods') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Année scolaire {schoolYearStart}–{schoolYearStart + 1} · Périodes P1 → P5
            </h2>
            <p className="text-xs font-medium text-slate-500">
              Cliquez sur une semaine (S1, S2…) pour ouvrir son emploi du temps réel ou sur un mois
              pour le détailler.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSchoolYearStart((y) => y - 1)}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Année précédente"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 rounded-xl bg-indigo-50 text-indigo-800 text-xs font-extrabold tabular-nums">
              {schoolYearStart}–{schoolYearStart + 1}
            </span>
            <button
              type="button"
              onClick={() => setSchoolYearStart((y) => y + 1)}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              title="Année suivante"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {periods.map((period) => {
            const pIdUpper = period.id.toUpperCase();
            const pWeeks = getPeriodWeeks(period);
            const seqCount = sequences.filter((s) => s.periodId === pIdUpper).length;

            return (
              <section
                key={period.id}
                className={`rounded-3xl bg-white border-2 ${period.borderClass} p-4 shadow-2xs flex flex-col gap-3`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-lg text-xs font-black ${period.badgeClass}`}
                    >
                      {period.title}
                    </span>
                    <div className="text-xs font-semibold text-slate-500 mt-1">
                      {period.subtitle}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold flex items-center gap-1">
                    <Layers className="w-3 h-3 text-indigo-600" />
                    {seqCount} séq.
                  </span>
                </div>

                {/* Boutons Mois */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {period.months.map((m) => (
                    <button
                      key={`${m.year}-${m.monthIndex}`}
                      type="button"
                      onClick={() => {
                        setMonthCursor({ year: m.year, monthIndex: m.monthIndex });
                        onSelectDateAndZoom(
                          toDateKey(new Date(m.year, m.monthIndex, 1)),
                          'month'
                        );
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-300 text-xs font-extrabold text-slate-800 hover:text-indigo-800 flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <CalendarDays className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{m.label}</span>
                    </button>
                  ))}
                </div>

                {/* Grille des semaines S1, S2... de la période */}
                <div className="space-y-1.5 pt-1 border-t border-slate-100">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Semaines de la période ({pWeeks.length})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {pWeeks.map((pw) => {
                      const wDays = getSchoolWeekDays(pw.monday, includeWednesday);
                      let sessCount = 0;
                      let minsTotal = 0;
                      for (const wd of wDays) {
                        const d = dayByDateKey.get(wd.dateKey);
                        if (!d) continue;
                        sessCount += d.sessions.length;
                        for (const s of d.sessions) {
                          const disc = getDisciplineMeta(inferDisciplineIdFromSession(s));
                          if (disc.countsToward24h) {
                            minsTotal += computeDurationMinutes(s.startTime, s.endTime);
                          }
                        }
                      }
                      const isCurrentWeek = wDays.some((w) => w.dateKey === todayKey);

                      return (
                        <button
                          key={pw.mondayKey}
                          type="button"
                          onClick={() => onSelectDateAndZoom(pw.mondayKey, 'week')}
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            isCurrentWeek
                              ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-200'
                              : 'border-slate-200/80 bg-slate-50/60 hover:bg-white hover:border-indigo-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black text-indigo-700">
                              S{pw.weekNumber}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                              {pw.monday.toLocaleDateString('fr-FR', {
                                day: '2-digit',
                                month: '2-digit',
                              })}
                            </span>
                          </div>
                          <div className="text-[10px] font-semibold text-slate-500 mt-0.5 truncate">
                            {sessCount > 0
                              ? `${sessCount} séances · ${formatMinutesLabel(minsTotal)}`
                              : 'Semaine libre'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // Vue Mois
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 text-base font-black text-slate-900 capitalize">
            {formatFrenchMonthYear(monthCursor.year, monthCursor.monthIndex)}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 text-xs font-extrabold">
            {getPeriodLabelForMonth(monthCursor.year, monthCursor.monthIndex)}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleWednesday}
          className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
            includeWednesday
              ? 'bg-sky-50 border-sky-200 text-sky-900'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
        >
          {includeWednesday ? '5 jours (avec Mer.)' : '4 jours (sans Mer.)'}
        </button>
      </div>

      <div className="space-y-3">
        {monthWeeks.map((monday) => {
          const mondayKey = toDateKey(monday);
          const pInfo = getPeriodInfoForDateKey(mondayKey);
          const wDays = getSchoolWeekDays(monday, includeWednesday);

          return (
            <div
              key={mondayKey}
              className="rounded-3xl bg-white border border-slate-200/90 p-3.5 shadow-2xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap px-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-600 text-white text-[11px] font-black">
                    {pInfo.periodId} · S{pInfo.weekInPeriod}
                  </span>
                  <span className="text-xs font-extrabold text-slate-700">
                    Semaine du{' '}
                    {monday.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectDateAndZoom(mondayKey, 'week')}
                  className="px-3 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span>Ouvrir l&apos;EDT de la semaine →</span>
                </button>
              </div>

              <div
                className={`grid grid-cols-1 gap-2.5 ${
                  includeWednesday ? 'md:grid-cols-5' : 'md:grid-cols-4'
                }`}
              >
                {wDays.map((wd) => {
                  const found = dayByDateKey.get(wd.dateKey);
                  const sessions = found?.sessions ?? [];
                  const isToday = wd.dateKey === todayKey;

                  return (
                    <div
                      key={wd.dateKey}
                      className={`rounded-2xl border p-2.5 flex flex-col gap-2 min-h-28 ${
                        isToday
                          ? 'border-indigo-400 bg-indigo-50/40'
                          : 'border-slate-200/80 bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectDateAndZoom(wd.dateKey, 'day')}
                          className="text-xs font-black text-slate-800 hover:text-indigo-700 capitalize cursor-pointer"
                        >
                          {wd.shortLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddSessionForDate(wd.dateKey)}
                          title="Ajouter une séance ce jour"
                          className="p-1 rounded-lg hover:bg-indigo-100 text-indigo-600 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {sessions.length === 0 ? (
                        <div className="flex-1 flex items-center justify-center text-[11px] font-medium text-slate-400">
                          Aucune séance
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {sessions.slice(0, 4).map((s) => {
                            const theme = SESSION_COLORS[s.color];
                            const pdfCount = s.supports.filter((sup) => sup.kind === 'pdf').length;
                            return (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => onSelectDateAndZoom(wd.dateKey, 'day')}
                                className={`w-full text-left px-2 py-1 rounded-lg text-[11px] font-bold flex items-center justify-between gap-1 ${theme.badgeBg} ${theme.badgeText} cursor-pointer`}
                              >
                                <span className="truncate">{s.title}</span>
                                <span className="shrink-0 flex items-center gap-0.5 opacity-80">
                                  {pdfCount > 0 && <FileText className="w-3 h-3" />}
                                  {s.sequenceId && <Clock className="w-3 h-3" />}
                                </span>
                              </button>
                            );
                          })}
                          {sessions.length > 4 && (
                            <div className="text-[10px] font-bold text-slate-500 text-center">
                              +{sessions.length - 4} autre(s)
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
