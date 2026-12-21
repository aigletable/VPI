import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Crown,
  FileText,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  NotebookPen,
  Play,
  Presentation,
  School,
  Sun,
  Users,
} from 'lucide-react';
import { SESSION_COLORS } from '../data/defaultWorkspace';
import { computeStudentStrengthsAndWeaknesses } from '../data/studentsData';
import { formatBytes } from '../services/storageClient';
import type {
  ClassHouse,
  PlannerZoom,
  SchoolDay,
  StorageInfo,
  StudentProfile,
} from '../types/workspace';
import {
  getMondayOfWeek,
  getPeriodLabelForMonth,
  getSchoolWeekDays,
  getSchoolYearStartYear,
  getTodayDateKey,
} from '../utils/calendar';
import { SessionIconGlyph } from './SessionIconBadge';
import { HouseEmblem } from './houses/HouseEmblem';

interface HomeViewProps {
  days: SchoolDay[];
  students: StudentProfile[];
  houses: ClassHouse[];
  storageInfo: StorageInfo | null;
  onOpenTodayCockpit: () => void;
  onOpenSessionInCockpit: (dateKey: string, sessionId: string) => void;
  onOpenPlanner: (zoom: PlannerZoom) => void;
  onOpenJournal: () => void;
  onOpenClassroom: () => void;
  onOpenHouses: () => void;
  onOpenStudents: () => void;
  onOpenStorageModal: () => void;
}

export function HomeView({
  days,
  students,
  houses,
  storageInfo,
  onOpenTodayCockpit,
  onOpenSessionInCockpit,
  onOpenPlanner,
  onOpenJournal,
  onOpenClassroom,
  onOpenHouses,
  onOpenStudents,
  onOpenStorageModal,
}: HomeViewProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = getTodayDateKey();
  const monday = useMemo(() => getMondayOfWeek(now), [now]);
  const weekDays = useMemo(() => getSchoolWeekDays(monday, true), [monday]);
  const schoolYearStart = getSchoolYearStartYear(now);
  const periodLabel = getPeriodLabelForMonth(now.getFullYear(), now.getMonth());

  const dayByDateKey = useMemo(() => {
    const map = new Map<string, SchoolDay>();
    for (const d of days) {
      if (d.dateKey) {
        map.set(d.dateKey, d);
      }
    }
    return map;
  }, [days]);

  const todayDay = dayByDateKey.get(todayKey) ?? null;

  const yearStats = useMemo(() => {
    let plannedDays = 0;
    let totalSessions = 0;
    let totalFiles = 0;
    for (const d of days) {
      if (d.sessions.length > 0) plannedDays += 1;
      totalSessions += d.sessions.length;
      for (const s of d.sessions) {
        for (const sup of s.supports) {
          if (sup.kind === 'pdf' || sup.kind === 'image') totalFiles += 1;
        }
      }
    }
    return { plannedDays, totalSessions, totalFiles };
  }, [days]);

  const studentsStats = useMemo(() => {
    let withTags = 0;
    let withNeeds = 0;
    for (const s of students) {
      if (s.tags.length > 0) withTags += 1;
      if (computeStudentStrengthsAndWeaknesses(s).weaknesses.length > 0) withNeeds += 1;
    }
    return { total: students.length, withTags, withNeeds };
  }, [students]);

  const leadingHouse = useMemo(() => {
    if (houses.length === 0) return null;
    return [...houses].sort((a, b) => b.points - a.points)[0] ?? null;
  }, [houses]);

  const timeFormatted = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const dateFormatted = now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F6F4EF] p-5 sm:p-7">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* En-tête éditorial papier chaud (sans dégradé sombre) */}
        <section className="rounded-2xl bg-white border border-[#E6E1D8] p-6 sm:p-7 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#EFECE5] text-[#535E70] text-xs font-medium">
                <span>
                  CE2 · Cycle 2 · Année {schoolYearStart}–{schoolYearStart + 1} · {periodLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-4 pt-1">
                <span className="text-4xl sm:text-5xl font-bold tracking-tight text-[#1A2230] tabular-nums">
                  {timeFormatted}
                </span>
                <h2 className="text-lg sm:text-xl font-semibold capitalize text-[#535E70]">
                  {dateFormatted}
                </h2>
              </div>

              <p className="text-sm text-[#535E70] max-w-2xl leading-relaxed">
                Préparez vos séances, pilotez la vie de classe depuis le plan interactif et
                projetez en un clic au VPI.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onOpenTodayCockpit}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Presentation className="w-4 h-4" />
                <span>Ouvrir ma journée au VPI</span>
              </button>
              <button
                type="button"
                onClick={onOpenClassroom}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FBF9F5] hover:bg-[#EFECE5] border border-[#D1C9BC] text-[#1A2230] text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <School className="w-4 h-4 text-[#2451B2]" />
                <span>Ma Classe</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPlanner('week')}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#EFECE5] border border-[#E6E1D8] text-[#535E70] hover:text-[#1A2230] text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer"
              >
                <CalendarRange className="w-4 h-4" />
                <span>Semaine</span>
              </button>
            </div>
          </div>
        </section>

        {/* 4 tuiles KPI cliquables */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={onOpenTodayCockpit}
            className="text-left rounded-2xl bg-white border border-[#E6E1D8] hover:border-[#C5D6F7] p-4 shadow-xs transition-colors flex items-center gap-3.5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#7C8799]">Journée &amp; Séances</div>
              <div className="text-base font-semibold text-[#1A2230] tabular-nums">
                {todayDay?.sessions.length ?? 0} aujourd&apos;hui
              </div>
              <div className="text-[11px] text-[#535E70] truncate">
                {yearStats.totalSessions} séances · {yearStats.totalFiles} supports
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenClassroom}
            className="text-left rounded-2xl bg-white border border-[#E6E1D8] hover:border-[#C5D6F7] p-4 shadow-xs transition-colors flex items-center gap-3.5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EFECE5] text-[#1A2230] flex items-center justify-center shrink-0">
              <School className="w-5 h-5 text-[#2451B2]" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#7C8799]">Ma Classe (plan unique)</div>
              <div className="text-base font-semibold text-[#1A2230] tabular-nums">
                {studentsStats.total} élève{studentsStats.total > 1 ? 's' : ''}
              </div>
              <div className="text-[11px] text-[#535E70] truncate">
                Comportement, points &amp; Maisons
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenHouses}
            className="text-left rounded-2xl bg-white border border-[#E6E1D8] hover:border-[#C5D6F7] p-4 shadow-xs transition-colors flex items-center gap-3.5 cursor-pointer group"
          >
            {leadingHouse?.imageFileName ? (
              <HouseEmblem
                emblem={leadingHouse.emblem}
                colorHex={leadingHouse.colorHex}
                imageFileName={leadingHouse.imageFileName}
                alt={leadingHouse.name}
                size="md"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#FDF4E6] text-[#B86B11] flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#7C8799]">Coupe des Maisons</div>
              <div className="text-base font-semibold text-[#1A2230] truncate">
                {leadingHouse ? leadingHouse.name : `${houses.length} Maisons`}
              </div>
              <div className="text-[11px] text-[#535E70] truncate">
                {leadingHouse
                  ? `${leadingHouse.points} pts · Groupes de besoin`
                  : 'Équipes & groupes de besoin'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenStudents}
            className="text-left rounded-2xl bg-white border border-[#E6E1D8] hover:border-[#C5D6F7] p-4 shadow-xs transition-colors flex items-center gap-3.5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-[#EAF6F0] text-[#1D7A52] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#7C8799]">Suivi élèves (privé)</div>
              <div className="text-base font-semibold text-[#1A2230] tabular-nums">
                {studentsStats.total === 0
                  ? 'À importer'
                  : `${studentsStats.withNeeds} à suivre`}
              </div>
              <div className="text-[11px] text-[#535E70] truncate">
                {studentsStats.total === 0
                  ? 'Import ONDE (.csv) ou manuel'
                  : `A/PA/NA/NE · ${studentsStats.withTags} PPS/PAP/PAI`}
              </div>
            </div>
          </button>
        </section>

        {/* Grille principale : Programme du jour + Semaine & Périodes */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Colonne gauche : Aujourd'hui */}
          <section className="lg:col-span-7 rounded-2xl bg-white border border-[#E6E1D8] p-6 shadow-xs flex flex-col">
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E6E1D8] flex-wrap">
              <div>
                <h2 className="text-base font-semibold text-[#1A2230]">
                  Aujourd&apos;hui en classe
                </h2>
                <p className="text-xs text-[#535E70] mt-0.5">
                  Cliquez sur une séance pour l&apos;ouvrir directement au tableau
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onOpenJournal}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#EDF2FC] hover:bg-[#DFE8FA] border border-[#C5D6F7] text-[#2451B2] text-xs font-medium cursor-pointer transition-colors"
                >
                  Cahier Journal
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPlanner('week')}
                  className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#EFECE5] hover:bg-[#E6E1D8] text-[#1A2230] text-xs font-medium cursor-pointer transition-colors"
                >
                  Modifier la semaine
                </button>
              </div>
            </div>

            {!todayDay || todayDay.sessions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
                <div className="w-12 h-12 rounded-2xl bg-[#EFECE5] text-[#535E70] flex items-center justify-center mb-3">
                  <CalendarDays className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-[#1A2230]">
                  Aucune séance programmée pour aujourd&apos;hui
                </p>
                <p className="text-sm text-[#535E70] max-w-md mt-1">
                  Ouvrez la semaine de 5 jours pour ajouter vos créneaux (FR, Maths…) et y glisser
                  vos PDF.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenPlanner('week')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-sm font-semibold cursor-pointer transition-colors"
                  >
                    Préparer la semaine (5 jours)
                  </button>
                  <button
                    type="button"
                    onClick={onOpenTodayCockpit}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] text-[#1A2230] text-sm font-medium cursor-pointer transition-colors"
                  >
                    Ouvrir le Pilotage VPI
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {todayDay.sessions.map((session) => {
                  const theme = SESSION_COLORS[session.color];
                  const pdfCount = session.supports.filter((s) => s.kind === 'pdf').length;
                  const imgCount = session.supports.filter((s) => s.kind === 'image').length;
                  const nbCount = session.supports.filter((s) => s.kind === 'notebook').length;
                  const hwCount = session.supports.filter((s) => s.kind === 'homework').length;
                  const ritualsCount = session.supports.filter((s) => s.kind === 'rituals').length;

                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => onOpenSessionInCockpit(todayKey, session.id)}
                      className="w-full text-left rounded-xl border border-[#E6E1D8] hover:border-[#2451B2]/50 hover:bg-[#EDF2FC]/40 p-3.5 transition-colors flex items-center justify-between gap-3 group cursor-pointer"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${theme.iconBg} ${theme.iconText}`}
                        >
                          <SessionIconGlyph icon={session.icon} className="w-5 h-5" />
                        </div>

                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#7C8799] tabular-nums">
                            {session.startTime} – {session.endTime}
                          </div>
                          <div className="text-sm font-semibold text-[#1A2230] truncate">
                            {session.title}
                          </div>

                          {session.supports.length > 0 && (
                            <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                              {pdfCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDEEEE] text-[#C23B3B] text-[11px] font-medium">
                                  <FileText className="w-3 h-3" />
                                  {pdfCount} PDF
                                </span>
                              )}
                              {imgCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EDF2FC] text-[#2451B2] text-[11px] font-medium">
                                  <ImageIcon className="w-3 h-3" />
                                  {imgCount} Img
                                </span>
                              )}
                              {nbCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDF4E6] text-[#B86B11] text-[11px] font-medium">
                                  <NotebookPen className="w-3 h-3" />
                                  Cahier
                                </span>
                              )}
                              {hwCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFECE5] text-[#535E70] text-[11px] font-medium">
                                  <ClipboardList className="w-3 h-3" />
                                  Devoirs
                                </span>
                              )}
                              {ritualsCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDF4E6] text-[#B86B11] text-[11px] font-medium">
                                  <Sun className="w-3 h-3" />
                                  Rituels
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#EFECE5] group-hover:bg-[#2451B2] group-hover:text-white text-[#1A2230] text-xs font-medium flex items-center gap-1 shrink-0 transition-colors">
                        <Play className="w-3.5 h-3.5" />
                        <span>Ouvrir</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Colonne droite : Semaine 5 jours + Calendrier annuel P1->P5 */}
          <div className="lg:col-span-5 space-y-5">
            {/* Carte 1 : Semaine en cours (5 jours) */}
            <div className="rounded-2xl bg-white border border-[#E6E1D8] p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center shrink-0">
                  <CalendarRange className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#1A2230]">
                    Semaine en cours (5 jours)
                  </h3>
                  <p className="text-xs text-[#535E70]">
                    Ajout rapide FR / Maths et glisser-déposer PDF
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {weekDays.map((wd) => {
                  const found = dayByDateKey.get(wd.dateKey);
                  const count = found?.sessions.length ?? 0;
                  const isToday = wd.dateKey === todayKey;
                  return (
                    <button
                      key={wd.dateKey}
                      type="button"
                      onClick={() => onOpenPlanner('week')}
                      className={`rounded-xl p-2.5 border text-center transition-colors cursor-pointer ${
                        isToday
                          ? 'border-[#2451B2] bg-[#EDF2FC] text-[#1D4294]'
                          : 'border-[#E6E1D8] bg-[#FBF9F5] hover:bg-[#EFECE5] text-[#1A2230]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold uppercase text-[#7C8799]">
                        {wd.shortDayName}
                      </div>
                      <div className="text-base font-bold tabular-nums">{wd.dayNumber}</div>
                      <div className="text-[10px] font-medium text-[#535E70] mt-0.5 tabular-nums">
                        {count} séan.
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onOpenPlanner('week')}
                className="w-full min-h-[40px] py-2 px-4 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Ouvrir la semaine de 5 jours</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Carte 2 : Calendrier annuel & Stockage */}
            <div className="rounded-2xl bg-white border border-[#E6E1D8] p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#FDF4E6] text-[#B86B11] flex items-center justify-center shrink-0">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#1A2230]">
                      Calendrier P1 → P5 &amp; Données
                    </h3>
                    <p className="text-xs text-[#535E70]">
                      {storageInfo
                        ? `${storageInfo.assetCount} fichier${storageInfo.assetCount > 1 ? 's' : ''} · ${formatBytes(storageInfo.totalBytes)} sur disque`
                        : 'Stockage local hors ligne'}
                    </p>
                  </div>
                </div>
                <HardDrive className="w-4 h-4 text-[#7C8799] shrink-0" />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-[#FBF9F5] border border-[#E6E1D8] p-2.5 text-center">
                  <div className="text-base font-bold text-[#1A2230] tabular-nums">
                    {yearStats.plannedDays}
                  </div>
                  <div className="text-[11px] font-medium text-[#7C8799]">Jours prêts</div>
                </div>
                <div className="rounded-xl bg-[#FBF9F5] border border-[#E6E1D8] p-2.5 text-center">
                  <div className="text-base font-bold text-[#1A2230] tabular-nums">
                    {yearStats.totalSessions}
                  </div>
                  <div className="text-[11px] font-medium text-[#7C8799]">Séances</div>
                </div>
                <div className="rounded-xl bg-[#FBF9F5] border border-[#E6E1D8] p-2.5 text-center">
                  <div className="text-base font-bold text-[#1A2230] tabular-nums">
                    {yearStats.totalFiles}
                  </div>
                  <div className="text-[11px] font-medium text-[#7C8799]">Supports</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenPlanner('periods')}
                  className="flex-1 min-h-[40px] py-2 px-4 rounded-xl bg-[#EFECE5] hover:bg-[#E6E1D8] text-[#1A2230] text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Explorer les 5 périodes</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenStorageModal}
                  title="Ouvrir le gestionnaire de dossier local et packs .zip"
                  className="min-h-[40px] py-2 px-3.5 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#FBF9F5] text-[#1A2230] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-[#2451B2]" />
                  <span>Packs</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
