import { useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Circle, GripHorizontal, GripVertical, RotateCcw, Square, X } from 'lucide-react';

interface CurtainOverlayProps {
  onClose: () => void;
}

type CurtainEdge = 'top' | 'bottom' | 'left' | 'right';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function CurtainOverlay({ onClose }: CurtainOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [insets, setInsets] = useState({
    top: 0,
    bottom: 0.48,
    left: 0,
    right: 0,
  });
  const activeEdgeRef = useRef<CurtainEdge | null>(null);

  const handleEdgePointerDown = (e: ReactPointerEvent<HTMLButtonElement>, edge: CurtainEdge) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    activeEdgeRef.current = edge;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleEdgePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const edge = activeEdgeRef.current;
    const container = containerRef.current;
    if (!edge || !container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    const minGap = 0.08;

    setInsets((prev) => {
      if (edge === 'top') {
        return { ...prev, top: clamp(ny, 0, 1 - prev.bottom - minGap) };
      }
      if (edge === 'bottom') {
        return { ...prev, bottom: clamp(1 - ny, 0, 1 - prev.top - minGap) };
      }
      if (edge === 'left') {
        return { ...prev, left: clamp(nx, 0, 1 - prev.right - minGap) };
      }
      return { ...prev, right: clamp(1 - nx, 0, 1 - prev.left - minGap) };
    });
  };

  const handleEdgePointerUp = () => {
    activeEdgeRef.current = null;
  };

  return (
    <div ref={containerRef} className="absolute inset-0 z-20 pointer-events-none select-none">
      {/* Panneau haut */}
      <div
        style={{ height: `${insets.top * 100}%` }}
        className="absolute top-0 left-0 right-0 bg-slate-900/95 pointer-events-auto"
      >
        <button
          type="button"
          onPointerDown={(e) => handleEdgePointerDown(e, 'top')}
          onPointerMove={handleEdgePointerMove}
          onPointerUp={handleEdgePointerUp}
          onPointerCancel={handleEdgePointerUp}
          title="Tirer le rideau du haut"
          className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-5 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg border border-indigo-400 cursor-ns-resize flex items-center justify-center z-10"
        >
          <GripHorizontal className="w-5 h-4" />
        </button>
      </div>

      {/* Panneau bas */}
      <div
        style={{ height: `${insets.bottom * 100}%` }}
        className="absolute bottom-0 left-0 right-0 bg-slate-900/95 pointer-events-auto"
      >
        <button
          type="button"
          onPointerDown={(e) => handleEdgePointerDown(e, 'bottom')}
          onPointerMove={handleEdgePointerMove}
          onPointerUp={handleEdgePointerUp}
          onPointerCancel={handleEdgePointerUp}
          title="Tirer le rideau du bas"
          className="absolute -top-3 left-1/2 -translate-x-1/2 px-5 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg border border-indigo-400 cursor-ns-resize flex items-center justify-center z-10"
        >
          <GripHorizontal className="w-5 h-4" />
        </button>
      </div>

      {/* Panneau gauche */}
      <div
        style={{
          width: `${insets.left * 100}%`,
          top: `${insets.top * 100}%`,
          bottom: `${insets.bottom * 100}%`,
        }}
        className="absolute left-0 bg-slate-900/95 pointer-events-auto"
      >
        <button
          type="button"
          onPointerDown={(e) => handleEdgePointerDown(e, 'left')}
          onPointerMove={handleEdgePointerMove}
          onPointerUp={handleEdgePointerUp}
          onPointerCancel={handleEdgePointerUp}
          title="Tirer le rideau de gauche"
          className="absolute -right-3 top-1/2 -translate-y-1/2 py-5 px-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg border border-indigo-400 cursor-ew-resize flex items-center justify-center z-10"
        >
          <GripVertical className="w-4 h-5" />
        </button>
      </div>

      {/* Panneau droit */}
      <div
        style={{
          width: `${insets.right * 100}%`,
          top: `${insets.top * 100}%`,
          bottom: `${insets.bottom * 100}%`,
        }}
        className="absolute right-0 bg-slate-900/95 pointer-events-auto"
      >
        <button
          type="button"
          onPointerDown={(e) => handleEdgePointerDown(e, 'right')}
          onPointerMove={handleEdgePointerMove}
          onPointerUp={handleEdgePointerUp}
          onPointerCancel={handleEdgePointerUp}
          title="Tirer le rideau de droite"
          className="absolute -left-3 top-1/2 -translate-y-1/2 py-5 px-1 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg border border-indigo-400 cursor-ew-resize flex items-center justify-center z-10"
        >
          <GripVertical className="w-4 h-5" />
        </button>
      </div>

      {/* Contrôles flottants du rideau */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-slate-900/85 text-white border border-white/15 shadow-lg pointer-events-auto">
        <span className="text-xs font-bold px-1.5 text-indigo-200">Rideau</span>
        <button
          type="button"
          onClick={() => setInsets({ top: 0, bottom: 0.48, left: 0, right: 0 })}
          title="Réinitialiser le rideau"
          className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          title="Fermer le rideau (Échap)"
          className="px-2 py-1 rounded-full bg-white/15 hover:bg-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Fermer</span>
        </button>
      </div>
    </div>
  );
}

interface SpotlightOverlayProps {
  onClose: () => void;
}

export function SpotlightOverlay({ onClose }: SpotlightOverlayProps) {
  const maskId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const [pos, setPos] = useState({ x: 50, y: 45 });
  const [shape, setShape] = useState<'circle' | 'rect'>('circle');
  const [radius, setRadius] = useState(145);

  const updatePosFromClient = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    setPos({
      x: clamp(((clientX - rect.left) / rect.width) * 100, 0, 100),
      y: clamp(((clientY - rect.top) / rect.height) * 100, 0, 100),
    });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePosFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updatePosFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="absolute inset-0 z-20 cursor-grab active:cursor-grabbing select-none"
    >
      <svg className="w-full h-full block pointer-events-none">
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {shape === 'circle' ? (
              <circle cx={`${pos.x}%`} cy={`${pos.y}%`} r={radius} fill="black" />
            ) : (
              <rect
                x={`${pos.x}%`}
                y={`${pos.y}%`}
                width={radius * 2.4}
                height={radius * 1.45}
                rx={16}
                transform={`translate(${-radius * 1.2}, ${-radius * 0.725})`}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.88)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Pilule de contrôle du projecteur */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/90 text-white border border-white/15 shadow-lg cursor-default"
      >
        <span className="text-xs font-bold text-amber-300">Projecteur</span>

        <div className="flex items-center bg-slate-800 rounded-full p-0.5">
          <button
            type="button"
            onClick={() => setShape('circle')}
            title="Spot circulaire"
            className={`p-1.5 rounded-full cursor-pointer ${
              shape === 'circle' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Circle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShape('rect')}
            title="Spot rectangulaire"
            className={`p-1.5 rounded-full cursor-pointer ${
              shape === 'rect' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Square className="w-3.5 h-3.5" />
          </button>
        </div>

        <input
          type="range"
          min={70}
          max={360}
          value={radius}
          onChange={(e) => setRadius(Number(e.target.value))}
          title="Taille du faisceau"
          className="w-24 accent-amber-400 cursor-pointer"
        />

        <button
          type="button"
          onClick={onClose}
          title="Fermer le projecteur (Échap)"
          className="px-2 py-1 rounded-full bg-white/15 hover:bg-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>Fermer</span>
        </button>
      </div>
    </div>
  );
}
