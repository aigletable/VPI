import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertTriangle,
  Gauge,
  GripHorizontal,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Minus,
  MonitorOff,
  MonitorPlay,
  Sparkles,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface SoundMeterWidgetProps {
  isOpen: boolean;
  isExpanded: boolean;
  showOnVpi?: boolean;
  onClose: () => void;
  onMinimizeOnPc?: () => void;
  onToggleExpand: () => void;
  onToggleShowOnVpi?: () => void;
  onLiveStateChange?: (state: {
    level: number;
    threshold: number;
    isOver: boolean;
    micActive: boolean;
    widgetWidth: number;
    posNormX?: number;
    posNormY?: number;
    posVersion?: number;
  }) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface PrimarySoundStage {
  id: 'silence' | 'whisper' | 'group' | 'loud';
  title: string;
  childRule: string;
  bgClass: string;
  textClass: string;
  badgeClass: string;
  barHex: string;
}

export function getPrimaryStage(level: number, threshold: number): PrimarySoundStage {
  if (level > threshold) {
    return {
      id: 'loud',
      title: 'Trop fort !',
      childRule: 'On baisse tout de suite le volume',
      bgClass: 'bg-rose-50 border-rose-300',
      textClass: 'text-rose-900',
      badgeClass: 'bg-rose-600 text-white',
      barHex: '#ef4444',
    };
  }
  if (level <= 24) {
    return {
      id: 'silence',
      title: 'Silence',
      childRule: 'Silence complet — chacun travaille',
      bgClass: 'bg-emerald-50 border-emerald-200',
      textClass: 'text-emerald-900',
      badgeClass: 'bg-emerald-600 text-white',
      barHex: '#10b981',
    };
  }
  if (level <= 52) {
    return {
      id: 'whisper',
      title: 'Chuchotement',
      childRule: 'Voix de souris — à deux tout bas',
      bgClass: 'bg-sky-50 border-sky-200',
      textClass: 'text-sky-900',
      badgeClass: 'bg-sky-600 text-white',
      barHex: '#0284c7',
    };
  }
  return {
    id: 'group',
    title: 'Voix posée',
    childRule: 'On parle calmement dans son îlot',
    bgClass: 'bg-amber-50 border-amber-200',
    textClass: 'text-amber-950',
    badgeClass: 'bg-amber-500 text-slate-950',
    barHex: '#f59e0b',
  };
}

export function StagePictogram({
  stageId,
  className,
}: {
  stageId: PrimarySoundStage['id'];
  className: string;
}) {
  switch (stageId) {
    case 'silence':
      return <VolumeX className={className} />;
    case 'whisper':
      return <Volume1 className={className} />;
    case 'group':
      return <Volume2 className={className} />;
    case 'loud':
      return <AlertTriangle className={className} />;
  }
}

export function SoundEqualizerBars({
  level,
  threshold,
  heightPx,
}: {
  level: number;
  threshold: number;
  heightPx: number;
}) {
  return (
    <div className="w-full flex items-end gap-1.5" style={{ height: `${heightPx}px` }}>
      {Array.from({ length: 10 }, (_, idx) => {
        const barThreshold = (idx + 1) * 10;
        const lit = level >= barThreshold - 4;
        const barRatio = (idx + 1) / 10;
        const color =
          barThreshold > threshold
            ? '#ef4444'
            : barThreshold > 52
              ? '#f59e0b'
              : barThreshold > 24
                ? '#0284c7'
                : '#10b981';

        return (
          <div
            key={idx}
            style={{
              height: `${Math.round(30 + barRatio * 70)}%`,
              backgroundColor: lit ? color : '#e2e8f0',
            }}
            className="flex-1 rounded-full transition-colors duration-75"
          />
        );
      })}
    </div>
  );
}

export function SoundMeterWidget({
  isOpen,
  isExpanded,
  showOnVpi = true,
  onClose,
  onMinimizeOnPc,
  onToggleExpand,
  onToggleShowOnVpi,
  onLiveStateChange,
}: SoundMeterWidgetProps) {
  const [compactMode, setCompactMode] = useState(false);
  const [widgetWidth, setWidgetWidth] = useState(300);
  const [pos, setPos] = useState(() => ({
    x: 340,
    y: 74,
  }));
  const [posVersion, setPosVersion] = useState(0);

  const [micActive, setMicActive] = useState(false);
  const [manualLevel, setManualLevel] = useState(18);
  const [micLevel, setMicLevel] = useState(0);
  const [threshold, setThreshold] = useState(65);
  const [tooLoud, setTooLoud] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const thresholdRef = useRef(threshold);
  thresholdRef.current = threshold;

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

  useEffect(() => {
    if (!micActive) {
      setMicLevel(0);
      setTooLoud(false);
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let smoothed = 0;
    let loudSince: number | null = null;

    async function startMic() {
      try {
        setMicError(null);
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Microphone non pris en charge sur cet appareil.');
        }

        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) {
          throw new Error('API audio indisponible.');
        }

        audioCtx = new Ctx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.fftSize);

        const loop = () => {
          if (cancelled) return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i += 1) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          const instant = clamp(Math.round(rms * 280), 0, 100);
          smoothed = smoothed * 0.72 + instant * 0.28;
          const rounded = Math.round(smoothed);
          setMicLevel(rounded);

          const now = performance.now();
          if (rounded > thresholdRef.current) {
            if (loudSince === null) loudSince = now;
            setTooLoud(now - loudSince > 900);
          } else {
            loudSince = null;
            setTooLoud(false);
          }

          rafId = window.requestAnimationFrame(loop);
        };

        rafId = window.requestAnimationFrame(loop);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setMicError(`Micro indisponible : ${msg}`);
        setMicActive(false);
      }
    }

    void startMic();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close();
      }
    };
  }, [micActive]);

  const onLiveStateChangeRef = useRef(onLiveStateChange);
  onLiveStateChangeRef.current = onLiveStateChange;
  const lastLiveEmitAtRef = useRef(0);

  const activeLevel = micActive ? micLevel : manualLevel;
  const isOver = micActive ? tooLoud || activeLevel > threshold : activeLevel > threshold;

  useEffect(() => {
    const cb = onLiveStateChangeRef.current;
    if (!cb) return;
    const availW =
      typeof window !== 'undefined' ? Math.max(1, window.innerWidth - widgetWidth - 12) : 800;
    const availH = typeof window !== 'undefined' ? Math.max(1, window.innerHeight - 160) : 600;
    const payload = {
      level: activeLevel,
      threshold,
      isOver,
      micActive,
      widgetWidth,
      posNormX: clamp((pos.x - 6) / availW, 0, 1),
      posNormY: clamp((pos.y - 6) / availH, 0, 1),
      posVersion,
    };

    if (!micActive) {
      lastLiveEmitAtRef.current = performance.now();
      cb(payload);
      return;
    }

    const now = performance.now();
    const elapsed = now - lastLiveEmitAtRef.current;
    if (elapsed >= 80) {
      lastLiveEmitAtRef.current = now;
      cb(payload);
      return;
    }

    const t = window.setTimeout(() => {
      lastLiveEmitAtRef.current = performance.now();
      onLiveStateChangeRef.current?.(payload);
    }, 80 - elapsed);
    return () => window.clearTimeout(t);
  }, [activeLevel, threshold, isOver, micActive, widgetWidth, pos.x, pos.y, posVersion]);

  if (!isOpen) return null;

  const stage = getPrimaryStage(activeLevel, threshold);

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
    const maxW = typeof window !== 'undefined' ? Math.min(560, window.innerWidth - pos.x - 8) : 560;
    setWidgetWidth(clamp(r.origWidth + (e.clientX - r.startX), 230, Math.max(250, maxW)));
  };

  const handleResizeEnd = () => {
    resizeRef.current = null;
  };

  const renderEqualizerBars = (heightPx: number) => (
    <SoundEqualizerBars level={activeLevel} threshold={threshold} heightPx={heightPx} />
  );

  // Mode Plein écran VPI
  if (isExpanded) {
    return (
      <div className="no-print fixed inset-0 z-50 bg-slate-50/98 backdrop-blur-sm flex flex-col items-center justify-between p-6 sm:p-8 select-none">
        <div className="w-full max-w-4xl flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center">
              <Gauge className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Sonomètre de classe</h2>
              <p className="text-xs font-semibold text-slate-500">Affichage visuel primaire · VPI</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
              onClick={() => setMicActive((v) => !v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                micActive
                  ? 'bg-rose-600 text-white'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {micActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{micActive ? 'Couper micro' : 'Activer micro réel'}</span>
            </button>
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
                title="Réduire sur votre PC (reste actif sur le VPI)"
                className="px-3 py-2 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
                <span>Réduire sur PC</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMicActive(false);
                onClose();
              }}
              title="Fermer le sonomètre (PC + VPI)"
              className="p-2 rounded-xl bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className={`w-full max-w-3xl rounded-3xl border-4 p-8 sm:p-10 text-center space-y-6 shadow-xl transition-colors ${
            stage.bgClass
          } ${isOver ? 'ring-2 ring-rose-500' : ''}`}
        >
          <div className="flex flex-col items-center gap-3">
            <div
              className={`w-24 h-24 rounded-3xl flex items-center justify-center shadow-md ${stage.badgeClass}`}
            >
              <StagePictogram stageId={stage.id} className="w-12 h-12" />
            </div>
            <h3 className={`text-4xl sm:text-5xl font-black ${stage.textClass}`}>
              {stage.title}
            </h3>
            <p className={`text-lg font-bold ${stage.textClass} opacity-85`}>{stage.childRule}</p>
          </div>

          <div className="max-w-xl mx-auto bg-white/80 rounded-3xl p-6 border border-white">
            {renderEqualizerBars(140)}
          </div>
        </div>

        <div className="w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-lg p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { lbl: 'Silence', val: 15 },
              { lbl: 'Chuchotement', val: 40 },
              { lbl: 'Voix posée', val: 60 },
              { lbl: 'Trop fort', val: 88 },
            ].map((p) => (
              <button
                key={p.lbl}
                type="button"
                onClick={() => {
                  setMicActive(false);
                  setManualLevel(p.val);
                }}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-800 text-xs font-extrabold cursor-pointer"
              >
                {p.lbl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500">Seuil rouge ({threshold}%)</span>
            <input
              type="range"
              min={25}
              max={95}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="w-36 accent-indigo-600 cursor-pointer"
            />
          </div>
        </div>
      </div>
    );
  }

  const barHeightPx = Math.round(clamp(widgetWidth * 0.24, 52, 130));
  const badgeBoxPx = Math.round(clamp(widgetWidth * 0.16, 40, 76));

  // Mode Widget flottant redimensionnable et déplaçable partout
  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, width: `${widgetWidth}px` }}
      className="no-print fixed z-40 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl overflow-hidden select-none"
    >
      {/* Barre de titre / déplacement */}
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        className={`px-3.5 py-2 text-white flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing ${
          isOver ? 'bg-rose-600' : 'bg-slate-900'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-4 h-4 text-white/60 shrink-0" />
          <Gauge className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="text-[11px] font-extrabold uppercase tracking-wider truncate">
            Sonomètre
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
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
            title={compactMode ? 'Afficher les réglages' : 'Mode épuré VPI'}
            className={`p-1.5 rounded-lg cursor-pointer ${
              compactMode ? 'bg-indigo-500 text-white' : 'hover:bg-white/15 text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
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
              title="Réduire sur votre PC (reste actif sur le VPI)"
              className="p-1.5 rounded-lg hover:bg-white/15 text-sky-300 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMicActive(false);
              onClose();
            }}
            title="Fermer le sonomètre (PC + VPI)"
            className="p-1.5 rounded-lg hover:bg-rose-700 text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-3.5 space-y-3 relative">
        {/* Carte visuelle primaire */}
        <div
          className={`rounded-2xl border-2 p-3 space-y-2.5 transition-colors ${stage.bgClass} ${
            isOver ? 'ring-2 ring-rose-500' : ''
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              style={{ width: `${badgeBoxPx}px`, height: `${badgeBoxPx}px` }}
              className={`rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${stage.badgeClass}`}
            >
              <StagePictogram stageId={stage.id} className="w-1/2 h-1/2" />
            </div>
            <div className="min-w-0">
              <div className={`text-base sm:text-lg font-black leading-tight ${stage.textClass}`}>
                {stage.title}
              </div>
              <div className={`text-[11px] font-bold ${stage.textClass} opacity-80 leading-snug`}>
                {stage.childRule}
              </div>
            </div>
          </div>

          <div className="bg-white/85 rounded-xl p-2.5 border border-white">
            {renderEqualizerBars(barHeightPx)}
          </div>
        </div>

        {!compactMode && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMicActive((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  micActive
                    ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                    : 'bg-slate-900 text-white hover:bg-slate-800'
                }`}
              >
                {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{micActive ? 'Micro actif (Couper)' : 'Activer micro réel'}</span>
              </button>

              <span className="text-[11px] font-bold text-slate-500 tabular-nums">
                Seuil {threshold}%
              </span>
            </div>

            {micError && <p className="text-[11px] font-bold text-rose-600">{micError}</p>}

            {/* Boutons manuels rapides si pas de micro */}
            <div className="grid grid-cols-4 gap-1">
              {[
                { lbl: 'Silence', val: 15 },
                { lbl: 'Chuch.', val: 38 },
                { lbl: 'Groupe', val: 60 },
                { lbl: 'Trop fort', val: 88 },
              ].map((b) => (
                <button
                  key={b.lbl}
                  type="button"
                  onClick={() => {
                    setMicActive(false);
                    setManualLevel(b.val);
                  }}
                  className={`py-1 px-1.5 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                    !micActive && Math.abs(manualLevel - b.val) < 12
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {b.lbl}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-slate-500 shrink-0">Seuil rouge</span>
              <input
                type="range"
                min={25}
                max={95}
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="flex-1 accent-indigo-600 cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Poignée de redimensionnement libre coin bas-droit */}
        <div
          onPointerDown={handleResizeStart}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
          onPointerCancel={handleResizeEnd}
          title="Glisser pour agrandir ou réduire la taille du sonomètre"
          className="absolute bottom-1 right-1 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-slate-400 hover:text-indigo-600"
        >
          <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rounded-br-xs" />
        </div>
      </div>
    </div>
  );
}
