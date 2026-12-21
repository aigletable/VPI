import { useMemo, useState, type DragEvent, type FormEvent } from 'react';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  FileDown,
  FileText,
  FolderOpen,
  Layers,
  Plus,
  Presentation,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { getAllCe2Competencies, SCHOOL_PERIODS } from '../../data/ce2Curriculum';
import { createId } from '../../data/defaultWorkspace';
import {
  getCe2CompetenciesForDiscipline,
  getDisciplineMeta,
  JOURNAL_DISCIPLINES,
  minutesToTime,
  timeToMinutes,
} from '../../data/journalData';
import { detectCe2Competencies } from '../../data/sessionSyncEngine';
import * as storageClient from '../../services/storageClient';
import type {
  AssetMeta,
  ClassHouse,
  NeedsGroupSet,
  PrepSheetMode,
  PrepSheetPhase,
  SchoolDay,
  SchoolPeriodId,
  SequenceSessionPlan,
  TeachingSequence,
} from '../../types/workspace';
import { formatDayLabelFromDateKey, getTodayDateKey } from '../../utils/calendar';

interface SequencesPrepTabProps {
  sequences: TeachingSequence[];
  days: SchoolDay[];
  houses: ClassHouse[];
  needsGroupSets: NeedsGroupSet[];
  selectedSequenceId: string;
  selectedSequenceSessionId: string;
  onSelectSequence: (sequenceId: string, sessionId?: string) => void;
  onChangeSequences: (next: TeachingSequence[]) => void;
  onScheduleSequenceSession: (args: {
    sequenceId: string;
    sequenceSessionId: string;
    dateKey: string;
    startTime: string;
    endTime: string;
    attachPrepPdf: boolean;
  }) => void;
  onAttachPdfToPlannedSession: (dateKey: string, sessionId: string, asset: AssetMeta) => void;
  onOpenSessionInCockpit: (dateKey: string, sessionId: string) => void;
  onExportSessionPack?: (dateKey: string, sessionId: string) => void;
  onExportPrepPdf: (scope?: 'sequence' | 'session' | 'all') => void;
  onToast: (kind: 'info' | 'error', text: string) => void;
}

const MODALITY_LABELS: Record<PrepSheetPhase['modality'], string> = {
  collectif: 'Collectif',
  individuel: 'Individuel',
  binome: 'Binôme',
  groupes: 'Groupes / Maisons',
  atelier: 'Atelier dirigé',
};

export function SequencesPrepTab({
  sequences,
  days,
  houses,
  needsGroupSets,
  selectedSequenceId,
  selectedSequenceSessionId,
  onSelectSequence,
  onChangeSequences,
  onScheduleSequenceSession,
  onAttachPdfToPlannedSession,
  onOpenSessionInCockpit,
  onExportSessionPack,
  onExportPrepPdf,
  onToast,
}: SequencesPrepTabProps) {
  const [filterDiscipline, setFilterDiscipline] = useState<string>('all');
  const [filterPeriod, setFilterPeriod] = useState<'all' | SchoolPeriodId>('all');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [scheduleTarget, setScheduleTarget] = useState<{
    sequence: TeachingSequence;
    seqSession: SequenceSessionPlan;
  } | null>(null);
  const [scheduleDateKey, setScheduleDateKey] = useState<string>(() => getTodayDateKey());
  const [scheduleStartTime, setScheduleStartTime] = useState<string>('09:00');
  const [scheduleAttachPdf, setScheduleAttachPdf] = useState<boolean>(true);
  const [compPickerOpen, setCompPickerOpen] = useState(false);
  const [isDraggingPrepPdf, setIsDraggingPrepPdf] = useState(false);

  const filteredSequences = useMemo(
    () =>
      sequences.filter((seq) => {
        if (filterDiscipline !== 'all' && seq.disciplineId !== filterDiscipline) return false;
        if (filterPeriod !== 'all' && seq.periodId !== filterPeriod) return false;
        return true;
      }),
    [sequences, filterDiscipline, filterPeriod]
  );

  const activeSequence = useMemo(
    () =>
      sequences.find((s) => s.id === selectedSequenceId) ??
      filteredSequences[0] ??
      sequences[0] ??
      null,
    [sequences, filteredSequences, selectedSequenceId]
  );

  const activeSeqSession = useMemo(() => {
    if (!activeSequence) return null;
    return (
      activeSequence.sessions.find((ss) => ss.id === selectedSequenceSessionId) ??
      activeSequence.sessions[0] ??
      null
    );
  }, [activeSequence, selectedSequenceSessionId]);

  const allCompetenciesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of getAllCe2Competencies()) {
      map.set(c.id, c.label);
    }
    return map;
  }, []);

  const linkedDaySession = useMemo(() => {
    if (!activeSeqSession?.scheduledDateKey || !activeSeqSession?.linkedSessionId) return null;
    const day = days.find((d) => d.dateKey === activeSeqSession.scheduledDateKey);
    const sess = day?.sessions.find((s) => s.id === activeSeqSession.linkedSessionId);
    return day && sess ? { day, sess } : null;
  }, [days, activeSeqSession]);

  const updateActiveSequence = (updater: (seq: TeachingSequence) => TeachingSequence) => {
    if (!activeSequence) return;
    onChangeSequences(
      sequences.map((seq) =>
        seq.id === activeSequence.id
          ? { ...updater(seq), updatedAt: new Date().toISOString() }
          : seq
      )
    );
  };

  const updateActiveSeqSession = (
    updater: (ss: SequenceSessionPlan) => SequenceSessionPlan
  ) => {
    if (!activeSequence || !activeSeqSession) return;
    updateActiveSequence((seq) => ({
      ...seq,
      sessions: seq.sessions.map((ss) => (ss.id === activeSeqSession.id ? updater(ss) : ss)),
    }));
  };

  const handleDeleteSequence = (seqId: string) => {
    const remaining = sequences.filter((s) => s.id !== seqId);
    onChangeSequences(remaining);
    if (remaining[0]) {
      onSelectSequence(remaining[0].id, remaining[0].sessions[0]?.id);
    }
  };

  const handleAddSessionToSequence = () => {
    if (!activeSequence) return;
    const nextOrder = activeSequence.sessions.length + 1;
    const newSess: SequenceSessionPlan = {
      id: createId('seqsess'),
      order: nextOrder,
      title: `Séance ${nextOrder}`,
      durationMin: 45,
      objective: '',
      status: 'draft',
      prepSheet: { mode: 'auto' },
    };
    updateActiveSequence((seq) => ({
      ...seq,
      sessions: [...seq.sessions, newSess],
    }));
    onSelectSequence(activeSequence.id, newSess.id);
  };

  const handleDeleteSeqSession = (sessionId: string) => {
    if (!activeSequence || activeSequence.sessions.length <= 1) return;
    const nextList = activeSequence.sessions
      .filter((ss) => ss.id !== sessionId)
      .map((ss, idx) => ({ ...ss, order: idx + 1 }));
    updateActiveSequence((seq) => ({
      ...seq,
      sessions: nextList,
    }));
    onSelectSequence(activeSequence.id, nextList[0]?.id);
  };

  const handleSetPrepMode = (mode: PrepSheetMode) => {
    updateActiveSeqSession((ss) => ({
      ...ss,
      prepSheet: {
        ...ss.prepSheet,
        mode,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleFillDifferentiationFromClass = () => {
    const latestGroupSet = needsGroupSets[0];
    const parts: string[] = [];
    if (latestGroupSet && latestGroupSet.groups.length > 0) {
      parts.push(
        `Groupes de besoin (${latestGroupSet.title}) : ` +
          latestGroupSet.groups
            .map((g) => `${g.name} (${g.studentIds.length} él.)`)
            .join(' · ')
      );
    }
    if (houses.length > 0) {
      parts.push(`Îlots / Maisons : ${houses.map((h) => h.name).join(', ')}.`);
    }
    const suggestion = parts.join('\n') || 'Adaptation étayage / autonomie selon les besoins CE2.';
    updateActiveSeqSession((ss) => ({
      ...ss,
      prepSheet: {
        ...ss.prepSheet,
        differentiation: ss.prepSheet.differentiation?.trim()
          ? `${ss.prepSheet.differentiation.trim()}\n${suggestion}`
          : suggestion,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleAddPhase = () => {
    const newPhase: PrepSheetPhase = {
      id: createId('phase'),
      durationMin: 15,
      title: 'Nouvelle phase',
      modality: 'collectif',
      teacherRole: '',
      studentActivity: '',
    };
    updateActiveSeqSession((ss) => ({
      ...ss,
      prepSheet: {
        ...ss.prepSheet,
        phases: [...(ss.prepSheet.phases ?? []), newPhase],
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handlePickPrepPdf = async (scope: 'session' | 'sequence') => {
    try {
      const files = await storageClient.pickFiles();
      if (files.length === 0) return;
      const pdfAsset = files.find((f) => f.kind === 'pdf');
      if (!pdfAsset) {
        onToast('error', 'Veuillez sélectionner un fichier PDF (.pdf).');
        return;
      }
      const meta: AssetMeta = {
        storedFileName: pdfAsset.storedFileName,
        originalName: pdfAsset.originalName,
        mimeType: pdfAsset.mimeType,
        sizeBytes: pdfAsset.sizeBytes,
      };
      if (scope === 'sequence') {
        updateActiveSequence((seq) => ({ ...seq, pdfAsset: meta }));
        onToast('info', 'PDF global associé à la séquence.');
      } else {
        updateActiveSeqSession((ss) => ({
          ...ss,
          prepSheet: {
            ...ss.prepSheet,
            mode: 'pdf',
            pdfAsset: meta,
            updatedAt: new Date().toISOString(),
          },
        }));
        onToast('info', 'Fiche PDF importée et enregistrée localement.');
      }
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleAutoDetectSequenceComps = () => {
    if (!activeSequence) return;
    const extraText = activeSequence.sessions
      .map((ss) => `${ss.title} ${ss.objective ?? ''} ${ss.prepSheet.objectives ?? ''}`)
      .join(' ');
    const detected = detectCe2Competencies({
      title: activeSequence.title,
      objective: `${activeSequence.description ?? ''} ${extraText}`,
      disciplineId: activeSequence.disciplineId,
    });
    if (detected.length === 0) {
      onToast('info', 'Aucune compétence CE2 supplémentaire détectée depuis le titre.');
      return;
    }
    updateActiveSequence((seq) => ({
      ...seq,
      competencyIds: Array.from(new Set([...seq.competencyIds, ...detected.map((d) => d.id)])),
    }));
    onToast('info', `${detected.length} compétence(s) CE2 associée(s) automatiquement.`);
  };

  const handleAddAttachedPdf = async () => {
    if (!activeSeqSession) return;
    try {
      const files = await storageClient.pickFiles();
      const assets = files.map((f) => ({
        storedFileName: f.storedFileName,
        originalName: f.originalName,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
      }));
      if (assets.length === 0) return;

      updateActiveSeqSession((ss) => {
        const existingMap = new Map<string, AssetMeta>();
        for (const a of ss.prepSheet.attachedPdfs ?? []) existingMap.set(a.storedFileName, a);
        for (const a of assets) existingMap.set(a.storedFileName, a);
        return {
          ...ss,
          prepSheet: {
            ...ss.prepSheet,
            attachedPdfs: Array.from(existingMap.values()),
            pdfAsset: ss.prepSheet.pdfAsset ?? assets[0],
            updatedAt: new Date().toISOString(),
          },
        };
      });

      if (linkedDaySession?.day.dateKey) {
        for (const asset of assets) {
          onAttachPdfToPlannedSession(linkedDaySession.day.dateKey, linkedDaySession.sess.id, asset);
        }
      }
      onToast('info', `${assets.length} document(s) ajouté(s) à la fiche et prêt(s) pour export.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleDropPrepPdf = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingPrepPdf(false);
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    try {
      const { imported, errors } = await storageClient.importDroppedFiles(e.dataTransfer.files);
      const pdfAsset = imported.find((f) => f.kind === 'pdf');
      if (!pdfAsset) {
        onToast('error', errors[0] ?? 'Déposez un fichier PDF (.pdf).');
        return;
      }
      updateActiveSeqSession((ss) => ({
        ...ss,
        prepSheet: {
          ...ss.prepSheet,
          mode: 'pdf',
          pdfAsset: {
            storedFileName: pdfAsset.storedFileName,
            originalName: pdfAsset.originalName,
            mimeType: pdfAsset.mimeType,
            sizeBytes: pdfAsset.sizeBytes,
          },
          updatedAt: new Date().toISOString(),
        },
      }));
      onToast('info', 'Fiche PDF importée par glisser-déposer.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const activeDiscMeta = activeSequence
    ? getDisciplineMeta(activeSequence.disciplineId)
    : getDisciplineMeta('francais');

  return (
    <div className="flex-1 min-h-0 flex overflow-hidden">
      {/* Colonne gauche : Liste des séquences */}
      <aside className="no-print w-80 shrink-0 bg-white border-r border-slate-200/90 flex flex-col">
        <div className="p-4 border-b border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black text-slate-900">
              Séquences ({filteredSequences.length})
            </h2>
            <div className="flex items-center gap-1">
              {sequences.length > 0 && (
                <button
                  type="button"
                  onClick={() => onExportPrepPdf('all')}
                  title="Imprimer / exporter toutes les séquences et leurs séances en un dossier PDF"
                  className="px-2 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>Tout PDF</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Séquence</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={filterDiscipline}
              onChange={(e) => setFilterDiscipline(e.target.value)}
              className="px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
            >
              <option value="all">Toutes disciplines</option>
              {JOURNAL_DISCIPLINES.filter((d) => d.countsToward24h && d.id !== 'rituels').map(
                (d) => (
                  <option key={d.id} value={d.id}>
                    {d.shortLabel}
                  </option>
                )
              )}
            </select>
            <select
              value={filterPeriod}
              onChange={(e) => setFilterPeriod(e.target.value as 'all' | SchoolPeriodId)}
              className="px-2 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
            >
              <option value="all">Toutes périodes</option>
              {SCHOOL_PERIODS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortLabel}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredSequences.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-5 text-center space-y-3">
              <Layers className="w-8 h-8 text-indigo-300 mx-auto" />
              <div className="text-xs font-bold text-slate-600">
                Aucune séquence pour ces filtres.
              </div>
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="w-full min-h-[38px] py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                + Créer une séquence
              </button>
            </div>
          ) : (
            filteredSequences.map((seq) => {
              const disc = getDisciplineMeta(seq.disciplineId);
              const isSelected = activeSequence?.id === seq.id;
              const plannedCount = seq.sessions.filter(
                (ss) => Boolean(ss.scheduledDateKey) || ss.status === 'done'
              ).length;
              const pct =
                seq.sessions.length > 0
                  ? Math.round((plannedCount / seq.sessions.length) * 100)
                  : 0;

              return (
                <button
                  key={seq.id}
                  type="button"
                  onClick={() => onSelectSequence(seq.id, seq.sessions[0]?.id)}
                  className={`w-full text-left rounded-2xl border p-3 transition-all cursor-pointer space-y-2 ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-100'
                      : 'border-slate-200/80 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      style={{ backgroundColor: disc.colorHex }}
                      className="px-2 py-0.5 rounded-md text-white text-[10px] font-extrabold"
                    >
                      {disc.shortLabel}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-extrabold">
                      {seq.periodId} · {seq.sessions.length} séances
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 line-clamp-2">
                    {seq.title}
                  </div>
                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${pct}%`, backgroundColor: disc.colorHex }}
                        className="h-full rounded-full transition-all"
                      />
                    </div>
                    <div className="text-[10px] font-bold text-slate-400">
                      {plannedCount}/{seq.sessions.length} placée{plannedCount > 1 ? 's' : ''}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Colonne droite : Détail séquence & Fiches de préparation (3 modes) */}
      <div className="flex-1 min-w-0 overflow-y-auto p-4 md:p-6">
        {!activeSequence ? (
          <div className="h-full flex items-center justify-center">
            <div className="max-w-md rounded-3xl bg-white border border-slate-200 p-8 text-center shadow-xs space-y-4">
              <Layers className="w-12 h-12 text-indigo-300 mx-auto" />
              <h2 className="text-lg font-black text-slate-900">
                Pilotez vos séquences et fiches de préparation CE2
              </h2>
              <p className="text-xs text-slate-500">
                Déclarez simplement « Français — Séquence 4 : 4 séances » : les fiches de prép se
                génèrent automatiquement au cas où, restent éditables librement, ou acceptent votre
                propre PDF.
              </p>
              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                >
                  + Nouvelle séquence
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-5">
            {/* En-tête de la séquence */}
            <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-2xs space-y-3">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      style={{ backgroundColor: activeDiscMeta.colorHex }}
                      className="px-2.5 py-0.5 rounded-lg text-white text-xs font-extrabold"
                    >
                      {activeDiscMeta.label}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-extrabold">
                      {activeSequence.periodId}
                    </span>
                  </div>
                  <input
                    value={activeSequence.title}
                    onChange={(e) =>
                      updateActiveSequence((seq) => ({ ...seq, title: e.target.value }))
                    }
                    className="w-full text-xl font-black text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-indigo-500 focus:outline-none py-0.5"
                  />
                  <input
                    value={activeSequence.description ?? ''}
                    onChange={(e) =>
                      updateActiveSequence((seq) => ({ ...seq, description: e.target.value }))
                    }
                    placeholder="Objectif général de la séquence (optionnel)…"
                    className="w-full text-xs font-semibold text-slate-500 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-indigo-500 focus:outline-none py-0.5"
                  />
                </div>

                <div className="no-print flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onExportPrepPdf('sequence')}
                    title="Imprimer toute cette séquence (toutes les séances faites ou préparées + PDFs)"
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Imprimer la séquence ({activeSequence.sessions.length} séances)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePickPrepPdf('sequence')}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {activeSequence.pdfAsset ? 'Changer PDF séquence' : 'PDF séquence'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSequence(activeSequence.id)}
                    title="Supprimer cette séquence"
                    className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {activeSequence.pdfAsset && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-50/70 border border-rose-200/80 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-rose-900 truncate">
                    <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="truncate">{activeSequence.pdfAsset.originalName}</span>
                  </div>
                  <div className="no-print flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void storageClient.revealAsset(activeSequence.pdfAsset!.storedFileName)
                      }
                      className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-900 font-bold cursor-pointer"
                    >
                      Ouvrir Finder
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveSequence((seq) => ({ ...seq, pdfAsset: undefined }))
                      }
                      className="px-2 py-1 rounded-lg text-rose-700 hover:bg-rose-100 font-bold cursor-pointer"
                    >
                      Retirer
                    </button>
                  </div>
                </div>
              )}

              {/* Compétences CE2 de la séquence */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1">
                {activeSequence.competencyIds.map((cid) => {
                  const lbl = allCompetenciesById.get(cid);
                  if (!lbl) return null;
                  return (
                    <span
                      key={cid}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200/80 text-indigo-900 text-[11px] font-bold"
                    >
                      <span>{lbl}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveSequence((seq) => ({
                            ...seq,
                            competencyIds: seq.competencyIds.filter((id) => id !== cid),
                          }))
                        }
                        className="no-print text-indigo-500 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCompPickerOpen((v) => !v)}
                  className="no-print px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 border border-slate-200 text-slate-700 hover:text-indigo-800 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Compétence CE2</span>
                </button>
                <button
                  type="button"
                  onClick={handleAutoDetectSequenceComps}
                  title="Détecter automatiquement les compétences CE2 d'après le thème de la séquence"
                  className="no-print px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>Détection auto CE2</span>
                </button>
              </div>

              {compPickerOpen && (
                <div className="no-print rounded-2xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold text-indigo-950">
                    <span>Compétences officielles CE2 ({activeDiscMeta.label})</span>
                    <button
                      type="button"
                      onClick={() => setCompPickerOpen(false)}
                      className="p-1 rounded-lg hover:bg-white text-slate-500 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                    {getCe2CompetenciesForDiscipline(activeSequence.disciplineId).map((c) => {
                      const active = activeSequence.competencyIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() =>
                            updateActiveSequence((seq) => ({
                              ...seq,
                              competencyIds: active
                                ? seq.competencyIds.filter((id) => id !== c.id)
                                : [...seq.competencyIds, c.id],
                            }))
                          }
                          className={`text-left px-2.5 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                            active
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* Ruban des séances de la séquence */}
            <section className="rounded-3xl bg-white border border-slate-200/90 p-4 shadow-2xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-slate-900">
                  Séances de la séquence ({activeSequence.sessions.length})
                </h3>
                <button
                  type="button"
                  onClick={handleAddSessionToSequence}
                  className="no-print px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Séance</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {activeSequence.sessions.map((ss) => {
                  const selected = activeSeqSession?.id === ss.id;
                  return (
                    <div
                      key={ss.id}
                      onClick={() => onSelectSequence(activeSequence.id, ss.id)}
                      className={`rounded-2xl border p-3 cursor-pointer transition-all space-y-1.5 ${
                        selected
                          ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-100'
                          : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-black uppercase text-indigo-700">
                          Séance {ss.order}/{activeSequence.sessions.length}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500">
                          {ss.durationMin} min
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 line-clamp-2">
                        {ss.title}
                      </div>
                      <div className="text-[10px] font-bold">
                        {ss.scheduledDateKey ? (
                          <span className="text-emerald-700 capitalize">
                            Placée : {formatDayLabelFromDateKey(ss.scheduledDateKey)}
                          </span>
                        ) : (
                          <span className="text-slate-400">Non placée dans l&apos;EDT</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Détail & Fiche de préparation (3 modes) de la séance sélectionnée */}
            {activeSeqSession && (
              <section className="rounded-3xl bg-white border border-slate-200/90 p-5 shadow-2xs space-y-4">
                {/* Barre titre séance + placement EDT / VPI */}
                <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b border-slate-100">
                  <div className="flex-1 min-w-64 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-black">
                        Séance {activeSeqSession.order}/{activeSequence.sessions.length}
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={180}
                        step={5}
                        value={activeSeqSession.durationMin}
                        onChange={(e) =>
                          updateActiveSeqSession((ss) => ({
                            ...ss,
                            durationMin: Math.max(10, Number(e.target.value) || 45),
                          }))
                        }
                        className="w-16 px-2 py-0.5 rounded-lg border border-slate-200 text-xs font-bold text-center"
                      />
                      <span className="text-xs font-bold text-slate-500">min</span>
                    </div>

                    <input
                      value={activeSeqSession.title}
                      onChange={(e) =>
                        updateActiveSeqSession((ss) => ({ ...ss, title: e.target.value }))
                      }
                      className="w-full text-lg font-black text-slate-900 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="no-print flex items-center gap-2 flex-wrap">
                    {linkedDaySession ? (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenSessionInCockpit(
                            linkedDaySession.day.dateKey!,
                            linkedDaySession.sess.id
                          )
                        }
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Presentation className="w-3.5 h-3.5" />
                        <span>Ouvrir au VPI ({linkedDaySession.day.label})</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setScheduleTarget({
                            sequence: activeSequence,
                            seqSession: activeSeqSession,
                          });
                          setScheduleDateKey(getTodayDateKey());
                          setScheduleStartTime('09:00');
                          setScheduleAttachPdf(Boolean(activeSeqSession.prepSheet.pdfAsset));
                        }}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Placer dans l&apos;EDT / Cahier Journal</span>
                      </button>
                    )}

                    {activeSequence.sessions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteSeqSession(activeSeqSession.id)}
                        title="Supprimer cette séance de la séquence"
                        className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Objectif court de séance */}
                <div>
                  <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
                    Objectif opérationnel de la séance
                  </label>
                  <input
                    value={activeSeqSession.objective ?? ''}
                    onChange={(e) =>
                      updateActiveSeqSession((ss) => ({ ...ss, objective: e.target.value }))
                    }
                    placeholder="Ce que les élèves doivent réussir à la fin de cette séance…"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:border-indigo-400"
                  />
                </div>

                {/* Sélecteur des 3 modes de Fiche de préparation */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h4 className="text-sm font-black text-slate-900">
                        Fiche de préparation (souple &amp; sans obligation)
                      </h4>
                      <p className="text-[11px] font-medium text-slate-500">
                        Choisissez le mode qui vous convient pour cette séance
                      </p>
                    </div>

                    <div className="no-print inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200/80 flex-wrap">
                      {(
                        [
                          { id: 'auto', label: '1. Automatique (au cas où)' },
                          { id: 'custom', label: '2. Édition directe' },
                          { id: 'pdf', label: '3. Importer un PDF' },
                        ] as { id: PrepSheetMode; label: string }[]
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleSetPrepMode(m.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                            activeSeqSession.prepSheet.mode === m.id
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* MODE 1 : Automatique « au cas où » */}
                  {activeSeqSession.prepSheet.mode === 'auto' && (
                    <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/35 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-indigo-900">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>
                            Fiche générée automatiquement — prête à imprimer à tout moment
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => onExportPrepPdf('session')}
                            className="no-print px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>Cette séance (PDF)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onExportPrepPdf('sequence')}
                            className="no-print px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>Séquence complète</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-white rounded-2xl border border-slate-200/80 p-4">
                        <div>
                          <div className="font-black text-slate-500 uppercase text-[10px]">
                            Séquence &amp; Discipline
                          </div>
                          <div className="font-bold text-slate-900 mt-0.5">
                            {activeDiscMeta.label} · {activeSequence.title}
                          </div>
                        </div>
                        <div>
                          <div className="font-black text-slate-500 uppercase text-[10px]">
                            Séance &amp; Durée
                          </div>
                          <div className="font-bold text-slate-900 mt-0.5">
                            Séance {activeSeqSession.order}/{activeSequence.sessions.length} :{' '}
                            {activeSeqSession.title} ({activeSeqSession.durationMin} min)
                          </div>
                        </div>
                        <div className="md:col-span-2">
                          <div className="font-black text-slate-500 uppercase text-[10px]">
                            Compétences CE2 visées
                          </div>
                          <div className="font-semibold text-slate-800 mt-0.5">
                            {activeSequence.competencyIds.length > 0
                              ? activeSequence.competencyIds
                                  .map((id) => allCompetenciesById.get(id))
                                  .filter(Boolean)
                                  .join(' · ')
                              : 'À associer librement dans le référentiel CE2'}
                          </div>
                        </div>
                        <div className="md:col-span-2">
                          <div className="font-black text-slate-500 uppercase text-[10px]">
                            Objectif &amp; Contenu issu du Cahier Journal
                          </div>
                          <div className="font-semibold text-slate-800 mt-0.5">
                            {linkedDaySession?.sess.objective ||
                              activeSeqSession.objective ||
                              activeSeqSession.prepSheet.objectives ||
                              'Sera complété automatiquement dès la saisie dans l’agenda.'}
                          </div>
                        </div>
                        {(activeSeqSession.prepSheet.assessment ||
                          linkedDaySession?.sess.journalLog) && (
                          <div className="md:col-span-2 rounded-xl bg-emerald-50 border border-emerald-200/80 p-3">
                            <div className="font-black text-emerald-800 uppercase text-[10px]">
                              Ce qui a été fait (bilan de séance)
                            </div>
                            <div className="font-semibold text-slate-800 mt-0.5 whitespace-pre-wrap">
                              {linkedDaySession?.sess.journalLog ||
                                activeSeqSession.prepSheet.assessment}
                            </div>
                          </div>
                        )}
                        {(activeSeqSession.prepSheet.phases ?? []).length > 0 && (
                          <div className="md:col-span-2 space-y-1.5 pt-1">
                            <div className="font-black text-slate-500 uppercase text-[10px]">
                              Déroulement &amp; Comment ({(activeSeqSession.prepSheet.phases ?? []).length} phases)
                            </div>
                            <div className="space-y-1">
                              {(activeSeqSession.prepSheet.phases ?? []).map((ph, idx) => (
                                <div
                                  key={ph.id}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200/80 flex items-start justify-between gap-2"
                                >
                                  <div>
                                    <span className="font-extrabold text-indigo-800">
                                      {idx + 1}. {ph.title}
                                    </span>{' '}
                                    <span className="text-slate-500">({ph.modality})</span>
                                    {ph.teacherRole && (
                                      <span className="text-slate-700"> — {ph.teacherRole}</span>
                                    )}
                                  </div>
                                  <span className="font-black tabular-nums text-slate-600 shrink-0">
                                    {ph.durationMin} min
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* MODE 2 : Édition directe modulable */}
                  {activeSeqSession.prepSheet.mode === 'custom' && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-extrabold uppercase text-slate-500 mb-1">
                            Objectifs spécifiques
                          </label>
                          <textarea
                            rows={2}
                            value={activeSeqSession.prepSheet.objectives ?? ''}
                            onChange={(e) =>
                              updateActiveSeqSession((ss) => ({
                                ...ss,
                                prepSheet: { ...ss.prepSheet, objectives: e.target.value },
                              }))
                            }
                            placeholder="Objectifs précis pour les élèves…"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-extrabold uppercase text-slate-500 mb-1">
                            Matériel &amp; Supports VPI
                          </label>
                          <textarea
                            rows={2}
                            value={activeSeqSession.prepSheet.material ?? ''}
                            onChange={(e) =>
                              updateActiveSeqSession((ss) => ({
                                ...ss,
                                prepSheet: { ...ss.prepSheet, material: e.target.value },
                              }))
                            }
                            placeholder="Ardoises, étiquettes, PDF projeté, cahier du jour…"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="block text-[11px] font-extrabold uppercase text-slate-500">
                            Différenciation (Maisons / Groupes de besoin)
                          </label>
                          <button
                            type="button"
                            onClick={handleFillDifferentiationFromClass}
                            className="no-print px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                          >
                            <Wand2 className="w-3 h-3" />
                            <span>Pré-remplir avec mes Groupes / Maisons</span>
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={activeSeqSession.prepSheet.differentiation ?? ''}
                          onChange={(e) =>
                            updateActiveSeqSession((ss) => ({
                              ...ss,
                              prepSheet: { ...ss.prepSheet, differentiation: e.target.value },
                            }))
                          }
                          placeholder="Adaptations PPRE/PAP, atelier dirigé avec le groupe 1, bonus autonomie…"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
                        />
                      </div>

                      {/* Phases de déroulement */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-extrabold uppercase text-slate-500">
                            Déroulement par phases ({(activeSeqSession.prepSheet.phases ?? []).length})
                          </span>
                          <button
                            type="button"
                            onClick={handleAddPhase}
                            className="no-print px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Ajouter une phase</span>
                          </button>
                        </div>

                        {(activeSeqSession.prepSheet.phases ?? []).length === 0 ? (
                          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-4 text-center text-xs text-slate-400 font-semibold">
                            Aucune phase détaillée pour l&apos;instant — ajoutez-en uniquement si
                            besoin.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {(activeSeqSession.prepSheet.phases ?? []).map((ph, idx) => (
                              <div
                                key={ph.id}
                                className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2"
                              >
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-black text-indigo-700">
                                    Phase {idx + 1}
                                  </span>
                                  <input
                                    value={ph.title}
                                    onChange={(e) =>
                                      updateActiveSeqSession((ss) => ({
                                        ...ss,
                                        prepSheet: {
                                          ...ss.prepSheet,
                                          phases: (ss.prepSheet.phases ?? []).map((p) =>
                                            p.id === ph.id ? { ...p, title: e.target.value } : p
                                          ),
                                        },
                                      }))
                                    }
                                    placeholder="Nom de la phase"
                                    className="flex-1 min-w-40 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold"
                                  />
                                  <input
                                    type="number"
                                    min={5}
                                    max={90}
                                    value={ph.durationMin}
                                    onChange={(e) =>
                                      updateActiveSeqSession((ss) => ({
                                        ...ss,
                                        prepSheet: {
                                          ...ss.prepSheet,
                                          phases: (ss.prepSheet.phases ?? []).map((p) =>
                                            p.id === ph.id
                                              ? { ...p, durationMin: Number(e.target.value) || 10 }
                                              : p
                                          ),
                                        },
                                      }))
                                    }
                                    className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-center"
                                  />
                                  <span className="text-xs font-bold text-slate-500">min</span>
                                  <select
                                    value={ph.modality}
                                    onChange={(e) =>
                                      updateActiveSeqSession((ss) => ({
                                        ...ss,
                                        prepSheet: {
                                          ...ss.prepSheet,
                                          phases: (ss.prepSheet.phases ?? []).map((p) =>
                                            p.id === ph.id
                                              ? {
                                                  ...p,
                                                  modality: e.target
                                                    .value as PrepSheetPhase['modality'],
                                                }
                                              : p
                                          ),
                                        },
                                      }))
                                    }
                                    className="px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold"
                                  >
                                    {Object.entries(MODALITY_LABELS).map(([k, lbl]) => (
                                      <option key={k} value={k}>
                                        {lbl}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateActiveSeqSession((ss) => ({
                                        ...ss,
                                        prepSheet: {
                                          ...ss.prepSheet,
                                          phases: (ss.prepSheet.phases ?? []).filter(
                                            (p) => p.id !== ph.id
                                          ),
                                        },
                                      }))
                                    }
                                    className="p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                  <input
                                    value={ph.teacherRole}
                                    onChange={(e) =>
                                      updateActiveSeqSession((ss) => ({
                                        ...ss,
                                        prepSheet: {
                                          ...ss.prepSheet,
                                          phases: (ss.prepSheet.phases ?? []).map((p) =>
                                            p.id === ph.id
                                              ? { ...p, teacherRole: e.target.value }
                                              : p
                                          ),
                                        },
                                      }))
                                    }
                                    placeholder="Rôle enseignant (consigne, étayage…)"
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                                  />
                                  <input
                                    value={ph.studentActivity}
                                    onChange={(e) =>
                                      updateActiveSeqSession((ss) => ({
                                        ...ss,
                                        prepSheet: {
                                          ...ss.prepSheet,
                                          phases: (ss.prepSheet.phases ?? []).map((p) =>
                                            p.id === ph.id
                                              ? { ...p, studentActivity: e.target.value }
                                              : p
                                          ),
                                        },
                                      }))
                                    }
                                    placeholder="Activité des élèves…"
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* MODE 3 : Import PDF externe */}
                  {activeSeqSession.prepSheet.mode === 'pdf' && (
                    <div
                      onDragOver={(e) => {
                        if (!e.dataTransfer.types.includes('Files')) return;
                        e.preventDefault();
                        e.stopPropagation();
                        setIsDraggingPrepPdf(true);
                      }}
                      onDragLeave={() => setIsDraggingPrepPdf(false)}
                      onDrop={(e) => void handleDropPrepPdf(e)}
                      className={`rounded-2xl border-2 border-dashed p-5 space-y-3 transition-colors ${
                        isDraggingPrepPdf
                          ? 'border-indigo-500 bg-indigo-50'
                          : 'border-slate-300 bg-slate-50/70'
                      }`}
                    >
                      {activeSeqSession.prepSheet.pdfAsset ? (
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold text-slate-900 truncate">
                                {activeSeqSession.prepSheet.pdfAsset.originalName}
                              </div>
                              <div className="text-xs text-slate-500">
                                Fiche PDF enregistrée localement sur disque
                              </div>
                            </div>
                          </div>

                          <div className="no-print flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() =>
                                void storageClient.revealAsset(
                                  activeSeqSession.prepSheet.pdfAsset!.storedFileName
                                )
                              }
                              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                              <span>Ouvrir</span>
                            </button>

                            {linkedDaySession && (
                              <button
                                type="button"
                                onClick={() =>
                                  onAttachPdfToPlannedSession(
                                    linkedDaySession.day.dateKey!,
                                    linkedDaySession.sess.id,
                                    activeSeqSession.prepSheet.pdfAsset!
                                  )
                                }
                                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                                <span>Envoyer au VPI</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => void handlePickPrepPdf('session')}
                              className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold cursor-pointer"
                            >
                              Remplacer…
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                updateActiveSeqSession((ss) => ({
                                  ...ss,
                                  prepSheet: { ...ss.prepSheet, pdfAsset: undefined },
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-xl text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                            >
                              Retirer
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-4 space-y-3">
                          <Upload className="w-9 h-9 text-indigo-400 mx-auto" />
                          <div>
                            <div className="text-sm font-extrabold text-slate-900">
                              Glissez votre fiche de préparation PDF ici
                            </div>
                            <div className="text-xs text-slate-500">
                              Ou importez une fiche personnelle déjà rédigée depuis votre ordinateur.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handlePickPrepPdf('session')}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
                          >
                            Choisir un fichier PDF…
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                  {/* Documents PDF & Supports prêts pour le VPI et l'export */}
                  {(() => {
                    const allAssetsMap = new Map<string, AssetMeta>();
                    if (activeSeqSession.prepSheet.pdfAsset) {
                      allAssetsMap.set(
                        activeSeqSession.prepSheet.pdfAsset.storedFileName,
                        activeSeqSession.prepSheet.pdfAsset
                      );
                    }
                    for (const a of activeSeqSession.prepSheet.attachedPdfs ?? []) {
                      allAssetsMap.set(a.storedFileName, a);
                    }
                    for (const sup of linkedDaySession?.sess.supports ?? []) {
                      if ((sup.kind === 'pdf' || sup.kind === 'image') && sup.asset) {
                        allAssetsMap.set(sup.asset.storedFileName, sup.asset);
                      }
                    }
                    const attachedList = Array.from(allAssetsMap.values());

                    return (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="text-xs font-black text-slate-900">
                            Documents &amp; PDF attachés à cette séance ({attachedList.length})
                          </div>
                          <div className="no-print flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => void handleAddAttachedPdf()}
                              className="px-2.5 py-1 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 text-indigo-800 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Ajouter PDF / Image</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onExportPrepPdf('session')}
                              className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>Fiche séance (PDF)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onExportPrepPdf('sequence')}
                              className="px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                            >
                              <FileDown className="w-3.5 h-3.5" />
                              <span>Toute la séquence (PDF)</span>
                            </button>
                            {linkedDaySession?.day.dateKey && onExportSessionPack && (
                              <button
                                type="button"
                                onClick={() =>
                                  onExportSessionPack(
                                    linkedDaySession.day.dateKey!,
                                    linkedDaySession.sess.id
                                  )
                                }
                                title="Exporter la séance + tous ses PDF dans un fichier .classe.zip"
                                className="px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                <span>Pack (.zip + PDFs)</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {attachedList.length === 0 ? (
                          <div className="text-[11px] font-medium text-slate-500">
                            Glissez un PDF sur la séance dans l&apos;agenda ou cliquez sur « Ajouter
                            PDF / Image » pour le retrouver ici et dans l&apos;export.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {attachedList.map((a) => (
                              <div
                                key={a.storedFileName}
                                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
                              >
                                <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                <span className="truncate max-w-52">{a.originalName}</span>
                                <button
                                  type="button"
                                  onClick={() => void storageClient.revealAsset(a.storedFileName)}
                                  title="Ouvrir dans le Finder / Explorateur"
                                  className="no-print text-indigo-600 hover:text-indigo-800 cursor-pointer"
                                >
                                  <FolderOpen className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Modale création de séquence */}
      {createModalOpen && (
        <CreateSequenceModal
          onClose={() => setCreateModalOpen(false)}
          onCreate={(seq) => {
            onChangeSequences([seq, ...sequences]);
            onSelectSequence(seq.id, seq.sessions[0]?.id);
            setCreateModalOpen(false);
            onToast('info', `Séquence « ${seq.title} » créée (${seq.sessions.length} séances).`);
          }}
        />
      )}

      {/* Modale placer une séance de séquence dans l'EDT / Cahier Journal */}
      {scheduleTarget && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">
                Placer dans le Cahier Journal
              </h2>
              <button
                type="button"
                onClick={() => setScheduleTarget(null)}
                className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200 p-3">
                <div className="text-xs font-bold text-indigo-700">
                  {scheduleTarget.sequence.title} · Séance {scheduleTarget.seqSession.order}
                </div>
                <div className="text-sm font-extrabold text-slate-900">
                  {scheduleTarget.seqSession.title}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={scheduleDateKey}
                    onChange={(e) => setScheduleDateKey(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Début ({scheduleTarget.seqSession.durationMin} min)
                  </label>
                  <input
                    type="time"
                    value={scheduleStartTime}
                    onChange={(e) => setScheduleStartTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
              </div>

              {scheduleTarget.seqSession.prepSheet.pdfAsset && (
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={scheduleAttachPdf}
                    onChange={(e) => setScheduleAttachPdf(e.target.checked)}
                  />
                  <span>Attacher automatiquement le PDF de cette fiche au VPI</span>
                </label>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setScheduleTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const endTime = minutesToTime(
                      timeToMinutes(scheduleStartTime) + scheduleTarget.seqSession.durationMin
                    );
                    onScheduleSequenceSession({
                      sequenceId: scheduleTarget.sequence.id,
                      sequenceSessionId: scheduleTarget.seqSession.id,
                      dateKey: scheduleDateKey,
                      startTime: scheduleStartTime,
                      endTime,
                      attachPrepPdf: scheduleAttachPdf,
                    });
                    setScheduleTarget(null);
                  }}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold cursor-pointer"
                >
                  Placer la séance
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CreateSequenceModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (seq: TeachingSequence) => void;
}) {
  const [disciplineId, setDisciplineId] = useState('francais');
  const [periodId, setPeriodId] = useState<SchoolPeriodId>('P1');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [sessionCount, setSessionCount] = useState(4);
  const [durationMin, setDurationMin] = useState(45);
  const [selectedCompIds, setSelectedCompIds] = useState<string[]>([]);

  const competencies = useMemo(
    () => getCe2CompetenciesForDiscipline(disciplineId),
    [disciplineId]
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const count = Math.max(1, Math.min(12, sessionCount));
    const sessions: SequenceSessionPlan[] = Array.from({ length: count }, (_, idx) => ({
      id: createId('seqsess'),
      order: idx + 1,
      title: `Séance ${idx + 1} — ${
        idx === 0
          ? 'Découverte'
          : idx === count - 1
            ? 'Réinvestissement & bilan'
            : 'Manipulation / Entraînement'
      }`,
      durationMin,
      objective: '',
      status: 'draft',
      prepSheet: { mode: 'auto' },
    }));

    onCreate({
      id: createId('seq'),
      title: title.trim() || `Séquence ${getDisciplineMeta(disciplineId).shortLabel}`,
      disciplineId,
      periodId,
      competencyIds: selectedCompIds,
      description: description.trim() || undefined,
      sessions,
      createdAt: now,
      updatedAt: now,
    });
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-extrabold text-slate-900">Nouvelle séquence CE2</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Discipline
              </label>
              <select
                value={disciplineId}
                onChange={(e) => {
                  setDisciplineId(e.target.value);
                  setSelectedCompIds([]);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              >
                {JOURNAL_DISCIPLINES.filter((d) => d.countsToward24h && d.id !== 'rituels').map(
                  (d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Période
              </label>
              <select
                value={periodId}
                onChange={(e) => setPeriodId(e.target.value as SchoolPeriodId)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              >
                {SCHOOL_PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Titre de la séquence
            </label>
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex. Séquence 4 — Le groupe nominal"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Nombre de séances
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={sessionCount}
                onChange={(e) => setSessionCount(Number(e.target.value) || 4)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Durée par défaut (min)
              </label>
              <input
                type="number"
                min={10}
                max={120}
                step={5}
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value) || 45)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Compétences CE2 du référentiel ({selectedCompIds.length})
            </label>
            <div className="max-h-36 overflow-y-auto rounded-2xl border border-slate-200 p-2.5 flex flex-wrap gap-1.5 bg-slate-50/70">
              {competencies.map((c) => {
                const active = selectedCompIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedCompIds((prev) =>
                        active ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                      )
                    }
                    className={`text-left px-2.5 py-1 rounded-xl border text-[11px] font-bold cursor-pointer ${
                      active
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Description rapide (optionnelle)
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Fil conducteur ou trace écrite attendue…"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-extrabold cursor-pointer"
            >
              Créer les {Math.max(1, Math.min(12, sessionCount))} séances
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
