import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Crown,
  Eye,
  EyeOff,
  Flower2,
  Leaf,
  Maximize2,
  MessageSquare,
  Minimize2,
  Minus,
  NotebookPen,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Sun,
  Thermometer,
  Trash2,
  Wind,
} from 'lucide-react';
import {
  createId,
  FONT_STYLE_OPTIONS,
  PAPER_STYLE_OPTIONS,
  WEATHER_OPTIONS,
} from '../data/defaultWorkspace';
import type {
  AppMode,
  ClassHouse,
  PaperStyle,
  RitualBlockConfig,
  RitualsData,
  TextFontStyle,
  WeatherKind,
} from '../types/workspace';
import { HouseEmblem } from './houses/HouseEmblem';

interface RitualsStudioProps {
  data: RitualsData;
  dayDateKey?: string;
  houses: ClassHouse[];
  mode: AppMode;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onAdjustHousePoints: (houseId: string, delta: number) => void;
  onChange: (next: RitualsData) => void;
}

type SeasonId = 'printemps' | 'ete' | 'automne' | 'hiver';

const SEASON_META: Record<
  SeasonId,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  printemps: {
    label: 'Printemps',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: <Flower2 className="h-4 w-4 text-emerald-600" />,
  },
  ete: {
    label: 'Été',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: <Sun className="h-4 w-4 text-amber-500" />,
  },
  automne: {
    label: 'Automne',
    badgeClass: 'border-orange-200 bg-orange-50 text-orange-800',
    icon: <Leaf className="h-4 w-4 text-orange-600" />,
  },
  hiver: {
    label: 'Hiver',
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
    icon: <Snowflake className="h-4 w-4 text-sky-500" />,
  },
};

function renderWeatherIcon(kind: WeatherKind, className = 'h-6 w-6'): React.ReactNode {
  switch (kind) {
    case 'sunny':
      return <Sun className={`${className} text-amber-500`} />;
    case 'partly_cloudy':
      return <CloudSun className={`${className} text-amber-500`} />;
    case 'cloudy':
      return <Cloud className={`${className} text-slate-500`} />;
    case 'rainy':
      return <CloudRain className={`${className} text-sky-600`} />;
    case 'stormy':
      return <CloudLightning className={`${className} text-violet-600`} />;
    case 'snowy':
      return <Snowflake className={`${className} text-cyan-500`} />;
    case 'windy':
      return <Wind className={`${className} text-teal-600`} />;
  }
}

function parseBaseDate(dateKey?: string): Date {
  if (dateKey) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (match) {
      return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    }
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function shiftLocalDays(base: Date, delta: number): Date {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

function formatFrenchFullDate(date: Date): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function formatFrenchShortWeekdayDate(date: Date): string {
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

function formatNumericDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd} / ${mm} / ${yyyy}`;
}

function detectSeason(date: Date): SeasonId {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const md = month * 100 + day;
  if (md >= 320 && md < 621) return 'printemps';
  if (md >= 621 && md < 922) return 'ete';
  if (md >= 922 && md < 1221) return 'automne';
  return 'hiver';
}

function getFontClass(style: TextFontStyle): string {
  return FONT_STYLE_OPTIONS.find((f) => f.id === style)?.className ?? 'font-classroom-cursive';
}

function getPaperClass(style: PaperStyle): string {
  switch (style) {
    case 'seyes':
      return 'paper-seyes text-slate-900';
    case 'grid':
      return 'paper-grid text-slate-900';
    case 'lined':
      return 'paper-lined text-slate-900';
    case 'chalkboard':
      return 'paper-chalkboard text-white placeholder:text-emerald-200/60';
    default:
      return 'paper-blank text-slate-900';
  }
}

function adjustTemperature(current: string, delta: number): string {
  const match = /-?\d+/.exec(current);
  const value = match ? Number(match[0]) + delta : 18 + delta;
  return `${value}°C`;
}

function buildDefaultBlocks(morningMessage: string): RitualBlockConfig[] {
  return [
    {
      id: 'blk_date',
      kind: 'date',
      title: 'Date du jour',
      visible: true,
      fullWidth: false,
    },
    {
      id: 'blk_weather',
      kind: 'weather',
      title: 'Météo & Saison',
      visible: true,
      fullWidth: false,
    },
    {
      id: 'blk_houses',
      kind: 'houses',
      title: 'Points des Maisons',
      visible: true,
      fullWidth: true,
    },
    {
      id: 'blk_writing',
      kind: 'writing',
      title: 'Problème ou phrase du jour (lignes)',
      visible: true,
      fullWidth: true,
      paperStyle: 'seyes',
      fontStyle: 'cursive',
      content: '',
    },
    {
      id: 'blk_message',
      kind: 'message',
      title: 'Message du matin',
      visible: true,
      fullWidth: true,
      content: morningMessage,
    },
  ];
}

export const RitualsStudio: React.FC<RitualsStudioProps> = ({
  data,
  dayDateKey,
  houses,
  mode,
  isFullscreen,
  onToggleFullscreen,
  onAdjustHousePoints,
  onChange,
}) => {
  const [classPillCollapsed, setClassPillCollapsed] = useState(false);
  const [customizing, setCustomizing] = useState(false);

  const blocks = useMemo(() => {
    if (data.blocks && data.blocks.length > 0) return data.blocks;
    return buildDefaultBlocks(data.morningMessage ?? '');
  }, [data.blocks, data.morningMessage]);

  const patchData = (partial: Partial<RitualsData>) => {
    onChange({
      ...data,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateBlocks = (nextBlocks: RitualBlockConfig[]) => {
    patchData({ blocks: nextBlocks });
  };

  const updateBlock = (blockId: string, patch: Partial<RitualBlockConfig>) => {
    const next = blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b));
    updateBlocks(next);
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateBlocks(next);
  };

  const addBlock = (kind: 'writing' | 'custom') => {
    const newBlk: RitualBlockConfig =
      kind === 'writing'
        ? {
            id: createId('rblk'),
            kind: 'writing',
            title: 'Zone d’écriture lignée (Problème / Dictée)',
            visible: true,
            fullWidth: true,
            paperStyle: 'seyes',
            fontStyle: 'cursive',
            content: '',
          }
        : {
            id: createId('rblk'),
            kind: 'custom',
            title: 'Bloc libre',
            visible: true,
            fullWidth: false,
            content: '',
          };
    updateBlocks([...blocks, newBlk]);
  };

  const removeBlock = (blockId: string) => {
    if (blocks.length <= 1) return;
    updateBlocks(blocks.filter((b) => b.id !== blockId));
  };

  const todayDate = useMemo(() => {
    const base = parseBaseDate(dayDateKey);
    return shiftLocalDays(base, data.dateOffsetDays || 0);
  }, [dayDateKey, data.dateOffsetDays]);

  const yesterdayDate = useMemo(() => shiftLocalDays(todayDate, -1), [todayDate]);
  const tomorrowDate = useMemo(() => shiftLocalDays(todayDate, 1), [todayDate]);

  const activeSeason: SeasonId =
    data.seasonOverride && data.seasonOverride !== 'auto'
      ? data.seasonOverride
      : detectSeason(todayDate);
  const seasonMeta = SEASON_META[activeSeason];

  const fontClass = getFontClass(data.dateFontStyle || 'cursive');

  const activeWeatherOption =
    WEATHER_OPTIONS.find((w) => w.id === data.weather) ?? WEATHER_OPTIONS[1];

  const cycleSeasonOverride = () => {
    const order: ('auto' | SeasonId)[] = ['auto', 'printemps', 'ete', 'automne', 'hiver'];
    const current = data.seasonOverride ?? 'auto';
    const next = order[(order.indexOf(current) + 1) % order.length];
    patchData({ seasonOverride: next });
  };

  const topHousePoints = useMemo(
    () => houses.reduce((max, h) => Math.max(max, h.points), 0),
    [houses]
  );

  const visibleBlocks = blocks.filter((b) => b.visible);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br from-amber-50/70 via-white to-indigo-50/50 select-none">
      {/* Mode Classe : pilule discrète pour personnaliser ou passer en plein écran */}
      {mode === 'classe' && (
        <div className="no-print absolute top-3 right-3 z-30 flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/88 px-2 py-1 shadow-md backdrop-blur-md">
          {!classPillCollapsed && (
            <>
              <button
                type="button"
                onClick={() => setCustomizing((c) => !c)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold transition cursor-pointer ${
                  customizing
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Personnaliser</span>
              </button>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
                title={isFullscreen ? 'Quitter le plein écran' : 'Plein écran VPI'}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setClassPillCollapsed((prev) => !prev)}
            className="rounded-full p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
            title={classPillCollapsed ? 'Afficher la barre Rituels' : 'Réduire'}
          >
            {classPillCollapsed ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </button>
        </div>
      )}

      {/* Barre supérieure (Mode Préparation) */}
      {mode === 'preparation' && (
        <div className="no-print shrink-0 border-b border-amber-200/80 bg-white/90 px-4 sm:px-5 py-2.5 backdrop-blur-md flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
              <Sun className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-800">Rituels du matin CE2</h2>
              <p className="text-[11px] font-semibold text-slate-500">
                Date, météo, points des Maisons &amp; zones d&apos;écriture modulables
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sélecteur d'écriture scolaire */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              {FONT_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => patchData({ dateFontStyle: opt.id })}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                    data.dateFontStyle === opt.id
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCustomizing((c) => !c)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold transition cursor-pointer ${
                customizing
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-indigo-200 bg-indigo-50 text-indigo-900 hover:bg-indigo-100'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{customizing ? 'Terminer' : 'Modifier mon écran'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Panneau de personnalisation des blocs */}
      {customizing && (
        <div className="no-print shrink-0 border-b border-indigo-200 bg-indigo-50/70 px-4 sm:px-6 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-black uppercase tracking-wider text-indigo-900">
              Blocs affichés sur l&apos;écran Rituels ({visibleBlocks.length}/{blocks.length})
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => addBlock('writing')}
                className="px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <NotebookPen className="w-3.5 h-3.5" />
                <span>+ Zone d&apos;écriture lignée</span>
              </button>
              <button
                type="button"
                onClick={() => addBlock('custom')}
                className="px-3 py-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Bloc libre</span>
              </button>
              <button
                type="button"
                onClick={() => updateBlocks(buildDefaultBlocks(data.morningMessage ?? ''))}
                className="px-2.5 py-1 rounded-xl text-xs font-bold text-slate-600 hover:bg-white cursor-pointer"
              >
                Réinitialiser
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {blocks.map((blk, idx) => (
              <div
                key={blk.id}
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs ${
                  blk.visible
                    ? 'bg-white border-indigo-200 text-slate-900'
                    : 'bg-slate-100 border-slate-200 text-slate-400'
                }`}
              >
                <button
                  type="button"
                  onClick={() => updateBlock(blk.id, { visible: !blk.visible })}
                  title={blk.visible ? 'Masquer ce bloc' : 'Afficher ce bloc'}
                  className="p-0.5 rounded hover:bg-slate-100 cursor-pointer"
                >
                  {blk.visible ? (
                    <Eye className="w-3.5 h-3.5 text-indigo-600" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>

                <input
                  value={blk.title}
                  onChange={(e) => updateBlock(blk.id, { title: e.target.value })}
                  className="w-40 bg-transparent font-bold focus:outline-none border-b border-transparent focus:border-indigo-400"
                />

                <button
                  type="button"
                  onClick={() => updateBlock(blk.id, { fullWidth: !blk.fullWidth })}
                  className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-extrabold text-slate-600 cursor-pointer"
                  title="Basculer demi-largeur / pleine largeur"
                >
                  {blk.fullWidth ? '100%' : '50%'}
                </button>

                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveBlock(idx, -1)}
                  className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === blocks.length - 1}
                  onClick={() => moveBlock(idx, 1)}
                  className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>

                {blocks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeBlock(blk.id)}
                    title="Retirer ce bloc"
                    className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grille modulable principale */}
      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
          {visibleBlocks.map((blk) => {
            const colSpanCls = blk.fullWidth ? 'lg:col-span-2' : '';

            // 1. DATE DU JOUR
            if (blk.kind === 'date') {
              return (
                <section
                  key={blk.id}
                  className={`${colSpanCls} flex flex-col justify-between rounded-3xl border border-indigo-200/80 bg-white/95 p-5 shadow-sm`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                      <Calendar className="h-4 w-4" />
                      <span>{blk.title}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={cycleSeasonOverride}
                        title="Changer ou laisser la saison automatique"
                        className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold transition hover:brightness-95 cursor-pointer ${seasonMeta.badgeClass}`}
                      >
                        {seasonMeta.icon}
                        <span>{seasonMeta.label}</span>
                      </button>

                      <div className="no-print flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            patchData({ dateOffsetDays: (data.dateOffsetDays || 0) - 1 })
                          }
                          className="rounded-lg p-1 text-slate-600 hover:bg-white cursor-pointer"
                          title="Jour précédent"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        {data.dateOffsetDays !== 0 && (
                          <button
                            type="button"
                            onClick={() => patchData({ dateOffsetDays: 0 })}
                            className="rounded-lg p-1 text-indigo-600 hover:bg-white cursor-pointer"
                            title="Revenir à aujourd'hui"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            patchData({ dateOffsetDays: (data.dateOffsetDays || 0) + 1 })
                          }
                          className="rounded-lg p-1 text-slate-600 hover:bg-white cursor-pointer"
                          title="Jour suivant"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="my-4 space-y-2 text-center">
                    <p className="text-xs font-semibold uppercase tracking-widest text-indigo-500">
                      Aujourd&apos;hui, nous sommes
                    </p>
                    <p
                      className={`${fontClass} text-3xl md:text-4xl font-bold capitalize leading-snug text-slate-900`}
                    >
                      {formatFrenchFullDate(todayDate)}
                    </p>
                    <p className="inline-block rounded-xl bg-slate-100 px-3.5 py-1 text-sm font-black tracking-widest text-slate-700">
                      {formatNumericDate(todayDate)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                    <div className="rounded-2xl bg-slate-50 px-3 py-2">
                      <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Hier était
                      </span>
                      <span
                        className={`${fontClass} block capitalize text-base md:text-lg text-slate-700`}
                      >
                        {formatFrenchShortWeekdayDate(yesterdayDate)}
                      </span>
                    </div>
                    <div className="rounded-2xl bg-slate-50 px-3 py-2 text-right">
                      <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Demain sera
                      </span>
                      <span
                        className={`${fontClass} block capitalize text-base md:text-lg text-slate-700`}
                      >
                        {formatFrenchShortWeekdayDate(tomorrowDate)}
                      </span>
                    </div>
                  </div>
                </section>
              );
            }

            // 2. MÉTÉO DU JOUR
            if (blk.kind === 'weather') {
              return (
                <section
                  key={blk.id}
                  className={`${colSpanCls} flex flex-col justify-between rounded-3xl border border-sky-200/80 bg-white/95 p-5 shadow-sm`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-sky-700">
                      <CloudSun className="h-4 w-4" />
                      <span>{blk.title}</span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-2xl border border-sky-200 bg-sky-50 px-3 py-1">
                      <Thermometer className="h-4 w-4 text-rose-500" />
                      <button
                        type="button"
                        onClick={() =>
                          patchData({
                            temperature: adjustTemperature(data.temperature, -1),
                          })
                        }
                        className="no-print h-5 w-5 rounded bg-white text-xs font-black text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        −
                      </button>
                      <input
                        type="text"
                        value={data.temperature}
                        onChange={(e) => patchData({ temperature: e.target.value })}
                        className="w-14 bg-transparent text-center text-base font-black text-slate-800 focus:outline-none select-text"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          patchData({
                            temperature: adjustTemperature(data.temperature, 1),
                          })
                        }
                        className="no-print h-5 w-5 rounded bg-white text-xs font-black text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="my-4 flex items-center justify-center gap-4">
                    <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-sky-50 to-amber-50 shadow-inner">
                      {renderWeatherIcon(data.weather, 'h-12 w-12')}
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Aujourd&apos;hui
                      </p>
                      <p className={`${fontClass} text-2xl md:text-3xl font-bold text-slate-900`}>
                        {activeWeatherOption.label}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 border-t border-slate-100 pt-3">
                    {WEATHER_OPTIONS.map((w) => {
                      const selected = w.id === data.weather;
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => patchData({ weather: w.id })}
                          title={w.label}
                          className={`flex flex-col items-center gap-1 rounded-2xl border p-2 transition cursor-pointer ${
                            selected
                              ? 'border-sky-500 bg-sky-50 shadow-sm ring-2 ring-sky-200'
                              : 'border-slate-100 bg-slate-50/70 hover:bg-white'
                          }`}
                        >
                          {renderWeatherIcon(w.id, 'h-5 w-5')}
                          <span className="hidden xl:block text-[10px] font-bold text-slate-600 truncate max-w-full">
                            {w.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            }

            // 3. POINTS DES MAISONS (remplace appel + cantine)
            if (blk.kind === 'houses') {
              return (
                <section
                  key={blk.id}
                  className={`${colSpanCls} rounded-3xl border border-amber-200/90 bg-white/95 p-5 shadow-sm space-y-3`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      <Crown className="h-4 w-4 text-amber-500" />
                      <span>{blk.title}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-400">
                      Coupe des Maisons en direct
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {houses.map((house) => {
                      const goal = house.goalPoints && house.goalPoints > 0 ? house.goalPoints : 100;
                      const pct = Math.min(100, Math.round((house.points / goal) * 100));
                      const isLeader = topHousePoints > 0 && house.points === topHousePoints;

                      return (
                        <div
                          key={house.id}
                          style={{ borderColor: `${house.colorHex}55` }}
                          className="rounded-2xl border-2 bg-slate-50/50 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <HouseEmblem
                                emblem={house.emblem}
                                colorHex={house.colorHex}
                                imageFileName={house.imageFileName}
                                alt={house.name}
                                size="md"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1">
                                  <span className="text-sm font-black text-slate-900 truncate">
                                    {house.name}
                                  </span>
                                  {isLeader && (
                                    <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                  )}
                                </div>
                                <div className="text-[11px] font-bold text-slate-400">
                                  Obj. {goal} pts
                                </div>
                              </div>
                            </div>

                            <div
                              style={{ color: house.colorHex }}
                              className="text-2xl font-black tabular-nums shrink-0"
                            >
                              {house.points}
                            </div>
                          </div>

                          <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                            <div
                              style={{ width: `${pct}%`, backgroundColor: house.colorHex }}
                              className="h-full rounded-full transition-all duration-300"
                            />
                          </div>

                          <div className="no-print flex items-center justify-between gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() => onAdjustHousePoints(house.id, -1)}
                              className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 text-slate-600 hover:text-rose-700 text-xs font-extrabold flex items-center gap-0.5 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                              <span>1</span>
                            </button>
                            <div className="flex items-center gap-1.5">
                              {[1, 5].map((pts) => (
                                <button
                                  key={pts}
                                  type="button"
                                  onClick={() => onAdjustHousePoints(house.id, pts)}
                                  style={{ backgroundColor: house.colorHex }}
                                  className="px-2.5 py-1 rounded-lg text-white text-xs font-extrabold shadow-2xs hover:opacity-90 cursor-pointer"
                                >
                                  +{pts}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            }

            // 4. ZONE D'ÉCRITURE LIGNÉE (pour problèmes, phrase du jour, dictée...)
            if (blk.kind === 'writing') {
              const paper = blk.paperStyle ?? 'seyes';
              const blkFont = getFontClass(blk.fontStyle ?? data.dateFontStyle ?? 'cursive');
              const linePx = 56;

              return (
                <section
                  key={blk.id}
                  className={`${colSpanCls} rounded-3xl border border-indigo-200/90 bg-white/95 p-5 shadow-sm space-y-3`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                      <NotebookPen className="h-4 w-4" />
                      <span>{blk.title}</span>
                    </div>

                    <div className="no-print flex items-center gap-1.5 flex-wrap">
                      <select
                        value={paper}
                        onChange={(e) =>
                          updateBlock(blk.id, { paperStyle: e.target.value as PaperStyle })
                        }
                        className="px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        {PAPER_STYLE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>

                      <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
                        {FONT_STYLE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateBlock(blk.id, { fontStyle: opt.id })}
                            className={`rounded-lg px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                              (blk.fontStyle ?? data.dateFontStyle) === opt.id
                                ? 'bg-white text-indigo-700 shadow-2xs'
                                : 'text-slate-600'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-300 overflow-hidden shadow-inner">
                    <textarea
                      value={blk.content ?? ''}
                      onChange={(e) => updateBlock(blk.id, { content: e.target.value })}
                      rows={4}
                      placeholder="Écrivez ici un problème du jour, une phrase à analyser ou une question rituelle…"
                      style={
                        {
                          '--seyes-unit': `${linePx}px`,
                          lineHeight: `${linePx}px`,
                          fontSize: '26px',
                          paddingLeft: '96px',
                          paddingRight: '20px',
                          paddingTop: paper === 'seyes' ? '6px' : '10px',
                          paddingBottom: '12px',
                        } as React.CSSProperties
                      }
                      className={`w-full min-h-48 focus:outline-none select-text resize-y ${blkFont} ${getPaperClass(
                        paper
                      )}`}
                    />
                  </div>
                </section>
              );
            }

            // 5. MESSAGE DU MATIN OU BLOC TEXTE LIBRE
            const isMorningMsg = blk.kind === 'message';
            const value = isMorningMsg ? data.morningMessage : blk.content ?? '';

            return (
              <section
                key={blk.id}
                className={`${colSpanCls} rounded-3xl border border-violet-200/80 bg-white/95 p-5 shadow-sm`}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-violet-700">
                    {isMorningMsg ? (
                      <MessageSquare className="h-4 w-4" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-amber-500" />
                    )}
                    <span>{blk.title}</span>
                  </div>
                </div>
                <textarea
                  value={value}
                  onChange={(e) => {
                    if (isMorningMsg) {
                      patchData({ morningMessage: e.target.value });
                    } else {
                      updateBlock(blk.id, { content: e.target.value });
                    }
                  }}
                  rows={2}
                  placeholder={
                    isMorningMsg
                      ? 'Écrivez le message d’accueil pour la classe…'
                      : 'Saisissez votre texte libre…'
                  }
                  className={`${fontClass} w-full resize-y rounded-2xl border border-violet-100 bg-violet-50/40 px-4 py-3 text-xl md:text-2xl text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:bg-white focus:outline-none select-text`}
                />
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
