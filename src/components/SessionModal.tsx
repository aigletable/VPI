import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Layers, Sparkles } from 'lucide-react';
import { SESSION_COLORS, SESSION_ICON_OPTIONS } from '../data/defaultWorkspace';
import {
  getCe2CompetenciesForDiscipline,
  getDisciplineMeta,
  JOURNAL_DISCIPLINES,
} from '../data/journalData';
import { detectCe2Competencies, parseSessionHeading } from '../data/sessionSyncEngine';
import type {
  SessionColor,
  SessionIcon,
  SessionItem,
  TeachingSequence,
} from '../types/workspace';
import { formatDayLabelFromDateKey, getPeriodInfoForDateKey } from '../utils/calendar';
import { SessionIconGlyph } from './SessionIconBadge';
import { Modal } from './ui/Modal';

export interface SessionModalSaveValues {
  title: string;
  startTime: string;
  endTime: string;
  color: SessionColor;
  icon: SessionIcon;
  disciplineId?: string;
  objective?: string;
  competencyIds?: string[];
  sequenceLinkMode?: 'auto' | 'none' | string;
}

interface SessionModalProps {
  isOpen: boolean;
  initialSession: SessionItem | null;
  dateKey?: string;
  sequences?: TeachingSequence[];
  onClose: () => void;
  onSave: (values: SessionModalSaveValues) => void;
}

const COLOR_KEYS: SessionColor[] = [
  'indigo',
  'sky',
  'emerald',
  'amber',
  'rose',
  'violet',
  'slate',
];

export function SessionModal({
  isOpen,
  initialSession,
  dateKey,
  sequences = [],
  onClose,
  onSave,
}: SessionModalProps) {
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('09:45');
  const [color, setColor] = useState<SessionColor>('indigo');
  const [icon, setIcon] = useState<SessionIcon>('book');
  const [disciplineId, setDisciplineId] = useState<string>('francais');
  const [disciplineLocked, setDisciplineLocked] = useState(false);
  const [appearanceLocked, setAppearanceLocked] = useState(false);
  const [objective, setObjective] = useState('');
  const [selectedCompIds, setSelectedCompIds] = useState<string[]>([]);
  const [compsCustomized, setCompsCustomized] = useState(false);
  const [sequenceLinkMode, setSequenceLinkMode] = useState<string>('auto');

  useEffect(() => {
    if (!isOpen) return;
    if (initialSession) {
      setTitle(initialSession.title);
      setStartTime(initialSession.startTime);
      setEndTime(initialSession.endTime);
      setColor(initialSession.color);
      setIcon(initialSession.icon);
      const parsed = parseSessionHeading(
        initialSession.title,
        initialSession.objective,
        initialSession.disciplineId
      );
      setDisciplineId(initialSession.disciplineId ?? parsed.disciplineId);
      setDisciplineLocked(Boolean(initialSession.disciplineId));
      setAppearanceLocked(true);
      setObjective(initialSession.objective ?? '');
      setSelectedCompIds(initialSession.competencyIds ?? []);
      setCompsCustomized((initialSession.competencyIds?.length ?? 0) > 0);
      setSequenceLinkMode(initialSession.sequenceId ?? 'auto');
    } else {
      setTitle('');
      setStartTime('09:00');
      setEndTime('09:45');
      setColor('indigo');
      setIcon('book');
      setDisciplineId('francais');
      setDisciplineLocked(false);
      setAppearanceLocked(false);
      setObjective('');
      setSelectedCompIds([]);
      setCompsCustomized(false);
      setSequenceLinkMode('auto');
    }
  }, [isOpen, initialSession]);

  const parsedPreview = useMemo(
    () => parseSessionHeading(title, objective, disciplineLocked ? disciplineId : undefined),
    [title, objective, disciplineLocked, disciplineId]
  );

  // Mise à jour automatique de la discipline / couleur / icône à la frappe
  useEffect(() => {
    if (!isOpen || disciplineLocked) return;
    const inferred = parsedPreview.disciplineId;
    setDisciplineId(inferred);
    if (!appearanceLocked) {
      const meta = getDisciplineMeta(inferred);
      setColor(meta.sessionColor);
      setIcon(meta.sessionIcon);
    }
  }, [isOpen, disciplineLocked, appearanceLocked, parsedPreview.disciplineId]);

  const detectedComps = useMemo(() => {
    if (!title.trim() && !objective.trim()) return [];
    return detectCe2Competencies({
      title,
      objective,
      disciplineId,
    });
  }, [title, objective, disciplineId]);

  useEffect(() => {
    if (!isOpen || compsCustomized) return;
    setSelectedCompIds(detectedComps.map((c) => c.id));
  }, [isOpen, compsCustomized, detectedComps]);

  const availableDisciplineComps = useMemo(
    () => getCe2CompetenciesForDiscipline(disciplineId),
    [disciplineId]
  );

  const periodInfo = useMemo(
    () => (dateKey ? getPeriodInfoForDateKey(dateKey) : null),
    [dateKey]
  );

  if (!isOpen) return null;

  const discMeta = getDisciplineMeta(disciplineId);
  const autoSeqPreviewTitle = parsedPreview.hasSpecificTopic
    ? `${discMeta.shortLabel} — ${parsedPreview.topicTitle}`
    : `${discMeta.label}${periodInfo ? ` (${periodInfo.periodId} · S${periodInfo.weekInPeriod})` : ''}`;

  const toggleComp = (id: string) => {
    setCompsCustomized(true);
    setSelectedCompIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim() || 'Nouvelle séance';
    onSave({
      title: cleanTitle,
      startTime,
      endTime,
      color,
      icon,
      disciplineId,
      objective: objective.trim() || undefined,
      competencyIds: selectedCompIds,
      sequenceLinkMode,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialSession ? 'Modifier la séance' : 'Nouvelle séance'}
      subtitle={
        periodInfo && dateKey ? (
          <span className="capitalize">
            {formatDayLabelFromDateKey(dateKey)} · {periodInfo.periodId} S{periodInfo.weekInPeriod}
          </span>
        ) : undefined
      }
      maxWidthClass="max-w-2xl"
      bodyClassName="overflow-y-auto flex-1 min-h-0"
    >
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Nom de la séance
            </label>
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Français — Séance 2 sur les synonymes"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Discipline CE2
              </label>
              <select
                value={disciplineId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setDisciplineId(nextId);
                  setDisciplineLocked(true);
                  const m = getDisciplineMeta(nextId);
                  setColor(m.sessionColor);
                  setIcon(m.sessionIcon);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:outline-none focus:border-indigo-500"
              >
                {JOURNAL_DISCIPLINES.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Début
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Fin
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Notion / Objectif travaillé (alimente la Fiche de prép)
            </label>
            <input
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Ex. Trouver des synonymes de mots courants en contexte…"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Compétences CE2 détectées automatiquement */}
          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold text-indigo-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Compétences CE2 détectées ({selectedCompIds.length})</span>
              </span>
              {compsCustomized && detectedComps.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCompsCustomized(false);
                    setSelectedCompIds(detectedComps.map((c) => c.id));
                  }}
                  className="text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                >
                  Réappliquer la détection auto
                </button>
              )}
            </div>

            {availableDisciplineComps.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {availableDisciplineComps.map((c) => {
                  const selected = selectedCompIds.includes(c.id);
                  const isSuggested = detectedComps.some((d) => d.id === c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleComp(c.id)}
                      title={c.label}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer transition-colors text-left ${
                        selected
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : isSuggested
                          ? 'bg-white text-indigo-800 border-indigo-300'
                          : 'bg-white/80 text-slate-600 border-slate-200 hover:border-indigo-300'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 shrink-0" />}
                      <span className="truncate max-w-[260px]">
                        {c.subdomain} · {c.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Aucune compétence officielle liée à cette plage horaire.
              </p>
            )}
          </div>

          {/* Synchro automatique Séquence & Fiche de prép */}
          {discMeta.countsToward24h && disciplineId !== 'rituels' && (
            <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-3.5 space-y-2">
              <label className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                <span>Séquence &amp; Fiche de préparation</span>
              </label>
              <select
                value={sequenceLinkMode}
                onChange={(e) => setSequenceLinkMode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500"
              >
                <option value="auto">
                  Auto : créer / compléter « {autoSeqPreviewTitle} »
                  {parsedPreview.sessionNumber ? ` · Séance ${parsedPreview.sessionNumber}` : ''}
                </option>
                {sequences.map((seq) => (
                  <option key={seq.id} value={seq.id}>
                    Rattacher à : {seq.title} ({seq.periodId})
                  </option>
                ))}
                <option value="none">Ne pas créer / lier de fiche de prép pour l&apos;instant</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Couleur
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {COLOR_KEYS.map((key) => {
                  const theme = SESSION_COLORS[key];
                  const selected = color === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      title={theme.label}
                      onClick={() => {
                        setColor(key);
                        setAppearanceLocked(true);
                      }}
                      className={`w-7 h-7 rounded-full ${theme.swatch} cursor-pointer transition-transform ${
                        selected
                          ? 'ring-4 ring-offset-2 ring-indigo-500 scale-110'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                Pictogramme
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {SESSION_ICON_OPTIONS.map((opt) => {
                  const selected = icon === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => {
                        setIcon(opt.id);
                        setAppearanceLocked(true);
                      }}
                      className={`p-2 rounded-xl border flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <SessionIconGlyph icon={opt.id} className="w-4 h-4" />
                      <span className="truncate w-full text-center">{opt.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] text-[#1A2230] text-sm font-medium cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-sm font-semibold cursor-pointer"
            >
              {initialSession ? 'Enregistrer & synchroniser' : 'Créer & synchroniser'}
            </button>
          </div>
        </form>
    </Modal>
  );
}
