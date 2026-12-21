import { useEffect, useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  FilePlus2,
  Pencil,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  NOISE_LEVEL_OPTIONS,
  SESSION_COLORS,
  WORK_MODE_OPTIONS,
} from '../data/defaultWorkspace';
import type { AppMode, SessionItem } from '../types/workspace';
import { SessionIconGlyph } from './SessionIconBadge';

function parseTimeToMinutes(hhmm: string): number | null {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function getCurrentMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
}

interface TimelineSidebarProps {
  dayLabel: string;
  sessions: SessionItem[];
  activeSessionId: string;
  mode: AppMode;
  onSelectSession: (sessionId: string) => void;
  onAddSession: () => void;
  onEditSession: (session: SessionItem) => void;
  onDuplicateSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onMoveSession: (sessionId: string, direction: 'up' | 'down') => void;
  onDropFilesOnSession: (sessionId: string, files: FileList) => void;
  onToggleSessionStepDone?: (sessionId: string, stepId: string) => void;
  onStartTimerForMinutes?: (minutes: number) => void;
}

export function TimelineSidebar({
  dayLabel,
  sessions,
  activeSessionId,
  mode,
  onSelectSession,
  onAddSession,
  onEditSession,
  onDuplicateSession,
  onDeleteSession,
  onMoveSession,
  onDropFilesOnSession,
  onToggleSessionStepDone,
  onStartTimerForMinutes,
}: TimelineSidebarProps) {
  const [dragOverSessionId, setDragOverSessionId] = useState<string | null>(null);
  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutes());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMinutes(getCurrentMinutes()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const handleDragOver = (e: DragEvent<HTMLDivElement>, sessionId: string) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    if (dragOverSessionId !== sessionId) {
      setDragOverSessionId(sessionId);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>, sessionId: string) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    if (dragOverSessionId === sessionId) {
      setDragOverSessionId(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, sessionId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverSessionId(null);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFilesOnSession(sessionId, e.dataTransfer.files);
    }
  };

  return (
    <aside className="no-print w-68 xl:w-76 shrink-0 bg-white border-r border-slate-200/80 flex flex-col h-full">
      <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Frise de la journée
          </h2>
          <p className="text-sm font-extrabold text-slate-900 truncate">
            {dayLabel} · {sessions.length} séance{sessions.length > 1 ? 's' : ''}
          </p>
        </div>
        {mode === 'preparation' && (
          <button
            type="button"
            onClick={onAddSession}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Séance</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {sessions.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 p-6 text-center text-slate-500">
            <p className="text-sm font-medium mb-3">Aucune séance préparée pour {dayLabel}.</p>
            {mode === 'preparation' && (
              <button
                type="button"
                onClick={onAddSession}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 cursor-pointer"
              >
                + Ajouter la première séance
              </button>
            )}
          </div>
        ) : (
          sessions.map((session, index) => {
            const isActive = session.id === activeSessionId;
            const isDragTarget = dragOverSessionId === session.id;
            const theme = SESSION_COLORS[session.color];

            const startMin = parseTimeToMinutes(session.startTime);
            const endMin = parseTimeToMinutes(session.endTime);
            const hasValidRange = startMin !== null && endMin !== null && endMin > startMin;
            const isLive = hasValidRange && nowMinutes >= startMin! && nowMinutes < endMin!;
            const isCompleted = hasValidRange && nowMinutes >= endMin!;
            const liveProgress = isLive
              ? Math.min(100, Math.max(0, ((nowMinutes - startMin!) / (endMin! - startMin!)) * 100))
              : 0;
            const remainingMin = isLive ? Math.max(1, Math.ceil(endMin! - nowMinutes)) : 0;

            const climateNoise = session.climate
              ? NOISE_LEVEL_OPTIONS.find((n) => n.id === session.climate!.noiseLevel)
              : null;
            const climateWork = session.climate
              ? WORK_MODE_OPTIONS.find((w) => w.id === session.climate!.workMode)
              : null;

            return (
              <div
                key={session.id}
                onDragOver={(e) => handleDragOver(e, session.id)}
                onDragLeave={(e) => handleDragLeave(e, session.id)}
                onDrop={(e) => handleDrop(e, session.id)}
                onClick={() => onSelectSession(session.id)}
                className={`group relative rounded-2xl border p-3 transition-all cursor-pointer select-none ${
                  isDragTarget
                    ? 'border-indigo-500 bg-indigo-50 ring-4 ring-indigo-200 scale-[1.01]'
                    : isActive
                    ? `border-2 ${theme.activeBorder} ${theme.activeBg} shadow-xs`
                    : isCompleted
                    ? 'border-slate-200/70 bg-slate-50/75 hover:border-slate-300 hover:bg-slate-50'
                    : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${theme.iconBg} ${theme.iconText}`}
                  >
                    <SessionIconGlyph icon={session.icon} className="w-5 h-5" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-slate-500 tabular-nums">
                          {session.startTime} – {session.endTime}
                        </span>
                        {isCompleted && (
                          <span
                            title="Créneau terminé"
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-100 text-emerald-700"
                          >
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${theme.badgeBg} ${theme.badgeText}`}
                      >
                        {session.supports.length} support{session.supports.length > 1 ? 's' : ''}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug line-clamp-2">
                      {session.title}
                    </h3>
                    {session.objective && (
                      <p className="text-[11px] font-medium text-slate-500 mt-0.5 line-clamp-2">
                        {session.objective}
                      </p>
                    )}

                    {(isLive || (climateNoise && climateWork)) && (
                      <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap">
                        {isLive ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[11px] font-extrabold">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1D7A52]" />
                            <span>En cours · {remainingMin} min</span>
                          </span>
                        ) : (
                          <span />
                        )}

                        {climateNoise && climateWork && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                            <span className={`w-2 h-2 rounded-full ${climateNoise.dotClass}`} />
                            <span>{climateNoise.shortLabel}</span>
                            <span>·</span>
                            <span>{climateWork.label}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isLive && (
                  <div className="mt-2.5 h-1.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      style={{ width: `${liveProgress}%` }}
                      className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                    />
                  </div>
                )}

                {isActive && session.steps && session.steps.length > 0 && (
                  <div
                    className="mt-2.5 pt-2 border-t border-slate-200/70 space-y-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {session.steps.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-1.5 text-[11px] font-semibold"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleSessionStepDone?.(session.id, st.id)}
                          className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer group/step"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border ${
                              st.done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-slate-300 group-hover/step:border-indigo-500'
                            }`}
                          >
                            {st.done && <Check className="w-2.5 h-2.5" />}
                          </span>
                          <span
                            className={`truncate ${
                              st.done ? 'line-through text-slate-400' : 'text-slate-700'
                            }`}
                          >
                            {st.title}
                          </span>
                        </button>

                        {onStartTimerForMinutes && (
                          <button
                            type="button"
                            onClick={() => onStartTimerForMinutes(st.durationMin)}
                            title={`Lancer le minuteur sur ${st.durationMin} min`}
                            className="px-1.5 py-0.5 rounded-md bg-white hover:bg-indigo-600 hover:text-white border border-slate-200 text-indigo-700 text-[10px] font-extrabold flex items-center gap-0.5 shrink-0 cursor-pointer tabular-nums transition-colors"
                          >
                            <Timer className="w-2.5 h-2.5" />
                            <span>{st.durationMin}m</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {isDragTarget && (
                  <div className="mt-2 rounded-xl bg-indigo-600 text-white px-2.5 py-1.5 text-xs font-bold flex items-center justify-center gap-1.5">
                    <FilePlus2 className="w-4 h-4" />
                    <span>Déposer dans cette séance</span>
                  </div>
                )}

                {mode === 'preparation' && !isDragTarget && (
                  <div
                    className="mt-2 pt-2 border-t border-slate-200/80 flex items-center justify-end gap-1 opacity-80 group-hover:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMoveSession(session.id, 'up')}
                      title="Monter"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === sessions.length - 1}
                      onClick={() => onMoveSession(session.id, 'down')}
                      title="Descendre"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-white disabled:opacity-30 cursor-pointer disabled:cursor-default"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditSession(session)}
                      title="Modifier la séance"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-white cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateSession(session.id)}
                      title="Dupliquer la séance"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      title="Supprimer la séance"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {mode === 'preparation' && sessions.length > 0 && (
        <div className="p-3 border-t border-slate-200 bg-slate-50/80">
          <button
            type="button"
            onClick={onAddSession}
            className="w-full py-2.5 px-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-indigo-500 hover:bg-indigo-50/60 text-slate-700 hover:text-indigo-700 text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter une séance</span>
          </button>
        </div>
      )}
    </aside>
  );
}
