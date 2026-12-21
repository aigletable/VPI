import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  ClipboardCheck,
  Filter,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  getAllCe2Competencies,
  getDisciplineBadgeForSubject,
  inferCe2TargetFromText,
  SCHOOL_PERIODS,
  type DisciplineCode,
} from '../../data/ce2Curriculum';
import { createId } from '../../data/defaultWorkspace';
import {
  ACQUISITION_LEVELS,
  EVALUATION_SUBJECTS,
  getLevelBadgeStyle,
  percentToAcquisitionLevel,
} from '../../data/studentsData';
import type {
  AcquisitionLevel,
  ClassEvaluation,
  ClassEvaluationResult,
  EvaluationSettings,
  GradingDisplayMode,
  SchoolPeriodId,
  StudentProfile,
} from '../../types/workspace';

interface EvaluationsPanelProps {
  students: StudentProfile[];
  evaluations: ClassEvaluation[];
  evaluationSettings: EvaluationSettings;
  externalNewTrigger?: number;
  onSaveEvaluation: (evaluation: ClassEvaluation) => void;
  onDeleteEvaluation: (evaluationId: string) => void;
}

export function EvaluationsPanel({
  students,
  evaluations,
  evaluationSettings,
  externalNewTrigger = 0,
  onSaveEvaluation,
  onDeleteEvaluation,
}: EvaluationsPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState<SchoolPeriodId | 'all'>('all');
  const [disciplineFilter, setDisciplineFilter] = useState<DisciplineCode | 'all'>('all');

  // Éditeur ouvert (null = liste des évaluations)
  const [editingDraft, setEditingDraft] = useState<ClassEvaluation | null>(null);
  const [manualSubjectLocked, setManualSubjectLocked] = useState(false);
  const [autoDetectedLabel, setAutoDetectedLabel] = useState<string | null>(null);
  const lastTriggerRef = useRef(externalNewTrigger);

  const sortedStudents = useMemo(
    () =>
      [...students].sort((a, b) =>
        `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fr')
      ),
    [students]
  );

  const allCompetenciesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of getAllCe2Competencies()) {
      map.set(c.id, c.label);
    }
    return map;
  }, []);

  const startNewEvaluation = () => {
    setEditingDraft({
      id: createId('ceval'),
      title: '',
      notion: '',
      subjectId: EVALUATION_SUBJECTS[0].id,
      competencyId: '',
      period: evaluationSettings.activePeriod,
      date: new Date().toISOString().slice(0, 10),
      gradingMode: evaluationSettings.displayMode ?? 'levels',
      isMajorAssessment: false,
      results: {},
    });
    setManualSubjectLocked(false);
    setAutoDetectedLabel(null);
  };

  useEffect(() => {
    if (externalNewTrigger > lastTriggerRef.current) {
      lastTriggerRef.current = externalNewTrigger;
      startNewEvaluation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalNewTrigger]);

  const openExistingEvaluation = (ev: ClassEvaluation) => {
    const clonedResults: Record<string, ClassEvaluationResult> = {};
    for (const [stuId, res] of Object.entries(ev.results)) {
      clonedResults[stuId] = { ...res };
    }
    setEditingDraft({
      ...ev,
      results: clonedResults,
    });
    setManualSubjectLocked(true);
    setAutoDetectedLabel(null);
  };

  const handleTextUpdateWithInference = (field: 'title' | 'notion', value: string) => {
    if (!editingDraft) return;
    const nextTitle = field === 'title' ? value : editingDraft.title;
    const nextNotion = field === 'notion' ? value : editingDraft.notion;

    if (!manualSubjectLocked) {
      const inferred = inferCe2TargetFromText(`${nextTitle} ${nextNotion}`);
      if (inferred) {
        const sub = EVALUATION_SUBJECTS.find((s) => s.id === inferred.subjectId);
        setAutoDetectedLabel(`${inferred.disciplineCode} · ${sub?.shortLabel ?? inferred.subjectId}`);
        setEditingDraft({
          ...editingDraft,
          title: nextTitle,
          notion: nextNotion,
          subjectId: inferred.subjectId,
          competencyId: inferred.suggestedCompetencyId ?? editingDraft.competencyId,
        });
        return;
      }
      setAutoDetectedLabel(null);
    }

    setEditingDraft({
      ...editingDraft,
      title: nextTitle,
      notion: nextNotion,
    });
  };

  const handleChangeGradingMode = (nextMode: GradingDisplayMode) => {
    if (!editingDraft || editingDraft.gradingMode === nextMode) return;
    setEditingDraft({
      ...editingDraft,
      gradingMode: nextMode,
    });
  };

  const handleMarkAllA = () => {
    if (!editingDraft || editingDraft.gradingMode !== 'levels') return;
    const nextResults: Record<string, ClassEvaluationResult> = { ...editingDraft.results };
    for (const stu of sortedStudents) {
      nextResults[stu.id] = { level: 'A' };
    }
    setEditingDraft({
      ...editingDraft,
      results: nextResults,
    });
  };

  const handleSaveDraft = (e: FormEvent) => {
    e.preventDefault();
    if (!editingDraft) return;
    const sub = EVALUATION_SUBJECTS.find((s) => s.id === editingDraft.subjectId);
    const cleanedDraft: ClassEvaluation = {
      ...editingDraft,
      title: editingDraft.title.trim() || `Évaluation ${sub?.shortLabel ?? 'CE2'}`,
      notion: editingDraft.notion.trim(),
      competencyId: editingDraft.competencyId || undefined,
    };
    onSaveEvaluation(cleanedDraft);
    setEditingDraft(null);
  };

  const filteredEvaluations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...evaluations]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((ev) => {
        if (periodFilter !== 'all' && ev.period !== periodFilter) return false;
        const badge = getDisciplineBadgeForSubject(ev.subjectId);
        if (disciplineFilter !== 'all' && badge.code !== disciplineFilter) return false;
        if (q) {
          const compLabel = ev.competencyId ? (allCompetenciesById.get(ev.competencyId) ?? '') : '';
          const sub = EVALUATION_SUBJECTS.find((s) => s.id === ev.subjectId);
          const hay = `${ev.title} ${ev.notion} ${compLabel} ${sub?.label ?? ''} ${badge.code} ${badge.label}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [evaluations, periodFilter, disciplineFilter, searchQuery, allCompetenciesById]);

  // --- VUE ÉDITION / NOTATION D'UNE ÉVALUATION ---
  if (editingDraft) {
    const draftCompetencies = getAllCe2Competencies(editingDraft.subjectId);
    const draftBadge = getDisciplineBadgeForSubject(editingDraft.subjectId);
    const gradedCount = Object.values(editingDraft.results).filter(
      (r) => r.level || typeof r.percentage === 'number'
    ).length;

    return (
      <div className="flex-1 min-h-0 flex flex-col p-4 md:p-6 overflow-hidden">
        <form
          onSubmit={handleSaveDraft}
          className="max-w-5xl w-full mx-auto flex-1 min-h-0 flex flex-col rounded-3xl bg-white border border-slate-200 shadow-sm overflow-hidden"
        >
          {/* En-tête éditeur */}
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 flex-wrap shrink-0">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="p-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Revenir à la liste des évaluations"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <span>{editingDraft.title.trim() || 'Nouvelle évaluation CE2'}</span>
                  <span
                    style={{ backgroundColor: draftBadge.colorHex }}
                    className="px-2 py-0.5 rounded-lg text-white text-[11px] font-black"
                  >
                    {draftBadge.code}
                  </span>
                </h2>
                <p className="text-xs text-slate-500">
                  Enregistrer les résultats mettra à jour automatiquement les compétences et les
                  diagrammes araignée.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-xl bg-slate-200/70 text-slate-800 text-xs font-extrabold">
                {gradedCount} / {sortedStudents.length} élève{sortedStudents.length > 1 ? 's' : ''}
              </span>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Enregistrer & mettre à jour</span>
              </button>
            </div>
          </div>

          {/* Paramètres Libellé, Notion, Détection FR/Maths & Mode exclusif */}
          <div className="p-5 border-b border-slate-200 bg-white space-y-3 shrink-0">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Libellé de l’évaluation
                </label>
                <input
                  autoFocus
                  value={editingDraft.title}
                  onChange={(e) => handleTextUpdateWithInference('title', e.target.value)}
                  placeholder="Ex. Dictée n°4, Tables de multiplication, Éval. Géométrie…"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-1">
                  Notion vue en classe
                </label>
                <input
                  value={editingDraft.notion}
                  onChange={(e) => handleTextUpdateWithInference('notion', e.target.value)}
                  placeholder="Ex. Accords sujet-verbe, soustraction avec retenue…"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            {autoDetectedLabel && (
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-bold text-indigo-900">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Détecté automatiquement : {autoDetectedLabel} (modifiable ci-dessous)</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-4">
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                  Discipline & Axe CE2
                </label>
                <select
                  value={editingDraft.subjectId}
                  onChange={(e) => {
                    const nextSub = e.target.value;
                    setManualSubjectLocked(true);
                    setAutoDetectedLabel(null);
                    setEditingDraft({
                      ...editingDraft,
                      subjectId: nextSub,
                      competencyId: getAllCe2Competencies(nextSub)[0]?.id ?? '',
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  {EVALUATION_SUBJECTS.map((sub) => {
                    const b = getDisciplineBadgeForSubject(sub.id);
                    return (
                      <option key={sub.id} value={sub.id}>
                        {b.code} · {sub.label}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                  Compétence officielle CE2
                </label>
                <select
                  value={editingDraft.competencyId ?? ''}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      competencyId: e.target.value || undefined,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                >
                  <option value="">Compétence générale de l’axe</option>
                  {draftCompetencies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                  Période
                </label>
                <select
                  value={editingDraft.period}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      period: e.target.value as SchoolPeriodId,
                    })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-extrabold text-slate-800"
                >
                  {SCHOOL_PERIODS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={editingDraft.date}
                  onChange={(e) =>
                    setEditingDraft({ ...editingDraft, date: e.target.value })
                  }
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold"
                />
              </div>
            </div>

            {/* Barre Mode exclusif : A / PA / NA / NE OU Pourcentage (%) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-slate-600">Notation :</span>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => handleChangeGradingMode('levels')}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      editingDraft.gradingMode === 'levels'
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    A / PA / NA / NE
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeGradingMode('percent')}
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      editingDraft.gradingMode === 'percent'
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pourcentage (%) à la place
                  </button>
                </div>

                {editingDraft.gradingMode === 'levels' && sortedStudents.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllA}
                    className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 cursor-pointer"
                  >
                    Tout mettre à A
                  </button>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingDraft.isMajorAssessment)}
                  onChange={(e) =>
                    setEditingDraft({
                      ...editingDraft,
                      isMajorAssessment: e.target.checked,
                    })
                  }
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>Évaluation bilan / noire</span>
              </label>
            </div>
          </div>

          {/* Liste des élèves pour notation */}
          <div className="flex-1 overflow-y-auto px-6 py-3 divide-y divide-slate-100">
            {sortedStudents.length === 0 ? (
              <div className="py-10 text-center text-sm font-semibold text-slate-500">
                Ajoutez d’abord vos élèves (ou importez votre CSV ONDE) pour saisir leurs résultats.
              </div>
            ) : (
              sortedStudents.map((stu) => {
                const res = editingDraft.results[stu.id] ?? {};

                return (
                  <div
                    key={stu.id}
                    className="py-2.5 flex items-center justify-between gap-3 flex-wrap"
                  >
                    <div className="min-w-0">
                      <span className="text-sm font-extrabold text-slate-900">
                        {stu.lastName} {stu.firstName}
                      </span>
                    </div>

                    {editingDraft.gradingMode === 'levels' ? (
                      /* MODE A / PA / NA / NE UNIQUEMENT */
                      <div className="flex items-center gap-1.5">
                        {ACQUISITION_LEVELS.map((lvl) => {
                          const st = getLevelBadgeStyle(lvl, evaluationSettings);
                          const active = res.level === lvl;
                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => {
                                setEditingDraft((prev) => {
                                  if (!prev) return prev;
                                  const nextResults = { ...prev.results };
                                  if (active) {
                                    delete nextResults[stu.id];
                                  } else {
                                    nextResults[stu.id] = { level: lvl };
                                  }
                                  return { ...prev, results: nextResults };
                                });
                              }}
                              style={
                                active
                                  ? { backgroundColor: st.hex, color: st.textColor }
                                  : undefined
                              }
                              className={`px-3 h-8 rounded-xl text-xs font-black cursor-pointer transition-transform ${
                                active
                                  ? 'scale-105 shadow-xs ring-2 ring-slate-900/15'
                                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      /* MODE POURCENTAGE (%) UNIQUEMENT (+ NE si absent) */
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={res.level === 'NE'}
                            value={typeof res.percentage === 'number' ? res.percentage : ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setEditingDraft((prev) => {
                                if (!prev) return prev;
                                const nextResults = { ...prev.results };
                                if (!raw.trim()) {
                                  delete nextResults[stu.id];
                                } else {
                                  const clamped = Math.max(
                                    0,
                                    Math.min(100, Math.round(Number(raw) || 0))
                                  );
                                  nextResults[stu.id] = {
                                    percentage: clamped,
                                    level: percentToAcquisitionLevel(clamped, evaluationSettings),
                                  };
                                }
                                return { ...prev, results: nextResults };
                              });
                            }}
                            placeholder="0–100"
                            className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 text-sm font-extrabold text-center focus:outline-none focus:border-indigo-500 disabled:bg-slate-100"
                          />
                          <span className="text-xs font-bold text-slate-500">%</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingDraft((prev) => {
                              if (!prev) return prev;
                              const nextResults = { ...prev.results };
                              if (res.level === 'NE') {
                                delete nextResults[stu.id];
                              } else {
                                nextResults[stu.id] = { level: 'NE' };
                              }
                              return { ...prev, results: nextResults };
                            });
                          }}
                          style={
                            res.level === 'NE'
                              ? {
                                  backgroundColor: getLevelBadgeStyle('NE', evaluationSettings).hex,
                                  color: getLevelBadgeStyle('NE', evaluationSettings).textColor,
                                }
                              : undefined
                          }
                          className={`px-2.5 h-8 rounded-xl text-xs font-black cursor-pointer ${
                            res.level === 'NE'
                              ? 'shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          NE
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </form>
      </div>
    );
  }

  // --- VUE LISTE DES ÉVALUATIONS ---
  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 md:p-6 gap-4 overflow-hidden">
      {/* Barre filtres + Nouvelle évaluation */}
      <div className="no-print shrink-0 bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher dictée, notion, compétence…"
              className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-900 w-60 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as SchoolPeriodId | 'all')}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-700"
          >
            <option value="all">Toutes périodes</option>
            {SCHOOL_PERIODS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.shortLabel}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1 flex-wrap">
            <Filter className="w-3.5 h-3.5 text-slate-500 ml-1 mr-0.5" />
            {(['all', 'FR', 'MATH', 'QLM', 'EMC', 'LVE', 'EPS', 'ARTS'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setDisciplineFilter(code)}
                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                  disciplineFilter === code
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {code === 'all' ? 'Toutes' : code}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={startNewEvaluation}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Créer une évaluation</span>
        </button>
      </div>

      {/* Liste des cartes d'évaluations */}
      <div className="flex-1 overflow-y-auto">
        {filteredEvaluations.length === 0 ? (
          <div className="max-w-xl mx-auto mt-10 rounded-3xl bg-white border border-slate-200 p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <ClipboardCheck className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Aucune évaluation trouvée
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Créez votre première évaluation (libellé, notion vue, compétence CE2 auto-détectée,
                en A / PA / NA / NE ou en %) pour alimenter automatiquement la grille classe et les
                diagrammes araignée.
              </p>
            </div>
            <button
              type="button"
              onClick={startNewEvaluation}
              className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle évaluation</span>
            </button>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4 pb-4">
            {filteredEvaluations.map((ev) => {
              const badge = getDisciplineBadgeForSubject(ev.subjectId);
              const subject = EVALUATION_SUBJECTS.find((s) => s.id === ev.subjectId);
              const compLabel = ev.competencyId
                ? allCompetenciesById.get(ev.competencyId)
                : undefined;

              const entries = Object.values(ev.results);
              const gradedCount = entries.filter(
                (r) => r.level || typeof r.percentage === 'number'
              ).length;

              const counts: Record<AcquisitionLevel, number> = {
                A: 0,
                PA: 0,
                NA: 0,
                NE: 0,
              };
              const pctValues: number[] = [];

              for (const r of entries) {
                if (ev.gradingMode === 'percent') {
                  if (r.level === 'NE') counts.NE += 1;
                  else if (typeof r.percentage === 'number') {
                    pctValues.push(r.percentage);
                    const lvl = percentToAcquisitionLevel(r.percentage, evaluationSettings);
                    counts[lvl] += 1;
                  }
                } else if (r.level) {
                  counts[r.level] += 1;
                }
              }

              const avgPct =
                pctValues.length > 0
                  ? Math.round(pctValues.reduce((a, b) => a + b, 0) / pctValues.length)
                  : null;
              const gradableTotal = counts.A + counts.PA + counts.NA;

              return (
                <div
                  key={ev.id}
                  className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-3 hover:border-indigo-300 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          style={{ backgroundColor: badge.colorHex }}
                          className="px-2 py-0.5 rounded-lg text-white text-[11px] font-black"
                        >
                          {badge.code}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-extrabold">
                          {subject?.shortLabel ?? ev.subjectId}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-[11px] font-extrabold">
                          {ev.period}
                        </span>
                        {ev.isMajorAssessment && (
                          <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-white text-[10px] font-black">
                            Bilan
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-bold text-slate-400">{ev.date}</span>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{ev.title}</h3>
                      {ev.notion && (
                        <p className="text-xs font-semibold text-indigo-900 mt-0.5">
                          Notion vue : {ev.notion}
                        </p>
                      )}
                      {compLabel && (
                        <p className="text-[11px] text-slate-500 mt-1">{compLabel}</p>
                      )}
                    </div>
                  </div>

                  {/* Résumé résultats */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-600">
                        {gradedCount} / {students.length} élève{students.length > 1 ? 's' : ''} noté
                        {gradedCount > 1 ? 's' : ''}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-extrabold">
                        {ev.gradingMode === 'percent'
                          ? avgPct !== null
                            ? `Moy. classe : ${avgPct} %`
                            : 'Mode %'
                          : `${counts.A} A · ${counts.PA} PA · ${counts.NA} NA`}
                      </span>
                    </div>

                    {gradableTotal > 0 && (
                      <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-100">
                        {(['A', 'PA', 'NA'] as AcquisitionLevel[]).map((lvl) => {
                          const w = (counts[lvl] / gradableTotal) * 100;
                          if (w <= 0) return null;
                          return (
                            <div
                              key={lvl}
                              style={{
                                width: `${w}%`,
                                backgroundColor: getLevelBadgeStyle(lvl, evaluationSettings).hex,
                              }}
                            />
                          );
                        })}
                      </div>
                    )}

                    <div className="no-print flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openExistingEvaluation(ev)}
                        className="flex-1 py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Saisir / Modifier les notes</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteEvaluation(ev.id)}
                        className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Supprimer cette évaluation"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
