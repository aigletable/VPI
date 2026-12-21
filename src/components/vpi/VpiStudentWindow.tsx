import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Gauge, GripHorizontal, Hourglass, Timer } from 'lucide-react';
import {
  createDefaultHomeworkData,
  createDefaultNotebookData,
  createDefaultRitualsData,
} from '../../data/defaultWorkspace';
import * as storageClient from '../../services/storageClient';
import type { VpiProjectionState } from '../../types/workspace';
import { HomeworkStudio } from '../HomeworkStudio';
import { NotebookStudio } from '../NotebookStudio';
import {
  getPrimaryStage,
  SoundEqualizerBars,
  StagePictogram,
} from '../pilotage/SoundMeterWidget';
import {
  formatTimerSeconds,
  HourglassVisual,
  TimeTimerDisc,
} from '../pilotage/VisualTimerWidget';
import { RitualsStudio } from '../RitualsStudio';
import { DocumentStudio } from '../studio/DocumentStudio';
import { ClassroomTopDown2D } from '../classroom/ClassroomTopDown2D';
import { LofiClassroomStandby } from './LofiClassroomStandby';

const noop = () => {};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function loadSavedWidgetLayout(
  key: string,
  fallbackX: number,
  fallbackY: number
): { x: number; y: number; width: number | null } {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as { x?: number; y?: number; width?: number | null };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return {
          x: parsed.x,
          y: parsed.y,
          width: typeof parsed.width === 'number' ? parsed.width : null,
        };
      }
    }
  } catch {
    // ignore
  }
  return { x: fallbackX, y: fallbackY, width: null };
}

function saveWidgetLayout(key: string, x: number, y: number, width: number | null): void {
  try {
    window.localStorage.setItem(key, JSON.stringify({ x, y, width }));
  } catch {
    // ignore
  }
}

export function VpiStudentWindow() {
  const [state, setState] = useState<VpiProjectionState | null>(null);

  // Positions & tailles libres des widgets sur le VPI (souris, doigt ou stylet)
  const [timerPos, setTimerPos] = useState<{ x: number; y: number }>(() => {
    const fallbackX = typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 336) : 700;
    const saved = loadSavedWidgetLayout('vpi_timer_pos_v1', fallbackX, 16);
    return { x: saved.x, y: saved.y };
  });
  const [timerWidthOverride, setTimerWidthOverride] = useState<number | null>(() => {
    const fallbackX = typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 336) : 700;
    return loadSavedWidgetLayout('vpi_timer_pos_v1', fallbackX, 16).width;
  });

  const [soundPos, setSoundPos] = useState<{ x: number; y: number }>(() => {
    const saved = loadSavedWidgetLayout('vpi_sound_pos_v1', 16, 16);
    return { x: saved.x, y: saved.y };
  });
  const [soundWidthOverride, setSoundWidthOverride] = useState<number | null>(() =>
    loadSavedWidgetLayout('vpi_sound_pos_v1', 16, 16).width
  );

  const lastSyncedTimerPosVersionRef = useRef(0);
  const lastSyncedSoundPosVersionRef = useRef(0);
  const lastProfTimerWidthRef = useRef<number | null>(null);
  const lastProfSoundWidthRef = useRef<number | null>(null);

  const timerDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const timerResizeRef = useRef<{
    startX: number;
    origWidth: number;
  } | null>(null);

  const soundDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const soundResizeRef = useRef<{
    startX: number;
    origWidth: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    void storageClient.requestVpiState().then((initial) => {
      if (active && initial) {
        setState(initial);
      }
    });
    const unsubscribe = storageClient.subscribeVpiState((next) => {
      setState(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Re-borner les widgets si la taille de la fenêtre VPI change
  useEffect(() => {
    const onResize = () => {
      setTimerPos((prev) => ({
        x: clamp(prev.x, 6, Math.max(6, window.innerWidth - 220)),
        y: clamp(prev.y, 6, Math.max(6, window.innerHeight - 120)),
      }));
      setSoundPos((prev) => ({
        x: clamp(prev.x, 6, Math.max(6, window.innerWidth - 220)),
        y: clamp(prev.y, 6, Math.max(6, window.innerHeight - 120)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Si l'enseignante déplace le Minuteur sur l'écran Prof, suivre proportionnellement sur le VPI
  // sans jamais écraser un déplacement effectué directement sur le VPI lors des ticks 1s
  useEffect(() => {
    const t = state?.timer;
    if (!t) return;
    if (
      lastProfTimerWidthRef.current !== null &&
      lastProfTimerWidthRef.current !== t.widgetWidth
    ) {
      setTimerWidthOverride(null);
    }
    lastProfTimerWidthRef.current = t.widgetWidth;

    const ver = t.posVersion ?? 0;
    if (
      ver > lastSyncedTimerPosVersionRef.current &&
      typeof t.posNormX === 'number' &&
      typeof t.posNormY === 'number'
    ) {
      lastSyncedTimerPosVersionRef.current = ver;
      const w = clamp(timerWidthOverride ?? (t.widgetWidth || 300), 210, 520);
      const availW = Math.max(1, window.innerWidth - w - 12);
      const availH = Math.max(1, window.innerHeight - 220);
      const nx = Math.round(6 + clamp(t.posNormX, 0, 1) * availW);
      const ny = Math.round(6 + clamp(t.posNormY, 0, 1) * availH);
      setTimerPos({ x: nx, y: ny });
      saveWidgetLayout('vpi_timer_pos_v1', nx, ny, timerWidthOverride);
    }
  }, [
    state?.timer?.posVersion,
    state?.timer?.posNormX,
    state?.timer?.posNormY,
    state?.timer?.widgetWidth,
    timerWidthOverride,
  ]);

  // Même suivi intelligent pour le Sonomètre
  useEffect(() => {
    const sm = state?.soundMeter;
    if (!sm) return;
    if (
      lastProfSoundWidthRef.current !== null &&
      lastProfSoundWidthRef.current !== sm.widgetWidth
    ) {
      setSoundWidthOverride(null);
    }
    lastProfSoundWidthRef.current = sm.widgetWidth;

    const ver = sm.posVersion ?? 0;
    if (
      ver > lastSyncedSoundPosVersionRef.current &&
      typeof sm.posNormX === 'number' &&
      typeof sm.posNormY === 'number'
    ) {
      lastSyncedSoundPosVersionRef.current = ver;
      const w = clamp(soundWidthOverride ?? (sm.widgetWidth || 300), 220, 520);
      const availW = Math.max(1, window.innerWidth - w - 12);
      const availH = Math.max(1, window.innerHeight - 220);
      const nx = Math.round(6 + clamp(sm.posNormX, 0, 1) * availW);
      const ny = Math.round(6 + clamp(sm.posNormY, 0, 1) * availH);
      setSoundPos({ x: nx, y: ny });
      saveWidgetLayout('vpi_sound_pos_v1', nx, ny, soundWidthOverride);
    }
  }, [
    state?.soundMeter?.posVersion,
    state?.soundMeter?.posNormX,
    state?.soundMeter?.posNormY,
    state?.soundMeter?.widgetWidth,
    soundWidthOverride,
  ]);

  const renderBaseStage = () => {
    if (!state || state.blackout) {
      return (
        <LofiClassroomStandby
          isPaused={Boolean(state?.blackout)}
          sessionTitle={state?.sessionTitle ?? null}
          houses={state?.houses ?? []}
        />
      );
    }

    if (state.classroomLiveView?.active) {
      if (state.classroomLiveView.viewStyle === 'top2d') {
        return (
          <div className="relative flex-1 w-full h-full min-h-0 flex flex-col">
            <ClassroomTopDown2D
              houses={state.houses}
              liveStudents={state.classroomLiveView.students}
              overlayMode={state.classroomLiveView.overlayMode}
              showNames={state.classroomLiveView.showNames}
              hideBehaviorColors={state.classroomLiveView.hideBehaviorColors}
              pointPopups={state.classroomLiveView.pointPopups}
              enableCameraControls={false}
              readOnlyVpi={true}
            />
          </div>
        );
      }
      return (
        <LofiClassroomStandby
          isPaused={false}
          sessionTitle="Vie de la classe"
          houses={state.houses}
          liveStudents={state.classroomLiveView.students}
          overlayMode={state.classroomLiveView.overlayMode}
          showNames={state.classroomLiveView.showNames}
          hideBehaviorColors={state.classroomLiveView.hideBehaviorColors}
          pointPopups={state.classroomLiveView.pointPopups}
        />
      );
    }

    const support = state.support;
    if (!support) {
      return (
        <LofiClassroomStandby
          isPaused={false}
          sessionTitle={state.sessionTitle}
          houses={state.houses}
        />
      );
    }

    if ((support.kind === 'pdf' || support.kind === 'image') && support.asset) {
      const matchingDocView =
        state.documentView &&
        state.documentView.storedFileName === support.asset.storedFileName
          ? state.documentView
          : null;

      return (
        <div className="flex-1 min-h-0 flex flex-col">
          <DocumentStudio
            key={support.id}
            kind={support.kind === 'pdf' ? 'pdf' : 'image'}
            storedFileName={support.asset.storedFileName}
            title={support.title}
            masks={support.masks ?? []}
            textAnnotations={support.textAnnotations ?? []}
            isClassMode={true}
            readOnlyMirror={true}
            externalViewState={matchingDocView}
            onChangeMasks={noop}
            onChangeTextAnnotations={noop}
          />
        </div>
      );
    }

    if (support.kind === 'notebook') {
      return (
        <div className="flex-1 min-h-0 flex flex-col pointer-events-none">
          <NotebookStudio
            title={support.title}
            paperStyle={support.paperStyle ?? 'seyes'}
            data={support.notebookData ?? createDefaultNotebookData(support.paperStyle ?? 'seyes')}
            isClassMode={true}
            onChangePaperStyle={noop}
            onChangeData={noop}
            onExportPdf={noop}
          />
        </div>
      );
    }

    if (support.kind === 'rituals') {
      return (
        <div className="flex-1 min-h-0 flex flex-col pointer-events-none bg-white">
          <RitualsStudio
            data={support.ritualsData ?? createDefaultRitualsData()}
            dayDateKey={state.dayDateKey}
            houses={state.houses}
            mode="classe"
            isFullscreen={true}
            onToggleFullscreen={noop}
            onAdjustHousePoints={noop}
            onChange={noop}
          />
        </div>
      );
    }

    return (
      <div className="flex-1 min-h-0 flex flex-col pointer-events-none bg-white">
        <HomeworkStudio
          data={support.homeworkData ?? createDefaultHomeworkData()}
          isClassMode={true}
          onChangeData={noop}
          onExportPdf={noop}
        />
      </div>
    );
  };

  const timer = state?.timer;
  const soundMeter = state?.soundMeter;

  const timerFraction =
    timer && timer.totalSeconds > 0 ? timer.remainingSeconds / timer.totalSeconds : 0;
  const timerWidth = timer
    ? clamp(timerWidthOverride ?? (timer.widgetWidth || 300), 210, 520)
    : 300;
  const timerVisualPx = Math.round(clamp(timerWidth * 0.44, 96, 230));
  const timerFontPx = Math.round(clamp(timerWidth * 0.13, 24, 58));

  const soundStage = soundMeter
    ? getPrimaryStage(soundMeter.level, soundMeter.threshold)
    : null;
  const soundWidth = soundMeter
    ? clamp(soundWidthOverride ?? (soundMeter.widgetWidth || 300), 220, 520)
    : 300;
  const soundBarHeightPx = Math.round(clamp(soundWidth * 0.24, 52, 130));
  const soundBadgePx = Math.round(clamp(soundWidth * 0.16, 40, 80));

  // Gestionnaires déplacement & taille libre du Sonomètre directement sur le VPI
  const handleSoundDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    soundDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: soundPos.x,
      origY: soundPos.y,
    };
  };

  const handleSoundDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = soundDragRef.current;
    if (!drag) return;
    setSoundPos({
      x: clamp(drag.origX + (e.clientX - drag.startX), 6, window.innerWidth - soundWidth - 6),
      y: clamp(drag.origY + (e.clientY - drag.startY), 6, window.innerHeight - 100),
    });
  };

  const handleSoundDragEnd = () => {
    if (!soundDragRef.current) return;
    soundDragRef.current = null;
    saveWidgetLayout('vpi_sound_pos_v1', soundPos.x, soundPos.y, soundWidthOverride);
  };

  const handleSoundResizeStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    soundResizeRef.current = { startX: e.clientX, origWidth: soundWidth };
  };

  const handleSoundResizeMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = soundResizeRef.current;
    if (!r) return;
    const maxW = Math.min(520, window.innerWidth - soundPos.x - 8);
    setSoundWidthOverride(clamp(r.origWidth + (e.clientX - r.startX), 220, Math.max(240, maxW)));
  };

  const handleSoundResizeEnd = () => {
    if (!soundResizeRef.current) return;
    soundResizeRef.current = null;
    saveWidgetLayout('vpi_sound_pos_v1', soundPos.x, soundPos.y, soundWidthOverride);
  };

  // Gestionnaires déplacement & taille libre du Minuteur directement sur le VPI
  const handleTimerDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    timerDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: timerPos.x,
      origY: timerPos.y,
    };
  };

  const handleTimerDragMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = timerDragRef.current;
    if (!drag) return;
    setTimerPos({
      x: clamp(drag.origX + (e.clientX - drag.startX), 6, window.innerWidth - timerWidth - 6),
      y: clamp(drag.origY + (e.clientY - drag.startY), 6, window.innerHeight - 100),
    });
  };

  const handleTimerDragEnd = () => {
    if (!timerDragRef.current) return;
    timerDragRef.current = null;
    saveWidgetLayout('vpi_timer_pos_v1', timerPos.x, timerPos.y, timerWidthOverride);
  };

  const handleTimerResizeStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    timerResizeRef.current = { startX: e.clientX, origWidth: timerWidth };
  };

  const handleTimerResizeMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = timerResizeRef.current;
    if (!r) return;
    const maxW = Math.min(520, window.innerWidth - timerPos.x - 8);
    setTimerWidthOverride(clamp(r.origWidth + (e.clientX - r.startX), 210, Math.max(230, maxW)));
  };

  const handleTimerResizeEnd = () => {
    if (!timerResizeRef.current) return;
    timerResizeRef.current = null;
    saveWidgetLayout('vpi_timer_pos_v1', timerPos.x, timerPos.y, timerWidthOverride);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-100 select-none flex flex-col">
      {renderBaseStage()}

      {/* Sonomètre permanent et librement déplaçable sur le VPI */}
      {soundMeter?.visible && soundStage && (
        soundMeter.isExpanded ? (
          <div className="fixed inset-0 z-50 bg-slate-50/98 backdrop-blur-sm flex flex-col items-center justify-center p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                <Gauge className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Sonomètre de classe</h2>
                <p className="text-xs font-semibold text-slate-500">Repère visuel élève</p>
              </div>
            </div>

            <div
              className={`w-full max-w-3xl rounded-3xl border-4 p-10 text-center space-y-6 shadow-xl transition-colors ${
                soundStage.bgClass
              } ${soundMeter.isOver ? 'ring-2 ring-rose-500' : ''}`}
            >
              <div className="flex flex-col items-center gap-3">
                <div
                  className={`w-24 h-24 rounded-3xl flex items-center justify-center shadow-md ${soundStage.badgeClass}`}
                >
                  <StagePictogram stageId={soundStage.id} className="w-12 h-12" />
                </div>
                <h3 className={`text-5xl font-black ${soundStage.textClass}`}>
                  {soundStage.title}
                </h3>
                <p className={`text-xl font-bold ${soundStage.textClass} opacity-85`}>
                  {soundStage.childRule}
                </p>
              </div>

              <div className="max-w-xl mx-auto bg-white/85 rounded-3xl p-6 border border-white">
                <SoundEqualizerBars
                  level={soundMeter.level}
                  threshold={soundMeter.threshold}
                  heightPx={140}
                />
              </div>
            </div>
          </div>
        ) : (
          <div
            onPointerDown={handleSoundDragStart}
            onPointerMove={handleSoundDragMove}
            onPointerUp={handleSoundDragEnd}
            onPointerCancel={handleSoundDragEnd}
            style={{
              left: `${clamp(soundPos.x, 6, Math.max(6, (typeof window !== 'undefined' ? window.innerWidth : 1280) - soundWidth - 6))}px`,
              top: `${clamp(soundPos.y, 6, Math.max(6, (typeof window !== 'undefined' ? window.innerHeight : 800) - 100))}px`,
              width: `${soundWidth}px`,
            }}
            title="Glisser pour déplacer n’importe où sur le VPI"
            className="fixed z-50 rounded-3xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl overflow-hidden cursor-grab active:cursor-grabbing touch-none"
          >
            <div
              className={`px-3.5 py-2 text-white flex items-center justify-between gap-2 ${
                soundMeter.isOver ? 'bg-rose-600' : 'bg-slate-900'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <GripHorizontal className="w-4 h-4 text-white/60 shrink-0" />
                <Gauge className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  Sonomètre
                </span>
              </div>
              <span className="text-[10px] font-bold text-white/75 tabular-nums">
                Seuil {soundMeter.threshold}%
              </span>
            </div>

            <div className="p-3 relative">
              <div
                className={`rounded-2xl border-2 p-3 space-y-2.5 transition-colors ${
                  soundStage.bgClass
                } ${soundMeter.isOver ? 'ring-2 ring-rose-500' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div
                    style={{ width: `${soundBadgePx}px`, height: `${soundBadgePx}px` }}
                    className={`rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${soundStage.badgeClass}`}
                  >
                    <StagePictogram stageId={soundStage.id} className="w-1/2 h-1/2" />
                  </div>
                  <div className="min-w-0">
                    <div className={`text-lg font-black leading-tight ${soundStage.textClass}`}>
                      {soundStage.title}
                    </div>
                    <div
                      className={`text-[11px] font-bold ${soundStage.textClass} opacity-80 leading-snug`}
                    >
                      {soundStage.childRule}
                    </div>
                  </div>
                </div>

                <div className="bg-white/85 rounded-xl p-2.5 border border-white">
                  <SoundEqualizerBars
                    level={soundMeter.level}
                    threshold={soundMeter.threshold}
                    heightPx={soundBarHeightPx}
                  />
                </div>
              </div>

              <div
                onPointerDown={handleSoundResizeStart}
                onPointerMove={handleSoundResizeMove}
                onPointerUp={handleSoundResizeEnd}
                onPointerCancel={handleSoundResizeEnd}
                title="Glisser pour agrandir ou réduire"
                className="absolute bottom-1 right-1 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 text-slate-400 hover:text-indigo-600"
              >
                <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rounded-br-xs" />
              </div>
            </div>
          </div>
        )
      )}

      {/* Minuteur / Sablier permanent et librement déplaçable sur le VPI */}
      {timer?.visible && (
        timer.isExpanded ? (
          <div className="fixed inset-0 z-50 bg-slate-50/98 backdrop-blur-sm flex flex-col items-center justify-center p-8 gap-6">
            <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-indigo-100 text-indigo-800 text-sm font-extrabold">
              {timer.visualMode === 'hourglass' ? (
                <Hourglass className="w-4 h-4" />
              ) : (
                <Timer className="w-4 h-4" />
              )}
              <span>{timer.visualMode === 'hourglass' ? 'Sablier visuel' : 'Minuteur'}</span>
            </div>

            {timer.visualMode === 'hourglass' ? (
              <HourglassVisual
                fraction={timerFraction}
                isRunning={timer.isRunning}
                finished={timer.finished}
                heightPx={300}
              />
            ) : (
              <TimeTimerDisc
                fraction={timerFraction}
                finished={timer.finished}
                sizePx={300}
              />
            )}

            {!timer.hideNumbers && (
              <div
                className={`text-7xl font-black tracking-tight tabular-nums ${
                  timer.finished ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {formatTimerSeconds(timer.remainingSeconds)}
              </div>
            )}

            {timer.finished && (
              <div className="px-6 py-2.5 rounded-full bg-rose-600 text-white text-xl font-extrabold shadow-lg">
                Temps écoulé !
              </div>
            )}
          </div>
        ) : (
          <div
            onPointerDown={handleTimerDragStart}
            onPointerMove={handleTimerDragMove}
            onPointerUp={handleTimerDragEnd}
            onPointerCancel={handleTimerDragEnd}
            style={{
              left: `${clamp(timerPos.x, 6, Math.max(6, (typeof window !== 'undefined' ? window.innerWidth : 1280) - timerWidth - 6))}px`,
              top: `${clamp(timerPos.y, 6, Math.max(6, (typeof window !== 'undefined' ? window.innerHeight : 800) - 100))}px`,
              width: `${timerWidth}px`,
            }}
            title="Glisser pour déplacer n’importe où sur le VPI"
            className={`fixed z-50 rounded-3xl bg-white/95 backdrop-blur-md border shadow-2xl overflow-hidden cursor-grab active:cursor-grabbing touch-none ${
              timer.finished ? 'border-rose-400 ring-2 ring-rose-300' : 'border-slate-200'
            }`}
          >
            <div
              className={`px-3.5 py-2 text-white flex items-center justify-between gap-2 ${
                timer.finished ? 'bg-rose-600' : 'bg-slate-900'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <GripHorizontal className="w-4 h-4 text-white/60 shrink-0" />
                {timer.visualMode === 'hourglass' ? (
                  <Hourglass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Timer className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="text-[11px] font-extrabold uppercase tracking-wider">
                  {timer.visualMode === 'hourglass' ? 'Sablier' : 'Minuteur'}
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  timer.finished
                    ? 'bg-white text-rose-700'
                    : timer.isRunning
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white/15 text-slate-200'
                }`}
              >
                {timer.finished ? 'Terminé !' : timer.isRunning ? 'En cours' : 'En pause'}
              </span>
            </div>

            <div className="p-3.5 flex flex-col items-center gap-2.5 relative">
              {timer.visualMode === 'hourglass' ? (
                <HourglassVisual
                  fraction={timerFraction}
                  isRunning={timer.isRunning}
                  finished={timer.finished}
                  heightPx={timerVisualPx}
                />
              ) : (
                <TimeTimerDisc
                  fraction={timerFraction}
                  finished={timer.finished}
                  sizePx={timerVisualPx}
                />
              )}

              {!timer.hideNumbers && (
                <div
                  style={{ fontSize: `${timerFontPx}px` }}
                  className={`font-black leading-none tracking-tight tabular-nums ${
                    timer.finished ? 'text-rose-600' : 'text-slate-900'
                  }`}
                >
                  {formatTimerSeconds(timer.remainingSeconds)}
                </div>
              )}

              {timer.finished && (
                <div className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-extrabold">
                  Temps écoulé !
                </div>
              )}

              <div
                onPointerDown={handleTimerResizeStart}
                onPointerMove={handleTimerResizeMove}
                onPointerUp={handleTimerResizeEnd}
                onPointerCancel={handleTimerResizeEnd}
                title="Glisser pour agrandir ou réduire"
                className="absolute bottom-1 right-1 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 text-slate-400 hover:text-indigo-600"
              >
                <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rounded-br-xs" />
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
