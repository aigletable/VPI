import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Box,
  Check,
  CloudRain,
  EyeOff,
  HelpCircle,
  LayoutGrid,
  List,
  Minus,
  MonitorPlay,
  Palette,
  Plus,
  RotateCcw,
  School,
  Search,
  Shield,
  SlidersHorizontal,
  Sun,
  Sunset,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  BehaviorColor,
  ClassHouse,
  ClassroomLiveState,
  ClassroomOverlayMode,
  ClassroomViewStyle,
  ClassroomWorkStatus,
  StudentProfile,
  VpiClassroomLiveStudent,
} from '../../types/workspace';
import { HouseEmblem } from '../houses/HouseEmblem';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  LofiClassroomStandby,
  type ClassroomCameraCommand,
  type ClassroomHighlightFilter,
  type ClassroomPointPopup,
  type LofiAmbientTheme,
} from '../vpi/LofiClassroomStandby';
import { ClassroomTopDown2D } from './ClassroomTopDown2D';

export const CLASSROOM_SEAT_COUNT = 26;
const THEME_STORAGE_KEY = 'vpi_lofi_theme_v1';

export const BEHAVIOR_OPTIONS: {
  id: BehaviorColor;
  keyHint: string;
  label: string;
  shortLabel: string;
  desc: string;
  dotClass: string;
  btnActiveClass: string;
  pillClass: string;
}[] = [
  {
    id: 'green',
    keyHint: '1',
    label: 'Vert · Calme',
    shortLabel: 'Vert',
    desc: 'Calme',
    dotClass: 'bg-emerald-500',
    btnActiveClass: 'bg-[#1D7A52] text-white border-[#1D7A52]',
    pillClass: 'bg-[#EAF6F0] text-[#1D7A52] border-[#1D7A52]/25',
  },
  {
    id: 'yellow',
    keyHint: '2',
    label: 'Jaune · Attention',
    shortLabel: 'Jaune',
    desc: 'Rappel',
    dotClass: 'bg-amber-400',
    btnActiveClass: 'bg-amber-400 text-[#1A2230] border-amber-500',
    pillClass: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  {
    id: 'orange',
    keyHint: '3',
    label: 'Orange · Bavardage',
    shortLabel: 'Orange',
    desc: 'Avert.',
    dotClass: 'bg-orange-500',
    btnActiveClass: 'bg-orange-500 text-white border-orange-600',
    pillClass: 'bg-orange-50 text-orange-900 border-orange-300',
  },
  {
    id: 'red',
    keyHint: '4',
    label: 'Rouge · Alerte',
    shortLabel: 'Rouge',
    desc: 'Ferme',
    dotClass: 'bg-rose-500',
    btnActiveClass: 'bg-[#C23B3B] text-white border-[#A62F2F]',
    pillClass: 'bg-[#FDEEEE] text-[#C23B3B] border-[#C23B3B]/25',
  },
];

export const HOUSE_SEAT_BLOCKS: number[][] = [
  [0, 1, 2, 3, 4, 5], // Gauche fond (2 rangées)
  [6, 7, 8, 9, 10, 11], // Gauche avant (2 rangées)
  [12, 13, 14, 15, 16, 17], // Droite fond (2 rangées)
  [18, 19, 20, 21, 22, 23, 24, 25], // Droite avant (2 rangées)
];

function loadAmbientTheme(): LofiAmbientTheme {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'morning' || raw === 'rain' || raw === 'lofi') return raw;
  } catch {
    // Ignore storage error
  }
  return 'lofi';
}

export function buildResolvedSeatAssignments(
  students: StudentProfile[],
  savedAssignments: Record<string, number>,
  houses: ClassHouse[] = []
): Record<string, number> {
  const result: Record<string, number> = {};
  const usedSeats = new Set<number>();

  students.forEach((student) => {
    const rawSeat = savedAssignments[student.id];
    if (
      typeof rawSeat === 'number' &&
      Number.isInteger(rawSeat) &&
      rawSeat >= 0 &&
      rawSeat < CLASSROOM_SEAT_COUNT &&
      !usedSeats.has(rawSeat)
    ) {
      result[student.id] = rawSeat;
      usedSeats.add(rawSeat);
    }
  });

  const houseBlockIndex = new Map<string, number>();
  houses.forEach((h, idx) => {
    houseBlockIndex.set(h.id, idx % HOUSE_SEAT_BLOCKS.length);
  });

  const pickFreeSeatForStudent = (student: StudentProfile): number | null => {
    const blockIdx = student.houseId ? houseBlockIndex.get(student.houseId) : undefined;
    if (typeof blockIdx === 'number') {
      const preferredBlock = HOUSE_SEAT_BLOCKS[blockIdx];
      const preferredSeat = preferredBlock.find((sIdx) => !usedSeats.has(sIdx));
      if (typeof preferredSeat === 'number') return preferredSeat;
    }
    for (let sIdx = 0; sIdx < CLASSROOM_SEAT_COUNT; sIdx++) {
      if (!usedSeats.has(sIdx)) return sIdx;
    }
    return null;
  };

  const remaining = students.filter((st) => typeof result[st.id] !== 'number');
  const houseOrder = new Map<string, number>();
  houses.forEach((h, i) => houseOrder.set(h.id, i));

  remaining.sort((a, b) => {
    const ha = a.houseId ? (houseOrder.get(a.houseId) ?? 99) : 99;
    const hb = b.houseId ? (houseOrder.get(b.houseId) ?? 99) : 99;
    return ha - hb;
  });

  remaining.forEach((student) => {
    const freeSeat = pickFreeSeatForStudent(student);
    if (typeof freeSeat === 'number') {
      result[student.id] = freeSeat;
      usedSeats.add(freeSeat);
    }
  });

  return result;
}

export function buildHouseGroupedSeatAssignments(
  students: StudentProfile[],
  houses: ClassHouse[]
): Record<string, number> {
  return buildResolvedSeatAssignments(students, {}, houses);
}

export function buildLiveStudentsList(
  students: StudentProfile[],
  houses: ClassHouse[],
  live: ClassroomLiveState
): VpiClassroomLiveStudent[] {
  const resolvedSeats = buildResolvedSeatAssignments(
    students,
    live.seatAssignments,
    houses
  );
  const houseMap = new Map(houses.map((h) => [h.id, h]));
  const absentSet = new Set(live.absentStudentIds ?? []);

  const list: VpiClassroomLiveStudent[] = [];
  students.forEach((student) => {
    const seatIndex = resolvedSeats[student.id];
    if (typeof seatIndex !== 'number') return;
    const house = student.houseId ? houseMap.get(student.houseId) : undefined;
    list.push({
      studentId: student.id,
      seatIndex,
      displayName: student.firstName,
      houseId: house?.id,
      houseColorHex: house?.colorHex,
      houseName: house?.name,
      behavior: live.behaviorByStudentId[student.id] ?? 'green',
      points: live.pointsByStudentId?.[student.id] ?? 0,
      absent: absentSet.has(student.id),
      workStatus: live.workStatusByStudentId?.[student.id] ?? 'idle',
    });
  });

  return list.sort((a, b) => a.seatIndex - b.seatIndex);
}

interface ClassroomLiveViewProps {
  students: StudentProfile[];
  houses: ClassHouse[];
  classroomLive: ClassroomLiveState;
  vpiOpen: boolean;
  onChangeClassroomLive: (next: ClassroomLiveState) => void;
  onChangeStudents: (next: StudentProfile[]) => void;
  onAdjustHousePoints: (houseId: string, delta: number) => void;
  onOpenStudentsPage?: () => void;
  onPointPopup?: (popup: ClassroomPointPopup) => void;
  onToast: (message: string) => void;
}

export function ClassroomLiveView({
  students,
  houses,
  classroomLive,
  vpiOpen,
  onChangeClassroomLive,
  onChangeStudents,
  onAdjustHousePoints,
  onOpenStudentsPage,
  onPointPopup,
  onToast,
}: ClassroomLiveViewProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const optionsMenuRef = useRef<HTMLDivElement | null>(null);
  const housePopoverRef = useRef<HTMLDivElement | null>(null);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<{ x: number; y: number } | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [activeHousePopoverId, setActiveHousePopoverId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [swapMode, setSwapMode] = useState(false);
  const [applyPointsToHouse, setApplyPointsToHouse] = useState(true);
  const [filterHouseId, setFilterHouseId] = useState<string>('all');
  const [activeFilter, setActiveFilter] = useState<ClassroomHighlightFilter>('all');
  const [pointPopups, setPointPopups] = useState<ClassroomPointPopup[]>([]);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [ambientTheme, setAmbientTheme] = useState<LofiAmbientTheme>(loadAmbientTheme);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [cameraCommand, setCameraCommand] = useState<ClassroomCameraCommand | null>(null);
  const viewStyle: ClassroomViewStyle = classroomLive.viewStyle ?? 'iso';

  const triggerCamera = (kind: ClassroomCameraCommand['kind']) => {
    setCameraCommand((prev) => ({ kind, nonce: (prev?.nonce ?? 0) + 1 }));
  };

  const resolvedSeats = useMemo(
    () => buildResolvedSeatAssignments(students, classroomLive.seatAssignments, houses),
    [students, classroomLive.seatAssignments, houses]
  );

  const liveStudents = useMemo(
    () => buildLiveStudentsList(students, houses, classroomLive),
    [students, houses, classroomLive]
  );

  const houseById = useMemo(() => new Map(houses.map((h) => [h.id, h])), [houses]);
  const studentById = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const absentSet = useMemo(
    () => new Set(classroomLive.absentStudentIds ?? []),
    [classroomLive.absentStudentIds]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<BehaviorColor, number> & {
      absent: number;
      done: number;
      help: number;
    } = {
      green: 0,
      yellow: 0,
      orange: 0,
      red: 0,
      absent: 0,
      done: 0,
      help: 0,
    };
    students.forEach((st) => {
      if (absentSet.has(st.id)) {
        counts.absent++;
      } else {
        const b = classroomLive.behaviorByStudentId[st.id] ?? 'green';
        counts[b]++;
      }
      const ws = classroomLive.workStatusByStudentId?.[st.id] ?? 'idle';
      if (ws === 'done') counts.done++;
      if (ws === 'help') counts.help++;
    });
    return counts;
  }, [
    students,
    absentSet,
    classroomLive.behaviorByStudentId,
    classroomLive.workStatusByStudentId,
  ]);

  const rankedHouses = useMemo(() => {
    const memberCount = new Map<string, number>();
    students.forEach((st) => {
      if (st.houseId) {
        memberCount.set(st.houseId, (memberCount.get(st.houseId) ?? 0) + 1);
      }
    });
    return [...houses]
      .map((h) => ({ ...h, memberCount: memberCount.get(h.id) ?? 0 }))
      .sort((a, b) => b.points - a.points);
  }, [houses, students]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((st) => {
        if (filterHouseId !== 'all' && st.houseId !== filterHouseId) return false;
        if (q) {
          const full = `${st.firstName} ${st.lastName}`.toLowerCase();
          if (!full.includes(q)) return false;
        }
        const isAbs = absentSet.has(st.id);
        const ws = classroomLive.workStatusByStudentId?.[st.id] ?? 'idle';
        const b = classroomLive.behaviorByStudentId[st.id] ?? 'green';
        if (activeFilter === 'absent' && !isAbs) return false;
        if (activeFilter === 'done' && ws !== 'done') return false;
        if (activeFilter === 'help' && ws !== 'help') return false;
        if (
          (activeFilter === 'green' ||
            activeFilter === 'yellow' ||
            activeFilter === 'orange' ||
            activeFilter === 'red') &&
          (isAbs || b !== activeFilter)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const seatA = resolvedSeats[a.id] ?? 99;
        const seatB = resolvedSeats[b.id] ?? 99;
        return seatA - seatB;
      });
  }, [
    students,
    searchQuery,
    filterHouseId,
    activeFilter,
    absentSet,
    classroomLive.behaviorByStudentId,
    classroomLive.workStatusByStudentId,
    resolvedSeats,
  ]);

  const selectedStudent = selectedStudentId ? studentById.get(selectedStudentId) ?? null : null;
  const selectedBehavior: BehaviorColor = selectedStudent
    ? classroomLive.behaviorByStudentId[selectedStudent.id] ?? 'green'
    : 'green';
  const selectedPoints = selectedStudent
    ? classroomLive.pointsByStudentId?.[selectedStudent.id] ?? 0
    : 0;
  const selectedSeatIndex = selectedStudent ? resolvedSeats[selectedStudent.id] : undefined;
  const selectedIsAbsent = selectedStudent ? absentSet.has(selectedStudent.id) : false;
  const selectedWorkStatus: ClassroomWorkStatus = selectedStudent
    ? classroomLive.workStatusByStudentId?.[selectedStudent.id] ?? 'idle'
    : 'idle';

  const patchLive = (patch: Partial<ClassroomLiveState>) => {
    onChangeClassroomLive({
      ...classroomLive,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const pushPointPopup = (opts: { seatIndex?: number; houseId?: string; delta: number }) => {
    const now = Date.now();
    const popup: ClassroomPointPopup = {
      id: `pop_${now}_${Math.random().toString(36).slice(2, 6)}`,
      seatIndex: opts.seatIndex,
      houseId: opts.houseId,
      delta: opts.delta,
      createdAt: now,
    };
    setPointPopups((prev) => [...prev.filter((p) => now - p.createdAt < 1800), popup]);
    onPointPopup?.(popup);
  };

  const handleSetStudentBehavior = (studentId: string, color: BehaviorColor) => {
    patchLive({
      behaviorByStudentId: {
        ...classroomLive.behaviorByStudentId,
        [studentId]: color,
      },
    });
  };

  const handleToggleAbsent = (studentId: string) => {
    const prev = classroomLive.absentStudentIds ?? [];
    const next = prev.includes(studentId)
      ? prev.filter((id) => id !== studentId)
      : [...prev, studentId];
    patchLive({ absentStudentIds: next });
  };

  const handleSetWorkStatus = (studentId: string, status: ClassroomWorkStatus) => {
    const current = classroomLive.workStatusByStudentId?.[studentId] ?? 'idle';
    const nextStatus: ClassroomWorkStatus = current === status ? 'idle' : status;
    patchLive({
      workStatusByStudentId: {
        ...(classroomLive.workStatusByStudentId ?? {}),
        [studentId]: nextStatus,
      },
    });
  };

  const handleClearWorkStatuses = () => {
    patchLive({ workStatusByStudentId: {} });
    setOptionsOpen(false);
    onToast('Statuts « A fini / Aide » réinitialisés.');
  };

  const handleAdjustStudentPoints = (student: StudentProfile, delta: number) => {
    const current = classroomLive.pointsByStudentId?.[student.id] ?? 0;
    patchLive({
      pointsByStudentId: {
        ...(classroomLive.pointsByStudentId ?? {}),
        [student.id]: current + delta,
      },
    });
    if (applyPointsToHouse && student.houseId) {
      onAdjustHousePoints(student.houseId, delta);
    }
    const seatIdx = resolvedSeats[student.id];
    pushPointPopup({ seatIndex: seatIdx, delta });
  };

  const handleAdjustTeamPoints = (house: ClassHouse, delta: number) => {
    onAdjustHousePoints(house.id, delta);
    pushPointPopup({ houseId: house.id, delta });
  };

  const handleChangeStudentHouse = (studentId: string, nextHouseId: string) => {
    onChangeStudents(
      students.map((st) =>
        st.id === studentId ? { ...st, houseId: nextHouseId || undefined } : st
      )
    );
  };

  const handleSelectAmbientTheme = (next: LofiAmbientTheme) => {
    setAmbientTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage error
    }
  };

  const executeResetAllGreen = () => {
    const nextMap: Record<string, BehaviorColor> = {};
    students.forEach((st) => {
      nextMap[st.id] = 'green';
    });
    patchLive({ behaviorByStudentId: nextMap });
    onToast('Tous les élèves sont repassés en vert.');
  };

  const handleResetAllGreen = () => {
    setOptionsOpen(false);
    const hasNonGreen = students.some(
      (st) => (classroomLive.behaviorByStudentId[st.id] ?? 'green') !== 'green'
    );
    if (!hasNonGreen) {
      onToast('Tous les élèves sont déjà en vert.');
      return;
    }
    setConfirmResetOpen(true);
  };

  const handleGroupByHouse = () => {
    const grouped = buildHouseGroupedSeatAssignments(students, houses);
    patchLive({ seatAssignments: grouped });
    setSwapMode(false);
    setOptionsOpen(false);
    onToast('Élèves regroupés par Maison sur les rangées voisines.');
  };

  const moveOrSwapSeats = (sourceSeatIndex: number, targetSeatIndex: number) => {
    if (sourceSeatIndex === targetSeatIndex) return;
    const sourceStudentId = Object.entries(resolvedSeats).find(
      ([, s]) => s === sourceSeatIndex
    )?.[0];
    if (!sourceStudentId) return;
    const targetStudentId = Object.entries(resolvedSeats).find(
      ([, s]) => s === targetSeatIndex
    )?.[0];

    const nextAssignments = { ...resolvedSeats };
    nextAssignments[sourceStudentId] = targetSeatIndex;
    if (targetStudentId) {
      nextAssignments[targetStudentId] = sourceSeatIndex;
    }

    patchLive({ seatAssignments: nextAssignments });
    const srcStu = studentById.get(sourceStudentId);
    if (targetStudentId) {
      const dstStu = studentById.get(targetStudentId);
      onToast(
        `${srcStu?.firstName ?? 'Élève'} et ${dstStu?.firstName ?? 'son voisin'} ont échangé leurs places.`
      );
    } else {
      onToast(`${srcStu?.firstName ?? 'Élève'} déplacé(e) au bureau n°${targetSeatIndex + 1}.`);
    }
  };

  const handleSwapOrMoveSeat = (targetSeatIndex: number) => {
    if (!selectedStudent) return;
    const sourceSeatIndex = resolvedSeats[selectedStudent.id];
    if (typeof sourceSeatIndex === 'number') {
      moveOrSwapSeats(sourceSeatIndex, targetSeatIndex);
    }
    setSwapMode(false);
  };

  const handleToggleProjectVpi = () => {
    const next = !classroomLive.projectOnVpi;
    patchLive({ projectOnVpi: next });
    if (next && !vpiOpen) {
      onToast(
        'Projection « Ma Classe » armée (ouvrez la fenêtre Écran Élèves VPI pour l’afficher).'
      );
    } else {
      onToast(
        next ? 'Vue « Ma Classe » projetée sur le VPI !' : 'Projection VPI revenue au support de séance.'
      );
    }
  };

  // Fermeture des menus extérieurs
  useEffect(() => {
    if (!optionsOpen && !activeHousePopoverId) return;
    const onDown = (e: MouseEvent) => {
      if (
        optionsOpen &&
        optionsMenuRef.current &&
        !optionsMenuRef.current.contains(e.target as Node)
      ) {
        setOptionsOpen(false);
      }
      if (
        activeHousePopoverId &&
        housePopoverRef.current &&
        !housePopoverRef.current.contains(e.target as Node)
      ) {
        setActiveHousePopoverId(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [optionsOpen, activeHousePopoverId]);

  // Raccourcis clavier directs (1-4 comportement, +/- points, Échap)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        if (swapMode) {
          setSwapMode(false);
        } else if (optionsOpen) {
          setOptionsOpen(false);
        } else if (activeHousePopoverId) {
          setActiveHousePopoverId(null);
        } else if (selectedStudentId) {
          setSelectedStudentId(null);
          setPopoverAnchor(null);
        }
        return;
      }

      if (!selectedStudent || swapMode) return;
      if (e.key === '1') handleSetStudentBehavior(selectedStudent.id, 'green');
      else if (e.key === '2') handleSetStudentBehavior(selectedStudent.id, 'yellow');
      else if (e.key === '3') handleSetStudentBehavior(selectedStudent.id, 'orange');
      else if (e.key === '4') handleSetStudentBehavior(selectedStudent.id, 'red');
      else if (e.key === '+' || e.key === '=') handleAdjustStudentPoints(selectedStudent, 1);
      else if (e.key === '-') handleAdjustStudentPoints(selectedStudent, -1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Calcul intelligent de la position du popover ancré au bureau
  const popoverStyle = useMemo(() => {
    const cardW = 304;
    const cardH = 316;
    const margin = 14;
    const rect = stageRef.current?.getBoundingClientRect();
    const containerW = rect?.width ?? 1000;
    const containerH = rect?.height ?? 680;

    if (!popoverAnchor) {
      return {
        left: `${Math.max(margin, Math.round((containerW - cardW) / 2))}px`,
        top: `${Math.max(margin, Math.round((containerH - cardH) / 2))}px`,
        width: `${cardW}px`,
      };
    }

    // Essayer à droite du bureau, sinon à gauche
    let left = popoverAnchor.x + 28;
    if (left + cardW + margin > containerW) {
      left = popoverAnchor.x - cardW - 28;
    }
    left = Math.max(margin, Math.min(containerW - cardW - margin, left));

    let top = popoverAnchor.y - cardH * 0.45;
    top = Math.max(margin, Math.min(containerH - cardH - 58, top));

    return {
      left: `${Math.round(left)}px`,
      top: `${Math.round(top)}px`,
      width: `${cardW}px`,
    };
  }, [popoverAnchor, selectedStudentId, drawerOpen]);

  // État vide propre
  if (students.length === 0) {
    return (
      <div className="flex-1 min-h-0 flex items-center justify-center bg-[#F6F4EF] p-8">
        <div className="max-w-lg w-full rounded-2xl bg-white border border-[#E6E1D8] p-8 text-center shadow-xs space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center mx-auto">
            <School className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-[#1A2230]">
              Votre plan de classe interactif est prêt
            </h2>
            <p className="text-sm text-[#535E70] mt-2 leading-relaxed">
              Importez votre liste <span className="font-semibold">ONDE</span> ou ajoutez vos
              élèves pour placer chaque bureau, gérer les Maisons, les couleurs de comportement et
              les points en un clic directement sur la classe.
            </p>
          </div>
          {onOpenStudentsPage && (
            <button
              type="button"
              onClick={onOpenStudentsPage}
              className="min-h-[42px] px-5 py-2.5 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>Ajouter ou importer mes élèves</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const hasActiveFilter = activeFilter !== 'all' || filterHouseId !== 'all';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F6F4EF] overflow-hidden">
      {/* Barre supérieure unique et calme (1 seule ligne) */}
      <div className="shrink-0 bg-white border-b border-[#E6E1D8] px-3 sm:px-4 py-2 flex items-center justify-between gap-2.5 z-30">
        {/* Gauche : Switch 3D / 2D + Lentilles modulaires */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[#EFECE5] border border-[#E6E1D8]">
            <button
              type="button"
              onClick={() => {
                patchLive({ viewStyle: 'iso' });
                setZoomPercent(100);
                triggerCamera('reset');
              }}
              title="Vue isométrique 3D interactive (glisser / zoom molette)"
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors ${
                viewStyle === 'iso'
                  ? 'bg-white text-[#2451B2] font-semibold shadow-2xs'
                  : 'text-[#535E70] font-medium hover:text-[#1A2230]'
              }`}
            >
              <Box className="w-3.5 h-3.5 shrink-0" />
              <span>3D</span>
            </button>
            <button
              type="button"
              onClick={() => {
                patchLive({ viewStyle: 'top2d' });
                setZoomPercent(100);
                triggerCamera('reset');
              }}
              title="Plan simple en 2D vue du dessus"
              className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs flex items-center gap-1 cursor-pointer transition-colors ${
                viewStyle === 'top2d'
                  ? 'bg-white text-[#2451B2] font-semibold shadow-2xs'
                  : 'text-[#535E70] font-medium hover:text-[#1A2230]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>2D</span>
            </button>
          </div>

          <div className="inline-flex items-center p-0.5 rounded-xl bg-[#EFECE5] border border-[#E6E1D8] shrink-0">
          {(
            [
              { id: 'both', label: 'Tout voir', icon: Users },
              { id: 'behavior', label: 'Couleurs', icon: Palette },
              { id: 'houses', label: 'Maisons', icon: Shield },
            ] as { id: ClassroomOverlayMode; label: string; icon: typeof Users }[]
          ).map((opt) => {
            const Icon = opt.icon;
            const active = classroomLive.overlayMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => patchLive({ overlayMode: opt.id })}
                className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-lg text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#2451B2] font-semibold shadow-2xs'
                    : 'text-[#535E70] font-medium hover:text-[#1A2230]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{opt.label}</span>
              </button>
            );
          })}
          </div>
        </div>

        {/* Centre : Mini-podium interactif des 4 Maisons */}
        <div ref={housePopoverRef} className="hidden lg:flex items-center gap-1.5 min-w-0 relative">
          {rankedHouses.map((house) => {
            const isOpen = activeHousePopoverId === house.id;
            const isHighlighted = filterHouseId === house.id;
            return (
              <div key={house.id} className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setActiveHousePopoverId((prev) => (prev === house.id ? null : house.id))
                  }
                  title={`${house.name} (${house.memberCount} élèves) — cliquer pour ajouter/retirer des points`}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl border flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isOpen || isHighlighted
                      ? 'bg-[#EDF2FC] border-[#2451B2]'
                      : 'bg-[#FBF9F5] hover:bg-[#EFECE5] border-[#E6E1D8]'
                  }`}
                >
                  <HouseEmblem
                    emblem={house.emblem}
                    colorHex={house.colorHex}
                    imageFileName={house.imageFileName}
                    alt={house.name}
                    size="sm"
                  />
                  <span className="text-xs font-medium text-[#1A2230] max-w-20 truncate">
                    {house.name.replace(/^Les\s+/i, '')}
                  </span>
                  <span
                    style={{ color: house.colorHex }}
                    className="text-xs font-bold tabular-nums shrink-0"
                  >
                    {house.points}
                  </span>
                </button>

                {isOpen && (
                  <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-60 rounded-2xl bg-white border border-[#E6E1D8] shadow-xl p-3 space-y-2.5 z-50">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#1A2230] truncate">
                          {house.name}
                        </div>
                        <div className="text-[11px] text-[#7C8799] tabular-nums">
                          {house.memberCount} élèves · {house.points} pts
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFilterHouseId((prev) => (prev === house.id ? 'all' : house.id));
                          setActiveHousePopoverId(null);
                        }}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                          isHighlighted
                            ? 'bg-[#2451B2] text-white border-[#2451B2]'
                            : 'bg-[#FBF9F5] text-[#535E70] border-[#E6E1D8] hover:bg-[#EFECE5]'
                        }`}
                      >
                        {isHighlighted ? 'Affiché' : 'Isoler'}
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {[-5, -1, 1, 5].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() => handleAdjustTeamPoints(house, delta)}
                          className={`min-h-[38px] rounded-xl text-xs font-semibold tabular-nums cursor-pointer border transition-colors ${
                            delta > 0
                              ? 'bg-[#EAF6F0] hover:bg-[#DDF0E6] text-[#1D7A52] border-[#1D7A52]/20'
                              : 'bg-[#FDEEEE] hover:bg-[#FADADA] text-[#C23B3B] border-[#C23B3B]/20'
                          }`}
                        >
                          {delta > 0 ? `+${delta}` : delta}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Droite : Options + Liste repliable + Projeter au VPI */}
        <div className="flex items-center gap-2 shrink-0">
          <div ref={optionsMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                optionsOpen
                  ? 'bg-[#EDF2FC] text-[#2451B2] border-[#C5D6F7]'
                  : 'bg-white hover:bg-[#EFECE5] text-[#1A2230] border-[#E6E1D8]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Options</span>
            </button>

            {optionsOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-[#E6E1D8] shadow-xl p-3 space-y-3 z-50">
                <label className="flex items-center justify-between gap-2 text-xs font-medium text-[#1A2230] cursor-pointer">
                  <span>Afficher les prénoms</span>
                  <input
                    type="checkbox"
                    checked={classroomLive.showNames}
                    onChange={(e) => patchLive({ showNames: e.target.checked })}
                    className="rounded border-[#D1C9BC] text-[#2451B2] focus:ring-[#2451B2]"
                  />
                </label>

                <label className="flex items-start justify-between gap-2 text-xs font-medium text-[#1A2230] cursor-pointer">
                  <span className="flex items-start gap-1.5">
                    <EyeOff className="w-3.5 h-3.5 text-[#535E70] mt-0.5 shrink-0" />
                    <span>
                      Masquer Orange / Rouge au VPI
                      <span className="block text-[10px] text-[#7C8799] font-normal">
                        Les élèves ne voient que les Maisons et points
                      </span>
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(classroomLive.vpiHideBehaviorColors)}
                    onChange={(e) =>
                      patchLive({ vpiHideBehaviorColors: e.target.checked })
                    }
                    className="rounded border-[#D1C9BC] text-[#2451B2] focus:ring-[#2451B2] mt-0.5"
                  />
                </label>

                {viewStyle === 'iso' && (
                  <div className="pt-2 border-t border-[#E6E1D8] space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7C8799]">
                      Ambiance de la classe (3D)
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: 'morning', label: 'Matin', icon: Sun },
                          { id: 'lofi', label: 'Doré', icon: Sunset },
                          { id: 'rain', label: 'Pluie', icon: CloudRain },
                        ] as { id: LofiAmbientTheme; label: string; icon: typeof Sun }[]
                      ).map((t) => {
                        const Icon = t.icon;
                        const active = ambientTheme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleSelectAmbientTheme(t.id)}
                            className={`min-h-[34px] px-2 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer border transition-colors ${
                              active
                                ? 'bg-[#EDF2FC] text-[#2451B2] border-[#C5D6F7] font-semibold'
                                : 'bg-[#FBF9F5] text-[#535E70] border-[#E6E1D8] hover:bg-[#EFECE5]'
                            }`}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{t.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-[#E6E1D8] space-y-1">
                  <button
                    type="button"
                    onClick={handleGroupByHouse}
                    className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl hover:bg-[#FBF9F5] text-xs font-medium text-[#1A2230] flex items-center gap-2 cursor-pointer text-left"
                  >
                    <Shield className="w-3.5 h-3.5 text-[#B86B11]" />
                    <span>Regrouper par Maison</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearWorkStatuses}
                    className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl hover:bg-[#FBF9F5] text-xs font-medium text-[#1A2230] flex items-center gap-2 cursor-pointer text-left"
                  >
                    <Check className="w-3.5 h-3.5 text-[#2451B2]" />
                    <span>Effacer statuts Fini / Aide</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAllGreen}
                    className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl hover:bg-[#EAF6F0] text-xs font-medium text-[#1D7A52] flex items-center gap-2 cursor-pointer text-left"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Tout remettre en vert</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              drawerOpen
                ? 'bg-[#EDF2FC] text-[#2451B2] border-[#C5D6F7] font-semibold'
                : 'bg-white hover:bg-[#EFECE5] text-[#1A2230] border-[#E6E1D8]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Liste</span>
            <span className="text-[11px] tabular-nums text-[#7C8799]">{students.length}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleProjectVpi}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
              classroomLive.projectOnVpi
                ? 'bg-[#1D7A52] hover:bg-[#176342] text-white'
                : 'bg-[#2451B2] hover:bg-[#1D4294] text-white'
            }`}
          >
            <MonitorPlay className="w-3.5 h-3.5" />
            <span>{classroomLive.projectOnVpi ? 'Projeté VPI' : 'Projeter VPI'}</span>
          </button>
        </div>
      </div>

      {/* Corps plein cadre : Scène interactive 100 % largeur + Tiroir repliable optionnel */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <div ref={stageRef} className="flex-1 min-w-0 relative flex flex-col overflow-hidden">
          {viewStyle === 'top2d' ? (
            <ClassroomTopDown2D
              houses={houses}
              liveStudents={liveStudents}
              overlayMode={classroomLive.overlayMode}
              showNames={classroomLive.showNames}
              highlightBehaviorFilter={activeFilter}
              highlightHouseId={filterHouseId}
              selectedStudentId={selectedStudentId}
              swapMode={swapMode}
              pointPopups={pointPopups}
              enableCameraControls={true}
              cameraCommand={cameraCommand}
              onZoomPercentChange={setZoomPercent}
              onSelectStudent={(id, anchor) => {
                setSelectedStudentId(id);
                setPopoverAnchor(anchor ?? null);
                setActiveHousePopoverId(null);
              }}
              onMoveSeat={moveOrSwapSeats}
              onClickSeat={handleSwapOrMoveSeat}
            />
          ) : (
            <LofiClassroomStandby
              houses={houses}
              liveStudents={liveStudents}
              overlayMode={classroomLive.overlayMode}
              showNames={classroomLive.showNames}
              themeOverride={ambientTheme}
              highlightBehaviorFilter={activeFilter}
              highlightHouseId={filterHouseId}
              selectedStudentId={selectedStudentId}
              swapMode={swapMode}
              pointPopups={pointPopups}
              hideClockHud={true}
              hideHousesRibbon={true}
              showThemeSwitcher={false}
              enableCameraControls={true}
              cameraCommand={cameraCommand}
              onZoomPercentChange={setZoomPercent}
              onSelectStudent={(id, anchor) => {
                setSelectedStudentId(id);
                setPopoverAnchor(anchor ?? null);
                setActiveHousePopoverId(null);
              }}
              onMoveSeat={moveOrSwapSeats}
              onClickSeat={handleSwapOrMoveSeat}
            />
          )}

          {/* Bannière mode Échanger au clic */}
          {swapMode && selectedStudent && (
            <div className="absolute top-3.5 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full bg-white text-[#1A2230] font-medium text-xs shadow-lg border border-[#2451B2] flex items-center gap-2.5">
              <ArrowLeftRight className="w-4 h-4 text-[#2451B2]" />
              <span>
                Cliquez sur un bureau pour déplacer ou échanger{' '}
                <strong>{selectedStudent.firstName}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSwapMode(false)}
                className="px-2 py-0.5 rounded-full bg-[#EFECE5] hover:bg-[#E6E1D8] text-[11px] font-semibold cursor-pointer"
              >
                Annuler
              </button>
            </div>
          )}

          {/* Popover contextuel ancré directement au bureau cliqué */}
          {selectedStudent && !swapMode && (
            <div
              style={popoverStyle}
              className="absolute z-30 rounded-2xl bg-white border border-[#E6E1D8] shadow-2xl p-3.5 space-y-3"
            >
              {/* En-tête élève */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1A2230] truncate">
                    {selectedStudent.firstName} {selectedStudent.lastName.charAt(0)}.
                  </div>
                  <div className="text-[11px] text-[#7C8799] flex items-center gap-1.5 mt-0.5 tabular-nums">
                    <span>
                      {typeof selectedSeatIndex === 'number'
                        ? `Bureau #${selectedSeatIndex + 1}`
                        : 'Non placé'}
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[#2451B2]">
                      {selectedPoints >= 0 ? `+${selectedPoints}` : selectedPoints} pt
                      {Math.abs(selectedPoints) > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleAbsent(selectedStudent.id)}
                    title={selectedIsAbsent ? 'Marquer présent(e)' : 'Marquer absent(e)'}
                    className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-medium border flex items-center gap-1 cursor-pointer transition-colors ${
                      selectedIsAbsent
                        ? 'bg-[#FDF4E6] text-[#B86B11] border-[#B86B11]/35 font-semibold'
                        : 'bg-[#FBF9F5] text-[#535E70] border-[#E6E1D8] hover:bg-[#EFECE5]'
                    }`}
                  >
                    <UserMinus className="w-3 h-3" />
                    <span>{selectedIsAbsent ? 'Absent' : 'Abs.'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(null);
                      setPopoverAnchor(null);
                    }}
                    aria-label="Fermer"
                    className="w-7 h-7 rounded-lg text-[#7C8799] hover:text-[#1A2230] hover:bg-[#EFECE5] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Comportement 4 couleurs (raccourcis 1-4) */}
              <div className="grid grid-cols-4 gap-1.5">
                {BEHAVIOR_OPTIONS.map((opt) => {
                  const active = selectedBehavior === opt.id && !selectedIsAbsent;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={selectedIsAbsent}
                      onClick={() => handleSetStudentBehavior(selectedStudent.id, opt.id)}
                      title={`${opt.label} (touche ${opt.keyHint})`}
                      className={`min-h-[42px] px-1 py-1.5 rounded-xl border text-center flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-40 ${
                        active
                          ? opt.btnActiveClass
                          : 'bg-[#FBF9F5] hover:bg-[#EFECE5] text-[#1A2230] border-[#E6E1D8]'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full border border-black/15 ${opt.dotClass}`}
                      />
                      <span className="text-[11px] font-semibold leading-none">
                        {opt.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bons & mauvais points */}
              <div className="space-y-1.5 pt-2 border-t border-[#E6E1D8]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#535E70] flex items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-[#B86B11]" />
                    <span>Points (+ / -)</span>
                  </span>
                  {selectedStudent.houseId && (
                    <label className="inline-flex items-center gap-1 text-[11px] text-[#535E70] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={applyPointsToHouse}
                        onChange={(e) => setApplyPointsToHouse(e.target.checked)}
                        className="rounded border-[#D1C9BC] text-[#2451B2] focus:ring-[#2451B2]"
                      />
                      <span>+ Maison</span>
                    </label>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {[-2, -1, 1, 2, 5].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => handleAdjustStudentPoints(selectedStudent, delta)}
                      className={`min-h-[40px] rounded-xl text-xs font-semibold tabular-nums cursor-pointer border transition-colors ${
                        delta > 0
                          ? 'bg-[#EAF6F0] hover:bg-[#DDF0E6] text-[#1D7A52] border-[#1D7A52]/20'
                          : 'bg-[#FDEEEE] hover:bg-[#FADADA] text-[#C23B3B] border-[#C23B3B]/20'
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </button>
                  ))}
                </div>
              </div>

              {/* Statut séance : A fini / Aide */}
              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[#E6E1D8]">
                <button
                  type="button"
                  onClick={() => handleSetWorkStatus(selectedStudent.id, 'done')}
                  className={`min-h-[36px] rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    selectedWorkStatus === 'done'
                      ? 'bg-[#EAF6F0] text-[#1D7A52] border-[#1D7A52] font-semibold'
                      : 'bg-[#FBF9F5] text-[#535E70] border-[#E6E1D8] hover:bg-[#EFECE5]'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>A fini</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSetWorkStatus(selectedStudent.id, 'help')}
                  className={`min-h-[36px] rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    selectedWorkStatus === 'help'
                      ? 'bg-[#EDF2FC] text-[#2451B2] border-[#2451B2] font-semibold'
                      : 'bg-[#FBF9F5] text-[#535E70] border-[#E6E1D8] hover:bg-[#EFECE5]'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Aide</span>
                </button>
              </div>

              {/* Maison & déplacer */}
              <div className="flex items-center gap-1.5 pt-2 border-t border-[#E6E1D8]">
                <select
                  aria-label="Maison de l'élève"
                  value={selectedStudent.houseId ?? ''}
                  onChange={(e) => handleChangeStudentHouse(selectedStudent.id, e.target.value)}
                  className="flex-1 min-w-0 min-h-[34px] px-2 py-1 rounded-xl border border-[#E6E1D8] bg-[#FBF9F5] text-xs font-medium text-[#1A2230] focus:outline-none focus:border-[#2451B2]"
                >
                  <option value="">Aucune Maison</option>
                  {houses.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setSwapMode(true)}
                  title="Choisir un bureau cible au clic"
                  className="min-h-[34px] px-2.5 py-1 rounded-xl border border-[#E6E1D8] bg-white hover:bg-[#EFECE5] text-[#535E70] text-xs font-medium flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Place</span>
                </button>
              </div>
            </div>
          )}

          {/* Barre de filtres visuels en bas à gauche (surligne directement sur la classe !) */}
          <div className="absolute bottom-3.5 left-3.5 z-20 px-2 py-1.5 rounded-xl bg-white/95 border border-[#E6E1D8] backdrop-blur-xs shadow-md flex flex-wrap items-center gap-1">
            {BEHAVIOR_OPTIONS.map((opt) => {
              const isFiltered = activeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setActiveFilter((prev) => (prev === opt.id ? 'all' : opt.id))}
                  title={`Mettre en évidence : ${opt.label}`}
                  className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isFiltered
                      ? 'bg-[#2451B2] text-white font-semibold'
                      : 'text-[#1A2230] hover:bg-[#EFECE5]'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                  <span>{opt.shortLabel}</span>
                  <span className="tabular-nums opacity-75">{statusCounts[opt.id]}</span>
                </button>
              );
            })}

            {statusCounts.done > 0 && (
              <button
                type="button"
                onClick={() => setActiveFilter((prev) => (prev === 'done' ? 'all' : 'done'))}
                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                  activeFilter === 'done'
                    ? 'bg-[#1D7A52] text-white font-semibold'
                    : 'text-[#1D7A52] hover:bg-[#EAF6F0]'
                }`}
              >
                <Check className="w-3 h-3" />
                <span className="tabular-nums">{statusCounts.done}</span>
              </button>
            )}

            {statusCounts.help > 0 && (
              <button
                type="button"
                onClick={() => setActiveFilter((prev) => (prev === 'help' ? 'all' : 'help'))}
                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                  activeFilter === 'help'
                    ? 'bg-[#2451B2] text-white font-semibold'
                    : 'text-[#2451B2] hover:bg-[#EDF2FC]'
                }`}
              >
                <HelpCircle className="w-3 h-3" />
                <span className="tabular-nums">{statusCounts.help}</span>
              </button>
            )}

            {statusCounts.absent > 0 && (
              <button
                type="button"
                onClick={() => setActiveFilter((prev) => (prev === 'absent' ? 'all' : 'absent'))}
                className={`min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                  activeFilter === 'absent'
                    ? 'bg-[#B86B11] text-white font-semibold'
                    : 'text-[#B86B11] hover:bg-[#FDF4E6]'
                }`}
              >
                <span>Abs.</span>
                <span className="tabular-nums">{statusCounts.absent}</span>
              </button>
            )}

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setActiveFilter('all');
                  setFilterHouseId('all');
                }}
                className="min-h-[30px] px-2 py-1 rounded-lg text-[11px] font-semibold text-[#535E70] hover:bg-[#EFECE5] cursor-pointer"
              >
                × Tout
              </button>
            )}
          </div>

          {/* Barre flottante de Zoom / Recentrage en bas à droite */}
          <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-1 p-1 rounded-xl bg-white/95 border border-[#E6E1D8] backdrop-blur-xs shadow-md">
            <button
              type="button"
              onClick={() => triggerCamera('zoomOut')}
              title="Dézoomer"
              aria-label="Dézoomer"
              className="w-8 h-8 rounded-lg hover:bg-[#EFECE5] text-[#1A2230] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => triggerCamera('reset')}
              title="Recentrer et réinitialiser le zoom (100 %)"
              className="min-w-[50px] h-8 px-2 rounded-lg hover:bg-[#EFECE5] text-[11px] font-semibold text-[#1A2230] tabular-nums cursor-pointer transition-colors"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              onClick={() => triggerCamera('zoomIn')}
              title="Zoomer"
              aria-label="Zoomer"
              className="w-8 h-8 rounded-lg hover:bg-[#EFECE5] text-[#1A2230] flex items-center justify-center cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Tiroir droit repliable (fermé par défaut) */}
        {drawerOpen && (
          <aside className="w-72 shrink-0 bg-[#FBF9F5] border-l border-[#E6E1D8] flex flex-col min-h-0 overflow-hidden">
            <div className="p-3 border-b border-[#E6E1D8] space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7C8799] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un élève…"
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl border border-[#E6E1D8] bg-white text-xs text-[#1A2230] focus:outline-none focus:border-[#2451B2]"
                />
              </div>

              <select
                aria-label="Filtrer par Maison"
                value={filterHouseId}
                onChange={(e) => setFilterHouseId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-xl border border-[#E6E1D8] bg-white text-xs font-medium text-[#1A2230] focus:outline-none focus:border-[#2451B2]"
              >
                <option value="all">Toutes les Maisons ({students.length})</option>
                {houses.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
              {filteredStudents.map((st) => {
                const isSelected = st.id === selectedStudentId;
                const isAbs = absentSet.has(st.id);
                const ws = classroomLive.workStatusByStudentId?.[st.id] ?? 'idle';
                const b = classroomLive.behaviorByStudentId[st.id] ?? 'green';
                const bMeta = BEHAVIOR_OPTIONS.find((o) => o.id === b) ?? BEHAVIOR_OPTIONS[0];
                const h = st.houseId ? houseById.get(st.houseId) : undefined;
                const pts = classroomLive.pointsByStudentId?.[st.id] ?? 0;
                const seatNum = resolvedSeats[st.id];

                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(st.id);
                      setPopoverAnchor(null);
                    }}
                    className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#EDF2FC] border-[#2451B2]'
                        : 'bg-white hover:bg-[#EFECE5]/60 border-[#E6E1D8]'
                    } ${isAbs ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isAbs ? 'bg-[#7C8799]' : bMeta.dotClass
                        }`}
                        title={isAbs ? 'Absent(e)' : bMeta.label}
                      />
                      <span className="text-xs font-medium text-[#1A2230] truncate">
                        {st.firstName} {st.lastName.charAt(0)}.
                      </span>
                      {h && (
                        <span
                          style={{ backgroundColor: h.colorHex }}
                          className="w-2 h-2 rounded-full shrink-0"
                          title={h.name}
                        />
                      )}
                      {isAbs && (
                        <span className="text-[10px] font-semibold text-[#B86B11]">Abs.</span>
                      )}
                      {!isAbs && ws === 'done' && (
                        <Check className="w-3 h-3 text-[#1D7A52] shrink-0" />
                      )}
                      {!isAbs && ws === 'help' && (
                        <HelpCircle className="w-3 h-3 text-[#2451B2] shrink-0" />
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-medium tabular-nums">
                      {typeof seatNum === 'number' && (
                        <span className="text-[#7C8799]">#{seatNum + 1}</span>
                      )}
                      <span
                        className={
                          pts > 0
                            ? 'text-[#1D7A52] font-semibold'
                            : pts < 0
                              ? 'text-[#C23B3B] font-semibold'
                              : 'text-[#7C8799]'
                        }
                      >
                        {pts > 0 ? `+${pts}` : pts}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmResetOpen}
        title="Remettre toute la classe en vert ?"
        description="Les pastilles de comportement de tous les élèves seront réinitialisées à « Vert ». Les points accumulés et les Maisons restent inchangés."
        confirmLabel="Tout remettre en vert"
        tone="warning"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={executeResetAllGreen}
      />
    </div>
  );
}
