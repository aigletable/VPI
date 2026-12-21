import { useMemo, useState, type DragEvent, type FormEvent } from 'react';
import {
  Award,
  Camera,
  Crown,
  ImagePlus,
  Minus,
  Monitor,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { createId } from '../../data/defaultWorkspace';
import { getVpiStudentDisplayName } from '../../data/studentsData';
import { playTimerSound } from '../../services/soundEffects';
import * as storageClient from '../../services/storageClient';
import type { ClassHouse, StudentProfile } from '../../types/workspace';
import {
  HOUSE_COLOR_SWATCHES,
  HOUSE_EMBLEM_OPTIONS,
  HouseEmblem,
  StudentAvatar,
} from './HouseEmblem';

interface HousesDashboardTabProps {
  houses: ClassHouse[];
  students: StudentProfile[];
  onChangeHouses: (next: ClassHouse[]) => void;
  onAssignStudentHouse: (studentId: string, houseId: string | undefined) => void;
  onDistributeUnassigned: () => void;
  onToast?: (kind: 'info' | 'error', text: string) => void;
}

export function HousesDashboardTab({
  houses,
  students,
  onChangeHouses,
  onAssignStudentHouse,
  onDistributeUnassigned,
  onToast,
}: HousesDashboardTabProps) {
  const [vpiProjection, setVpiProjection] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [dragOverHouseId, setDragOverHouseId] = useState<string | null>(null);
  const [houseModalOpen, setHouseModalOpen] = useState(false);
  const [editingHouse, setEditingHouse] = useState<ClassHouse | null>(null);

  const rankedHouses = useMemo(
    () => [...houses].sort((a, b) => b.points - a.points),
    [houses]
  );

  const topPoints = rankedHouses[0]?.points ?? 0;

  const unassignedStudents = useMemo(() => {
    const validHouseIds = new Set(houses.map((h) => h.id));
    return [...students]
      .filter((s) => !s.houseId || !validHouseIds.has(s.houseId))
      .sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr'));
  }, [students, houses]);

  const studentsByHouse = useMemo(() => {
    const map = new Map<string, StudentProfile[]>();
    for (const h of houses) map.set(h.id, []);
    for (const s of students) {
      if (s.houseId && map.has(s.houseId)) {
        map.get(s.houseId)!.push(s);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr'));
    }
    return map;
  }, [houses, students]);

  const handleAdjustPoints = (houseId: string, delta: number) => {
    onChangeHouses(
      houses.map((h) =>
        h.id === houseId ? { ...h, points: Math.max(0, h.points + delta) } : h
      )
    );
    if (delta > 0 && soundEnabled) {
      playTimerSound('chime');
    }
  };

  const handleResetAllPoints = () => {
    onChangeHouses(houses.map((h) => ({ ...h, points: 0 })));
  };

  const handleDragStartStudent = (e: DragEvent, studentId: string) => {
    e.dataTransfer.setData('text/plain', studentId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handlePickHouseImage = async (houseId: string) => {
    try {
      const files = await storageClient.pickFiles();
      if (files.length === 0) return;
      const imageAsset = files.find((f) => f.kind === 'image');
      if (!imageAsset) {
        onToast?.(
          'error',
          'Veuillez sélectionner une image (PNG, JPG ou WebP) pour cette Maison.'
        );
        return;
      }
      onChangeHouses(
        houses.map((h) =>
          h.id === houseId ? { ...h, imageFileName: imageAsset.storedFileName } : h
        )
      );
      const targetName = houses.find((h) => h.id === houseId)?.name ?? 'Maison';
      onToast?.('info', `Image enregistrée pour « ${targetName} ».`);
    } catch (err) {
      onToast?.('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleDropOnHouse = async (e: DragEvent, houseId: string | undefined) => {
    e.preventDefault();
    setDragOverHouseId(null);

    if (houseId && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      try {
        const { imported, errors } = await storageClient.importDroppedFiles(e.dataTransfer.files);
        const imageAsset = imported.find((f) => f.kind === 'image');
        if (imageAsset) {
          onChangeHouses(
            houses.map((h) =>
              h.id === houseId ? { ...h, imageFileName: imageAsset.storedFileName } : h
            )
          );
          const targetName = houses.find((h) => h.id === houseId)?.name ?? 'Maison';
          onToast?.('info', `Image mise à jour pour « ${targetName} ».`);
        } else if (errors.length > 0) {
          onToast?.('error', errors[0]);
        } else {
          onToast?.('error', 'Déposez une image (PNG, JPG ou WebP) pour illustrer la Maison.');
        }
      } catch (err) {
        onToast?.('error', err instanceof Error ? err.message : String(err));
      }
      return;
    }

    const studentId = e.dataTransfer.getData('text/plain');
    if (!studentId) return;
    onAssignStudentHouse(studentId, houseId);
  };

  const handleDeleteHouse = (houseId: string) => {
    if (houses.length <= 1) return;
    onChangeHouses(houses.filter((h) => h.id !== houseId));
    setHouseModalOpen(false);
    setEditingHouse(null);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col p-4 md:p-6 gap-4 overflow-y-auto">
      {/* Barre d'actions & Coupe des Maisons */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between gap-3 flex-wrap shadow-2xs">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setVpiProjection((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              vpiProjection
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span>{vpiProjection ? 'Quitter Projection VPI' : 'Projection VPI'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            title={soundEnabled ? 'Couper le carillon des points' : 'Activer le carillon'}
            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-indigo-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {!vpiProjection && unassignedStudents.length > 0 && (
            <button
              type="button"
              onClick={onDistributeUnassigned}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Répartir les {unassignedStudents.length} sans maison</span>
            </button>
          )}
        </div>

        {!vpiProjection && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleResetAllPoints}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Remettre à 0</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingHouse(null);
                setHouseModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle Maison</span>
            </button>
          </div>
        )}
      </div>

      {/* Podium classement rapide */}
      <div className="bg-white border border-[#E6E1D8] text-[#1A2230] rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-3.5 flex-wrap">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#B86B11]" />
            <h2 className="text-sm sm:text-base font-semibold">
              Coupe des Maisons — Classement en direct
            </h2>
          </div>
          <span className="text-xs font-medium text-[#535E70]">
            Glissez-déposez les élèves d’une Maison à une autre
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {rankedHouses.map((house, rankIdx) => {
            const isLeader = topPoints > 0 && house.points === topPoints;
            const membersCount = (studentsByHouse.get(house.id) ?? []).length;
            return (
              <div
                key={house.id}
                style={{ borderTopColor: house.colorHex, borderTopWidth: '3px' }}
                className="rounded-xl bg-[#FBF9F5] border border-[#E6E1D8] px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xs font-semibold text-[#7C8799] w-4 tabular-nums">
                    {rankIdx + 1}.
                  </span>
                  <HouseEmblem
                    emblem={house.emblem}
                    colorHex={house.colorHex}
                    imageFileName={house.imageFileName}
                    alt={house.name}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1A2230] truncate flex items-center gap-1">
                      <span className="truncate">{house.name}</span>
                      {isLeader && <Crown className="w-3.5 h-3.5 text-[#B86B11] shrink-0" />}
                    </div>
                    <div className="text-[11px] text-[#535E70]">
                      {membersCount} élève{membersCount > 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
                <span className="text-lg font-bold tabular-nums text-[#1A2230] shrink-0">
                  {house.points}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Grille des cartes de Maisons */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {houses.map((house) => {
          const members = studentsByHouse.get(house.id) ?? [];
          const goal = house.goalPoints && house.goalPoints > 0 ? house.goalPoints : 100;
          const progressPct = Math.min(100, Math.round((house.points / goal) * 100));
          const isLeader = topPoints > 0 && house.points === topPoints;
          const isDragOver = dragOverHouseId === house.id;

          return (
            <section
              key={house.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverHouseId(house.id);
              }}
              onDragLeave={() => setDragOverHouseId((prev) => (prev === house.id ? null : prev))}
              onDrop={(e) => void handleDropOnHouse(e, house.id)}
              style={{ borderColor: isDragOver ? house.colorHex : undefined }}
              className={`rounded-3xl bg-white border-2 p-5 shadow-xs flex flex-col justify-between gap-4 transition ${
                isDragOver ? 'ring-4 ring-indigo-500/20 bg-indigo-50/20' : 'border-slate-200'
              }`}
            >
              {/* En-tête Maison + Points */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {vpiProjection ? (
                      <HouseEmblem
                        emblem={house.emblem}
                        colorHex={house.colorHex}
                        imageFileName={house.imageFileName}
                        alt={house.name}
                        size="xl"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handlePickHouseImage(house.id)}
                        title="Cliquer pour choisir ou changer l’image de cette Maison"
                        className="relative group/emblem shrink-0 rounded-2xl cursor-pointer focus:outline-none"
                      >
                        <HouseEmblem
                          emblem={house.emblem}
                          colorHex={house.colorHex}
                          imageFileName={house.imageFileName}
                          alt={house.name}
                          size="lg"
                        />
                        <span className="no-print absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border border-slate-300 shadow-xs flex items-center justify-center text-slate-600 opacity-0 group-hover/emblem:opacity-100 transition-opacity">
                          <Camera className="w-3.5 h-3.5" />
                        </span>
                      </button>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-lg font-black text-slate-900 truncate">
                          {house.name}
                        </h3>
                        {isLeader && <Crown className="w-4 h-4 text-amber-500 shrink-0" />}
                      </div>
                      {house.motto && (
                        <p className="text-xs font-semibold text-slate-500 italic truncate">
                          « {house.motto} »
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div
                        style={{ color: house.colorHex }}
                        className="text-3xl font-black tabular-nums leading-none"
                      >
                        {house.points}
                      </div>
                      <div className="text-[10px] font-bold text-slate-400">
                        / {goal} pts
                      </div>
                    </div>

                    {!vpiProjection && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHouse(house);
                          setHouseModalOpen(true);
                        }}
                        title="Personnaliser cette Maison"
                        className="no-print p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Barre de progression collective */}
                <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${progressPct}%`, backgroundColor: house.colorHex }}
                    className="h-full rounded-full transition-all duration-300"
                  />
                </div>

                {/* Boutons rapides de points */}
                <div className="no-print flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAdjustPoints(house.id, -1)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:text-rose-700 text-xs font-black flex items-center gap-0.5 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                      <span>1</span>
                    </button>
                    {[1, 5, 10].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => handleAdjustPoints(house.id, pts)}
                        style={{ backgroundColor: house.colorHex }}
                        className="px-3 py-1.5 rounded-xl text-white text-xs font-black shadow-2xs hover:opacity-90 cursor-pointer"
                      >
                        +{pts}
                      </button>
                    ))}
                  </div>

                  <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {members.length} membre{members.length > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              {/* Trombinoscope des membres */}
              <div className="pt-3 border-t border-slate-100">
                {members.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-4 text-center text-xs font-semibold text-slate-400">
                    Glissez un élève ici pour l’intégrer à {house.name}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {members.map((stu) => (
                      <div
                        key={stu.id}
                        draggable={!vpiProjection}
                        onDragStart={(e) => handleDragStartStudent(e, stu.id)}
                        className={`inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 shadow-2xs ${
                          !vpiProjection ? 'cursor-grab active:cursor-grabbing hover:border-indigo-300' : ''
                        }`}
                      >
                        <StudentAvatar
                          student={stu}
                          allStudents={students}
                          house={house}
                          size={vpiProjection ? 'md' : 'sm'}
                        />
                        <span
                          className={`font-extrabold text-slate-900 ${
                            vpiProjection ? 'text-base' : 'text-xs'
                          }`}
                        >
                          {getVpiStudentDisplayName(stu, students)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Élèves sans maison */}
      {!vpiProjection && unassignedStudents.length > 0 && (
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setDragOverHouseId('unassigned');
          }}
          onDragLeave={() => setDragOverHouseId((prev) => (prev === 'unassigned' ? null : prev))}
          onDrop={(e) => void handleDropOnHouse(e, undefined)}
          className={`no-print rounded-3xl border-2 border-dashed p-4 space-y-2.5 ${
            dragOverHouseId === 'unassigned'
              ? 'border-indigo-400 bg-indigo-50/40'
              : 'border-slate-300 bg-white'
          }`}
        >
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Élèves sans maison ({unassignedStudents.length}) — glissez vers une Maison ci-dessus
          </div>
          <div className="flex flex-wrap gap-2">
            {unassignedStudents.map((stu) => (
              <div
                key={stu.id}
                draggable
                onDragStart={(e) => handleDragStartStudent(e, stu.id)}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 cursor-grab active:cursor-grabbing hover:border-indigo-300"
              >
                <StudentAvatar student={stu} allStudents={students} size="sm" showHouseRing={false} />
                <span className="text-xs font-extrabold text-slate-800">
                  {getVpiStudentDisplayName(stu, students)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modale Création / Édition Maison */}
      {houseModalOpen && (
        <HouseFormModal
          initialHouse={editingHouse}
          canDelete={houses.length > 1 && Boolean(editingHouse)}
          onClose={() => {
            setHouseModalOpen(false);
            setEditingHouse(null);
          }}
          onDelete={() => editingHouse && handleDeleteHouse(editingHouse.id)}
          onSave={(draft) => {
            if (editingHouse) {
              onChangeHouses(houses.map((h) => (h.id === draft.id ? draft : h)));
            } else {
              onChangeHouses([...houses, draft]);
            }
            setHouseModalOpen(false);
            setEditingHouse(null);
          }}
        />
      )}
    </div>
  );
}

function HouseFormModal({
  initialHouse,
  canDelete,
  onClose,
  onDelete,
  onSave,
}: {
  initialHouse: ClassHouse | null;
  canDelete: boolean;
  onClose: () => void;
  onDelete: () => void;
  onSave: (house: ClassHouse) => void;
}) {
  const [name, setName] = useState(initialHouse?.name ?? '');
  const [motto, setMotto] = useState(initialHouse?.motto ?? '');
  const [emblem, setEmblem] = useState(initialHouse?.emblem ?? 'lion');
  const [imageFileName, setImageFileName] = useState<string | undefined>(
    initialHouse?.imageFileName
  );
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [colorHex, setColorHex] = useState(initialHouse?.colorHex ?? HOUSE_COLOR_SWATCHES[0]);
  const [points, setPoints] = useState(String(initialHouse?.points ?? 0));
  const [goalPoints, setGoalPoints] = useState(String(initialHouse?.goalPoints ?? 100));

  const handlePickImage = async () => {
    setImageError(null);
    try {
      const files = await storageClient.pickFiles();
      if (files.length === 0) return;
      const imageAsset = files.find((f) => f.kind === 'image');
      if (!imageAsset) {
        setImageError('Sélectionnez une image (PNG, JPG ou WebP).');
        return;
      }
      setImageFileName(imageAsset.storedFileName);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDropImage = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingImage(false);
    setImageError(null);
    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
    try {
      const { imported, errors } = await storageClient.importDroppedFiles(e.dataTransfer.files);
      const imageAsset = imported.find((f) => f.kind === 'image');
      if (imageAsset) {
        setImageFileName(imageAsset.storedFileName);
      } else if (errors.length > 0) {
        setImageError(errors[0]);
      } else {
        setImageError('Déposez un fichier image (PNG, JPG ou WebP).');
      }
    } catch (err) {
      setImageError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: initialHouse?.id ?? createId('house'),
      name: name.trim(),
      motto: motto.trim() || undefined,
      emblem,
      imageFileName,
      colorHex,
      points: Math.max(0, Number(points) || 0),
      goalPoints: Math.max(10, Number(goalPoints) || 100),
    });
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 className="text-lg font-extrabold text-slate-900">
            {initialHouse ? `Personnaliser « ${initialHouse.name} »` : 'Nouvelle Maison'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="flex items-center gap-3">
            <HouseEmblem
              emblem={emblem}
              colorHex={colorHex}
              imageFileName={imageFileName}
              alt={name || 'Aperçu Maison'}
              size="lg"
            />
            <div className="flex-1">
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Nom de la Maison
              </label>
              <input
                autoFocus
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. Les Loups d’Argent"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Devise (optionnelle)
            </label>
            <input
              value={motto}
              onChange={(e) => setMotto(e.target.value)}
              placeholder="Ex. Entraide, lecture et esprit d’équipe"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
              Image personnalisée de la Maison (optionnelle)
            </label>
            <div
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes('Files')) return;
                e.preventDefault();
                e.stopPropagation();
                setIsDraggingImage(true);
              }}
              onDragLeave={() => setIsDraggingImage(false)}
              onDrop={(e) => void handleDropImage(e)}
              className={`rounded-2xl border-2 border-dashed p-3 transition-colors flex items-center justify-between gap-3 flex-wrap ${
                isDraggingImage
                  ? 'border-indigo-500 bg-indigo-50'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="text-xs font-semibold text-slate-600 min-w-0">
                PNG, JPG ou WebP — ou glissez une image ici.
                <div className="text-[11px] text-slate-400 font-medium">
                  L&apos;image remplace l&apos;icône du blason.
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handlePickImage()}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{imageFileName ? 'Changer…' : 'Choisir une image…'}</span>
                </button>

                {imageFileName && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageFileName(undefined);
                      setImageError(null);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
                  >
                    Retirer l&apos;image
                  </button>
                )}
              </div>
            </div>
            {imageError && (
              <p className="mt-1.5 text-xs font-bold text-rose-600">{imageError}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
              Blason
            </label>
            <div className="flex flex-wrap gap-1.5">
              {HOUSE_EMBLEM_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEmblem(opt.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    emblem === opt.id
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <HouseEmblem emblem={opt.id} colorHex={colorHex} size="sm" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
              Couleur
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {HOUSE_COLOR_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColorHex(hex)}
                  style={{ backgroundColor: hex }}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                    colorHex === hex ? 'border-slate-900 scale-110' : 'border-white'
                  }`}
                />
              ))}
              <input
                type="color"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value)}
                className="h-7 w-9 rounded border border-slate-300 p-0.5 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Points actuels
              </label>
              <input
                type="number"
                min={0}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Objectif collectif (pts)
              </label>
              <input
                type="number"
                min={10}
                value={goalPoints}
                onChange={(e) => setGoalPoints(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between gap-2">
            {canDelete ? (
              <button
                type="button"
                onClick={onDelete}
                className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Supprimer</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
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
                Enregistrer
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
