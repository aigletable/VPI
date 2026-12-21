import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  ClipboardCheck,
  FileDown,
  FileSpreadsheet,
  Filter,
  Grid3X3,
  Search,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { SCHOOL_PERIODS } from '../../data/ce2Curriculum';
import { createId } from '../../data/defaultWorkspace';
import {
  ACQUISITION_LEVELS,
  computeStudentStrengthsAndWeaknesses,
  computeSubjectSummary,
  DEFAULT_HOUSES,
  EVALUATION_SUBJECTS,
  getLevelBadgeStyle,
  normalizeStudentsForCe2,
  percentToAcquisitionLevel,
  removeClassEvaluationFromStudents,
  summarizeLegalGuardians,
  SUPPORT_TAG_OPTIONS,
  syncClassEvaluationToStudents,
} from '../../data/studentsData';
import * as storageClient from '../../services/storageClient';
import type {
  AcquisitionLevel,
  ClassEvaluation,
  ClassHouse,
  EvaluationSettings,
  GradingDisplayMode,
  LegalGuardian,
  SchoolPeriodId,
  StudentEvaluation,
  StudentProfile,
} from '../../types/workspace';
import { parseOndeCsv, type OndeParseResult } from '../../utils/ondeParser';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { Ce2ReferenceView } from './Ce2ReferenceView';
import { EvaluationsPanel } from './EvaluationsPanel';
import { SettingsLsuModal } from './SettingsLsuModal';
import { StudentExportModal } from './StudentExportModal';
import { StudentProfilePanel } from './StudentProfilePanel';

interface StudentsViewProps {
  students: StudentProfile[];
  evaluations: ClassEvaluation[];
  houses: ClassHouse[];
  evaluationSettings: EvaluationSettings;
  onChangeStudents: (next: StudentProfile[]) => void;
  onChangeEvaluations: (nextEvaluations: ClassEvaluation[], nextStudents: StudentProfile[]) => void;
  onChangeEvaluationSettings: (next: EvaluationSettings) => void;
  onExportPdf: (suggestedName: string) => Promise<void> | void;
  onToast: (kind: 'info' | 'error', text: string) => void;
}

type StudentsSubTab = 'evaluations' | 'map' | 'profiles' | 'reference';
type MapFilter = 'all' | 'needs_help' | 'has_tags';
type SubjectGroupFilter = 'all' | 'Français' | 'Mathématiques' | 'Autres';

export function StudentsView({
  students,
  evaluations,
  houses,
  evaluationSettings,
  onChangeStudents,
  onChangeEvaluations,
  onChangeEvaluationSettings,
  onExportPdf,
  onToast,
}: StudentsViewProps) {
  const [subTab, setSubTab] = useState<StudentsSubTab>('map');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    () => students[0]?.id ?? ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [mapFilter, setMapFilter] = useState<MapFilter>('all');
  const [subjectGroupFilter, setSubjectGroupFilter] = useState<SubjectGroupFilter>('all');
  const [selectedPeriod, setSelectedPeriod] = useState<SchoolPeriodId | 'all'>('all');
  const [newEvalTrigger, setNewEvalTrigger] = useState(0);

  // Popover rapide sur cellule de grille
  const [cellPopover, setCellPopover] = useState<{
    studentId: string;
    subjectId: string;
    pctDraft: string;
  } | null>(null);

  // Modales
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentProfile | null>(null);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [ondePreview, setOndePreview] = useState<{
    fileName: string;
    parsed: OndeParseResult;
  } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const displayMode: GradingDisplayMode = evaluationSettings.displayMode ?? 'levels';

  const visibleSubjects = useMemo(() => {
    if (subjectGroupFilter === 'all') return EVALUATION_SUBJECTS;
    return EVALUATION_SUBJECTS.filter((s) => s.group === subjectGroupFilter);
  }, [subjectGroupFilter]);

  const sortedStudents = useMemo(
    () =>
      [...students].sort((a, b) =>
        `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, 'fr')
      ),
    [students]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedStudents.filter((stu) => {
      if (q) {
        const hay = `${stu.lastName} ${stu.firstName} ${stu.level ?? ''} ${stu.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (mapFilter === 'has_tags' && stu.tags.length === 0) return false;
      if (mapFilter === 'needs_help') {
        const stats = computeStudentStrengthsAndWeaknesses(stu, {
          period: selectedPeriod,
          settings: evaluationSettings,
        });
        if (stats.weaknesses.length === 0) return false;
      }
      return true;
    });
  }, [sortedStudents, searchQuery, mapFilter, selectedPeriod, evaluationSettings]);

  const activeStudent = useMemo(
    () =>
      sortedStudents.find((s) => s.id === selectedStudentId) ?? sortedStudents[0] ?? null,
    [sortedStudents, selectedStudentId]
  );

  const updateStudent = (studentId: string, updater: (prev: StudentProfile) => StudentProfile) => {
    onChangeStudents(students.map((s) => (s.id === studentId ? updater(s) : s)));
  };

  const handleSaveClassEvaluation = (saved: ClassEvaluation) => {
    const exists = evaluations.some((ev) => ev.id === saved.id);
    const nextEvaluations = exists
      ? evaluations.map((ev) => (ev.id === saved.id ? saved : ev))
      : [saved, ...evaluations];
    const nextStudents = syncClassEvaluationToStudents(students, saved, evaluationSettings);
    onChangeEvaluations(nextEvaluations, nextStudents);
    onToast(
      'info',
      `Évaluation « ${saved.title} » enregistrée et compétences mises à jour.`
    );
  };

  const handleDeleteClassEvaluation = (evaluationId: string) => {
    const target = evaluations.find((ev) => ev.id === evaluationId);
    setPendingConfirm({
      title: 'Supprimer cette évaluation ?',
      description: `L’évaluation « ${target?.title ?? 'sans titre'} » et ses résultats associés seront retirés du suivi des compétences.`,
      confirmLabel: 'Supprimer l’évaluation',
      onConfirm: () => {
        const nextEvaluations = evaluations.filter((ev) => ev.id !== evaluationId);
        const nextStudents = removeClassEvaluationFromStudents(students, evaluationId);
        onChangeEvaluations(nextEvaluations, nextStudents);
        onToast('info', 'Évaluation supprimée et notes retirées des compétences.');
      },
    });
  };

  const handleQuickRateCell = (
    studentId: string,
    subjectId: string,
    level: AcquisitionLevel,
    pctDraft?: string
  ) => {
    const today = new Date().toISOString().slice(0, 10);
    const parsedPct =
      displayMode === 'percent' && level !== 'NE' && pctDraft && pctDraft.trim() !== ''
        ? Math.max(0, Math.min(100, Math.round(Number(pctDraft))))
        : undefined;

    const ev: StudentEvaluation = {
      id: createId('ev'),
      subjectId,
      period:
        selectedPeriod === 'all' ? evaluationSettings.activePeriod : selectedPeriod,
      title: 'Observation rapide',
      date: today,
      level,
      percentage: Number.isNaN(parsedPct as number) ? undefined : parsedPct,
      gradingMode: displayMode,
    };

    updateStudent(studentId, (prev) => ({
      ...prev,
      evaluations: [ev, ...prev.evaluations],
    }));
    setCellPopover(null);
  };

  const handleDeleteStudent = (studentId: string) => {
    const stu = students.find((s) => s.id === studentId);
    setPendingConfirm({
      title: 'Supprimer cette fiche élève ?',
      description: `La fiche complète de ${stu ? `${stu.firstName} ${stu.lastName}` : 'cet élève'} (évaluations, notes et réunions parents) sera définitivement supprimée.`,
      confirmLabel: 'Supprimer l’élève',
      onConfirm: () => {
        const remaining = students.filter((s) => s.id !== studentId);
        onChangeStudents(remaining);
        if (selectedStudentId === studentId) {
          setSelectedStudentId(remaining[0]?.id ?? '');
        }
        onToast('info', 'Fiche élève supprimée.');
      },
    });
  };

  const handlePickOndeCsv = async () => {
    try {
      const result = await storageClient.pickTextFile();
      if (result.canceled || !result.content) return;
      const parsed = parseOndeCsv(result.content);
      setOndePreview({
        fileName: result.fileName ?? 'export_onde.csv',
        parsed,
      });
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleConfirmOndeImport = (mode: 'merge' | 'replace') => {
    if (!ondePreview) return;
    const imported = normalizeStudentsForCe2(ondePreview.parsed.students);
    if (imported.length === 0) {
      setOndePreview(null);
      return;
    }

    if (mode === 'replace') {
      onChangeEvaluations([], imported);
      setSelectedStudentId(imported[0]?.id ?? '');
      onToast(
        'info',
        `${imported.length} élève${imported.length > 1 ? 's' : ''} importé${
          imported.length > 1 ? 's' : ''
        } depuis ONDE.`
      );
    } else {
      const existingKeys = new Set(
        students.map((s) => `${s.lastName.toLowerCase()}::${s.firstName.toLowerCase()}`)
      );
      const toAdd = imported.filter(
        (s) => !existingKeys.has(`${s.lastName.toLowerCase()}::${s.firstName.toLowerCase()}`)
      );
      const merged = [...students, ...toAdd];
      onChangeStudents(merged);
      if (!selectedStudentId && merged[0]) setSelectedStudentId(merged[0].id);
      onToast(
        'info',
        `${toAdd.length} nouvel${toAdd.length > 1 ? 's' : ''} élève${
          toAdd.length > 1 ? 's' : ''
        } ajouté${toAdd.length > 1 ? 's' : ''} (${
          imported.length - toAdd.length
        } doublon${imported.length - toAdd.length > 1 ? 's' : ''} ignoré${
          imported.length - toAdd.length > 1 ? 's' : ''
        }).`
      );
    }
    setOndePreview(null);
  };

  const effectiveHouses = houses.length > 0 ? houses : DEFAULT_HOUSES;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F6F4EF] overflow-hidden">
      {/* Barre supérieure */}
      <div className="no-print shrink-0 bg-white/95 border-b border-[#E6E1D8] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex rounded-xl bg-[#EFECE5] p-1 border border-[#E6E1D8] flex-wrap">
          <button
            type="button"
            onClick={() => setSubTab('evaluations')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              subTab === 'evaluations'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Évaluations ({evaluations.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('map')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              subTab === 'map'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Grille</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('profiles')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              subTab === 'profiles'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Fiches 360°</span>
          </button>

          <button
            type="button"
            onClick={() => setSubTab('reference')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              subTab === 'reference'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Référentiel CE2</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {students.length > 0 && subTab !== 'reference' && (
            <button
              type="button"
              onClick={() => {
                setSubTab('evaluations');
                setNewEvalTrigger((n) => n + 1);
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>+ Évaluation</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingStudent(null);
              setStudentModalOpen(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Élève</span>
          </button>

          <button
            type="button"
            onClick={() => void handlePickOndeCsv()}
            title="Importer la liste des élèves depuis ONDE (.csv)"
            className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
            <span>ONDE</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200/80 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
            <span>Barème &amp; LSU</span>
          </button>

          {students.length > 0 && subTab !== 'reference' && (
            <button
              type="button"
              onClick={() => {
                if (subTab === 'profiles' && activeStudent) {
                  setExportModalOpen(true);
                  return;
                }
                void onExportPdf(
                  subTab === 'evaluations'
                    ? 'Registre_Evaluations_CE2'
                    : 'Grille_Competences_CE2'
                );
              }}
              title="Exporter en PDF"
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
          )}
        </div>
      </div>

      {/* SOUS-VUE 4 : RÉFÉRENTIEL CE2 */}
      {subTab === 'reference' ? (
        <Ce2ReferenceView />
      ) : students.length === 0 ? (
        /* État vide */
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-lg w-full rounded-2xl bg-white border border-[#E6E1D8] p-8 text-center shadow-xs space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center mx-auto">
              <Users className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-[#1A2230]">
                Suivi de classe CE2 — A / PA / NA / NE
              </h2>
              <p className="text-sm text-[#535E70] mt-2 leading-relaxed">
                Importez votre extraction CSV <span className="font-semibold">ONDE</span> ou
                ajoutez vos élèves manuellement pour démarrer le suivi local (100 % hors ligne),
                les évaluations, les réunions parents et les diagrammes araignée.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => void handlePickOndeCsv()}
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Importer un fichier ONDE (.csv)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingStudent(null);
                  setStudentModalOpen(true);
                }}
                className="min-h-[42px] px-4 py-2.5 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] text-[#1A2230] text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Ajouter manuellement</span>
              </button>
            </div>
          </div>
        </div>
      ) : subTab === 'evaluations' ? (
        /* SOUS-VUE 1 : REGISTRE DES ÉVALUATIONS */
        <EvaluationsPanel
          students={students}
          evaluations={evaluations}
          evaluationSettings={evaluationSettings}
          externalNewTrigger={newEvalTrigger}
          onSaveEvaluation={handleSaveClassEvaluation}
          onDeleteEvaluation={handleDeleteClassEvaluation}
        />
      ) : subTab === 'map' ? (
        /* SOUS-VUE 2 : GRILLE COMPÉTENCES A / PA / NA / NE OU % */
        <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
          <div className="no-print shrink-0 bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un élève…"
                  className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-900 w-44 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value as SchoolPeriodId | 'all')}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-800 outline-none focus:border-indigo-500"
              >
                <option value="all">Toutes périodes</option>
                {SCHOOL_PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shortLabel}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-0.5 bg-slate-100 rounded-xl p-1">
                {(['all', 'Français', 'Mathématiques', 'Autres'] as const).map((grp) => (
                  <button
                    key={grp}
                    type="button"
                    onClick={() => setSubjectGroupFilter(grp)}
                    className={`px-2 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      subjectGroupFilter === grp
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {grp === 'all' ? 'Toutes mat.' : grp === 'Mathématiques' ? 'Maths' : grp}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                <Filter className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5" />
                <button
                  type="button"
                  onClick={() => setMapFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    mapFilter === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Tous ({students.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMapFilter('needs_help')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    mapFilter === 'needs_help'
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  À consolider (PA/NA)
                </button>
                <button
                  type="button"
                  onClick={() => setMapFilter('has_tags')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    mapFilter === 'has_tags'
                      ? 'bg-violet-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Dispositifs
                </button>
              </div>
            </div>

            {/* Sélecteur exclusif A/PA/NA/NE OU % */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() =>
                    onChangeEvaluationSettings({ ...evaluationSettings, displayMode: 'levels' })
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                    displayMode === 'levels'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  A / PA / NA / NE
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeEvaluationSettings({ ...evaluationSettings, displayMode: 'percent' })
                  }
                  className={`px-2.5 py-1 rounded-lg text-xs font-extrabold cursor-pointer ${
                    displayMode === 'percent'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  % à la place
                </button>
              </div>

              {ACQUISITION_LEVELS.map((lvl) => {
                const st = getLevelBadgeStyle(lvl, evaluationSettings);
                return (
                  <div
                    key={lvl}
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-600"
                  >
                    <span
                      style={{ backgroundColor: st.hex, color: st.textColor }}
                      className="px-1.5 h-5 rounded-md inline-flex items-center justify-center text-[11px] font-black"
                    >
                      {lvl}
                    </span>
                    <span className="hidden 2xl:inline">{st.shortLabel}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tableau Grille */}
          <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-auto">
            <table className="w-full border-collapse text-left">
              <thead className="sticky top-0 z-20 bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="sticky left-0 z-30 bg-slate-50 px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-600 border-r border-slate-200 min-w-60">
                    Élève
                  </th>
                  {visibleSubjects.map((sub) => (
                    <th
                      key={sub.id}
                      className="px-2 py-2.5 text-center border-r border-slate-100 min-w-22"
                      title={sub.label}
                    >
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {sub.group === 'Français'
                          ? 'FR'
                          : sub.group === 'Mathématiques'
                            ? 'MATH'
                            : 'AUTRE'}
                      </div>
                      <div className="text-xs font-extrabold text-slate-800 leading-tight mt-0.5">
                        {sub.shortLabel}
                      </div>
                    </th>
                  ))}
                  <th className="px-3 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-600 text-center min-w-36">
                    Bilan
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((stu) => {
                  const profileStats = computeStudentStrengthsAndWeaknesses(stu, {
                    period: selectedPeriod,
                    settings: evaluationSettings,
                  });
                  const house = effectiveHouses.find((h) => h.id === stu.houseId);
                  const hasFollowUp =
                    Boolean((stu.keyFollowUpPoints ?? stu.difficultiesSummary)?.trim()) ||
                    stu.notes.some((n) => n.category === 'difficulte');

                  return (
                    <tr key={stu.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="sticky left-0 z-10 bg-white px-4 py-2.5 border-r border-slate-200">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(stu.id);
                            setSubTab('profiles');
                          }}
                          className="text-left group w-full flex items-center gap-2.5 cursor-pointer"
                        >
                          {stu.photoFileName ? (
                            <img
                              src={storageClient.getAssetUrl(stu.photoFileName)}
                              alt={stu.firstName}
                              className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <span
                              style={{ backgroundColor: house?.colorHex ?? '#64748b' }}
                              className="w-8 h-8 rounded-full text-white text-[11px] font-black inline-flex items-center justify-center shrink-0"
                            >
                              {stu.firstName[0] ?? ''}
                              {stu.lastName[0] ?? ''}
                            </span>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-sm font-extrabold text-slate-900 group-hover:text-indigo-700 truncate">
                                {stu.lastName} {stu.firstName}
                              </span>
                              {hasFollowUp && (
                                <span title="Points clés / difficultés renseignés">
                                  <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                </span>
                              )}
                            </div>

                            {stu.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-0.5">
                                {stu.tags.slice(0, 3).map((tag) => {
                                  const opt = SUPPORT_TAG_OPTIONS.find((t) => t.id === tag);
                                  return (
                                    <span
                                      key={tag}
                                      className={`px-1.5 py-0.2 rounded-md border text-[10px] font-extrabold ${
                                        opt?.badgeClass ?? 'bg-slate-100 text-slate-700'
                                      }`}
                                    >
                                      {tag}
                                    </span>
                                  );
                                })}
                                {stu.tags.length > 3 && (
                                  <span className="text-[10px] font-bold text-slate-400">
                                    +{stu.tags.length - 3}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </button>
                      </td>

                      {visibleSubjects.map((sub) => {
                        const summary = computeSubjectSummary(stu, sub.id, {
                          period: selectedPeriod,
                          settings: evaluationSettings,
                        });
                        const badge = summary.level
                          ? getLevelBadgeStyle(summary.level, evaluationSettings)
                          : null;
                        const isPopoverOpen =
                          cellPopover?.studentId === stu.id && cellPopover?.subjectId === sub.id;

                        const cellLabel =
                          displayMode === 'percent'
                            ? summary.level === 'NE'
                              ? 'NE'
                              : summary.avgPercent !== null
                                ? `${summary.avgPercent}%`
                                : '—'
                            : (summary.level ?? '—');

                        return (
                          <td
                            key={sub.id}
                            className="relative px-1.5 py-2 text-center border-r border-slate-100"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setCellPopover(
                                  isPopoverOpen
                                    ? null
                                    : { studentId: stu.id, subjectId: sub.id, pctDraft: '' }
                                )
                              }
                              title={
                                summary.level
                                  ? `${sub.label} : ${badge?.label} · ${summary.count} éval. — cliquer pour noter`
                                  : `${sub.label} : Non évalué — cliquer pour noter`
                              }
                              style={
                                badge
                                  ? { backgroundColor: badge.hex, color: badge.textColor }
                                  : undefined
                              }
                              className={`w-12 h-9 rounded-xl font-black text-xs inline-flex items-center justify-center transition-transform hover:scale-105 cursor-pointer ${
                                badge ? 'shadow-2xs' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                              }`}
                            >
                              {cellLabel}
                            </button>

                            {isPopoverOpen && cellPopover && (
                              <>
                                <div
                                  className="fixed inset-0 z-30"
                                  onClick={() => setCellPopover(null)}
                                />
                                <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 z-40 flex items-center gap-1 p-1.5 rounded-2xl bg-slate-900 shadow-xl border border-slate-700">
                                  {displayMode === 'levels' ? (
                                    ACQUISITION_LEVELS.map((lvl) => {
                                      const st = getLevelBadgeStyle(lvl, evaluationSettings);
                                      return (
                                        <button
                                          key={lvl}
                                          type="button"
                                          onClick={() =>
                                            handleQuickRateCell(stu.id, sub.id, lvl)
                                          }
                                          style={{
                                            backgroundColor: st.hex,
                                            color: st.textColor,
                                          }}
                                          className="px-2 h-7 rounded-lg text-xs font-black cursor-pointer hover:scale-110 transition-transform"
                                        >
                                          {lvl}
                                        </button>
                                      );
                                    })
                                  ) : (
                                    <>
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={cellPopover.pctDraft}
                                        onChange={(e) =>
                                          setCellPopover({
                                            ...cellPopover,
                                            pctDraft: e.target.value,
                                          })
                                        }
                                        placeholder="%"
                                        className="w-16 px-2 py-1 rounded-lg bg-slate-800 border border-slate-600 text-white text-xs font-bold outline-none text-center"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const pct = Number(cellPopover.pctDraft);
                                          if (Number.isNaN(pct) || !cellPopover.pctDraft.trim())
                                            return;
                                          const clamped = Math.max(0, Math.min(100, pct));
                                          const lvl = percentToAcquisitionLevel(
                                            clamped,
                                            evaluationSettings
                                          );
                                          handleQuickRateCell(
                                            stu.id,
                                            sub.id,
                                            lvl,
                                            cellPopover.pctDraft
                                          );
                                        }}
                                        className="px-2 py-1 rounded-lg bg-indigo-500 text-white text-xs font-extrabold cursor-pointer"
                                      >
                                        OK
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleQuickRateCell(stu.id, sub.id, 'NE')}
                                        className="px-2 py-1 rounded-lg bg-slate-600 text-white text-xs font-black cursor-pointer"
                                      >
                                        NE
                                      </button>
                                    </>
                                  )}
                                </div>
                              </>
                            )}
                          </td>
                        );
                      })}

                      <td className="px-3 py-2 text-center">
                        {profileStats.evaluatedCount === 0 ? (
                          <span className="text-xs text-slate-400">—</span>
                        ) : displayMode === 'percent' && profileStats.averagePercent !== null ? (
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-900 text-xs font-black tabular-nums">
                            Moy. {profileStats.averagePercent} %
                          </span>
                        ) : (
                          <div className="flex items-center justify-center gap-1 text-[11px] font-extrabold">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              {profileStats.strengths.length} A
                            </span>
                            {profileStats.weaknesses.length > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                                {profileStats.weaknesses.length} PA/NA
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Ligne de synthèse par matière */}
              <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                <tr>
                  <td className="sticky left-0 z-10 bg-slate-50 px-4 py-3 text-xs font-extrabold text-slate-700 border-r border-slate-200">
                    Répartition classe (A / PA / NA)
                  </td>
                  {visibleSubjects.map((sub) => {
                    const counts: Record<AcquisitionLevel, number> = {
                      A: 0,
                      PA: 0,
                      NA: 0,
                      NE: 0,
                    };
                    for (const stu of filteredStudents) {
                      const sum = computeSubjectSummary(stu, sub.id, {
                        period: selectedPeriod,
                        settings: evaluationSettings,
                      });
                      if (sum.level) counts[sum.level] += 1;
                    }
                    const total = counts.A + counts.PA + counts.NA;
                    return (
                      <td key={sub.id} className="px-2 py-3 border-r border-slate-100">
                        {total === 0 ? (
                          <div className="text-[10px] text-center text-slate-400">—</div>
                        ) : (
                          <div className="space-y-1">
                            <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200">
                              {(['A', 'PA', 'NA'] as AcquisitionLevel[]).map((lvl) => {
                                const pct = (counts[lvl] / total) * 100;
                                if (pct <= 0) return null;
                                const st = getLevelBadgeStyle(lvl, evaluationSettings);
                                return (
                                  <div
                                    key={lvl}
                                    style={{ width: `${pct}%`, backgroundColor: st.hex }}
                                    title={`${lvl}: ${counts[lvl]}`}
                                  />
                                );
                              })}
                            </div>
                            <div className="text-[10px] font-bold text-slate-500 text-center tabular-nums">
                              {counts.A}A · {counts.PA}PA · {counts.NA}NA
                            </div>
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        /* SOUS-VUE 3 : FICHES ÉLÈVES 360° & DIAGRAMMES ARAIGNÉE */
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <aside className="no-print w-72 shrink-0 bg-white border-r border-slate-200 flex flex-col">
            <div className="p-3 border-b border-slate-200">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrer les élèves…"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              {filteredStudents.map((stu) => {
                const isSelected = activeStudent?.id === stu.id;
                const house = effectiveHouses.find((h) => h.id === stu.houseId);
                const stats = computeStudentStrengthsAndWeaknesses(stu, {
                  period: selectedPeriod,
                  settings: evaluationSettings,
                });

                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedStudentId(stu.id)}
                    className={`w-full text-left rounded-2xl border-2 p-2.5 transition-all cursor-pointer flex items-center gap-2.5 ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-50/80'
                        : 'border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {stu.photoFileName ? (
                      <img
                        src={storageClient.getAssetUrl(stu.photoFileName)}
                        alt={stu.firstName}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <span
                        style={{ backgroundColor: house?.colorHex ?? '#64748b' }}
                        className="w-9 h-9 rounded-full text-white text-xs font-black inline-flex items-center justify-center shrink-0"
                      >
                        {stu.firstName[0] ?? ''}
                        {stu.lastName[0] ?? ''}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-sm font-extrabold text-slate-900 truncate">
                          {stu.lastName} {stu.firstName}
                        </span>
                        {displayMode === 'percent' && stats.averagePercent !== null ? (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-extrabold shrink-0">
                            {stats.averagePercent}%
                          </span>
                        ) : (
                          stats.weaknesses.length > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-extrabold shrink-0">
                              {stats.weaknesses.length} PA/NA
                            </span>
                          )
                        )}
                      </div>

                      <div className="flex items-center gap-1 flex-wrap mt-1">
                        {house && (
                          <span
                            style={{ color: house.colorHex }}
                            className="text-[10px] font-extrabold mr-1 truncate max-w-24"
                          >
                            {house.name}
                          </span>
                        )}
                        {stu.tags.slice(0, 2).map((tag) => {
                          const opt = SUPPORT_TAG_OPTIONS.find((t) => t.id === tag);
                          return (
                            <span
                              key={tag}
                              className={`px-1.5 py-0.2 rounded-md border text-[10px] font-extrabold ${
                                opt?.badgeClass ?? 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {tag}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {activeStudent && (
            <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">
              <StudentProfilePanel
                student={activeStudent}
                houses={effectiveHouses}
                evaluationSettings={evaluationSettings}
                activePeriod={selectedPeriod}
                onChangeActivePeriod={setSelectedPeriod}
                onChangeEvaluationSettings={onChangeEvaluationSettings}
                onUpdateStudent={(updater) => updateStudent(activeStudent.id, updater)}
                onEditIdentity={() => {
                  setEditingStudent(activeStudent);
                  setStudentModalOpen(true);
                }}
                onDeleteStudent={() => handleDeleteStudent(activeStudent.id)}
                onOpenExportModal={() => setExportModalOpen(true)}
                onToast={onToast}
              />
            </div>
          )}
        </div>
      )}

      {/* Modale Export PDF complet ou à la carte */}
      {exportModalOpen && activeStudent && (
        <StudentExportModal
          student={activeStudent}
          house={effectiveHouses.find((h) => h.id === activeStudent.houseId)}
          evaluationSettings={evaluationSettings}
          activePeriod={selectedPeriod}
          onClose={() => setExportModalOpen(false)}
          onExportPdf={onExportPdf}
        />
      )}

      {/* Modale Barème A/PA/NA/NE & LSU */}
      {settingsModalOpen && (
        <SettingsLsuModal
          settings={evaluationSettings}
          onClose={() => setSettingsModalOpen(false)}
          onSave={(next) => {
            onChangeEvaluationSettings(next);
            onToast('info', 'Barème et correspondances LSU mis à jour.');
          }}
        />
      )}

      {/* Modale Ajout / Modification élève */}
      {studentModalOpen && (
        <StudentFormModal
          initialStudent={editingStudent}
          houses={effectiveHouses}
          onClose={() => {
            setStudentModalOpen(false);
            setEditingStudent(null);
          }}
          onSave={(values) => {
            if (editingStudent) {
              updateStudent(editingStudent.id, (prev) => ({ ...prev, ...values }));
              onToast('info', 'Informations élève mises à jour.');
            } else {
              const newStu: StudentProfile = {
                id: createId('stu'),
                ...values,
                tags: [],
                keyFollowUpPoints: '',
                parentMeetings: [],
                notes: [],
                evaluations: [],
              };
              onChangeStudents([...students, newStu]);
              setSelectedStudentId(newStu.id);
              onToast('info', `Élève ${newStu.firstName} ${newStu.lastName} ajouté.`);
            }
            setStudentModalOpen(false);
            setEditingStudent(null);
          }}
        />
      )}

      {/* Modale Aperçu Import ONDE CSV */}
      {ondePreview && (
        <Modal
          isOpen={true}
          onClose={() => setOndePreview(null)}
          title="Aperçu de l’import ONDE"
          subtitle={`${ondePreview.fileName} · ${ondePreview.parsed.students.length} élève${ondePreview.parsed.students.length > 1 ? 's' : ''} détecté${ondePreview.parsed.students.length > 1 ? 's' : ''}`}
          icon={
            <div className="w-9 h-9 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
          }
          maxWidthClass="max-w-3xl"
          bodyClassName="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 min-h-0"
          footer={
            <div className="w-full flex items-center justify-end gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setOndePreview(null)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#D1C9BC] hover:bg-[#EFECE5] text-[#1A2230] text-xs sm:text-sm font-medium cursor-pointer"
              >
                Annuler
              </button>
              {ondePreview.parsed.students.length > 0 && (
                <>
                  {students.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleConfirmOndeImport('merge')}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      Ajouter aux élèves existants
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleConfirmOndeImport('replace')}
                    className={`min-h-[40px] px-4 py-2 rounded-xl text-white text-xs sm:text-sm font-semibold cursor-pointer ${
                      students.length > 0
                        ? 'bg-[#C23B3B] hover:bg-[#A62F2F]'
                        : 'bg-[#2451B2] hover:bg-[#1D4294]'
                    }`}
                  >
                    {students.length > 0 ? 'Remplacer toute la liste' : 'Importer ces élèves'}
                  </button>
                </>
              )}
            </div>
          }
        >
              {ondePreview.parsed.warnings.map((w) => (
                <div
                  key={w}
                  className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-amber-900"
                >
                  {w}
                </div>
              ))}

              {ondePreview.parsed.detectedHeaders.length > 0 && (
                <div className="text-xs text-slate-600">
                  <span className="font-bold">Colonnes détectées :</span>{' '}
                  {ondePreview.parsed.detectedHeaders.join(' · ')}
                </div>
              )}

              {ondePreview.parsed.students.length === 0 ? (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 text-sm font-bold text-rose-800 text-center">
                  Aucun élève n&apos;a pu être extrait de ce fichier. Vérifiez qu&apos;il contient des
                  colonnes Nom et Prénom.
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 font-extrabold text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Nom</th>
                        <th className="px-3 py-2">Prénom</th>
                        <th className="px-3 py-2">Niveau</th>
                        <th className="px-3 py-2">Naissance</th>
                        <th className="px-3 py-2">Dispositifs</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ondePreview.parsed.students.slice(0, 12).map((stu) => (
                        <tr key={stu.id}>
                          <td className="px-3 py-2 font-bold text-slate-900">{stu.lastName}</td>
                          <td className="px-3 py-2 font-semibold text-slate-800">
                            {stu.firstName}
                          </td>
                          <td className="px-3 py-2 text-slate-600">{stu.level ?? 'CE2'}</td>
                          <td className="px-3 py-2 text-slate-600">{stu.birthDate ?? '—'}</td>
                          <td className="px-3 py-2 text-slate-600">
                            {stu.tags.length > 0 ? stu.tags.join(', ') : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {ondePreview.parsed.students.length > 12 && (
                    <div className="px-3 py-2 bg-slate-50 text-[11px] font-bold text-slate-500 text-center">
                      … et {ondePreview.parsed.students.length - 12} autre
                      {ondePreview.parsed.students.length - 12 > 1 ? 's' : ''} élève
                      {ondePreview.parsed.students.length - 12 > 1 ? 's' : ''}
                    </div>
                  )}
                </div>
              )}
        </Modal>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone="danger"
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => pendingConfirm?.onConfirm()}
      />
    </div>
  );
}

interface StudentFormModalProps {
  initialStudent: StudentProfile | null;
  houses: ClassHouse[];
  onClose: () => void;
  onSave: (values: {
    firstName: string;
    lastName: string;
    level?: string;
    birthDate?: string;
    gender?: string;
    ine?: string;
    houseId?: string;
    legalGuardians?: LegalGuardian[];
    guardians?: string;
    contactInfo?: string;
  }) => void;
}

function StudentFormModal({
  initialStudent,
  houses,
  onClose,
  onSave,
}: StudentFormModalProps) {
  const [firstName, setFirstName] = useState(initialStudent?.firstName ?? '');
  const [lastName, setLastName] = useState(initialStudent?.lastName ?? '');
  const [level, setLevel] = useState(initialStudent?.level ?? 'CE2');
  const [birthDate, setBirthDate] = useState(initialStudent?.birthDate ?? '');
  const [gender, setGender] = useState(initialStudent?.gender ?? '');
  const [ine, setIne] = useState(initialStudent?.ine ?? '');
  const [houseId, setHouseId] = useState(initialStudent?.houseId ?? houses[0]?.id ?? '');
  const [legalGuardians, setLegalGuardians] = useState<LegalGuardian[]>(() => {
    if (initialStudent?.legalGuardians && initialStudent.legalGuardians.length > 0) {
      return initialStudent.legalGuardians.map((g) => ({ ...g }));
    }
    if (initialStudent?.guardians || initialStudent?.contactInfo) {
      return [
        {
          id: createId('grd'),
          firstName: '',
          lastName: initialStudent.guardians ?? '',
          relation: 'Responsable 1',
          phone: initialStudent.contactInfo ?? '',
          email: '',
          address: '',
        },
      ];
    }
    return [
      {
        id: createId('grd'),
        firstName: '',
        lastName: '',
        relation: 'Mère',
        phone: '',
        email: '',
        address: '',
      },
    ];
  });

  const updateGuardianField = (
    idx: number,
    field: keyof LegalGuardian,
    value: string
  ) => {
    setLegalGuardians((prev) =>
      prev.map((g, i) => (i === idx ? { ...g, [field]: value } : g))
    );
  };

  const handleAddGuardian = () => {
    setLegalGuardians((prev) => [
      ...prev,
      {
        id: createId('grd'),
        firstName: '',
        lastName: '',
        relation: prev.length === 1 ? 'Père' : 'Autre responsable',
        phone: '',
        email: '',
        address: prev[0]?.address ?? '',
      },
    ]);
  };

  const handleRemoveGuardian = (idx: number) => {
    setLegalGuardians((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() && !lastName.trim()) return;

    const cleanedGuardians: LegalGuardian[] = legalGuardians
      .filter(
        (g) =>
          g.firstName.trim() ||
          g.lastName.trim() ||
          g.phone?.trim() ||
          g.email?.trim() ||
          g.address?.trim()
      )
      .map((g) => ({
        ...g,
        firstName: g.firstName.trim(),
        lastName: g.lastName.trim().toUpperCase(),
        relation: g.relation?.trim() || undefined,
        phone: g.phone?.trim() || undefined,
        email: g.email?.trim() || undefined,
        address: g.address?.trim() || undefined,
      }));

    const { guardiansSummary, contactSummary } = summarizeLegalGuardians(cleanedGuardians);

    onSave({
      firstName: firstName.trim() || 'Élève',
      lastName: (lastName.trim() || 'SANS NOM').toUpperCase(),
      level: level.trim() || 'CE2',
      birthDate: birthDate.trim() || undefined,
      gender: gender.trim() || undefined,
      ine: ine.trim() || undefined,
      houseId: houseId || undefined,
      legalGuardians: cleanedGuardians,
      guardians: guardiansSummary,
      contactInfo: contactSummary,
    });
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={initialStudent ? 'Modifier la fiche élève' : 'Nouvel élève CE2'}
      maxWidthClass="max-w-2xl"
      bodyClassName="flex-1 overflow-y-auto min-h-0"
    >
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Prénom de l’élève
              </label>
              <input
                autoFocus
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ex. Lina"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Nom de l’élève
              </label>
              <input
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ex. BENALI"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Niveau
              </label>
              <input
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                placeholder="CE2"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Naissance
              </label>
              <input
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="JJ/MM/AAAA"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Sexe</label>
              <input
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                placeholder="F / M"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Maison
              </label>
              <select
                value={houseId}
                onChange={(e) => setHouseId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold focus:outline-none focus:border-indigo-500"
              >
                <option value="">Aucune maison</option>
                {houses.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">INE</label>
              <input
                value={ine}
                onChange={(e) => setIne(e.target.value)}
                placeholder="Optionnel"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Section Responsables légaux structurés */}
          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                Responsables légaux & Adresses
              </span>
              <button
                type="button"
                onClick={handleAddGuardian}
                className="px-2.5 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-xs font-extrabold cursor-pointer"
              >
                + Ajouter un responsable
              </button>
            </div>

            {legalGuardians.map((g, idx) => (
              <div
                key={g.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase text-slate-500">
                    Responsable {idx + 1}
                  </span>
                  {legalGuardians.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveGuardian(idx)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Supprimer ce responsable"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={g.firstName}
                    onChange={(e) => updateGuardianField(idx, 'firstName', e.target.value)}
                    placeholder="Prénom"
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    value={g.lastName}
                    onChange={(e) => updateGuardianField(idx, 'lastName', e.target.value)}
                    placeholder="NOM"
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    value={g.relation ?? ''}
                    onChange={(e) => updateGuardianField(idx, 'relation', e.target.value)}
                    placeholder="Lien (Mère, Père, Tuteur…)"
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={g.phone ?? ''}
                    onChange={(e) => updateGuardianField(idx, 'phone', e.target.value)}
                    placeholder="Téléphone (06…)"
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    value={g.email ?? ''}
                    onChange={(e) => updateGuardianField(idx, 'email', e.target.value)}
                    placeholder="Email (optionnel)"
                    className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <input
                  value={g.address ?? ''}
                  onChange={(e) => updateGuardianField(idx, 'address', e.target.value)}
                  placeholder="Adresse postale complète (n°, rue, code postal, ville)"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 flex justify-end gap-2">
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
              Enregistrer
            </button>
          </div>
        </form>
    </Modal>
  );
}
