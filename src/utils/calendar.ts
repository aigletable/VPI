import type { SchoolPeriodId, SessionItem } from '../types/workspace';

export interface SchoolWeekDayInfo {
  dateKey: string;
  date: Date;
  shortDayName: string;
  fullDayName: string;
  dayNumber: number;
  shortLabel: string;
  fullLabel: string;
}

export interface SchoolPeriodMonth {
  year: number;
  monthIndex: number;
  label: string;
}

export interface SchoolPeriod {
  id: string;
  title: string;
  subtitle: string;
  badgeClass: string;
  borderClass: string;
  months: SchoolPeriodMonth[];
}

const FRENCH_MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const FRENCH_SHORT_DAYS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const FRENCH_FULL_DAYS = [
  'Dimanche',
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayDateKey(): string {
  return toDateKey(new Date());
}

export function addDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
}

export function getMondayOfWeek(date: Date): Date {
  const day = date.getDay(); // 0 = Dim, 1 = Lun, ..., 6 = Sam
  const diffToMonday = day === 0 ? -6 : 1 - day;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + diffToMonday);
}

export function getSchoolWeekDays(
  monday: Date,
  includeWednesday: boolean
): SchoolWeekDayInfo[] {
  const offsets = includeWednesday ? [0, 1, 2, 3, 4] : [0, 1, 3, 4];
  return offsets.map((offset) => {
    const d = addDays(monday, offset);
    const dayIdx = d.getDay();
    const monthShort = d.toLocaleDateString('fr-FR', { month: 'short' });
    const monthLong = FRENCH_MONTH_NAMES[d.getMonth()].toLowerCase();
    return {
      dateKey: toDateKey(d),
      date: d,
      shortDayName: FRENCH_SHORT_DAYS[dayIdx],
      fullDayName: FRENCH_FULL_DAYS[dayIdx],
      dayNumber: d.getDate(),
      shortLabel: `${FRENCH_SHORT_DAYS[dayIdx]} ${d.getDate()} ${monthShort}`,
      fullLabel: `${FRENCH_FULL_DAYS[dayIdx]} ${d.getDate()} ${monthLong}`,
    };
  });
}

export function formatDayLabelFromDateKey(dateKey: string): string {
  const d = parseDateKey(dateKey);
  const fullDay = FRENCH_FULL_DAYS[d.getDay()];
  const monthShort = d.toLocaleDateString('fr-FR', { month: 'short' });
  return `${fullDay} ${d.getDate()} ${monthShort}`;
}

export function getMonthSchoolWeeks(year: number, monthIndex: number): Date[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const lastOfMonth = new Date(year, monthIndex + 1, 0);
  let currentMonday = getMondayOfWeek(firstOfMonth);
  const weeks: Date[] = [];

  while (currentMonday <= lastOfMonth) {
    const friday = addDays(currentMonday, 4);
    // Garder toute semaine Lun-Ven qui touche le mois
    if (friday >= firstOfMonth && currentMonday <= lastOfMonth) {
      weeks.push(currentMonday);
    }
    currentMonday = addDays(currentMonday, 7);
  }

  return weeks;
}

export function getSchoolYearStartYear(date: Date): number {
  return date.getMonth() >= 8 ? date.getFullYear() : date.getFullYear() - 1;
}

export function getSchoolYearPeriods(startYear: number): SchoolPeriod[] {
  return [
    {
      id: 'p1',
      title: 'Période 1',
      subtitle: 'Rentrée → Toussaint',
      badgeClass: 'bg-amber-100 text-amber-900',
      borderClass: 'border-amber-200',
      months: [
        { year: startYear, monthIndex: 8, label: FRENCH_MONTH_NAMES[8] },
        { year: startYear, monthIndex: 9, label: FRENCH_MONTH_NAMES[9] },
      ],
    },
    {
      id: 'p2',
      title: 'Période 2',
      subtitle: 'Toussaint → Noël',
      badgeClass: 'bg-indigo-100 text-indigo-900',
      borderClass: 'border-indigo-200',
      months: [
        { year: startYear, monthIndex: 10, label: FRENCH_MONTH_NAMES[10] },
        { year: startYear, monthIndex: 11, label: FRENCH_MONTH_NAMES[11] },
      ],
    },
    {
      id: 'p3',
      title: 'Période 3',
      subtitle: 'Janvier → Vacances d’hiver',
      badgeClass: 'bg-sky-100 text-sky-900',
      borderClass: 'border-sky-200',
      months: [
        { year: startYear + 1, monthIndex: 0, label: FRENCH_MONTH_NAMES[0] },
        { year: startYear + 1, monthIndex: 1, label: FRENCH_MONTH_NAMES[1] },
      ],
    },
    {
      id: 'p4',
      title: 'Période 4',
      subtitle: 'Printemps',
      badgeClass: 'bg-emerald-100 text-emerald-900',
      borderClass: 'border-emerald-200',
      months: [
        { year: startYear + 1, monthIndex: 2, label: FRENCH_MONTH_NAMES[2] },
        { year: startYear + 1, monthIndex: 3, label: FRENCH_MONTH_NAMES[3] },
      ],
    },
    {
      id: 'p5',
      title: 'Période 5',
      subtitle: 'Fin d’année scolaire',
      badgeClass: 'bg-violet-100 text-violet-900',
      borderClass: 'border-violet-200',
      months: [
        { year: startYear + 1, monthIndex: 4, label: FRENCH_MONTH_NAMES[4] },
        { year: startYear + 1, monthIndex: 5, label: FRENCH_MONTH_NAMES[5] },
        { year: startYear + 1, monthIndex: 6, label: FRENCH_MONTH_NAMES[6] },
      ],
    },
  ];
}

export function getPeriodLabelForMonth(year: number, monthIndex: number): string {
  const startYear = getSchoolYearStartYear(new Date(year, monthIndex, 1));
  const periods = getSchoolYearPeriods(startYear);
  const found = periods.find((p) =>
    p.months.some((m) => m.year === year && m.monthIndex === monthIndex)
  );
  return found ? `${found.title} (${found.subtitle})` : 'Hors période scolaire';
}

export function formatFrenchMonthYear(year: number, monthIndex: number): string {
  return `${FRENCH_MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatWeekRangeLabel(monday: Date, includeWednesday: boolean): string {
  const endOffset = 4; // Lundi → Vendredi
  const friday = addDays(monday, endOffset);
  void includeWednesday;
  const startDay = monday.getDate();
  const endDay = friday.getDate();
  const startMonth = FRENCH_MONTH_NAMES[monday.getMonth()].toLowerCase();
  const endMonth = FRENCH_MONTH_NAMES[friday.getMonth()].toLowerCase();

  if (monday.getMonth() === friday.getMonth()) {
    return `Semaine du ${startDay} au ${endDay} ${endMonth} ${friday.getFullYear()}`;
  }
  return `Semaine du ${startDay} ${startMonth} au ${endDay} ${endMonth} ${friday.getFullYear()}`;
}

export function suggestNextTimeSlot(existingSessions: SessionItem[]): {
  startTime: string;
  endTime: string;
} {
  if (existingSessions.length === 0) {
    return { startTime: '08:30', endTime: '09:15' };
  }

  let maxEndMin = 8 * 60 + 30;
  for (const s of existingSessions) {
    const parts = s.endTime.split(':').map(Number);
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      maxEndMin = Math.max(maxEndMin, parts[0] * 60 + parts[1]);
    }
  }

  const startMin = Math.min(maxEndMin, 16 * 60);
  const endMin = Math.min(startMin + 45, 17 * 60);
  const fmt = (mins: number) =>
    `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  return { startTime: fmt(startMin), endTime: fmt(endMin) };
}

export interface DatePeriodInfo {
  periodId: SchoolPeriodId;
  periodTitle: string;
  weekInPeriod: number;
  schoolYearStart: number;
}

export function getPeriodWeeks(
  period: SchoolPeriod
): { monday: Date; mondayKey: string; weekNumber: number }[] {
  const seen = new Set<string>();
  const list: { monday: Date; mondayKey: string; weekNumber: number }[] = [];
  for (const m of period.months) {
    for (const mon of getMonthSchoolWeeks(m.year, m.monthIndex)) {
      const key = toDateKey(mon);
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({ monday: mon, mondayKey: key, weekNumber: list.length + 1 });
    }
  }
  return list;
}

export function getPeriodInfoForDateKey(dateKey: string): DatePeriodInfo {
  const d = parseDateKey(dateKey);
  const schoolYearStart = getSchoolYearStartYear(d);
  const periods = getSchoolYearPeriods(schoolYearStart);
  const month = d.getMonth();
  const year = d.getFullYear();

  const foundPeriod =
    periods.find((p) => p.months.some((m) => m.year === year && m.monthIndex === month)) ??
    periods[0];

  const periodId = foundPeriod.id.toUpperCase() as SchoolPeriodId;
  const mondayKey = toDateKey(getMondayOfWeek(d));
  const weeks = getPeriodWeeks(foundPeriod);
  const idx = weeks.findIndex((w) => w.mondayKey === mondayKey);

  return {
    periodId,
    periodTitle: foundPeriod.title,
    weekInPeriod: idx >= 0 ? weeks[idx].weekNumber : 1,
    schoolYearStart,
  };
}
