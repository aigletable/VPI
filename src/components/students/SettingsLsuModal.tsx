import { useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { Modal } from '../ui/Modal';
import {
  LSU_CYCLE2_LABELS,
  LSU_PERIODIC_LABELS,
  SCHOOL_PERIODS,
} from '../../data/ce2Curriculum';
import {
  ACQUISITION_LEVELS,
  cloneDefaultEvaluationSettings,
} from '../../data/studentsData';
import type {
  AcquisitionLevel,
  EvaluationSettings,
  GradingDisplayMode,
  LsuCycle2Level,
  LsuPeriodicLevel,
  SchoolPeriodId,
} from '../../types/workspace';

interface SettingsLsuModalProps {
  settings: EvaluationSettings;
  onClose: () => void;
  onSave: (next: EvaluationSettings) => void;
}

const PRESET_SWATCHES = [
  '#10b981',
  '#059669',
  '#0ea5e9',
  '#f59e0b',
  '#f97316',
  '#f43f5e',
  '#94a3b8',
  '#6366f1',
];

export function SettingsLsuModal({
  settings,
  onClose,
  onSave,
}: SettingsLsuModalProps) {
  const [draft, setDraft] = useState<EvaluationSettings>(() => ({
    activePeriod: settings.activePeriod,
    displayMode: settings.displayMode ?? 'levels',
    levels: {
      A: { ...settings.levels.A },
      PA: { ...settings.levels.PA },
      NA: { ...settings.levels.NA },
      NE: { ...settings.levels.NE },
    },
    radarPresets: settings.radarPresets.map((p) => ({
      ...p,
      subjectIds: [...p.subjectIds],
    })),
  }));

  const updateLevelField = <K extends keyof EvaluationSettings['levels']['A']>(
    code: AcquisitionLevel,
    field: K,
    value: EvaluationSettings['levels']['A'][K]
  ) => {
    setDraft((prev) => ({
      ...prev,
      levels: {
        ...prev.levels,
        [code]: {
          ...prev.levels[code],
          [field]: value,
        },
      },
    }));
  };

  const handleReset = () => {
    setDraft(cloneDefaultEvaluationSettings());
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Barème A / PA / NA / NE, seuils % & Pont LSU CE2"
      subtitle="100 % personnalisable sans code : libellés, couleurs, seuils de réussite et correspondances officielles LSU."
      icon={
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EDF2FC] text-[#2451B2]">
          <SlidersHorizontal className="h-5 w-5" />
        </span>
      }
      maxWidthClass="max-w-4xl"
      bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
      footer={
        <div className="w-full flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] text-[#1A2230] text-xs font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Réinitialiser CE2 par défaut</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#D1C9BC] hover:bg-[#EFECE5] text-[#1A2230] text-sm font-medium cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-sm font-semibold cursor-pointer"
            >
              Enregistrer le barème
            </button>
          </div>
        </div>
      }
    >
          {/* Période active & Mode d'affichage exclusif */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  Période active par défaut
                </div>
                <div className="text-xs text-slate-500">
                  Utilisée pour les nouvelles évaluations de la classe.
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {SCHOOL_PERIODS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        activePeriod: p.id as SchoolPeriodId,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                      draft.activePeriod === p.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {p.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-sm font-extrabold text-slate-900">
                  Affichage des compétences
                </div>
                <div className="text-xs text-slate-500">
                  Choisissez entre les lettres A / PA / NA / NE ou les pourcentages (%) à la place.
                </div>
              </div>
              <div className="inline-flex rounded-xl bg-white p-1 border border-slate-200 self-start">
                {(
                  [
                    { id: 'levels', label: 'A / PA / NA / NE' },
                    { id: 'percent', label: 'Pourcentages (%)' },
                  ] as { id: GradingDisplayMode; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        displayMode: opt.id,
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      (draft.displayMode ?? 'levels') === opt.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4 Niveaux */}
          <div className="space-y-3">
            {ACQUISITION_LEVELS.map((code) => {
              const cfg = draft.levels[code];
              return (
                <div
                  key={code}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        style={{
                          backgroundColor: cfg.hex,
                          color: code === 'PA' ? '#451a03' : '#ffffff',
                        }}
                        className="px-3 py-1 rounded-xl text-sm font-black shadow-xs"
                      >
                        {code}
                      </span>
                      <span className="text-sm font-extrabold text-slate-900">
                        {cfg.label}
                      </span>
                    </div>

                    {/* Couleur */}
                    <div className="flex items-center gap-1.5">
                      {PRESET_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateLevelField(code, 'hex', hex)}
                          style={{ backgroundColor: hex }}
                          className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                            cfg.hex === hex ? 'border-slate-900 scale-110' : 'border-white'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={cfg.hex}
                        onChange={(e) => updateLevelField(code, 'hex', e.target.value)}
                        className="h-6 w-7 rounded border border-slate-300 bg-white p-0.5 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                        Libellé complet
                      </label>
                      <input
                        value={cfg.label}
                        onChange={(e) => updateLevelField(code, 'label', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                        Libellé court
                      </label>
                      <input
                        value={cfg.shortLabel}
                        onChange={(e) => updateLevelField(code, 'shortLabel', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                        Seuil minimum (%)
                      </label>
                      {code === 'A' || code === 'PA' ? (
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={cfg.minPercent}
                          onChange={(e) =>
                            updateLevelField(
                              code,
                              'minPercent',
                              Math.max(0, Math.min(99, Number(e.target.value) || 0))
                            )
                          }
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:outline-none focus:border-indigo-500"
                        />
                      ) : (
                        <div className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-500">
                          {code === 'NA'
                            ? `< ${draft.levels.PA.minPercent}%`
                            : 'Hors calcul moyenne'}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                          LSU Périodique
                        </label>
                        <select
                          value={cfg.lsuPeriodic}
                          onChange={(e) =>
                            updateLevelField(
                              code,
                              'lsuPeriodic',
                              e.target.value as LsuPeriodicLevel
                            )
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                        >
                          {Object.entries(LSU_PERIODIC_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      LSU Bilan de fin de Cycle 2 (CE2)
                    </label>
                    <select
                      value={cfg.lsuCycle2}
                      onChange={(e) =>
                        updateLevelField(
                          code,
                          'lsuCycle2',
                          e.target.value as LsuCycle2Level
                        )
                      }
                      className="w-full sm:w-80 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                    >
                      {Object.entries(LSU_CYCLE2_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
    </Modal>
  );
}
