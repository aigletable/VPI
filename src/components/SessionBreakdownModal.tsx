import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Clock, ListTree, Plus, Trash2 } from 'lucide-react';
import { createId } from '../data/defaultWorkspace';
import { computeDurationMinutes, formatMinutesLabel } from '../data/journalData';
import type { SessionItem, SessionStep } from '../types/workspace';
import { Modal } from './ui/Modal';

interface SessionBreakdownModalProps {
  session: SessionItem;
  dayLabel?: string;
  onClose: () => void;
  onSave: (patch: {
    title: string;
    objective?: string;
    startTime: string;
    endTime: string;
    steps: SessionStep[];
  }) => void;
}

const STEP_PRESETS: {
  title: string;
  durationMin: number;
  modality: SessionStep['modality'];
}[] = [
  { title: 'Explication / Découverte', durationMin: 10, modality: 'collectif' },
  { title: 'Manipulation / Ardoise', durationMin: 15, modality: 'binome' },
  { title: 'Exercices / Application', durationMin: 20, modality: 'individuel' },
  { title: 'Atelier dirigé (groupe)', durationMin: 15, modality: 'atelier' },
  { title: 'Mise en commun / Correction', durationMin: 10, modality: 'collectif' },
  { title: 'Trace écrite / Bilan', durationMin: 10, modality: 'individuel' },
];

const MODALITY_LABELS: Record<NonNullable<SessionStep['modality']>, string> = {
  collectif: 'Collectif',
  individuel: 'Individuel',
  binome: 'Binôme',
  groupes: 'Groupes',
  atelier: 'Atelier',
};

export function SessionBreakdownModal({
  session,
  dayLabel,
  onClose,
  onSave,
}: SessionBreakdownModalProps) {
  const [title, setTitle] = useState(session.title);
  const [objective, setObjective] = useState(session.objective ?? '');
  const [startTime, setStartTime] = useState(session.startTime);
  const [endTime, setEndTime] = useState(session.endTime);
  const [steps, setSteps] = useState<SessionStep[]>(() =>
    (session.steps ?? []).map((s) => ({ ...s }))
  );

  const slotMinutes = Math.max(0, computeDurationMinutes(startTime, endTime));
  const allocatedMinutes = steps.reduce((acc, s) => acc + Math.max(0, s.durationMin), 0);
  const remainingMinutes = slotMinutes - allocatedMinutes;
  const fillPct =
    slotMinutes > 0 ? Math.min(100, Math.round((allocatedMinutes / slotMinutes) * 100)) : 0;

  const handleAddPreset = (preset: (typeof STEP_PRESETS)[number]) => {
    setSteps((prev) => [
      ...prev,
      {
        id: createId('step'),
        title: preset.title,
        durationMin: preset.durationMin,
        modality: preset.modality,
        notes: '',
        done: false,
      },
    ]);
  };

  const handleAddBlankStep = () => {
    setSteps((prev) => [
      ...prev,
      {
        id: createId('step'),
        title: `Temps ${prev.length + 1}`,
        durationMin: remainingMinutes >= 5 ? Math.min(15, remainingMinutes) : 10,
        modality: 'collectif',
        notes: '',
        done: false,
      },
    ]);
  };

  const updateStep = (id: string, patch: Partial<SessionStep>) => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const moveStep = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    setSteps((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const deleteStep = (id: string) => {
    setSteps((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSave({
      title: title.trim() || session.title,
      objective: objective.trim() || undefined,
      startTime,
      endTime,
      steps: steps.filter((s) => s.title.trim().length > 0),
    });
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Découper la séance en sous-blocs"
      subtitle={`${dayLabel ? `${dayLabel} · ` : ''}${startTime} – ${endTime} (${formatMinutesLabel(slotMinutes)})`}
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center shrink-0">
          <ListTree className="w-5 h-5" />
        </div>
      }
      maxWidthClass="max-w-2xl"
      bodyClassName="overflow-y-auto flex-1 min-h-0"
    >
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {/* Notion travaillée & créneau */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label className="block text-[11px] font-extrabold uppercase text-slate-500 mb-1">
                Intitulé de la case
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-extrabold uppercase text-slate-500 mb-1">
                Début
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-extrabold uppercase text-slate-500 mb-1">
                Fin
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-extrabold uppercase text-slate-500 mb-1">
              Ce que l&apos;on travaille durant cette séance (notion / objectif)
            </label>
            <input
              autoFocus
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Ex. Les synonymes : classer des mots par nuance de sens…"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Jauge temps alloué / temps du créneau */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
              <span className="flex items-center gap-1.5 text-slate-700">
                <Clock className="w-4 h-4 text-indigo-600" />
                <span>
                  Temps découpé : {allocatedMinutes} min / {slotMinutes} min
                </span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                  remainingMinutes < 0
                    ? 'bg-rose-100 text-rose-800'
                    : remainingMinutes === 0
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-indigo-100 text-indigo-800'
                }`}
              >
                {remainingMinutes < 0
                  ? `Dépassement +${Math.abs(remainingMinutes)} min`
                  : remainingMinutes === 0
                    ? 'Créneau complet'
                    : `Reste ${remainingMinutes} min`}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                style={{ width: `${fillPct}%` }}
                className={`h-full rounded-full transition-all ${
                  remainingMinutes < 0
                    ? 'bg-rose-500'
                    : remainingMinutes === 0
                      ? 'bg-emerald-500'
                      : 'bg-indigo-600'
                }`}
              />
            </div>
          </div>

          {/* Ajout rapide en 1 clic */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase text-slate-400">
              Ajouter un bloc en 1 clic
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STEP_PRESETS.map((p) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => handleAddPreset(p)}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 text-indigo-900 text-xs font-bold cursor-pointer"
                >
                  + {p.durationMin} min · {p.title}
                </button>
              ))}
              <button
                type="button"
                onClick={handleAddBlankStep}
                className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Bloc libre</span>
              </button>
            </div>
          </div>

          {/* Liste des sous-blocs */}
          <div className="space-y-2">
            {steps.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 py-6 text-center text-xs font-semibold text-slate-400">
                Aucun sous-bloc pour l&apos;instant — cliquez sur un bloc ci-dessus (ex. 10 min ·
                Explication) pour découper la séance.
              </div>
            ) : (
              steps.map((step, idx) => (
                <div
                  key={step.id}
                  className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2 shadow-2xs"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-black flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>

                    <input
                      value={step.title}
                      onChange={(e) => updateStep(step.id, { title: e.target.value })}
                      placeholder="Ex. Explication / Manipulation"
                      className="flex-1 min-w-44 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-extrabold text-slate-900"
                    />

                    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(step.id, {
                            durationMin: Math.max(5, step.durationMin - 5),
                          })
                        }
                        className="px-1 text-xs font-black text-slate-600 hover:text-indigo-700 cursor-pointer"
                      >
                        -5
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={step.durationMin}
                        onChange={(e) =>
                          updateStep(step.id, {
                            durationMin: Math.max(1, Number(e.target.value) || 5),
                          })
                        }
                        className="w-10 text-center text-xs font-black text-slate-900 bg-transparent focus:outline-none tabular-nums"
                      />
                      <span className="text-[11px] font-bold text-slate-500">m</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateStep(step.id, { durationMin: step.durationMin + 5 })
                        }
                        className="px-1 text-xs font-black text-slate-600 hover:text-indigo-700 cursor-pointer"
                      >
                        +5
                      </button>
                    </div>

                    <select
                      value={step.modality ?? 'collectif'}
                      onChange={(e) =>
                        updateStep(step.id, {
                          modality: e.target.value as SessionStep['modality'],
                        })
                      }
                      className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-700"
                    >
                      {Object.entries(MODALITY_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStep(idx, -1)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === steps.length - 1}
                        onClick={() => moveStep(idx, 1)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStep(step.id)}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <input
                    value={step.notes ?? ''}
                    onChange={(e) => updateStep(step.id, { notes: e.target.value })}
                    placeholder="Détail rapide (consigne, matériel, exercice…)"
                    className="w-full px-2.5 py-1 rounded-lg border border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-700"
                  />
                </div>
              ))
            )}
          </div>

          <div className="pt-2 flex items-center justify-between gap-3 flex-wrap">
            <span className="text-[11px] font-semibold text-emerald-700">
              Ces étapes mettent à jour automatiquement les phases de la Fiche de préparation.
            </span>
            <div className="flex items-center gap-2 ml-auto">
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
                Enregistrer le découpage
              </button>
            </div>
          </div>
        </form>
    </Modal>
  );
}
