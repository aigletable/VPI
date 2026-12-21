import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  GripHorizontal,
  Hourglass,
  Maximize2,
  Minimize2,
  Minus,
  MonitorOff,
  MonitorPlay,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { TimerSoundKind } from '../../types/workspace';

interface VisualTimerWidgetProps {
  isOpen: boolean;
  isExpanded: boolean;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  finished: boolean;
  soundKind: TimerSoundKind;
  hideNumbers: boolean;
  showOnVpi?: boolean;
  onClose: () => void;
  onMinimizeOnPc?: () => void;
  onToggleExpand: () => void;
  onToggleShowOnVpi?: () => void;
  onVisualStateChange?: (state: {
    visualMode: 'disc' | 'hourglass';
    widgetWidth: number;
    posNormX?: number;
    posNormY?: number;
    posVersion?: number;
  }) => void;
  onSelectDuration: (seconds: number) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onAddMinute: () => void;
  onChangeSound: (kind: TimerSoundKind) => void;
  onToggleHideNumbers: () => void;
  onTestSound: () => void;
}

const PRESET_MINUTES = [1, 2, 5, 10, 15, 20];

const SOUND_OPTIONS: { id: TimerSoundKind; label: string }[] = [
  { id: 'chime', label: 'Carillon' },
  { id: 'bell', label: 'Bol' },
  { id: 'mute', label: 'Muet' },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function formatTimerSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function TimeTimerDisc({
  fraction,
  finished,
  sizePx,
  sizeClass,
}: {
  fraction: number;
  finished: boolean;
  sizePx?: number;
  sizeClass?: string;
}) {
  const f = clamp(fraction, 0, 1);
  const fillColor = f > 0.3 ? '#10b981' : f > 0.1 ? '#f59e0b' : '#ef4444';

  let wedgePath = '';
  if (f > 0.001 && f < 0.999) {
    const angle = f * 2 * Math.PI;
    const endAngle = -Math.PI / 2 + angle;
    const x2 = 100 + 80 * Math.cos(endAngle);
    const y2 = 100 + 80 * Math.sin(endAngle);
    const largeArc = f > 0.5 ? 1 : 0;
    wedgePath = `M 100 100 L 100 20 A 80 80 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
  }

  return (
    <svg
      viewBox="0 0 200 200"
      style={sizePx ? { width: `${sizePx}px`, height: `${sizePx}px` } : undefined}
      className={`${sizeClass ?? ''} shrink-0`}
    >
      <circle
        cx="100"
        cy="100"
        r="92"
        fill="#ffffff"
        stroke={finished ? '#ef4444' : '#e2e8f0'}
        strokeWidth={finished ? '6' : '4'}
      />

      {f >= 0.999 && <circle cx="100" cy="100" r="80" fill={fillColor} />}
      {wedgePath && <path d={wedgePath} fill={fillColor} />}

      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
        const x1 = 100 + 83 * Math.cos(a);
        const y1 = 100 + 83 * Math.sin(a);
        const x2 = 100 + 90 * Math.cos(a);
        const y2 = 100 + 90 * Math.sin(a);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke="#475569"
            strokeWidth={i % 3 === 0 ? '3' : '1.5'}
            strokeLinecap="round"
          />
        );
      })}

      <circle cx="100" cy="100" r="6" fill="#0f172a" />
    </svg>
  );
}

export function HourglassVisual({
  fraction,
  isRunning,
  finished,
  heightPx,
  sizeClass,
}: {
  fraction: number;
  isRunning: boolean;
  finished: boolean;
  heightPx?: number;
  sizeClass?: string;
}) {
  const f = clamp(fraction, 0, 1);
  const done = 1 - f;
  const sandColor = f > 0.35 ? '#10b981' : f > 0.12 ? '#f59e0b' : '#ef4444';
  const sandDark = f > 0.35 ? '#059669' : f > 0.12 ? '#d97706' : '#dc2626';

  // Top bulb y ranges from 28 (top) to 114 (neck) -> height 86
  const topY = 28 + (1 - f) * 82;
  const topClipH = Math.max(0, 114 - topY);

  // Bottom pile rises from 212 (base) toward 132 -> max height 76
  const bottomPileH = done * 74;
  const bottomY = 212 - bottomPileH;

  return (
    <svg
      viewBox="0 0 180 240"
      style={
        heightPx
          ? { height: `${heightPx}px`, width: `${Math.round(heightPx * 0.75)}px` }
          : undefined
      }
      className={`${sizeClass ?? ''} shrink-0 select-none`}
    >
      <defs>
        <clipPath id="hg-top-bulb">
          <path d="M 38 28 L 142 28 C 142 74, 102 104, 94 115 L 86 115 C 78 104, 38 74, 38 28 Z" />
        </clipPath>
        <clipPath id="hg-bottom-bulb">
          <path d="M 86 125 L 94 125 C 102 136, 142 166, 142 212 L 38 212 C 38 166, 78 136, 86 125 Z" />
        </clipPath>
      </defs>

      {/* Cadre bois haut & bas */}
      <rect x="24" y="12" width="132" height="14" rx="7" fill="#334155" />
      <rect x="24" y="214" width="132" height="14" rx="7" fill="#334155" />
      <rect x="30" y="26" width="5" height="188" rx="2.5" fill="#cbd5e1" />
      <rect x="145" y="26" width="5" height="188" rx="2.5" fill="#cbd5e1" />

      {/* Verre sablier */}
      <path
        d="M 38 28 L 142 28 C 142 74, 102 104, 94 115 L 94 125 C 102 136, 142 166, 142 212 L 38 212 C 38 166, 78 136, 86 125 L 86 115 C 78 104, 38 74, 38 28 Z"
        fill="#f8fafc"
        stroke={finished ? '#ef4444' : '#94a3b8'}
        strokeWidth="4"
      />

      {/* Sable du haut */}
      {f > 0.005 && (
        <g clipPath="url(#hg-top-bulb)">
          <rect x="34" y={topY} width="112" height={topClipH + 6} fill={sandColor} />
          <path
            d={`M 38 ${topY} Q 90 ${topY + 10} 142 ${topY}`}
            fill="none"
            stroke={sandDark}
            strokeWidth="3"
          />
        </g>
      )}

      {/* Filet de sable qui coule quand en marche */}
      {isRunning && f > 0.005 && (
        <>
          <line
            x1="90"
            y1="114"
            x2="90"
            y2={Math.max(126, bottomY + 4)}
            stroke={sandColor}
            strokeWidth="3.2"
            strokeDasharray="6 4"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="10"
              to="0"
              dur="0.45s"
              repeatCount="indefinite"
            />
          </line>
          <circle cx="90" cy={Math.max(128, bottomY)} r="3.5" fill={sandDark} />
        </>
      )}

      {/* Tas de sable du bas */}
      {done > 0.005 && (
        <g clipPath="url(#hg-bottom-bulb)">
          <path
            d={`M 36 214 L 36 ${bottomY + 14} Q 90 ${Math.max(126, bottomY - 12)} 144 ${
              bottomY + 14
            } L 144 214 Z`}
            fill={sandColor}
          />
          <path
            d={`M 42 ${bottomY + 13} Q 90 ${Math.max(126, bottomY - 11)} 138 ${bottomY + 13}`}
            fill="none"
            stroke={sandDark}
            strokeWidth="2.5"
          />
        </g>
      )}

      {/* Reflet verre */}
      <path
        d="M 48 38 C 48 64, 66 86, 78 102"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.7"
      />
      <path
        d="M 48 202 C 48 178, 64 156, 76 140"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeLinecap="round"
        opacity="0.6"
      />
    </svg>
  );
}

export function VisualTimerWidget({
  isOpen,
  isExpanded,
  totalSeconds,
  remainingSeconds,
  isRunning,
  finished,
  soundKind,
  hideNumbers,
  showOnVpi = true,
  onClose,
  onMinimizeOnPc,
  onToggleExpand,
  onToggleShowOnVpi,
  onVisualStateChange,
  onSelectDuration,
  onToggleRun,
  onReset,
  onAddMinute,
  onChangeSound,
  onToggleHideNumbers,
  onTestSound,
}: VisualTimerWidgetProps) {
  const [visualMode, setVisualMode] = useState<'disc' | 'hourglass'>('hourglass');
  const [compactMode, setCompactMode] = useState(false);
  const [widgetWidth, setWidgetWidth] = useState(320);
  const [pos, setPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 348) : 820,
    y: 74,
  }));
  const [posVersion, setPosVersion] = useState(0);
  const [customMin, setCustomMin] = useState('');

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resizeRef = useRef<{
    startX: number;
    origWidth: number;
  } | null>(null);

  const onVisualStateChangeRef = useRef(onVisualStateChange);
  onVisualStateChangeRef.current = onVisualStateChange;

  useEffect(() => {
    const availW = typeof window !== 'undefined' ? Math.max(1, window.innerWidth - widgetWidth - 12) : 800;
    const availH = typeof window !== 'undefined' ? Math.max(1, window.innerHeight - 160) : 600;
    onVisualStateChangeRef.current?.({
      visualMode,
      widgetWidth,
      posNormX: clamp((pos.x - 6) / availW, 0, 1),
      posNormY: clamp((pos.y - 6) / availH, 0, 1),
      posVersion,
    });
  }, [visualMode, widgetWidth, pos.x, pos.y, posVersion]);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => ({
        x: clamp(prev.x, 8, Math.max(8, window.innerWidth - 220)),
        y: clamp(prev.y, 8, Math.max(8, window.innerHeight - 160)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!isOpen) return null;

  const fraction = totalSeconds > 0 ? remainingSeconds / totalSeconds : 0;
  const formatted = formatTimerSeconds(remainingSeconds);

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const mins = Number(customMin.replace(',', '.'));
    if (Number.isFinite(mins) && mins > 0 && mins <= 180) {
      onSelectDuration(Math.round(mins * 60));
      setCustomMin('');
    }
  };

  const handleDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isExpanded) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handleDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setPos({
      x: clamp(drag.origX + (e.clientX - drag.startX), 6, window.innerWidth - widgetWidth - 6),
      y: clamp(drag.origY + (e.clientY - drag.startY), 6, window.innerHeight - 120),
    });
    setPosVersion((v) => v + 1);
  };

  const handleDragEnd = () => {
    dragRef.current = null;
  };

  const handleResizeStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = {
      startX: e.clientX,
      origWidth: widgetWidth,
    };
  };

  const handleResizeMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = resizeRef.current;
    if (!r) return;
    const maxW = typeof window !== 'undefined' ? Math.min(620, window.innerWidth - pos.x - 8) : 620;
    setWidgetWidth(clamp(r.origWidth + (e.clientX - r.startX), 210, Math.max(240, maxW)));
  };

  const handleResizeEnd = () => {
    resizeRef.current = null;
  };

  const visualSizePx = Math.round(clamp(widgetWidth * (compactMode ? 0.56 : 0.36), 92, 280));
  const numberFontPx = Math.round(clamp(widgetWidth * 0.13, 24, 64));

  // Mode Focus plein écran VPI
  if (isExpanded) {
    return (
      <div className="no-print fixed inset-0 z-50 bg-slate-50/98 backdrop-blur-sm flex flex-col items-center justify-between p-6 sm:p-8 select-none">
        <div className="w-full max-w-4xl flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
              {visualMode === 'hourglass' ? (
                <Hourglass className="w-5 h-5" />
              ) : (
                <Timer className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {visualMode === 'hourglass' ? 'Sablier visuel' : 'Minuteur Time Timer'}
              </h2>
              <p className="text-xs font-semibold text-slate-500">Mode Focus VPI</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setVisualMode('hourglass')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  visualMode === 'hourglass'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Hourglass className="w-3.5 h-3.5" />
                <span>Sablier</span>
              </button>
              <button
                type="button"
                onClick={() => setVisualMode('disc')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  visualMode === 'disc'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Disque</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleHideNumbers}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                hideNumbers
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {hideNumbers ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              <span>{hideNumbers ? 'Afficher chiffres' : 'Masquer chiffres'}</span>
            </button>

            {onToggleShowOnVpi && (
              <button
                type="button"
                onClick={onToggleShowOnVpi}
                title={
                  showOnVpi
                    ? 'Affiché automatiquement sur le VPI Élèves (cliquer pour masquer)'
                    : 'Masqué du VPI Élèves (cliquer pour projeter)'
                }
                className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border cursor-pointer ${
                  showOnVpi
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                }`}
              >
                {showOnVpi ? (
                  <MonitorPlay className="w-4 h-4" />
                ) : (
                  <MonitorOff className="w-4 h-4" />
                )}
                <span>{showOnVpi ? 'VPI visible' : 'Masqué VPI'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleExpand}
              className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Réduire</span>
            </button>

            {onMinimizeOnPc && (
              <button
                type="button"
                onClick={onMinimizeOnPc}
                title="Réduire sur votre PC (reste affiché sur le VPI)"
                className="px-3 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                <span>Réduire sur PC</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              title="Fermer le minuteur (PC + VPI)"
              className="p-2 rounded-xl bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4 my-auto">
          {visualMode === 'hourglass' ? (
            <HourglassVisual
              fraction={fraction}
              isRunning={isRunning}
              finished={finished}
              sizeClass="h-72 sm:h-96 drop-shadow-md"
            />
          ) : (
            <TimeTimerDisc
              fraction={fraction}
              finished={finished}
              sizeClass="w-72 h-72 sm:w-96 sm:h-96 drop-shadow-md"
            />
          )}

          {!hideNumbers && (
            <div
              className={`text-6xl sm:text-7xl font-black tracking-tight tabular-nums ${
                finished ? 'text-rose-600' : 'text-slate-900'
              }`}
            >
              {formatted}
            </div>
          )}

          {finished && (
            <div className="px-4 py-1.5 rounded-full bg-rose-100 text-rose-800 text-sm font-extrabold">
              Temps écoulé !
            </div>
          )}
        </div>

        <div className="w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESET_MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSelectDuration(m * 60)}
                className={`px-3 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                  totalSeconds === m * 60
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {m} min
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onAddMinute}
              className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>1 min</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>RàZ</span>
            </button>

            <button
              type="button"
              onClick={onToggleRun}
              className={`px-5 py-2.5 rounded-xl text-sm font-extrabold flex items-center gap-2 shadow-sm cursor-pointer ${
                isRunning
                  ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isRunning ? 'Pause' : 'Démarrer'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Mode Widget flottant déplaçable partout et redimensionnable
  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${widgetWidth}px` }}
      className="no-print fixed z-40 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl overflow-hidden select-none"
    >
      {/* Poignée de déplacement + switch Disque / Sablier + Épuré */}
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        className="px-3.5 py-2 bg-slate-900 text-white flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-[11px] font-extrabold uppercase tracking-wider truncate">
            {visualMode === 'hourglass' ? 'Sablier' : 'Minuteur'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setVisualMode((v) => (v === 'hourglass' ? 'disc' : 'hourglass'))}
            title={
              visualMode === 'hourglass'
                ? 'Passer en disque Time Timer'
                : 'Passer en sablier animé'
            }
            className="px-1.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-extrabold text-amber-200 flex items-center gap-1 cursor-pointer"
          >
            {visualMode === 'hourglass' ? (
              <Clock className="w-3 h-3" />
            ) : (
              <Hourglass className="w-3 h-3" />
            )}
            <span>{visualMode === 'hourglass' ? 'Disque' : 'Sablier'}</span>
          </button>

          {onToggleShowOnVpi && (
            <button
              type="button"
              onClick={onToggleShowOnVpi}
              title={
                showOnVpi
                  ? 'Affiché automatiquement sur le VPI Élèves (cliquer pour masquer)'
                  : 'Masqué du VPI Élèves (cliquer pour projeter)'
              }
              className={`px-1.5 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1 cursor-pointer ${
                showOnVpi
                  ? 'bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/35'
                  : 'bg-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {showOnVpi ? (
                <MonitorPlay className="w-3 h-3" />
              ) : (
                <MonitorOff className="w-3 h-3" />
              )}
              <span>VPI</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCompactMode((c) => !c)}
            title={compactMode ? 'Afficher tous les réglages' : 'Mode épuré VPI (sans boutons)'}
            className={`p-1.5 rounded-lg cursor-pointer ${
              compactMode ? 'bg-indigo-500 text-white' : 'hover:bg-white/15 text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleHideNumbers}
            title={hideNumbers ? 'Afficher les chiffres' : 'Masquer les chiffres'}
            className="p-1.5 rounded-lg hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            {hideNumbers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            title="Agrandir en plein écran VPI"
            className="p-1.5 rounded-lg hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          {onMinimizeOnPc && (
            <button
              type="button"
              onClick={onMinimizeOnPc}
              title="Réduire sur votre PC (reste affiché sur le VPI)"
              className="p-1.5 rounded-lg hover:bg-white/15 text-sky-300 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Fermer le minuteur (PC + VPI)"
            className="p-1.5 rounded-lg hover:bg-rose-600 text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3.5 space-y-3 relative">
        {/* Visuel (Sablier ou Disque) + compteur */}
        <div
          className={`flex items-center justify-center gap-3 ${
            compactMode ? 'flex-col py-1' : ''
          }`}
        >
          {visualMode === 'hourglass' ? (
            <HourglassVisual
              fraction={fraction}
              isRunning={isRunning}
              finished={finished}
              heightPx={visualSizePx}
            />
          ) : (
            <TimeTimerDisc fraction={fraction} finished={finished} sizePx={visualSizePx} />
          )}

          <div className={`flex flex-col ${compactMode ? 'items-center' : 'items-start'}`}>
            {!hideNumbers ? (
              <span
                style={{ fontSize: `${numberFontPx}px`, lineHeight: 1.05 }}
                className={`font-black tracking-tight tabular-nums ${
                  finished ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {formatted}
              </span>
            ) : (
              <span className="text-xs font-bold text-slate-500">Chiffres masqués</span>
            )}
            {finished && (
              <span className="mt-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold">
                Temps écoulé !
              </span>
            )}
            {compactMode && (
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleRun}
                  className={`px-3 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1 cursor-pointer ${
                    isRunning
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-emerald-600 text-white'
                  }`}
                >
                  {isRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{isRunning ? 'Pause' : 'Go'}</span>
                </button>
                <button
                  type="button"
                  onClick={onReset}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        {!compactMode && (
          <>
            {/* Raccourcis durées + libre */}
            <div className="flex items-center gap-1 flex-wrap">
              {PRESET_MINUTES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectDuration(m * 60)}
                  className={`px-2 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    totalSeconds === m * 60
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {m}m
                </button>
              ))}
              <form onSubmit={handleCustomSubmit} className="flex items-center gap-1 ml-auto">
                <input
                  type="text"
                  inputMode="decimal"
                  value={customMin}
                  onChange={(e) => setCustomMin(e.target.value)}
                  placeholder="min"
                  className="w-12 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 text-center focus:outline-none focus:border-indigo-500"
                />
              </form>
            </div>

            {/* Boutons d'action */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleRun}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                  isRunning
                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isRunning ? 'Pause' : 'Démarrer'}</span>
              </button>

              <button
                type="button"
                onClick={onAddMinute}
                title="Ajouter 1 minute"
                className="py-2 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                +1m
              </button>

              <button
                type="button"
                onClick={onReset}
                title="Réinitialiser"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Alerte sonore */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 flex-wrap">
                {SOUND_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeSound(opt.id)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      soundKind === opt.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={soundKind === 'mute'}
                onClick={onTestSound}
                title="Tester l'alerte sonore"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                {soundKind === 'mute' ? (
                  <VolumeX className="w-3.5 h-3.5" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </>
        )}

        {/* Poignée de redimensionnement libre coin bas-droit */}
        <div
          onPointerDown={handleResizeStart}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
          onPointerCancel={handleResizeEnd}
          title="Glisser pour agrandir ou réduire la taille du widget"
          className="absolute bottom-1 right-1 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-slate-400 hover:text-indigo-600"
        >
          <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rounded-br-xs" />
        </div>
      </div>
    </div>
  );
}
