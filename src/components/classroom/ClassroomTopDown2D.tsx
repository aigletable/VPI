import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, HelpCircle } from 'lucide-react';
import type {
  BehaviorColor,
  ClassHouse,
  ClassroomOverlayMode,
  VpiClassroomLiveStudent,
} from '../../types/workspace';
import {
  SEAT_LAYOUT,
  type ClassroomCameraCommand,
  type ClassroomHighlightFilter,
  type ClassroomPointPopup,
} from '../vpi/LofiClassroomStandby';

const BEHAVIOR_STYLE: Record<
  BehaviorColor,
  { dot: string; card: string; border: string }
> = {
  green: {
    dot: '#1D7A52',
    card: '#FFFFFF',
    border: '#E6E1D8',
  },
  yellow: {
    dot: '#EAB308',
    card: '#FEFCE8',
    border: '#EAB308',
  },
  orange: {
    dot: '#F97316',
    card: '#FFF7ED',
    border: '#F97316',
  },
  red: {
    dot: '#C23B3B',
    card: '#FDEEEE',
    border: '#C23B3B',
  },
};

interface ClassroomTopDown2DProps {
  houses: ClassHouse[];
  liveStudents: VpiClassroomLiveStudent[];
  overlayMode: ClassroomOverlayMode | 'none';
  showNames: boolean;
  hideBehaviorColors?: boolean;
  highlightBehaviorFilter?: ClassroomHighlightFilter;
  highlightHouseId?: string | 'all';
  selectedStudentId?: string | null;
  swapMode?: boolean;
  pointPopups?: ClassroomPointPopup[];
  enableCameraControls?: boolean;
  cameraCommand?: ClassroomCameraCommand | null;
  readOnlyVpi?: boolean;
  onZoomPercentChange?: (pct: number) => void;
  onSelectStudent?: (studentId: string | null, anchor?: { x: number; y: number }) => void;
  onClickSeat?: (seatIndex: number) => void;
  onMoveSeat?: (fromSeatIndex: number, toSeatIndex: number) => void;
}

export function ClassroomTopDown2D({
  liveStudents,
  overlayMode,
  showNames,
  hideBehaviorColors = false,
  highlightBehaviorFilter = 'all',
  highlightHouseId = 'all',
  selectedStudentId = null,
  swapMode = false,
  pointPopups = [],
  enableCameraControls = true,
  cameraCommand = null,
  readOnlyVpi = false,
  onZoomPercentChange,
  onSelectStudent,
  onClickSeat,
  onMoveSeat,
}: ClassroomTopDown2DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [dragSeat, setDragSeat] = useState<{
    fromSeat: number;
    targetSeat: number | null;
  } | null>(null);
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const liveBySeat = useMemo(() => {
    const map = new Map<number, VpiClassroomLiveStudent>();
    liveStudents.forEach((ls) => map.set(ls.seatIndex, ls));
    return map;
  }, [liveStudents]);

  const showHouses = overlayMode === 'houses' || overlayMode === 'both';

  useEffect(() => {
    onZoomPercentChange?.(Math.round(zoom * 100));
  }, [zoom, onZoomPercentChange]);

  useEffect(() => {
    if (!cameraCommand) return;
    if (cameraCommand.kind === 'reset') {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else if (cameraCommand.kind === 'zoomIn') {
      setZoom((z) => Math.max(0.65, Math.min(2.4, z * 1.2)));
    } else if (cameraCommand.kind === 'zoomOut') {
      setZoom((z) => Math.max(0.65, Math.min(2.4, z / 1.2)));
    }
  }, [cameraCommand]);

  const isDimmed = (live?: VpiClassroomLiveStudent): boolean => {
    if (!live) return false;
    if (highlightHouseId !== 'all' && live.houseId !== highlightHouseId) return true;
    if (highlightBehaviorFilter !== 'all') {
      if (highlightBehaviorFilter === 'absent') return !live.absent;
      if (highlightBehaviorFilter === 'done') return live.workStatus !== 'done';
      if (highlightBehaviorFilter === 'help') return live.workStatus !== 'help';
      return live.behavior !== highlightBehaviorFilter || Boolean(live.absent);
    }
    return false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!enableCameraControls) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setZoom((z) => Math.max(0.65, Math.min(2.4, z * factor)));
  };

  const handleBackgroundPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enableCameraControls || readOnlyVpi) return;
    if (e.button !== 0 && e.button !== 1) return;
    if ((e.target as HTMLElement).closest('[data-seat-card="true"]')) return;
    panDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleBackgroundPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = panDragRef.current;
    if (!p) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    if (!p.moved && Math.hypot(dx, dy) > 4) {
      p.moved = true;
      setIsPanning(true);
    }
    if (p.moved) {
      setPan({
        x: Math.max(-600, Math.min(600, p.originX + dx)),
        y: Math.max(-420, Math.min(420, p.originY + dy)),
      });
    }
  };

  const handleBackgroundPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = panDragRef.current;
    panDragRef.current = null;
    setIsPanning(false);
    if (p) {
      try {
        if (e.currentTarget.hasPointerCapture(p.pointerId)) {
          e.currentTarget.releasePointerCapture(p.pointerId);
        }
      } catch {
        // Ignore
      }
      if (!p.moved && !swapMode && onSelectStudent) {
        onSelectStudent(null);
      }
    }
  };

  const activePopups = useMemo(() => {
    const now = Date.now();
    const map = new Map<number, number>();
    pointPopups.forEach((pop) => {
      if (now - pop.createdAt > 1800) return;
      if (typeof pop.seatIndex === 'number') {
        map.set(pop.seatIndex, pop.delta);
      } else if (pop.houseId) {
        liveStudents.forEach((ls) => {
          if (ls.houseId === pop.houseId) map.set(ls.seatIndex, pop.delta);
        });
      }
    });
    return map;
  }, [pointPopups, liveStudents]);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handleBackgroundPointerDown}
      onPointerMove={handleBackgroundPointerMove}
      onPointerUp={handleBackgroundPointerUp}
      onPointerCancel={() => {
        panDragRef.current = null;
        setIsPanning(false);
      }}
      className={`relative flex-1 w-full h-full min-h-0 overflow-hidden bg-[#F6F4EF] flex items-center justify-center select-none ${
        isPanning
          ? 'cursor-grabbing'
          : enableCameraControls && !readOnlyVpi
            ? 'cursor-grab'
            : 'cursor-default'
      }`}
    >
      {/* Grille architecturale discrète */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: 'radial-gradient(#D1C9BC 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* Salle 2D vue du dessus zoomable et déplaçable */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
        }}
        className="relative w-[min(94%,1040px)] aspect-[100/98] max-h-[92%] rounded-2xl bg-[#FAF7F1] border-2 border-[#D1C9BC] shadow-md transition-transform duration-75"
      >
        {/* Repères architecturaux discrets */}
        <div className="pointer-events-none absolute top-[2%] left-[12%] w-[24%] h-[9%] rounded-lg bg-[#EFECE5] border border-[#E6E1D8] flex items-center justify-center text-[10px] font-medium text-[#7C8799]">
          Coin PC
        </div>
        <div className="pointer-events-none absolute top-[15%] left-[18%] w-[18%] h-[13%] rounded-full bg-[#EFECE5] border border-[#E6E1D8] flex items-center justify-center text-[10px] font-medium text-[#7C8799]">
          Table ronde
        </div>
        <div className="pointer-events-none absolute top-[3%] left-[44%] w-[12%] h-[23%] rounded-lg bg-[#EFECE5] border border-[#E6E1D8] flex items-center justify-center text-[10px] font-medium text-[#7C8799] text-center px-1">
          Bibliothèque
        </div>
        <div className="pointer-events-none absolute top-[18%] right-[14%] w-[20%] h-[11%] rounded-lg bg-[#EFECE5]/80 border border-dashed border-[#D1C9BC] flex items-center justify-center text-[10px] font-medium text-[#7C8799]">
          Coin lecture
        </div>

        {/* Allée centrale */}
        <div className="pointer-events-none absolute top-[34%] bottom-[16%] left-[41.5%] w-[6%] border-x border-dashed border-[#E6E1D8] flex items-center justify-center">
          <span className="text-[9px] font-medium uppercase tracking-widest text-[#9CA3AF] -rotate-90 whitespace-nowrap">
            Allée
          </span>
        </div>

        {/* Avant de la classe : Tableau blanc, VPI, Bureau Prof */}
        <div className="pointer-events-none absolute bottom-[3%] left-[10%] w-[22%] h-[6.5%] rounded-lg bg-white border border-[#D1C9BC] flex items-center justify-center text-[10px] font-semibold text-[#535E70]">
          Tableau
        </div>
        <div className="pointer-events-none absolute bottom-[2.5%] left-[37%] w-[27%] h-[7.5%] rounded-lg bg-[#EDF2FC] border-2 border-[#2451B2]/40 flex items-center justify-center text-[11px] font-semibold text-[#2451B2]">
          VPI / Tableau interactif
        </div>
        <div className="pointer-events-none absolute bottom-[3%] right-[6%] w-[22%] h-[9.5%] rounded-xl bg-[#EFECE5] border border-[#D1C9BC] flex items-center justify-center text-[10px] font-semibold text-[#535E70]">
          Bureau prof.
        </div>

        {/* Fenêtres droite (4 repères discrets) */}
        {[20, 38, 56, 74].map((topPct) => (
          <div
            key={topPct}
            aria-hidden="true"
            style={{ top: `${topPct}%` }}
            className="pointer-events-none absolute -right-[4px] w-[6px] h-[11%] rounded-full bg-sky-300 border border-sky-500/40"
          />
        ))}
        {/* Portes gauche (2 repères) */}
        {[18, 72].map((topPct) => (
          <div
            key={topPct}
            aria-hidden="true"
            style={{ top: `${topPct}%` }}
            className="pointer-events-none absolute -left-[4px] w-[6px] h-[9%] rounded-full bg-amber-700/60"
          />
        ))}

        {/* Les 26 bureaux interactifs colorés par Maison */}
        {SEAT_LAYOUT.map((seat, seatIdx) => {
          const live = liveBySeat.get(seatIdx);
          const isSelected = Boolean(live && live.studentId === selectedStudentId);
          const isDragSource = dragSeat?.fromSeat === seatIdx;
          const isDragTarget = dragSeat?.targetSeat === seatIdx && dragSeat.fromSeat !== seatIdx;
          const dimmed = isDimmed(live);
          const popupDelta = activePopups.get(seatIdx);

          if (!live) {
            return (
              <button
                key={seatIdx}
                type="button"
                data-seat-card="true"
                disabled={readOnlyVpi || !swapMode}
                onClick={() => onClickSeat?.(seatIdx)}
                onDragOver={(e) => {
                  if (readOnlyVpi) return;
                  e.preventDefault();
                  setDragSeat((d) => (d ? { ...d, targetSeat: seatIdx } : null));
                }}
                onDrop={(e) => {
                  if (readOnlyVpi) return;
                  e.preventDefault();
                  const from = Number(e.dataTransfer.getData('text/plain'));
                  setDragSeat(null);
                  if (!Number.isNaN(from) && from !== seatIdx) {
                    onMoveSeat?.(from, seatIdx);
                  }
                }}
                style={{
                  left: `${seat.x}%`,
                  top: `${seat.y}%`,
                  width: '7.4%',
                  height: '7.4%',
                  transform: 'translate(-50%, -40%)',
                }}
                className={`absolute rounded-xl border-2 border-dashed flex items-center justify-center text-[10px] font-medium transition-all ${
                  isDragTarget
                    ? 'border-[#2451B2] bg-[#EDF2FC] text-[#2451B2] scale-105'
                    : swapMode
                      ? 'border-[#2451B2]/70 bg-white/80 text-[#2451B2] cursor-pointer hover:bg-[#EDF2FC]'
                      : 'border-[#D1C9BC] bg-white/40 text-[#9CA3AF]'
                }`}
              >
                #{seatIdx + 1}
              </button>
            );
          }

          const houseHex = showHouses && live.houseColorHex ? live.houseColorHex : null;
          const bStyle =
            hideBehaviorColors || live.absent
              ? { dot: '#7C8799', card: '#FFFFFF', border: '#E6E1D8' }
              : BEHAVIOR_STYLE[live.behavior];
          const isBehaviorAlert =
            !hideBehaviorColors &&
            !live.absent &&
            live.behavior !== 'green' &&
            (overlayMode === 'behavior' || overlayMode === 'both');

          return (
            <button
              key={seatIdx}
              type="button"
              data-seat-card="true"
              draggable={!readOnlyVpi && !swapMode && Boolean(onMoveSeat)}
              onDragStart={(e) => {
                if (readOnlyVpi) return;
                e.dataTransfer.setData('text/plain', String(seatIdx));
                e.dataTransfer.effectAllowed = 'move';
                setDragSeat({ fromSeat: seatIdx, targetSeat: seatIdx });
              }}
              onDragOver={(e) => {
                if (readOnlyVpi) return;
                e.preventDefault();
                setDragSeat((d) => (d ? { ...d, targetSeat: seatIdx } : null));
              }}
              onDragEnd={() => setDragSeat(null)}
              onDrop={(e) => {
                if (readOnlyVpi) return;
                e.preventDefault();
                const from = Number(e.dataTransfer.getData('text/plain'));
                setDragSeat(null);
                if (!Number.isNaN(from) && from !== seatIdx) {
                  onMoveSeat?.(from, seatIdx);
                }
              }}
              onClick={(e) => {
                if (readOnlyVpi) return;
                e.stopPropagation();
                if (swapMode) {
                  onClickSeat?.(seatIdx);
                  return;
                }
                const rect = containerRef.current?.getBoundingClientRect();
                const btnRect = e.currentTarget.getBoundingClientRect();
                if (rect) {
                  onSelectStudent?.(live.studentId, {
                    x: btnRect.left - rect.left + btnRect.width / 2,
                    y: btnRect.top - rect.top + btnRect.height / 2,
                  });
                } else {
                  onSelectStudent?.(live.studentId);
                }
              }}
              style={{
                left: `${seat.x}%`,
                top: `${seat.y}%`,
                width: '7.6%',
                height: '7.8%',
                transform: 'translate(-50%, -40%)',
                backgroundColor: isSelected
                  ? '#EDF2FC'
                  : live.absent
                    ? '#EFECE5'
                    : houseHex
                      ? `${houseHex}26`
                      : isBehaviorAlert
                        ? bStyle.card
                        : '#FFFFFF',
                borderColor:
                  isSelected || isDragTarget
                    ? '#2451B2'
                    : houseHex
                      ? houseHex
                      : isBehaviorAlert
                        ? bStyle.border
                        : '#E6E1D8',
                opacity: isDragSource
                  ? 0.45
                  : live.absent
                    ? 0.5
                    : dimmed && !isSelected
                      ? 0.22
                      : 1,
              }}
              className={`absolute rounded-xl border-2 overflow-hidden flex flex-col items-center justify-between shadow-2xs transition-all cursor-pointer z-10 hover:scale-105 hover:shadow-md ${
                isSelected || isDragTarget ? 'ring-2 ring-[#2451B2]/40 z-20' : ''
              }`}
            >
              {/* Points flottants */}
              {typeof popupDelta === 'number' && (
                <span
                  className={`pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums shadow-sm z-30 ${
                    popupDelta > 0
                      ? 'bg-[#1D7A52] text-white'
                      : 'bg-[#C23B3B] text-white'
                  }`}
                >
                  {popupDelta > 0 ? `+${popupDelta}` : popupDelta}
                </span>
              )}

              {/* Bandeau supérieur pleine couleur de la Maison */}
              {houseHex ? (
                <div
                  style={{ backgroundColor: houseHex }}
                  className="w-full h-[22%] shrink-0"
                />
              ) : (
                <div className="w-full h-1 shrink-0" />
              )}

              {/* Pastille comportement dédiée dans le coin supérieur droit */}
              {!hideBehaviorColors && !live.absent && (
                <span
                  style={{ backgroundColor: bStyle.dot }}
                  title={`Comportement : ${live.behavior}`}
                  className={`absolute top-1 right-1 rounded-full border-2 border-white shadow-2xs ${
                    isBehaviorAlert ? 'w-3 h-3' : 'w-2.5 h-2.5'
                  }`}
                />
              )}

              {/* Prénom lisible au centre de la table */}
              {showNames && (
                <span className="text-[11px] font-bold text-[#1A2230] truncate max-w-[92%] px-0.5 leading-none">
                  {live.displayName}
                </span>
              )}

              {/* Ligne inférieure : statut ou points */}
              <div className="pb-1 flex items-center gap-1 text-[9.5px] font-semibold tabular-nums leading-none">
                {live.absent ? (
                  <span className="text-[#B86B11]">Abs.</span>
                ) : (
                  <>
                    <span
                      className={
                        live.points > 0
                          ? 'text-[#1D7A52]'
                          : live.points < 0
                            ? 'text-[#C23B3B]'
                            : 'text-[#535E70]'
                      }
                    >
                      {live.points > 0 ? `+${live.points}` : live.points}
                    </span>
                    {live.workStatus === 'done' && (
                      <Check className="w-2.5 h-2.5 text-[#1D7A52]" />
                    )}
                    {live.workStatus === 'help' && (
                      <HelpCircle className="w-2.5 h-2.5 text-[#2451B2]" />
                    )}
                  </>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
