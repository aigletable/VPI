import { useMemo, useRef, useState, type DragEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowUpDown,
  Eraser,
  GripHorizontal,
  Grid2X2,
  LayoutGrid,
  Plus,
  Shuffle,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { createId } from '../../data/defaultWorkspace';
import { getVpiStudentDisplayName } from '../../data/studentsData';
import type {
  ClassHouse,
  ClassroomSeatingPlan,
  SeatingDeskSlot,
  StudentProfile,
} from '../../types/workspace';
import { StudentAvatar } from './HouseEmblem';

interface SeatingPlanTabProps {
  students: StudentProfile[];
  houses: ClassHouse[];
  seatingPlan?: ClassroomSeatingPlan;
  onChangeSeatingPlan: (next: ClassroomSeatingPlan) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function buildHouseIslandsPlan(
  houses: ClassHouse[],
  students: StudentProfile[],
  boardPosition: 'top' | 'bottom'
): ClassroomSeatingPlan {
  const list = houses.length > 0 ? houses : [];
  const cols = list.length <= 2 ? 2 : list.length <= 4 ? 2 : 3;
  const desks: SeatingDeskSlot[] = list.map((h, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const totalRows = Math.max(1, Math.ceil(list.length / cols));
    const x = cols === 2 ? (col === 0 ? 12 : 55) : 6 + col * 31;
    const y = totalRows === 1 ? 26 : row === 0 ? 14 : 54;
    const members = students.filter((s) => s.houseId === h.id).map((s) => s.id);
    return {
      id: createId('desk'),
      label: h.name,
      x,
      y,
      capacity: Math.max(4, members.length),
      houseId: h.id,
      studentIds: members,
    };
  });

  return {
    layoutName: 'Îlots par Maisons',
    boardPosition,
    desks,
    updatedAt: new Date().toISOString(),
  };
}

function buildPresetPlan(
  preset: 'islands4' | 'pairs' | 'u_shape',
  students: StudentProfile[],
  boardPosition: 'top' | 'bottom'
): ClassroomSeatingPlan {
  const sortedIds = [...students]
    .sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr'))
    .map((s) => s.id);

  if (preset === 'islands4') {
    const count = Math.max(4, Math.ceil(Math.max(1, sortedIds.length) / 4));
    const cols = count <= 4 ? 2 : 3;
    const rows = Math.ceil(count / cols);
    const desks: SeatingDeskSlot[] = Array.from({ length: count }, (_, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = cols === 2 ? (col === 0 ? 14 : 56) : 6 + col * 31;
      const y = rows <= 2 ? (row === 0 ? 15 : 54) : 8 + row * 28;
      return {
        id: createId('desk'),
        label: `Îlot ${idx + 1}`,
        x,
        y,
        capacity: 4,
        studentIds: sortedIds.slice(idx * 4, idx * 4 + 4),
      };
    });
    return {
      layoutName: 'Îlots de 4',
      boardPosition,
      desks,
      updatedAt: new Date().toISOString(),
    };
  }

  if (preset === 'pairs') {
    const count = Math.max(6, Math.ceil(Math.max(1, sortedIds.length) / 2));
    const cols = 3;
    const rows = Math.ceil(count / cols);
    const desks: SeatingDeskSlot[] = Array.from({ length: count }, (_, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 6 + col * 31;
      const y = rows <= 3 ? 12 + row * 27 : 8 + row * 21;
      return {
        id: createId('desk'),
        label: `Binôme ${idx + 1}`,
        x,
        y,
        capacity: 2,
        studentIds: sortedIds.slice(idx * 2, idx * 2 + 2),
      };
    });
    return {
      layoutName: 'Binômes (rangées)',
      boardPosition,
      desks,
      updatedAt: new Date().toISOString(),
    };
  }

  // Plan en U (5 grands pôles autour de la salle)
  const uCoords = [
    { label: 'Aile gauche (fond)', x: 6, y: 18, capacity: 4 },
    { label: 'Aile gauche (devant)', x: 6, y: 54, capacity: 4 },
    { label: 'Fond central', x: 38, y: 12, capacity: 4 },
    { label: 'Aile droite (fond)', x: 70, y: 18, capacity: 4 },
    { label: 'Aile droite (devant)', x: 70, y: 54, capacity: 4 },
  ];
  const desks: SeatingDeskSlot[] = uCoords.map((pos, idx) => ({
    id: createId('desk'),
    label: pos.label,
    x: pos.x,
    y: pos.y,
    capacity: pos.capacity,
    studentIds: sortedIds.slice(idx * 4, idx * 4 + 4),
  }));

  return {
    layoutName: 'Plan en U',
    boardPosition,
    desks,
    updatedAt: new Date().toISOString(),
  };
}

export function SeatingPlanTab({
  students,
  houses,
  seatingPlan,
  onChangeSeatingPlan,
}: SeatingPlanTabProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragDeskRef = useRef<{
    deskId: string;
    startX: number;
    startY: number;
    origXPct: number;
    origYPct: number;
  } | null>(null);

  const [dragOverDeskId, setDragOverDeskId] = useState<string | null>(null);
  const [editingDeskId, setEditingDeskId] = useState<string | null>(null);

  const activePlan = useMemo(() => {
    if (seatingPlan && seatingPlan.desks.length > 0) return seatingPlan;
    return buildHouseIslandsPlan(houses, students, seatingPlan?.boardPosition ?? 'top');
  }, [seatingPlan, houses, students]);

  const commitPlan = (next: ClassroomSeatingPlan) => {
    onChangeSeatingPlan({
      ...next,
      updatedAt: new Date().toISOString(),
    });
  };

  const studentsById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const placedStudentIds = useMemo(() => {
    const set = new Set<string>();
    for (const d of activePlan.desks) {
      for (const sid of d.studentIds) set.add(sid);
    }
    return set;
  }, [activePlan.desks]);

  const unplacedStudents = useMemo(
    () =>
      [...students]
        .filter((s) => !placedStudentIds.has(s.id))
        .sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr')),
    [students, placedStudentIds]
  );

  const handleAssignStudentToDesk = (studentId: string, targetDeskId: string) => {
    const nextDesks = activePlan.desks.map((desk) => {
      const without = desk.studentIds.filter((id) => id !== studentId);
      if (desk.id !== targetDeskId) {
        return { ...desk, studentIds: without };
      }
      const nextIds = [...without, studentId];
      return {
        ...desk,
        studentIds: nextIds,
        capacity: Math.max(desk.capacity, nextIds.length),
      };
    });
    commitPlan({ ...activePlan, desks: nextDesks });
  };

  const handleRemoveStudentFromDesks = (studentId: string) => {
    const nextDesks = activePlan.desks.map((desk) => ({
      ...desk,
      studentIds: desk.studentIds.filter((id) => id !== studentId),
    }));
    commitPlan({ ...activePlan, desks: nextDesks });
  };

  const handleAddDesk = () => {
    const idx = activePlan.desks.length + 1;
    const newDesk: SeatingDeskSlot = {
      id: createId('desk'),
      label: `Îlot ${idx}`,
      x: clamp(20 + ((idx * 11) % 50), 6, 72),
      y: clamp(20 + ((idx * 13) % 45), 10, 72),
      capacity: 4,
      studentIds: [],
    };
    commitPlan({ ...activePlan, desks: [...activePlan.desks, newDesk] });
  };

  const handleDeleteDesk = (deskId: string) => {
    commitPlan({
      ...activePlan,
      desks: activePlan.desks.filter((d) => d.id !== deskId),
    });
    if (editingDeskId === deskId) setEditingDeskId(null);
  };

  const handleUpdateDesk = (deskId: string, patch: Partial<SeatingDeskSlot>) => {
    commitPlan({
      ...activePlan,
      desks: activePlan.desks.map((d) => (d.id === deskId ? { ...d, ...patch } : d)),
    });
  };

  const handleShuffleSeats = () => {
    if (activePlan.desks.length === 0 || students.length === 0) return;
    const shuffled = [...students].map((s) => s.id);
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const totalCapacity = activePlan.desks.reduce((acc, d) => acc + d.capacity, 0);
    const nextDesks = activePlan.desks.map((d) => ({ ...d, studentIds: [] as string[] }));

    let cursor = 0;
    for (const stuId of shuffled) {
      if (cursor < totalCapacity) {
        // remplir selon capacité
        let placed = false;
        for (const desk of nextDesks) {
          if (desk.studentIds.length < desk.capacity) {
            desk.studentIds.push(stuId);
            placed = true;
            cursor += 1;
            break;
          }
        }
        if (placed) continue;
      }
      // sinon répartir en round-robin
      const idx = shuffled.indexOf(stuId) % nextDesks.length;
      nextDesks[idx].studentIds.push(stuId);
      nextDesks[idx].capacity = Math.max(nextDesks[idx].capacity, nextDesks[idx].studentIds.length);
    }

    commitPlan({ ...activePlan, desks: nextDesks });
  };

  const handleClearAllSeats = () => {
    commitPlan({
      ...activePlan,
      desks: activePlan.desks.map((d) => ({ ...d, studentIds: [] })),
    });
  };

  // Dragging de table (pointer capture)
  const handleDeskPointerDown = (
    e: ReactPointerEvent<HTMLDivElement>,
    desk: SeatingDeskSlot
  ) => {
    if ((e.target as HTMLElement).closest('button, input, select')) return;
    e.preventDefault();
    dragDeskRef.current = {
      deskId: desk.id,
      startX: e.clientX,
      startY: e.clientY,
      origXPct: desk.x,
      origYPct: desk.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleDeskPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragDeskRef.current || !boardRef.current) return;
    const rect = boardRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxPct = ((e.clientX - dragDeskRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragDeskRef.current.startY) / rect.height) * 100;

    const nextX = Math.round(clamp(dragDeskRef.current.origXPct + dxPct, 2, 74));
    const nextY = Math.round(clamp(dragDeskRef.current.origYPct + dyPct, 4, 78));

    const targetId = dragDeskRef.current.deskId;
    commitPlan({
      ...activePlan,
      desks: activePlan.desks.map((d) =>
        d.id === targetId ? { ...d, x: nextX, y: nextY } : d
      ),
    });
  };

  const handleDeskPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragDeskRef.current) return;
    dragDeskRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleStudentDragStart = (e: DragEvent, studentId: string) => {
    e.dataTransfer.setData('text/plain', studentId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const boardBanner = (
    <div className="mx-auto w-72 rounded-xl bg-emerald-900 text-emerald-50 border-2 border-amber-700/60 py-1.5 px-4 text-center text-xs font-extrabold uppercase tracking-widest shadow-xs shrink-0">
      Tableau / VPI de la classe
    </div>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 gap-3 overflow-hidden">
      {/* Barre de dispositions rapides */}
      <div className="no-print shrink-0 bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs font-extrabold text-slate-500 mr-1 flex items-center gap-1">
            <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
            Dispositions :
          </span>
          <button
            type="button"
            onClick={() =>
              commitPlan(
                buildHouseIslandsPlan(houses, students, activePlan.boardPosition)
              )
            }
            className="px-2.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-extrabold cursor-pointer"
          >
            Îlots par Maisons
          </button>
          <button
            type="button"
            onClick={() =>
              commitPlan(buildPresetPlan('islands4', students, activePlan.boardPosition))
            }
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Îlots de 4
          </button>
          <button
            type="button"
            onClick={() =>
              commitPlan(buildPresetPlan('pairs', students, activePlan.boardPosition))
            }
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Binômes
          </button>
          <button
            type="button"
            onClick={() =>
              commitPlan(buildPresetPlan('u_shape', students, activePlan.boardPosition))
            }
            className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Plan en U
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() =>
              commitPlan({
                ...activePlan,
                boardPosition: activePlan.boardPosition === 'top' ? 'bottom' : 'top',
              })
            }
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="Inverser vue élève / vue bureau enseignant"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-indigo-600" />
            <span>Tableau en {activePlan.boardPosition === 'top' ? 'haut' : 'bas'}</span>
          </button>

          <button
            type="button"
            onClick={handleShuffleSeats}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5 text-emerald-600" />
            <span>Mélanger</span>
          </button>

          <button
            type="button"
            onClick={handleClearAllSeats}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Vider</span>
          </button>

          <button
            type="button"
            onClick={handleAddDesk}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ Îlot</span>
          </button>
        </div>
      </div>

      {/* Corps : Élèves à placer (gauche) + Plateau interactif (droite) */}
      <div className="flex-1 min-h-0 flex gap-3 overflow-hidden">
        {/* Colonne élèves à placer */}
        <aside
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverDeskId('reserve');
          }}
          onDragLeave={() => setDragOverDeskId((p) => (p === 'reserve' ? null : p))}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverDeskId(null);
            const sid = e.dataTransfer.getData('text/plain');
            if (sid) handleRemoveStudentFromDesks(sid);
          }}
          className={`no-print w-64 shrink-0 rounded-2xl border bg-white flex flex-col overflow-hidden ${
            dragOverDeskId === 'reserve' ? 'border-indigo-500 ring-2 ring-indigo-300' : 'border-slate-200'
          }`}
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-indigo-600" />
              À placer ({unplacedStudents.length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
            {unplacedStudents.length === 0 ? (
              <div className="text-center py-8 px-3 text-xs font-semibold text-emerald-700 bg-emerald-50/70 rounded-xl border border-emerald-200">
                Tous les élèves sont installés sur le plan !
              </div>
            ) : (
              unplacedStudents.map((stu) => {
                const house = houses.find((h) => h.id === stu.houseId);
                return (
                  <div
                    key={stu.id}
                    draggable
                    onDragStart={(e) => handleStudentDragStart(e, stu.id)}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 cursor-grab active:cursor-grabbing hover:border-indigo-400 hover:bg-indigo-50/40"
                  >
                    <StudentAvatar student={stu} allStudents={students} house={house} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {getVpiStudentDisplayName(stu, students)}
                      </div>
                      {house && (
                        <div
                          style={{ color: house.colorHex }}
                          className="text-[10px] font-bold truncate"
                        >
                          {house.name}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-2.5 border-t border-slate-100 text-[11px] text-slate-500 bg-slate-50/60">
            Glissez les élèves sur les îlots, et déplacez les îlots par leur poignée.
          </div>
        </aside>

        {/* Plateau de la salle de classe */}
        <div className="flex-1 min-h-0 flex flex-col rounded-3xl border border-slate-200 bg-slate-50 p-4 gap-3 overflow-hidden">
          {activePlan.boardPosition === 'top' && boardBanner}

          <div
            ref={boardRef}
            className="relative flex-1 min-h-[420px] rounded-2xl border-2 border-dashed border-slate-300 bg-white/80 overflow-auto"
            style={{
              backgroundImage:
                'radial-gradient(circle, #cbd5e1 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          >
            {activePlan.desks.map((desk) => {
              const deskHouse = houses.find((h) => h.id === desk.houseId);
              const isDropOver = dragOverDeskId === desk.id;
              const isEditing = editingDeskId === desk.id;
              const occupants = desk.studentIds
                .map((id) => studentsById.get(id))
                .filter((s): s is StudentProfile => Boolean(s));

              return (
                <div
                  key={desk.id}
                  style={{
                    left: `${desk.x}%`,
                    top: `${desk.y}%`,
                    borderColor: isDropOver
                      ? '#4f46e5'
                      : deskHouse
                        ? deskHouse.colorHex
                        : undefined,
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverDeskId(desk.id);
                  }}
                  onDragLeave={() => setDragOverDeskId((p) => (p === desk.id ? null : p))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverDeskId(null);
                    const sid = e.dataTransfer.getData('text/plain');
                    if (sid) handleAssignStudentToDesk(sid, desk.id);
                  }}
                  className={`absolute w-56 sm:w-64 rounded-2xl border-2 bg-white shadow-md transition-shadow flex flex-col ${
                    isDropOver ? 'ring-4 ring-indigo-400/30 shadow-xl z-20' : 'border-slate-300 z-10'
                  }`}
                >
                  {/* Poignée déplaçable */}
                  <div
                    onPointerDown={(e) => handleDeskPointerDown(e, desk)}
                    onPointerMove={handleDeskPointerMove}
                    onPointerUp={handleDeskPointerUp}
                    style={
                      deskHouse
                        ? { backgroundColor: `${deskHouse.colorHex}18` }
                        : undefined
                    }
                    className="flex items-center justify-between gap-1.5 px-3 py-2 border-b border-slate-200 bg-slate-50 rounded-t-2xl cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <GripHorizontal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-xs font-black text-slate-900 truncate">
                        {desk.label}
                      </span>
                    </div>

                    <div className="no-print flex items-center gap-1 shrink-0">
                      <span className="text-[10px] font-extrabold text-slate-500">
                        {occupants.length}/{desk.capacity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingDeskId(isEditing ? null : desk.id)
                        }
                        className="p-1 rounded-md text-slate-400 hover:bg-white hover:text-indigo-700 cursor-pointer"
                        title="Réglages de cet îlot"
                      >
                        <Grid2X2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDesk(desk.id)}
                        className="p-1 rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        title="Supprimer cet îlot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Mini-éditeur de l'îlot */}
                  {isEditing && (
                    <div className="no-print p-2.5 border-b border-slate-200 bg-indigo-50/50 space-y-2 text-xs">
                      <input
                        value={desk.label}
                        onChange={(e) =>
                          handleUpdateDesk(desk.id, { label: e.target.value })
                        }
                        className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold"
                        placeholder="Nom de l'îlot"
                      />
                      <div className="flex items-center gap-1.5">
                        <select
                          value={desk.houseId ?? ''}
                          onChange={(e) =>
                            handleUpdateDesk(desk.id, {
                              houseId: e.target.value || undefined,
                            })
                          }
                          className="flex-1 px-2 py-1 rounded-lg border border-slate-300 bg-white font-semibold"
                        >
                          <option value="">Couleur neutre</option>
                          {houses.map((h) => (
                            <option key={h.id} value={h.id}>
                              {h.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={desk.capacity}
                          onChange={(e) =>
                            handleUpdateDesk(desk.id, {
                              capacity: Number(e.target.value) || 4,
                            })
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white font-bold"
                        >
                          {[1, 2, 4, 6, 8].map((cap) => (
                            <option key={cap} value={cap}>
                              {cap} pl.
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Élèves placés sur cette table */}
                  <div className="p-2.5 flex flex-wrap gap-1.5 min-h-14">
                    {occupants.length === 0 ? (
                      <div className="w-full py-2 text-center text-[11px] font-semibold text-slate-400">
                        Déposer des élèves ici
                      </div>
                    ) : (
                      occupants.map((stu) => {
                        const stuHouse = houses.find((h) => h.id === stu.houseId);
                        return (
                          <div
                            key={stu.id}
                            draggable
                            onDragStart={(e) => handleStudentDragStart(e, stu.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 cursor-grab active:cursor-grabbing group"
                          >
                            <StudentAvatar
                              student={stu}
                              allStudents={students}
                              house={stuHouse}
                              size="xs"
                            />
                            <span className="text-xs font-extrabold text-slate-900">
                              {getVpiStudentDisplayName(stu, students)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveStudentFromDesks(stu.id)}
                              className="no-print text-slate-300 hover:text-rose-600 cursor-pointer"
                              title="Retirer de la table"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {activePlan.boardPosition === 'bottom' && boardBanner}
        </div>
      </div>
    </div>
  );
}
