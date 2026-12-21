import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertTriangle,
  GripHorizontal,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pin,
  X,
} from 'lucide-react';
import {
  MATERIAL_OPTIONS,
  NOISE_LEVEL_OPTIONS,
  WORK_MODE_OPTIONS,
} from '../../data/defaultWorkspace';
import type { MaterialKey, SessionClimate } from '../../types/workspace';
import { MaterialGlyph, NoiseGlyph, WorkModeGlyph } from './ClimateIcons';

interface ClimateWidgetProps {
  sessionTitle: string;
  climate: SessionClimate;
  isOpen: boolean;
  isExpanded: boolean;
  isPinnedBadge: boolean;
  onChangeClimate: (next: SessionClimate) => void;
  onClose: () => void;
  onToggleExpand: () => void;
  onTogglePinnedBadge: () => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function ClimateWidget({
  sessionTitle,
  climate,
  isOpen,
  isExpanded,
  isPinnedBadge,
  onChangeClimate,
  onClose,
  onToggleExpand,
  onTogglePinnedBadge,
}: ClimateWidgetProps) {
  const [pos, setPos] = useState(() => ({
    x: 340,
    y: 78,
  }));
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Sonomètre micro optionnel
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micThreshold, setMicThreshold] = useState(60);
  const [micTooLoud, setMicTooLoud] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const thresholdRef = useRef(micThreshold);
  thresholdRef.current = micThreshold;

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => ({
        x: clamp(prev.x, 12, Math.max(12, window.innerWidth - 430)),
        y: clamp(prev.y, 12, Math.max(12, window.innerHeight - 240)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!micActive) {
      setMicLevel(0);
      setMicTooLoud(false);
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
            setMicTooLoud(now - loudSince > 1200);
          } else {
            loudSince = null;
            setMicTooLoud(false);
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

  const activeNoise =
    NOISE_LEVEL_OPTIONS.find((n) => n.id === climate.noiseLevel) ?? NOISE_LEVEL_OPTIONS[1];
  const activeWork =
    WORK_MODE_OPTIONS.find((w) => w.id === climate.workMode) ?? WORK_MODE_OPTIONS[0];
  const selectedMaterials = MATERIAL_OPTIONS.filter((m) =>
    climate.materials.includes(m.id)
  );

  const toggleMaterial = (matId: MaterialKey) => {
    const exists = climate.materials.includes(matId);
    const nextMaterials = exists
      ? climate.materials.filter((m) => m !== matId)
      : [...climate.materials, matId];
    onChangeClimate({ ...climate, materials: nextMaterials });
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
      x: clamp(drag.origX + (e.clientX - drag.startX), 12, window.innerWidth - 430),
      y: clamp(drag.origY + (e.clientY - drag.startY), 12, window.innerHeight - 220),
    });
  };

  const handleDragEnd = () => {
    dragRef.current = null;
  };

  // Mode badge épinglé discret (quand le panneau est fermé mais épinglé)
  if (!isOpen) {
    if (!isPinnedBadge) return null;

    return (
      <button
        type="button"
        onClick={onTogglePinnedBadge}
        title="Ouvrir les réglages Climat & Matériel"
        className={`no-print fixed bottom-3 left-3 z-30 flex items-center gap-2 px-3 py-2 rounded-2xl border shadow-lg backdrop-blur-md transition-all cursor-pointer ${
          micTooLoud
            ? 'bg-[#C23B3B] text-white border-[#A62F2F]'
            : 'bg-white/92 hover:bg-white text-slate-900 border-slate-200'
        }`}
      >
        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${activeNoise.dotClass}`} />
        <NoiseGlyph level={activeNoise.id} className="w-4 h-4 shrink-0" />
        <span className="text-xs font-extrabold">{activeNoise.shortLabel}</span>

        <span className="h-3.5 w-px bg-slate-300" />
        <WorkModeGlyph workMode={activeWork.id} className="w-4 h-4 text-indigo-700 shrink-0" />
        <span className="text-xs font-bold">{activeWork.label}</span>

        {selectedMaterials.length > 0 && (
          <>
            <span className="h-3.5 w-px bg-slate-300" />
            <div className="flex items-center gap-1 text-slate-700">
              {selectedMaterials.slice(0, 4).map((mat) => (
                <MaterialGlyph key={mat.id} material={mat.id} className="w-3.5 h-3.5" />
              ))}
              {selectedMaterials.length > 4 && (
                <span className="text-[10px] font-extrabold">+{selectedMaterials.length - 4}</span>
              )}
            </div>
          </>
        )}

        {micActive && (
          <>
            <span className="h-3.5 w-px bg-slate-300" />
            <div className="w-10 h-2 rounded-full bg-slate-200 overflow-hidden">
              <div
                style={{ width: `${micLevel}%` }}
                className={`h-full transition-all ${
                  micLevel > micThreshold ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
              />
            </div>
          </>
        )}
      </button>
    );
  }

  // Mode Focus plein écran VPI
  if (isExpanded) {
    return (
      <div className="no-print fixed inset-0 z-50 bg-slate-50 flex flex-col p-6 sm:p-8 overflow-y-auto select-none">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              Consignes de travail — {sessionTitle}
            </p>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">
              Climat de classe & Matériel
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleExpand}
              className="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-900 text-sm font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Réduire</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-xl bg-slate-200 hover:bg-rose-600 hover:text-white text-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1">
          {/* Colonne 1 : Niveau sonore */}
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-6 flex flex-col justify-between shadow-sm">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-4">
                1. Niveau sonore attendu
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {NOISE_LEVEL_OPTIONS.map((opt) => {
                  const selected = climate.noiseLevel === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeClimate({ ...climate, noiseLevel: opt.id })}
                      className={`p-4 rounded-2xl border-2 text-left flex items-center gap-4 transition-all cursor-pointer ${
                        selected
                          ? opt.activeCard
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full shrink-0 ${opt.dotClass}`} />
                      <NoiseGlyph level={opt.id} className="w-7 h-7 shrink-0" />
                      <div>
                        <div className="text-lg font-extrabold leading-tight">{opt.label}</div>
                        <div className="text-xs font-medium opacity-80">{opt.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sonomètre micro en grand */}
            <div className="mt-5 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Sonomètre micro
                </span>
                <button
                  type="button"
                  onClick={() => setMicActive((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    micActive
                      ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{micActive ? 'Couper le micro' : 'Activer le micro'}</span>
                </button>
              </div>

              {micError && (
                <p className="text-xs font-semibold text-rose-600 mt-1">{micError}</p>
              )}

              {micActive && (
                <div className="space-y-2 mt-2">
                  <div className="relative h-5 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      style={{ width: `${micLevel}%` }}
                      className={`h-full transition-all duration-75 ${
                        micLevel > micThreshold
                          ? 'bg-rose-500'
                          : micLevel > micThreshold * 0.75
                          ? 'bg-amber-400'
                          : 'bg-emerald-500'
                      }`}
                    />
                    <div
                      style={{ left: `${micThreshold}%` }}
                      className="absolute top-0 bottom-0 w-1 bg-slate-900"
                    />
                  </div>
                  {micTooLoud && (
                    <div className="px-3 py-2 rounded-xl bg-rose-100 text-rose-800 text-xs font-extrabold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>Niveau sonore trop élevé — on baisse la voix !</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Colonne 2 : Modalité de travail */}
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-4">
              2. Comment travaillons-nous ?
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {WORK_MODE_OPTIONS.map((opt) => {
                const selected = climate.workMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeClimate({ ...climate, workMode: opt.id })}
                    className={`p-4 rounded-2xl border-2 text-left flex items-center gap-4 transition-all cursor-pointer ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                        selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <WorkModeGlyph workMode={opt.id} className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-lg font-extrabold leading-tight">{opt.label}</div>
                      <div className="text-xs font-medium opacity-80">{opt.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Colonne 3 : Matériel à sortir */}
          <div className="rounded-3xl bg-white border-2 border-slate-200 p-6 shadow-sm">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 mb-4">
              3. Matériel à sortir sur la table
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {MATERIAL_OPTIONS.map((mat) => {
                const selected = climate.materials.includes(mat.id);
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => toggleMaterial(mat.id)}
                    className={`p-3.5 rounded-2xl border-2 flex items-center gap-2.5 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <MaterialGlyph
                      material={mat.id}
                      className={`w-5 h-5 shrink-0 ${
                        selected ? 'text-amber-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="text-sm font-extrabold leading-tight">{mat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Panneau flottant déplaçable
  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className="no-print fixed z-40 w-[420px] max-w-[94vw] rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl overflow-hidden select-none"
    >
      <div
        onPointerDown={handleDragStart}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
        className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs font-extrabold uppercase tracking-wider truncate">
            Climat & Matériel
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onTogglePinnedBadge}
            title="Épingler un mini badge en coin d'écran"
            className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
              isPinnedBadge
                ? 'bg-indigo-500 text-white'
                : 'hover:bg-white/15 text-slate-200'
            }`}
          >
            <Pin className="w-3 h-3" />
            <span>Épingler</span>
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            title="Afficher en grand format VPI"
            className="p-1.5 rounded-lg hover:bg-white/15 text-slate-200 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Fermer"
            className="p-1.5 rounded-lg hover:bg-rose-600 text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-4 space-y-4 max-h-[78vh] overflow-y-auto">
        {/* Niveau sonore attendu */}
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
            Niveau sonore attendu ({sessionTitle})
          </div>
          <div className="grid grid-cols-2 gap-2">
            {NOISE_LEVEL_OPTIONS.map((opt) => {
              const selected = climate.noiseLevel === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeClimate({ ...climate, noiseLevel: opt.id })}
                  className={`px-3 py-2 rounded-xl border-2 text-left flex items-center gap-2 transition-all cursor-pointer ${
                    selected
                      ? opt.activeCard
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dotClass}`} />
                  <NoiseGlyph level={opt.id} className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-extrabold truncate">{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sonomètre micro optionnel */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-700">Sonomètre micro</span>
            <button
              type="button"
              onClick={() => setMicActive((prev) => !prev)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                micActive
                  ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {micActive ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{micActive ? 'Couper' : 'Activer'}</span>
            </button>
          </div>

          {micError && <p className="text-xs font-semibold text-rose-600">{micError}</p>}

          {micActive && (
            <div className="space-y-2">
              <div className="relative h-3.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  style={{ width: `${micLevel}%` }}
                  className={`h-full transition-all duration-75 ${
                    micLevel > micThreshold
                      ? 'bg-rose-500'
                      : micLevel > micThreshold * 0.75
                      ? 'bg-amber-400'
                      : 'bg-emerald-500'
                  }`}
                />
                <div
                  style={{ left: `${micThreshold}%` }}
                  className="absolute top-0 bottom-0 w-0.5 bg-slate-900"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500">Seuil alerte</span>
                <input
                  type="range"
                  min={20}
                  max={95}
                  value={micThreshold}
                  onChange={(e) => setMicThreshold(Number(e.target.value))}
                  className="w-36 accent-indigo-600 cursor-pointer"
                />
              </div>

              {micTooLoud && (
                <div className="px-2.5 py-1.5 rounded-xl bg-rose-100 text-rose-800 text-xs font-extrabold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Trop fort — on baisse le volume !</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modalité de travail */}
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
            Modalité de travail
          </div>
          <div className="grid grid-cols-2 gap-2">
            {WORK_MODE_OPTIONS.map((opt) => {
              const selected = climate.workMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeClimate({ ...climate, workMode: opt.id })}
                  className={`px-3 py-2 rounded-xl border-2 text-left flex items-center gap-2 transition-all cursor-pointer ${
                    selected
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <WorkModeGlyph workMode={opt.id} className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-extrabold truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Matériel attendu */}
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
            Matériel nécessaire
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MATERIAL_OPTIONS.map((mat) => {
              const selected = climate.materials.includes(mat.id);
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => toggleMaterial(mat.id)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    selected
                      ? 'border-amber-500 bg-amber-50 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <MaterialGlyph material={mat.id} className="w-3.5 h-3.5" />
                  <span>{mat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
