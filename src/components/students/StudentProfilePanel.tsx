import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Camera,
  FileDown,
  GraduationCap,
  Home,
  Mail,
  MapPin,
  MessageSquarePlus,
  Pencil,
  Phone,
  Pin,
  PinOff,
  Plus,
  Shield,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { getAllCe2Competencies, SCHOOL_PERIODS } from '../../data/ce2Curriculum';
import { createId } from '../../data/defaultWorkspace';
import {
  ACQUISITION_LEVELS,
  computeStudentStrengthsAndWeaknesses,
  EVALUATION_SUBJECTS,
  formatGuardianFullName,
  getLevelBadgeStyle,
  getLsuSynthesis,
  NOTE_CATEGORY_OPTIONS,
  normalizeAcquisitionLevel,
  normalizeLegacySubjectId,
  percentToAcquisitionLevel,
  SUPPORT_TAG_OPTIONS,
} from '../../data/studentsData';
import * as storageClient from '../../services/storageClient';
import type {
  AcquisitionLevel,
  ClassHouse,
  EvaluationSettings,
  GradingDisplayMode,
  ParentMeetingEntry,
  SchoolPeriodId,
  StudentEvaluation,
  StudentNote,
  StudentNoteCategory,
  StudentProfile,
  SupportTag,
} from '../../types/workspace';
import { CompetencyRadar } from './CompetencyRadar';

interface StudentProfilePanelProps {
  student: StudentProfile;
  houses: ClassHouse[];
  evaluationSettings: EvaluationSettings;
  activePeriod: SchoolPeriodId | 'all';
  onChangeActivePeriod: (period: SchoolPeriodId | 'all') => void;
  onChangeEvaluationSettings: (next: EvaluationSettings) => void;
  onUpdateStudent: (updater: (prev: StudentProfile) => StudentProfile) => void;
  onEditIdentity: () => void;
  onDeleteStudent: () => void;
  onOpenExportModal: () => void;
  onToast: (kind: 'info' | 'error', text: string) => void;
}

export function StudentProfilePanel({
  student,
  houses,
  evaluationSettings,
  activePeriod,
  onChangeActivePeriod,
  onChangeEvaluationSettings,
  onUpdateStudent,
  onEditIdentity,
  onDeleteStudent,
  onOpenExportModal,
  onToast,
}: StudentProfilePanelProps) {
  // Évaluation individuelle
  const [newEvalSubjectId, setNewEvalSubjectId] = useState<string>(EVALUATION_SUBJECTS[0].id);
  const [newEvalCompetencyId, setNewEvalCompetencyId] = useState<string>('');
  const [newEvalPeriod, setNewEvalPeriod] = useState<SchoolPeriodId>(
    evaluationSettings.activePeriod
  );
  const [newEvalTitle, setNewEvalTitle] = useState('');
  const [newEvalNotion, setNewEvalNotion] = useState('');
  const [newEvalGradingMode, setNewEvalGradingMode] = useState<GradingDisplayMode>(
    evaluationSettings.displayMode ?? 'levels'
  );
  const [newEvalLevel, setNewEvalLevel] = useState<AcquisitionLevel>('A');
  const [newEvalPercent, setNewEvalPercent] = useState<string>('');
  const [newEvalMajor, setNewEvalMajor] = useState(false);

  const displayMode = evaluationSettings.displayMode ?? 'levels';

  // Notes d'observation
  const [newNoteCategory, setNewNoteCategory] = useState<StudentNoteCategory>('difficulte');
  const [newNoteText, setNewNoteText] = useState('');

  // Réunions parents
  const [meetingFormOpen, setMeetingFormOpen] = useState(false);
  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [meetingAttendees, setMeetingAttendees] = useState('Responsables légaux & Enseignante');
  const [meetingSummary, setMeetingSummary] = useState('');
  const [meetingDecisions, setMeetingDecisions] = useState('');
  const [meetingFollowUp, setMeetingFollowUp] = useState('');
  const [meetingPinned, setMeetingPinned] = useState(true);

  const stats = useMemo(
    () =>
      computeStudentStrengthsAndWeaknesses(student, {
        period: activePeriod,
        settings: evaluationSettings,
      }),
    [student, activePeriod, evaluationSettings]
  );

  const studentHouse = houses.find((h) => h.id === student.houseId);
  const subjectCompetencies = useMemo(
    () => getAllCe2Competencies(newEvalSubjectId),
    [newEvalSubjectId]
  );

  const allCompetenciesById = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of getAllCe2Competencies()) {
      map.set(c.id, c.label);
    }
    return map;
  }, []);

  const overallLevel =
    stats.averagePercent !== null
      ? percentToAcquisitionLevel(stats.averagePercent, evaluationSettings)
      : null;
  const overallLsu =
    overallLevel !== null
      ? getLsuSynthesis(overallLevel, stats.averagePercent, evaluationSettings)
      : null;

  const sortedMeetings = useMemo(
    () =>
      [...(student.parentMeetings ?? [])].sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
    [student.parentMeetings]
  );

  const pinnedMeetings = useMemo(
    () =>
      sortedMeetings.filter(
        (m) =>
          m.pinned &&
          (m.decisions.trim() || m.summary.trim() || (m.followUp ?? '').trim())
      ),
    [sortedMeetings]
  );

  const handlePickPhoto = async () => {
    try {
      const files = await storageClient.pickFiles();
      const imageAsset = files.find((f) => f.kind === 'image');
      if (!imageAsset) {
        if (files.length > 0) {
          onToast('error', 'Veuillez sélectionner une image (PNG, JPG ou WebP) pour la photo.');
        }
        return;
      }
      onUpdateStudent((prev) => ({
        ...prev,
        photoFileName: imageAsset.storedFileName,
      }));
      onToast('info', `Photo enregistrée pour ${student.firstName}.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleRemovePhoto = () => {
    onUpdateStudent((prev) => ({
      ...prev,
      photoFileName: undefined,
    }));
  };

  const handleToggleTag = (tag: SupportTag) => {
    onUpdateStudent((prev) => {
      const exists = prev.tags.includes(tag);
      return {
        ...prev,
        tags: exists ? prev.tags.filter((t) => t !== tag) : [...prev.tags, tag],
      };
    });
  };

  const handlePercentInputChange = (raw: string) => {
    setNewEvalPercent(raw);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const num = Number(trimmed);
    if (!Number.isNaN(num)) {
      const clamped = Math.max(0, Math.min(100, num));
      setNewEvalLevel(percentToAcquisitionLevel(clamped, evaluationSettings));
    }
  };

  const handleAddSingleEvaluation = (e: FormEvent) => {
    e.preventDefault();
    const subject = EVALUATION_SUBJECTS.find((s) => s.id === newEvalSubjectId);
    const parsedPct =
      newEvalGradingMode === 'percent' &&
      newEvalLevel !== 'NE' &&
      newEvalPercent.trim() !== ''
        ? Math.max(0, Math.min(100, Math.round(Number(newEvalPercent))))
        : undefined;

    const computedLevel =
      newEvalGradingMode === 'percent'
        ? newEvalLevel === 'NE'
          ? 'NE'
          : typeof parsedPct === 'number' && !Number.isNaN(parsedPct)
            ? percentToAcquisitionLevel(parsedPct, evaluationSettings)
            : newEvalLevel
        : newEvalLevel;

    const ev: StudentEvaluation = {
      id: createId('ev'),
      subjectId: newEvalSubjectId,
      competencyId: newEvalCompetencyId || undefined,
      notion: newEvalNotion.trim() || undefined,
      period: newEvalPeriod,
      title: newEvalTitle.trim() || `Éval. ${subject?.shortLabel ?? ''}`.trim(),
      date: new Date().toISOString().slice(0, 10),
      level: computedLevel,
      percentage: Number.isNaN(parsedPct as number) ? undefined : parsedPct,
      gradingMode: newEvalGradingMode,
      isMajorAssessment: newEvalMajor,
    };

    onUpdateStudent((prev) => ({
      ...prev,
      evaluations: [ev, ...prev.evaluations],
    }));
    setNewEvalTitle('');
    setNewEvalNotion('');
    setNewEvalPercent('');
    setNewEvalMajor(false);
  };

  const handleDeleteEvaluation = (evalId: string) => {
    onUpdateStudent((prev) => ({
      ...prev,
      evaluations: prev.evaluations.filter((ev) => ev.id !== evalId),
    }));
  };

  const handleAddNote = (e: FormEvent) => {
    e.preventDefault();
    const text = newNoteText.trim();
    if (!text) return;
    const note: StudentNote = {
      id: createId('note'),
      date: new Date().toISOString().slice(0, 10),
      category: newNoteCategory,
      text,
    };
    onUpdateStudent((prev) => ({
      ...prev,
      notes: [note, ...prev.notes],
    }));
    setNewNoteText('');
  };

  const handleDeleteNote = (noteId: string) => {
    onUpdateStudent((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== noteId),
    }));
  };

  const handleAddParentMeeting = (e: FormEvent) => {
    e.preventDefault();

    const trimmedSummary = meetingSummary.trim();
    const trimmedDecisions = meetingDecisions.trim();
    const trimmedFollowUp = meetingFollowUp.trim();

    const entry: ParentMeetingEntry = {
      id: createId('mtg'),
      date: meetingDate || new Date().toISOString().slice(0, 10),
      attendees: meetingAttendees.trim() || 'Parents & Enseignante',
      summary:
        trimmedSummary ||
        (!trimmedDecisions && !trimmedFollowUp
          ? 'Rendez-vous famille enregistré'
          : ''),
      decisions: trimmedDecisions,
      followUp: trimmedFollowUp || undefined,
      pinned: meetingPinned,
    };

    onUpdateStudent((prev) => ({
      ...prev,
      parentMeetings: [entry, ...(prev.parentMeetings ?? [])],
    }));

    setMeetingSummary('');
    setMeetingDecisions('');
    setMeetingFollowUp('');
    setMeetingFormOpen(false);
    onToast('info', 'Compte-rendu de réunion parents enregistré.');
  };

  const handleToggleMeetingPin = (meetingId: string) => {
    onUpdateStudent((prev) => ({
      ...prev,
      parentMeetings: (prev.parentMeetings ?? []).map((m) =>
        m.id === meetingId ? { ...m, pinned: !m.pinned } : m
      ),
    }));
  };

  const handleDeleteMeeting = (meetingId: string) => {
    onUpdateStudent((prev) => ({
      ...prev,
      parentMeetings: (prev.parentMeetings ?? []).filter((m) => m.id !== meetingId),
    }));
  };

  const initials = `${student.firstName.trim()[0] ?? ''}${
    student.lastName.trim()[0] ?? ''
  }`.toUpperCase();

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-6">
      {/* 1. En-tête Identité + Photo ("tête") + Maison + Dispositifs */}
      <section className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-4">
            {/* Avatar / Photo de l'élève */}
            <div className="relative shrink-0 group">
              {student.photoFileName ? (
                <img
                  src={storageClient.getAssetUrl(student.photoFileName)}
                  alt={`${student.firstName} ${student.lastName}`}
                  className="w-20 h-20 rounded-2xl object-cover border-2 border-slate-200 shadow-xs"
                />
              ) : (
                <div
                  style={{
                    backgroundColor: studentHouse?.colorHex ?? '#4f46e5',
                  }}
                  className="w-20 h-20 rounded-2xl flex items-center justify-center text-white text-2xl font-black shadow-xs"
                >
                  {initials || 'CE2'}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handlePickPhoto()}
                title="Ajouter ou changer la photo de l'élève"
                className="no-print absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white border border-slate-300 shadow-sm flex items-center justify-center text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>

              {student.photoFileName && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  title="Retirer la photo"
                  className="no-print absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white shadow-sm hidden group-hover:flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-2xl font-black text-slate-900">
                  {student.firstName} {student.lastName}
                </h2>
                <span className="px-2.5 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 text-xs font-extrabold">
                  {student.level || 'CE2'}
                </span>
                {student.gender && (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold">
                    {student.gender}
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-500">
                {student.birthDate && <span>Né(e) le : {student.birthDate}</span>}
                {student.ine && <span>INE : {student.ine}</span>}
                {(!student.legalGuardians || student.legalGuardians.length === 0) && (
                  <>
                    {student.guardians && <span>Responsables : {student.guardians}</span>}
                    {student.contactInfo && <span>Contact : {student.contactInfo}</span>}
                  </>
                )}
              </div>

              {/* Sélecteur rapide de Maison */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase text-slate-500">
                  <Home className="w-3.5 h-3.5" />
                  Maison :
                </span>
                <select
                  value={student.houseId ?? ''}
                  onChange={(e) =>
                    onUpdateStudent((prev) => ({
                      ...prev,
                      houseId: e.target.value || undefined,
                    }))
                  }
                  style={
                    studentHouse
                      ? {
                          borderColor: studentHouse.colorHex,
                          color: studentHouse.colorHex,
                        }
                      : undefined
                  }
                  className="px-2.5 py-1 rounded-xl border-2 bg-white text-xs font-extrabold outline-none cursor-pointer"
                >
                  <option value="">Aucune maison</option>
                  {houses.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="no-print flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onOpenExportModal}
              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Exporter PDF</span>
            </button>
            <button
              type="button"
              onClick={onEditIdentity}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Modifier</span>
            </button>
            <button
              type="button"
              onClick={onDeleteStudent}
              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Supprimer</span>
            </button>
          </div>
        </div>

        {/* Responsables légaux & Adresses */}
        {student.legalGuardians && student.legalGuardians.length > 0 && (
          <div className="pt-2 border-t border-slate-100">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
              Responsables légaux & Coordonnées
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {student.legalGuardians.map((g, idx) => (
                <div
                  key={g.id || idx}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-900">
                      {formatGuardianFullName(g)}
                    </span>
                    {g.relation && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                        {g.relation}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-slate-700 font-semibold">
                    {g.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-indigo-600" />
                        {g.phone}
                      </span>
                    )}
                    {g.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3 h-3 text-indigo-600" />
                        {g.email}
                      </span>
                    )}
                  </div>
                  {g.address && (
                    <div className="flex items-start gap-1 text-slate-600 font-medium">
                      <MapPin className="w-3 h-3 text-rose-500 shrink-0 mt-0.5" />
                      <span>{g.address}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dispositifs d'accompagnement */}
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 mb-2">
            Dispositifs officiels & besoins particuliers (cliquer pour activer)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUPPORT_TAG_OPTIONS.map((tag) => {
              const active = student.tags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  title={tag.description}
                  onClick={() => handleToggleTag(tag.id)}
                  className={`px-2.5 py-1 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                    active
                      ? `${tag.badgeClass} ring-2 ring-indigo-500/30`
                      : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. ENCART ÉPINGLÉ : Infos les plus suivies / Points clés */}
      <section className="rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/90 via-white to-indigo-50/40 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-400 text-amber-950">
              <Pin className="w-4 h-4" />
            </span>
            <h3 className="text-sm font-black uppercase tracking-wider text-amber-950">
              Infos les plus suivies / Points clés
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-amber-800">
            Toujours visible en tête de fiche avant un entretien ou une séance
          </span>
        </div>

        <textarea
          value={student.keyFollowUpPoints ?? student.difficultiesSummary ?? ''}
          onChange={(e) =>
            onUpdateStudent((prev) => ({
              ...prev,
              keyFollowUpPoints: e.target.value,
              difficultiesSummary: e.target.value,
            }))
          }
          rows={2}
          placeholder="Points de vigilance prioritaires, aménagements efficaces, décisions suivies avec la famille..."
          className="w-full rounded-2xl border border-amber-200 bg-white p-3 text-sm font-semibold text-slate-800 focus:outline-none focus:border-amber-500 resize-none"
        />

        {pinnedMeetings.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Décisions épinglées des réunions parents
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {pinnedMeetings.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-amber-200 bg-white/90 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-bold text-amber-900">
                    <span>{m.date}</span>
                    <span className="text-[11px] text-slate-500 truncate">{m.attendees}</span>
                  </div>
                  <p className="mt-0.5 font-semibold text-slate-800">
                    {m.decisions || m.summary || m.followUp}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Diagramme araignée modifiable + Points forts / Besoins + Pont LSU */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Diagrammes araignée interactifs
            </h3>
            {overallLevel && (
              <span className="px-2.5 py-0.5 rounded-lg bg-indigo-50 text-indigo-800 text-xs font-extrabold tabular-nums">
                {displayMode === 'percent' && stats.averagePercent !== null
                  ? `Moy. ${stats.averagePercent} %`
                  : `Niveau global : ${overallLevel}`}
              </span>
            )}
          </div>

          <CompetencyRadar
            student={student}
            settings={evaluationSettings}
            onChangeSettings={onChangeEvaluationSettings}
            activePeriod={activePeriod}
            onChangeActivePeriod={onChangeActivePeriod}
          />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Pont LSU automatique */}
          {overallLevel && overallLsu && (
            <div className="rounded-3xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-950 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                  <span>Pont LSU automatique</span>
                </h3>
                <span
                  style={{
                    backgroundColor: getLevelBadgeStyle(overallLevel, evaluationSettings).hex,
                    color: getLevelBadgeStyle(overallLevel, evaluationSettings).textColor,
                  }}
                  className="px-2 py-0.5 rounded-lg text-xs font-black"
                >
                  {displayMode === 'percent' && stats.averagePercent !== null
                    ? `${stats.averagePercent} %`
                    : overallLevel}
                </span>
              </div>
              <div className="text-xs space-y-1 text-slate-700">
                <div>
                  <span className="font-bold text-slate-500">Bilan périodique : </span>
                  <span className="font-extrabold text-slate-900">
                    {overallLsu.periodicLabel}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Fin de Cycle 2 : </span>
                  <span className="font-extrabold text-indigo-900">
                    {overallLsu.cycle2Label}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Points forts (A) */}
          <div className="rounded-3xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>Points forts — Acquis ({stats.strengths.length})</span>
            </h3>
            {stats.strengths.length === 0 ? (
              <p className="text-xs text-emerald-800/80">
                Aucun domaine acquis (« A ») enregistré sur cette période.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {stats.strengths.map((item) => {
                  const st = getLevelBadgeStyle(item.level, evaluationSettings);
                  return (
                    <span
                      key={item.subject.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-emerald-200 text-xs font-bold text-emerald-950"
                    >
                      <span
                        style={{ backgroundColor: st.hex, color: st.textColor }}
                        className="px-1.5 py-0.2 rounded-md text-[10px] font-black"
                      >
                        {displayMode === 'percent' ? `${item.avgPercent}%` : item.level}
                      </span>
                      <span>{item.subject.shortLabel}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Points à consolider (PA / NA) */}
          <div className="rounded-3xl bg-rose-50/70 border border-rose-200 p-4 space-y-2 flex-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-rose-600" />
              <span>À renforcer — PA / NA ({stats.weaknesses.length})</span>
            </h3>
            {stats.weaknesses.length === 0 ? (
              <p className="text-xs text-rose-800/80">
                Aucune fragilité identifiée sur les compétences évaluées.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {stats.weaknesses.map((item) => {
                  const st = getLevelBadgeStyle(item.level, evaluationSettings);
                  return (
                    <span
                      key={item.subject.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-950"
                    >
                      <span
                        style={{ backgroundColor: st.hex, color: st.textColor }}
                        className="px-1.5 py-0.2 rounded-md text-[10px] font-black"
                      >
                        {displayMode === 'percent' ? `${item.avgPercent}%` : item.level}
                      </span>
                      <span>{item.subject.shortLabel}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. Historique chronologique des réunions parents */}
      <section className="rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-600" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
              Suivi & historique des réunions parents ({sortedMeetings.length})
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setMeetingFormOpen((prev) => !prev)}
            className="no-print px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nouvelle réunion</span>
          </button>
        </div>

        {meetingFormOpen && (
          <form
            onSubmit={handleAddParentMeeting}
            className="no-print rounded-2xl border border-sky-200 bg-sky-50/60 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Date du rendez-vous
                </label>
                <input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Participants
                </label>
                <input
                  value={meetingAttendees}
                  onChange={(e) => setMeetingAttendees(e.target.value)}
                  placeholder="Ex. Mère, Père, RASED, Enseignante"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                Résumé de l’échange
              </label>
              <textarea
                value={meetingSummary}
                onChange={(e) => setMeetingSummary(e.target.value)}
                rows={2}
                placeholder="Constats partagés avec la famille, ressenti de l'élève..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-medium resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Décisions & engagements
                </label>
                <input
                  value={meetingDecisions}
                  onChange={(e) => setMeetingDecisions(e.target.value)}
                  placeholder="Ex. Lecture 10 min/soir, APC mardi..."
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                  Point à vérifier au prochain RDV
                </label>
                <input
                  value={meetingFollowUp}
                  onChange={(e) => setMeetingFollowUp(e.target.value)}
                  placeholder="Ex. Bilan fluence fin P3"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={meetingPinned}
                  onChange={(e) => setMeetingPinned(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600"
                />
                <span>Épingler la décision dans « Points clés »</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMeetingFormOpen(false)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Enregistrer le RDV
                </button>
              </div>
            </div>
          </form>
        )}

        <div className="space-y-2.5">
          {sortedMeetings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs font-semibold text-slate-500 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-slate-400" />
              <span>
                Aucune réunion parents enregistrée pour le moment. Cliquez sur « + Nouvelle
                réunion » après un échange famille.
              </span>
            </div>
          ) : (
            sortedMeetings.map((mtg) => (
              <div
                key={mtg.id}
                className={`rounded-2xl border p-3.5 space-y-1.5 ${
                  mtg.pinned
                    ? 'border-amber-200 bg-amber-50/40'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-lg bg-sky-100 text-sky-900 text-xs font-extrabold">
                      {mtg.date}
                    </span>
                    <span className="text-xs font-bold text-slate-700">{mtg.attendees}</span>
                  </div>

                  <div className="no-print flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleMeetingPin(mtg.id)}
                      title={
                        mtg.pinned
                          ? 'Retirer des points clés'
                          : 'Épingler dans les points clés'
                      }
                      className={`p-1.5 rounded-lg text-xs cursor-pointer ${
                        mtg.pinned
                          ? 'bg-amber-200 text-amber-950'
                          : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700'
                      }`}
                    >
                      {mtg.pinned ? (
                        <Pin className="w-3.5 h-3.5" />
                      ) : (
                        <PinOff className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeeting(mtg.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {mtg.summary && (
                  <p className="text-xs text-slate-700 leading-relaxed">{mtg.summary}</p>
                )}
                {mtg.decisions && (
                  <p className="text-xs font-bold text-slate-900">
                    Décisions : {mtg.decisions}
                  </p>
                )}
                {mtg.followUp && (
                  <p className="text-[11px] font-semibold text-indigo-700">
                    À suivre : {mtg.followUp}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* 5. Évaluations A/PA/NA/NE + % & Journal d'observations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Évaluations */}
        <div className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Évaluations de l’élève ({student.evaluations.length})
            </h3>
            <div className="no-print inline-flex rounded-lg bg-slate-100 p-0.5 border border-slate-200 text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => {
                  setNewEvalGradingMode('levels');
                  setNewEvalPercent('');
                }}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  newEvalGradingMode === 'levels'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600'
                }`}
              >
                A / PA / NA / NE
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewEvalGradingMode('percent');
                  if (newEvalLevel === 'NE') setNewEvalLevel('A');
                }}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  newEvalGradingMode === 'percent'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600'
                }`}
              >
                % à la place
              </button>
            </div>
          </div>

          <form
            onSubmit={handleAddSingleEvaluation}
            className="no-print space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <select
                value={newEvalSubjectId}
                onChange={(e) => {
                  setNewEvalSubjectId(e.target.value);
                  setNewEvalCompetencyId('');
                }}
                className="sm:col-span-9 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold focus:outline-none focus:border-indigo-500"
              >
                {EVALUATION_SUBJECTS.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.group} · {sub.label}
                  </option>
                ))}
              </select>

              <select
                value={newEvalPeriod}
                onChange={(e) => setNewEvalPeriod(e.target.value as SchoolPeriodId)}
                className="sm:col-span-3 px-2 py-2 rounded-xl border border-slate-300 bg-white text-xs font-extrabold focus:outline-none focus:border-indigo-500"
              >
                {SCHOOL_PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            {subjectCompetencies.length > 0 && (
              <select
                value={newEvalCompetencyId}
                onChange={(e) => setNewEvalCompetencyId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 focus:outline-none focus:border-indigo-500"
              >
                <option value="">Compétence CE2 officielle (optionnel)…</option>
                {subjectCompetencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={newEvalTitle}
                onChange={(e) => setNewEvalTitle(e.target.value)}
                placeholder="Libellé (ex. Dictée n°4, Éval. tables…)"
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
              />
              <input
                value={newEvalNotion}
                onChange={(e) => setNewEvalNotion(e.target.value)}
                placeholder="Notion vue (optionnel)…"
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {newEvalGradingMode === 'levels' ? (
                <div className="flex items-center gap-1">
                  {ACQUISITION_LEVELS.map((lvl) => {
                    const st = getLevelBadgeStyle(lvl, evaluationSettings);
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => {
                          setNewEvalLevel(lvl);
                          setNewEvalPercent('');
                        }}
                        style={{
                          backgroundColor: newEvalLevel === lvl ? st.hex : '#e2e8f0',
                          color: newEvalLevel === lvl ? st.textColor : '#334155',
                        }}
                        className={`px-2.5 h-8 rounded-lg text-xs font-black cursor-pointer transition-all ${
                          newEvalLevel === lvl ? 'ring-2 ring-slate-900 scale-105' : 'opacity-75'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newEvalPercent}
                    onChange={(e) => {
                      if (newEvalLevel === 'NE') setNewEvalLevel('A');
                      handlePercentInputChange(e.target.value);
                    }}
                    placeholder="0–100"
                    disabled={newEvalLevel === 'NE'}
                    className="w-20 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-extrabold text-center focus:outline-none focus:border-indigo-500 disabled:bg-slate-100"
                  />
                  <span className="text-xs font-bold text-slate-500">%</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (newEvalLevel === 'NE') {
                        setNewEvalLevel('A');
                      } else {
                        setNewEvalLevel('NE');
                        setNewEvalPercent('');
                      }
                    }}
                    style={
                      newEvalLevel === 'NE'
                        ? {
                            backgroundColor: getLevelBadgeStyle('NE', evaluationSettings).hex,
                            color: getLevelBadgeStyle('NE', evaluationSettings).textColor,
                          }
                        : undefined
                    }
                    className={`px-2.5 h-8 rounded-lg text-xs font-black cursor-pointer ${
                      newEvalLevel === 'NE' ? '' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    NE
                  </button>
                </div>
              )}

              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                + Ajouter
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newEvalMajor}
                onChange={(e) => setNewEvalMajor(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              <span>Évaluation bilan / ceinture (repère prioritaire)</span>
            </label>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {student.evaluations.length === 0 ? (
              <p className="text-xs text-slate-500">Aucune évaluation enregistrée.</p>
            ) : (
              student.evaluations.map((ev) => {
                const normSubId = normalizeLegacySubjectId(ev.subjectId);
                const normLvl = normalizeAcquisitionLevel(ev.level as unknown as string);
                const sub = EVALUATION_SUBJECTS.find((s) => s.id === normSubId);
                const st = getLevelBadgeStyle(normLvl, evaluationSettings);
                const compLabel = ev.competencyId
                  ? allCompetenciesById.get(ev.competencyId)
                  : undefined;
                const showPercent =
                  (ev.gradingMode === 'percent' ||
                    (ev.gradingMode === undefined && typeof ev.percentage === 'number')) &&
                  normLvl !== 'NE' &&
                  typeof ev.percentage === 'number';

                return (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-2 px-3 py-2.5 rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        style={{ backgroundColor: st.hex, color: st.textColor }}
                        className="px-2 h-7 rounded-lg inline-flex items-center justify-center text-xs font-black shrink-0"
                      >
                        {showPercent ? `${ev.percentage}%` : normLvl}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-extrabold text-slate-900">
                            {sub?.shortLabel ?? normSubId} · {ev.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 text-[10px] font-extrabold">
                            {ev.period ?? 'P2'}
                          </span>
                          {ev.isMajorAssessment && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-white text-[10px] font-bold">
                              Bilan
                            </span>
                          )}
                        </div>
                        {compLabel && (
                          <p className="text-[11px] text-slate-600 mt-0.5">{compLabel}</p>
                        )}
                        <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
                          {ev.date}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteEvaluation(ev.id)}
                      className="no-print p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Journal d'observations rapides */}
        <div className="lg:col-span-5 rounded-3xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-500" />
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Notes d’observation ({student.notes.length})
            </h3>
          </div>

          <form onSubmit={handleAddNote} className="no-print space-y-2">
            <select
              value={newNoteCategory}
              onChange={(e) =>
                setNewNoteCategory(e.target.value as StudentNoteCategory)
              }
              className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold focus:outline-none focus:border-indigo-500"
            >
              {NOTE_CATEGORY_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                value={newNoteText}
                onChange={(e) => setNewNoteText(e.target.value)}
                placeholder="Ex. Confond b/d, très actif en manipulation…"
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>Noter</span>
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {student.notes.length === 0 ? (
              <p className="text-xs text-slate-500">Aucune note d’observation.</p>
            ) : (
              student.notes.map((note) => {
                const cat =
                  NOTE_CATEGORY_OPTIONS.find((c) => c.id === note.category) ??
                  NOTE_CATEGORY_OPTIONS[0];
                return (
                  <div
                    key={note.id}
                    className="flex items-start justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${cat.badgeClass}`}
                        >
                          {cat.label}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {note.date}
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-semibold text-slate-800">{note.text}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(note.id)}
                      className="no-print p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Mention discrète RGPD */}
      <footer className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-2.5 flex items-center gap-2.5 text-[11px] text-slate-500">
        <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>
          Données nominatives stockées exclusivement en local sur cet ordinateur (aucun envoi
          cloud, conforme RGPD / information aux représentants légaux pour le suivi scolaire CE2).
        </span>
      </footer>
    </div>
  );
}
