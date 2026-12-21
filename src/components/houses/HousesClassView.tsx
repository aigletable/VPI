import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Crown,
  FileDown,
  Shield,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  DEFAULT_HOUSES,
  getVpiStudentDisplayName,
} from '../../data/studentsData';
import type {
  ClassEvaluation,
  ClassHouse,
  ClassroomSeatingPlan,
  EvaluationSettings,
  NeedsGroupSet,
  StudentProfile,
} from '../../types/workspace';
import { HouseEmblem, StudentAvatar } from './HouseEmblem';
import { HousesDashboardTab } from './HousesDashboardTab';
import { NeedsGroupsTab } from './NeedsGroupsTab';

interface HousesClassViewProps {
  students: StudentProfile[];
  houses: ClassHouse[];
  evaluations: ClassEvaluation[];
  evaluationSettings: EvaluationSettings;
  seatingPlan?: ClassroomSeatingPlan;
  needsGroupSets: NeedsGroupSet[];
  onChangeStudents: (next: StudentProfile[]) => void;
  onChangeEvaluations: (nextEvaluations: ClassEvaluation[], nextStudents: StudentProfile[]) => void;
  onChangeHouses: (next: ClassHouse[]) => void;
  onChangeSeatingPlan: (next: ClassroomSeatingPlan) => void;
  onChangeNeedsGroupSets: (next: NeedsGroupSet[]) => void;
  onOpenStudentsPage: () => void;
  onOpenClassroomPage: () => void;
  onExportPdf: (suggestedName: string) => Promise<void> | void;
  onToast: (kind: 'info' | 'error', text: string) => void;
}

type HousesSubTab = 'houses' | 'groups';

export function HousesClassView({
  students,
  houses,
  evaluations,
  evaluationSettings,
  needsGroupSets,
  onChangeStudents,
  onChangeHouses,
  onChangeNeedsGroupSets,
  onOpenStudentsPage,
  onOpenClassroomPage,
  onExportPdf,
  onToast,
}: HousesClassViewProps) {
  const [subTab, setSubTab] = useState<HousesSubTab>('houses');
  const [activeGroupSetId, setActiveGroupSetId] = useState<string>(
    () => needsGroupSets[0]?.id ?? ''
  );
  const [groupsVpiMode, setGroupsVpiMode] = useState(false);
  const [exporting, setExporting] = useState(false);

  const effectiveHouses = houses.length > 0 ? houses : DEFAULT_HOUSES;

  const activeGroupSet = useMemo(
    () =>
      needsGroupSets.find((s) => s.id === activeGroupSetId) ??
      needsGroupSets[0] ??
      null,
    [needsGroupSets, activeGroupSetId]
  );

  const handleAssignStudentHouse = (
    studentId: string,
    houseId: string | undefined
  ) => {
    onChangeStudents(
      students.map((s) => (s.id === studentId ? { ...s, houseId } : s))
    );
  };

  const handleDistributeUnassigned = () => {
    if (effectiveHouses.length === 0) return;
    const validIds = new Set(effectiveHouses.map((h) => h.id));
    const counts = new Map<string, number>();
    for (const h of effectiveHouses) counts.set(h.id, 0);
    for (const s of students) {
      if (s.houseId && validIds.has(s.houseId)) {
        counts.set(s.houseId, (counts.get(s.houseId) ?? 0) + 1);
      }
    }

    let changed = false;
    const updated = students.map((s) => {
      if (s.houseId && validIds.has(s.houseId)) return s;
      changed = true;
      // Pick house with fewest members
      let minHouse = effectiveHouses[0];
      let minCount = counts.get(minHouse.id) ?? 0;
      for (const h of effectiveHouses) {
        const c = counts.get(h.id) ?? 0;
        if (c < minCount) {
          minHouse = h;
          minCount = c;
        }
      }
      counts.set(minHouse.id, minCount + 1);
      return { ...s, houseId: minHouse.id };
    });

    if (changed) {
      onChangeStudents(updated);
      onToast('info', 'Tous les élèves ont été répartis dans les Maisons.');
    }
  };

  const handlePrintTabPdf = async () => {
    if (exporting) return;
    setExporting(true);
    document.body.classList.add('printing-student-sheet');
    try {
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );
      const nameMap: Record<HousesSubTab, string> = {
        houses: 'Trombinoscope_Maisons_CE2',
        groups: activeGroupSet
          ? `Groupes_${activeGroupSet.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}`
          : 'Groupes_De_Besoin_CE2',
      };
      await onExportPdf(nameMap[subTab]);
    } finally {
      document.body.classList.remove('printing-student-sheet');
      setExporting(false);
    }
  };

  const studentsById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  // Feuille d'impression A4 propre selon l'onglet actif
  const printSheet = (
    <div id="student-pdf-print-sheet" className="p-6 text-slate-900 space-y-5 text-sm">
      <header className="border-b-2 border-slate-800 pb-3 flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-wider text-indigo-700">
            Poste de pilotage CE2 — Organisation de la classe
          </div>
          <h1 className="text-2xl font-black text-slate-950">
            {subTab === 'houses'
              ? 'Trombinoscope & Coupe des Maisons'
              : activeGroupSet?.title || 'Groupes de besoin'}
          </h1>
        </div>
        <div className="text-right text-xs font-semibold text-slate-500">
          <div>{students.length} élève{students.length > 1 ? 's' : ''}</div>
          <div>Édité le {new Date().toLocaleDateString('fr-FR')}</div>
        </div>
      </header>

      {subTab === 'houses' && (
        <div className="grid grid-cols-2 gap-4">
          {effectiveHouses.map((house) => {
            const members = students
              .filter((s) => s.houseId === house.id)
              .sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr'));
            return (
              <section
                key={house.id}
                style={{ borderColor: house.colorHex }}
                className="break-inside-avoid rounded-2xl border-2 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <HouseEmblem
                      emblem={house.emblem}
                      colorHex={house.colorHex}
                      imageFileName={house.imageFileName}
                      alt={house.name}
                      size="md"
                    />
                    <div>
                      <div className="text-base font-black text-slate-900">{house.name}</div>
                      {house.motto && (
                        <div className="text-[11px] italic text-slate-500">{house.motto}</div>
                      )}
                    </div>
                  </div>
                  <div
                    style={{ color: house.colorHex }}
                    className="text-xl font-black tabular-nums"
                  >
                    {house.points} pts
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                  {members.length === 0 ? (
                    <span className="text-xs text-slate-400">Aucun élève</span>
                  ) : (
                    members.map((stu) => (
                      <div
                        key={stu.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                      >
                        <StudentAvatar
                          student={stu}
                          allStudents={students}
                          house={house}
                          size="sm"
                        />
                        <span className="text-xs font-extrabold text-slate-900">
                          {getVpiStudentDisplayName(stu, students)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {subTab === 'groups' && activeGroupSet && (
        <div className="space-y-3">
          <div className="text-xs font-bold text-slate-500">
            Base : {activeGroupSet.sourceLabel}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {activeGroupSet.groups.map((grp) => {
              const members = grp.studentIds
                .map((id) => studentsById.get(id))
                .filter((s): s is StudentProfile => Boolean(s));
              return (
                <section
                  key={grp.id}
                  style={{ borderTopColor: grp.colorHex }}
                  className="break-inside-avoid rounded-2xl border border-slate-300 border-t-4 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div style={{ color: grp.colorHex }} className="text-sm font-black">
                      {grp.name}
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      {members.length} élève{members.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  {grp.note && (
                    <div className="text-xs font-semibold text-slate-600">{grp.note}</div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {members.map((stu) => (
                      <div
                        key={stu.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1"
                      >
                        <StudentAvatar
                          student={stu}
                          allStudents={students}
                          house={effectiveHouses.find((h) => h.id === stu.houseId)}
                          size="xs"
                        />
                        <span className="text-xs font-extrabold">
                          {getVpiStudentDisplayName(stu, students)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F6F4EF] overflow-hidden">
      {/* Barre de navigation interne */}
      <div className="no-print shrink-0 bg-white/95 border-b border-[#E6E1D8] px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex rounded-xl bg-[#EFECE5] p-1 border border-[#E6E1D8] flex-wrap">
            <button
              type="button"
              onClick={() => setSubTab('houses')}
              className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'houses'
                  ? 'bg-[#2451B2] text-white font-semibold'
                  : 'text-[#535E70] hover:text-[#1A2230]'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Maisons &amp; Points</span>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('groups')}
              className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subTab === 'groups'
                  ? 'bg-[#2451B2] text-white font-semibold'
                  : 'text-[#535E70] hover:text-[#1A2230]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Groupes de besoin</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenClassroomPage}
            title="Le plan de classe unique est centralisé dans Ma Classe"
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#FBF9F5] hover:bg-[#EFECE5] border border-[#D1C9BC] text-[#1A2230] text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>Plan de la classe (Ma Classe)</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#2451B2]" />
          </button>
        </div>

        <button
          type="button"
          disabled={exporting || students.length === 0}
          onClick={() => void handlePrintTabPdf()}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#C23B3B] hover:bg-[#A62F2F] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <FileDown className="w-4 h-4" />
          <span>{exporting ? 'Export…' : 'Exporter PDF'}</span>
        </button>
      </div>

      {students.length === 0 ? (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="max-w-lg w-full rounded-2xl bg-white border border-[#E6E1D8] p-8 text-center shadow-xs space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-[#FDF4E6] text-[#B86B11] flex items-center justify-center mx-auto">
              <Crown className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-[#1A2230]">
                Organisez votre classe en Maisons &amp; Groupes
              </h2>
              <p className="text-sm text-[#535E70] mt-2 leading-relaxed">
                Ajoutez ou importez d’abord vos élèves depuis ONDE pour répartir les Maisons,
                suivre les groupes de besoin et les placer dans le plan unique{' '}
                <strong className="text-[#1A2230]">Ma Classe</strong>.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenStudentsPage}
                className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Ajouter ou importer mes élèves</span>
              </button>
              <button
                type="button"
                onClick={onOpenClassroomPage}
                className="min-h-[42px] px-4 py-2.5 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] text-[#1A2230] text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Voir Ma Classe</span>
              </button>
            </div>
          </div>
        </div>
      ) : subTab === 'houses' ? (
        <HousesDashboardTab
          houses={effectiveHouses}
          students={students}
          onChangeHouses={onChangeHouses}
          onAssignStudentHouse={handleAssignStudentHouse}
          onDistributeUnassigned={handleDistributeUnassigned}
          onToast={onToast}
        />
      ) : (
        <NeedsGroupsTab
          students={students}
          houses={effectiveHouses}
          evaluations={evaluations}
          evaluationSettings={evaluationSettings}
          groupSets={needsGroupSets}
          activeSetId={activeGroupSet?.id ?? ''}
          vpiProjection={groupsVpiMode}
          onChangeActiveSetId={setActiveGroupSetId}
          onToggleVpiProjection={() => setGroupsVpiMode((v) => !v)}
          onChangeGroupSets={onChangeNeedsGroupSets}
        />
      )}

      {typeof document !== 'undefined' && createPortal(printSheet, document.body)}
    </div>
  );
}
