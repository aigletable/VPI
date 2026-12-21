import { useEffect, useRef, useState } from 'react';
import {
  CalendarRange,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Gauge,
  Lock,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Presentation,
  Shuffle,
  SlidersHorizontal,
  Timer,
  Trash2,
} from 'lucide-react';
import { NOISE_LEVEL_OPTIONS } from '../data/defaultWorkspace';
import type { AppMode, AppPage, DisplayMode, NoiseLevel, SchoolDay } from '../types/workspace';
import { NoiseGlyph } from './pilotage/ClimateIcons';
import { formatTimerSeconds } from './pilotage/VisualTimerWidget';

interface TopBarProps {
  activePage: AppPage;
  activeDayLabel: string;
  mode: AppMode;
  focusMode: boolean;
  isFullscreen: boolean;
  timerOpen: boolean;
  timerRunning: boolean;
  timerFinished: boolean;
  timerRemainingSeconds: number;
  soundMeterOpen: boolean;
  climateOpen: boolean;
  activeNoiseLevel: NoiseLevel;
  toolsOpen: boolean;
  displayMode?: DisplayMode;
  vpiOpen?: boolean;
  vpiBlackout?: boolean;
  timerOnVpi?: boolean;
  soundMeterOnVpi?: boolean;
  onChangeMode: (mode: AppMode) => void;
  onToggleFocusMode: () => void;
  onToggleTimer: () => void;
  onToggleSoundMeter: () => void;
  onToggleClimate: () => void;
  onToggleTools: () => void;
  onToggleFullscreen: () => void;
  onOpenDisplaySettings?: () => void;
  onToggleVpiBlackout?: () => void;
}

const PAGE_HEADER_META: Record<
  AppPage,
  { title: string; showDayPill?: boolean; showLockPill?: boolean }
> = {
  home: { title: 'Accueil' },
  journal: { title: 'Agenda & Préparation' },
  cockpit: { title: 'Pilotage VPI', showDayPill: true },
  classroom: { title: 'Ma Classe' },
  houses: { title: 'Maisons & Groupes' },
  students: { title: 'Suivi des élèves', showLockPill: true },
};

export function TopBar({
  activePage,
  activeDayLabel,
  mode,
  focusMode,
  isFullscreen,
  timerOpen,
  timerRunning,
  timerFinished,
  timerRemainingSeconds,
  soundMeterOpen,
  climateOpen,
  activeNoiseLevel,
  toolsOpen,
  vpiOpen = false,
  vpiBlackout = false,
  timerOnVpi = false,
  soundMeterOnVpi = false,
  onChangeMode,
  onToggleFocusMode,
  onToggleTimer,
  onToggleSoundMeter,
  onToggleClimate,
  onToggleTools,
  onToggleFullscreen,
  onOpenDisplaySettings,
  onToggleVpiBlackout,
}: TopBarProps) {
  const [now, setNow] = useState(() => new Date());
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target as Node)) {
        setToolsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setToolsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolsMenuOpen]);

  const timeFormatted = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const activeNoiseTheme =
    NOISE_LEVEL_OPTIONS.find((n) => n.id === activeNoiseLevel) ?? NOISE_LEVEL_OPTIONS[1];
  const meta = PAGE_HEADER_META[activePage];

  const activeToolsCount =
    Number(timerOpen || (timerOnVpi && vpiOpen) || timerRunning || timerFinished) +
    Number(soundMeterOpen || (soundMeterOnVpi && vpiOpen)) +
    Number(climateOpen) +
    Number(toolsOpen);

  return (
    <header className="no-print shrink-0 h-14 bg-white/95 backdrop-blur-xs border-b border-[#E6E1D8] px-4 sm:px-5 flex items-center justify-between gap-3 z-30">
      {/* Gauche : Titre sobre + switch contextuel en Pilotage */}
      <div className="flex items-center gap-3 min-w-0">
        <h1 className="text-[15px] font-semibold text-[#1A2230] truncate">{meta.title}</h1>

        {meta.showDayPill && activeDayLabel && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#EFECE5] text-[#535E70] text-xs font-medium shrink-0 max-w-44 truncate">
            {activeDayLabel}
          </span>
        )}

        {meta.showLockPill && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[#1A2230] text-white text-xs font-medium shrink-0">
            <Lock className="w-3 h-3 text-[#FBBF24]" />
            <span>Confidentiel</span>
          </span>
        )}

        {activePage === 'cockpit' && (
          <div className="flex items-center gap-2 ml-1">
            {mode === 'classe' && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                title={focusMode ? 'Afficher la frise des séances' : 'Masquer la frise des séances'}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#EFECE5] hover:bg-[#E6E1D8] text-[#1A2230] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {focusMode ? (
                  <PanelLeftOpen className="w-3.5 h-3.5 text-[#2451B2]" />
                ) : (
                  <PanelLeftClose className="w-3.5 h-3.5 text-[#535E70]" />
                )}
                <span>Séances</span>
              </button>
            )}

            <div className="inline-flex rounded-xl bg-[#EFECE5] p-1 border border-[#E6E1D8]">
              <button
                type="button"
                onClick={() => onChangeMode('preparation')}
                className={`min-h-[30px] px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'preparation'
                    ? 'bg-white text-[#2451B2] shadow-2xs font-semibold'
                    : 'text-[#535E70] hover:text-[#1A2230]'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Préparation</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('classe')}
                className={`min-h-[30px] px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'classe'
                    ? 'bg-[#2451B2] text-white shadow-2xs font-semibold'
                    : 'text-[#535E70] hover:text-[#1A2230]'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                <span>Classe (VPI)</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Droite : Menu unifié Outils classe + VPI (si ouvert) + Plein écran + Horloge (hors Accueil) */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Menu unifié Outils classe */}
        <div ref={toolsMenuRef} className="relative">
          <button
            type="button"
            onClick={() => setToolsMenuOpen((v) => !v)}
            aria-expanded={toolsMenuOpen}
            aria-haspopup="menu"
            title="Ouvrir les outils de classe (Minuteur, Sonomètre, Climat, Tirage)"
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap ${
              timerFinished
                ? 'bg-[#C23B3B] text-white border-[#A62F2F]'
                : timerRunning
                ? 'bg-[#EAF6F0] text-[#1D7A52] border-[#1D7A52]/30'
                : toolsMenuOpen || activeToolsCount > 0
                ? 'bg-[#EDF2FC] text-[#2451B2] border-[#C5D6F7]'
                : 'bg-white hover:bg-[#EFECE5] text-[#1A2230] border-[#E6E1D8]'
            }`}
          >
            {timerRunning || timerFinished ? (
              <>
                <Timer className="w-4 h-4 shrink-0" />
                <span className="tabular-nums font-semibold">
                  {formatTimerSeconds(timerRemainingSeconds)}
                </span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>Outils classe</span>
                {activeToolsCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-white text-[#2451B2] text-[11px] font-semibold tabular-nums border border-[#C5D6F7]">
                    {activeToolsCount}
                  </span>
                )}
              </>
            )}
            <ChevronDown className="w-3.5 h-3.5 opacity-70" />
          </button>

          {toolsMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-[#E6E1D8] shadow-xl p-2 space-y-1 z-50"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleTimer();
                  setToolsMenuOpen(false);
                }}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-sm cursor-pointer transition-colors ${
                  timerOpen || timerRunning
                    ? 'bg-[#EDF2FC] text-[#2451B2] font-semibold'
                    : 'hover:bg-[#FBF9F5] text-[#1A2230] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Timer className="w-4 h-4 shrink-0" />
                  <span>Minuteur / Sablier</span>
                </span>
                <span className="text-xs tabular-nums text-[#535E70]">
                  {timerRunning || timerFinished
                    ? formatTimerSeconds(timerRemainingSeconds)
                    : timerOnVpi && vpiOpen
                    ? 'VPI'
                    : timerOpen
                    ? 'Ouvert'
                    : ''}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleSoundMeter();
                  setToolsMenuOpen(false);
                }}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-sm cursor-pointer transition-colors ${
                  soundMeterOpen
                    ? 'bg-[#EDF2FC] text-[#2451B2] font-semibold'
                    : 'hover:bg-[#FBF9F5] text-[#1A2230] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Gauge className="w-4 h-4 shrink-0 text-[#1D7A52]" />
                  <span>Sonomètre visuel</span>
                </span>
                <span className="text-xs text-[#535E70]">
                  {soundMeterOnVpi && vpiOpen ? 'VPI' : soundMeterOpen ? 'Ouvert' : ''}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleClimate();
                  setToolsMenuOpen(false);
                }}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-sm cursor-pointer transition-colors ${
                  climateOpen
                    ? 'bg-[#EDF2FC] text-[#2451B2] font-semibold'
                    : 'hover:bg-[#FBF9F5] text-[#1A2230] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <NoiseGlyph level={activeNoiseLevel} className="w-4 h-4 shrink-0" />
                  <span>Climat de classe</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#535E70]">
                  <span className={`w-2 h-2 rounded-full ${activeNoiseTheme.dotClass}`} />
                  {activeNoiseTheme.shortLabel}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onToggleTools();
                  setToolsMenuOpen(false);
                }}
                className={`w-full min-h-[42px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-sm cursor-pointer transition-colors ${
                  toolsOpen
                    ? 'bg-[#EDF2FC] text-[#2451B2] font-semibold'
                    : 'hover:bg-[#FBF9F5] text-[#1A2230] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Shuffle className="w-4 h-4 shrink-0 text-[#2451B2]" />
                  <span>Tirage &amp; Consignes</span>
                </span>
                {toolsOpen && <span className="text-xs text-[#535E70]">Ouvert</span>}
              </button>
            </div>
          )}
        </div>

        {/* Contrôle direct VPI uniquement quand la fenêtre Élèves est ouverte */}
        {vpiOpen && onOpenDisplaySettings && onToggleVpiBlackout && (
          <div className="flex items-center rounded-xl border border-[#1D7A52]/25 bg-[#EAF6F0] p-0.5 shrink-0">
            <button
              type="button"
              onClick={onOpenDisplaySettings}
              title="Réglages Écrans Prof / VPI"
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#1D7A52] hover:bg-white/70 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span className="w-2 h-2 rounded-full bg-[#1D7A52] shrink-0" />
              <span>VPI</span>
            </button>
            <button
              type="button"
              onClick={onToggleVpiBlackout}
              title={
                vpiBlackout
                  ? 'Réafficher le tableau sur l’écran Élèves VPI'
                  : 'Mettre l’écran Élèves VPI en pause'
              }
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                vpiBlackout
                  ? 'bg-[#B86B11] text-white hover:bg-[#9B5A0E]'
                  : 'text-[#1A2230] hover:bg-white'
              }`}
            >
              {vpiBlackout ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Reprendre</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              )}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Quitter le plein écran (F)' : 'Plein écran (F)'}
          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1A2230] hover:bg-[#2A3548] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          <span className="hidden sm:inline">{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
        </button>

        {/* Horloge discrète (masquée sur Accueil où elle figure déjà dans l'en-tête) */}
        {activePage !== 'home' && (
          <div className="hidden md:flex items-center pl-2 ml-0.5 border-l border-[#E6E1D8]">
            <span className="text-sm font-semibold text-[#535E70] tabular-nums">
              {timeFormatted}
            </span>
          </div>
        )}
      </div>
    </header>
  );
}

interface DayStripBarProps {
  days: SchoolDay[];
  activeDayId: string;
  onSelectDay: (dayId: string) => void;
  onAddDay: (label: string) => void;
  onRenameDay: (dayId: string, label: string) => void;
  onDuplicateDay: (dayId: string) => void;
  onDeleteDay: (dayId: string) => void;
  onOpenWeekPlanner: () => void;
}

export function DayStripBar({
  days,
  activeDayId,
  onSelectDay,
  onAddDay,
  onRenameDay,
  onDuplicateDay,
  onDeleteDay,
  onOpenWeekPlanner,
}: DayStripBarProps) {
  const [addingDay, setAddingDay] = useState(false);
  const [newDayName, setNewDayName] = useState('');
  const [editingDayId, setEditingDayId] = useState<string | null>(null);
  const [editDayName, setEditDayName] = useState('');

  const handleCreateDay = () => {
    const trimmed = newDayName.trim();
    if (trimmed) onAddDay(trimmed);
    setNewDayName('');
    setAddingDay(false);
  };

  const handleCommitRename = (dayId: string) => {
    const trimmed = editDayName.trim();
    if (trimmed) onRenameDay(dayId, trimmed);
    setEditingDayId(null);
  };

  return (
    <div className="no-print shrink-0 min-h-[44px] bg-[#FBF9F5] border-b border-[#E6E1D8] px-4 sm:px-5 flex items-center justify-between gap-3 py-1">
      <div className="flex items-center gap-2 min-w-0 overflow-x-auto">
        <button
          type="button"
          onClick={onOpenWeekPlanner}
          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#EDF2FC] hover:bg-[#DFE8FA] border border-[#C5D6F7] text-[#2451B2] text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          <CalendarRange className="w-3.5 h-3.5" />
          <span>Semaine (5 jours)</span>
        </button>

        <span className="h-4 w-px bg-[#E6E1D8] shrink-0" />

        <nav className="flex items-center gap-1.5 py-0.5" aria-label="Journées">
          {days.map((day) => {
            const isActive = day.id === activeDayId;
            if (editingDayId === day.id) {
              return (
                <input
                  key={day.id}
                  autoFocus
                  value={editDayName}
                  onChange={(e) => setEditDayName(e.target.value)}
                  onBlur={() => handleCommitRename(day.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCommitRename(day.id);
                    if (e.key === 'Escape') setEditingDayId(null);
                  }}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg border-2 border-[#2451B2] bg-white text-[#1A2230] w-32 focus:outline-none"
                />
              );
            }

            return (
              <div key={day.id} className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectDay(day.id)}
                  className={`min-h-[32px] px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#2451B2] text-white font-semibold'
                      : 'bg-white border border-[#E6E1D8] hover:bg-[#EFECE5] text-[#535E70]'
                  }`}
                >
                  {day.label}
                </button>
                {isActive && (
                  <div className="flex items-center ml-0.5">
                    <button
                      type="button"
                      title="Renommer cette journée"
                      aria-label="Renommer cette journée"
                      onClick={() => {
                        setEditingDayId(day.id);
                        setEditDayName(day.label);
                      }}
                      className="p-1.5 rounded-md text-[#535E70] hover:text-[#2451B2] hover:bg-[#EFECE5] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Dupliquer cette journée"
                      aria-label="Dupliquer cette journée"
                      onClick={() => onDuplicateDay(day.id)}
                      className="p-1.5 rounded-md text-[#535E70] hover:text-[#2451B2] hover:bg-[#EFECE5] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {days.length > 1 && (
                      <button
                        type="button"
                        title="Supprimer cette journée"
                        aria-label="Supprimer cette journée"
                        onClick={() => onDeleteDay(day.id)}
                        className="p-1.5 rounded-md text-[#535E70] hover:text-[#C23B3B] hover:bg-[#FDEEEE] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {addingDay ? (
            <input
              autoFocus
              placeholder="Ex. Mercredi"
              value={newDayName}
              onChange={(e) => setNewDayName(e.target.value)}
              onBlur={handleCreateDay}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateDay();
                if (e.key === 'Escape') {
                  setNewDayName('');
                  setAddingDay(false);
                }
              }}
              className="px-2.5 py-1 text-xs rounded-lg border-2 border-[#2451B2] bg-white text-[#1A2230] w-28 focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAddingDay(true)}
              title="Ajouter une journée"
              className="min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#2451B2] hover:bg-[#EDF2FC] flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Jour</span>
            </button>
          )}
        </nav>
      </div>
    </div>
  );
}
