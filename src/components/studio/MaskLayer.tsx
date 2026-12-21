import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Copy, Eye, EyeOff, Trash2 } from 'lucide-react';
import type { GraphicMask, MaskColor } from '../../types/workspace';

export type StudioTool = 'interact' | 'pan' | 'zoom-box' | 'crop-slide' | 'mask' | 'text';

interface MaskLayerProps {
  masks: GraphicMask[];
  isClassMode: boolean;
  activeTool: StudioTool;
  selectedMaskId: string | null;
  onSelectMask: (id: string | null) => void;
  onAddMask: (rect: { x: number; y: number; width: number; height: number }) => void;
  onUpdateMask: (id: string, patch: Partial<GraphicMask>) => void;
  onDuplicateMask: (id: string) => void;
  onDeleteMask: (id: string) => void;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragAction {
  type: 'draw' | 'move' | 'resize';
  maskId?: string;
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  startNormX: number;
  startNormY: number;
  initialRect: { x: number; y: number; width: number; height: number };
}

const MASK_COLOR_STYLES: Record<
  MaskColor,
  {
    fill: string;
    border: string;
    text: string;
    swatch: string;
    label: string;
  }
> = {
  slate: {
    fill: 'bg-slate-800',
    border: 'border-slate-900',
    text: 'text-white',
    swatch: 'bg-slate-800',
    label: 'Ardoise',
  },
  white: {
    fill: 'bg-white',
    border: 'border-slate-400',
    text: 'text-slate-800',
    swatch: 'bg-white border border-slate-300',
    label: 'Blanc',
  },
  indigo: {
    fill: 'bg-indigo-600',
    border: 'border-indigo-800',
    text: 'text-white',
    swatch: 'bg-indigo-600',
    label: 'Indigo',
  },
  amber: {
    fill: 'bg-amber-300',
    border: 'border-amber-500',
    text: 'text-amber-950',
    swatch: 'bg-amber-300',
    label: 'Jaune',
  },
  emerald: {
    fill: 'bg-emerald-600',
    border: 'border-emerald-800',
    text: 'text-white',
    swatch: 'bg-emerald-600',
    label: 'Émeraude',
  },
  rose: {
    fill: 'bg-rose-600',
    border: 'border-rose-800',
    text: 'text-white',
    swatch: 'bg-rose-600',
    label: 'Rose',
  },
};

const COLOR_KEYS: MaskColor[] = ['slate', 'white', 'indigo', 'amber', 'emerald', 'rose'];

const HANDLE_CONFIG: { id: ResizeHandle; posClass: string; cursorClass: string }[] = [
  { id: 'nw', posClass: '-top-1.5 -left-1.5', cursorClass: 'cursor-nwse-resize' },
  { id: 'n', posClass: '-top-1.5 left-1/2 -translate-x-1/2', cursorClass: 'cursor-ns-resize' },
  { id: 'ne', posClass: '-top-1.5 -right-1.5', cursorClass: 'cursor-nesw-resize' },
  { id: 'e', posClass: 'top-1/2 -translate-y-1/2 -right-1.5', cursorClass: 'cursor-ew-resize' },
  { id: 'se', posClass: '-bottom-1.5 -right-1.5', cursorClass: 'cursor-nwse-resize' },
  { id: 's', posClass: '-bottom-1.5 left-1/2 -translate-x-1/2', cursorClass: 'cursor-ns-resize' },
  { id: 'sw', posClass: '-bottom-1.5 -left-1.5', cursorClass: 'cursor-nesw-resize' },
  { id: 'w', posClass: 'top-1/2 -translate-y-1/2 -left-1.5', cursorClass: 'cursor-ew-resize' },
];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function MaskLayer({
  masks,
  isClassMode,
  activeTool,
  selectedMaskId,
  onSelectMask,
  onAddMask,
  onUpdateMask,
  onDuplicateMask,
  onDeleteMask,
}: MaskLayerProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragAction | null>(null);
  const [drawDraft, setDrawDraft] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const clientToNorm = (clientX: number, clientY: number) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { nx: 0, ny: 0, rectWidth: 1, rectHeight: 1 };
    }
    return {
      nx: clamp((clientX - rect.left) / rect.width, 0, 1),
      ny: clamp((clientY - rect.top) / rect.height, 0, 1),
      rectWidth: rect.width,
      rectHeight: rect.height,
    };
  };

  const handleBackgroundPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;

    if (activeTool === 'mask') {
      e.preventDefault();
      e.stopPropagation();
      const { nx, ny } = clientToNorm(e.clientX, e.clientY);
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        type: 'draw',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startNormX: nx,
        startNormY: ny,
        initialRect: { x: nx, y: ny, width: 0, height: 0 },
      };
      setDrawDraft({ x: nx, y: ny, width: 0, height: 0 });
      onSelectMask(null);
      return;
    }

    if (!isClassMode && e.target === e.currentTarget) {
      onSelectMask(null);
    }
  };

  const handleMaskPointerDown = (e: ReactPointerEvent<HTMLDivElement>, mask: GraphicMask) => {
    if (e.button !== 0) return;
    if (activeTool === 'mask') return;

    e.stopPropagation();

    if (isClassMode) {
      onUpdateMask(mask.id, { revealed: !mask.revealed });
      return;
    }

    e.preventDefault();
    onSelectMask(mask.id);

    const { nx, ny } = clientToNorm(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      type: 'move',
      maskId: mask.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNormX: nx,
      startNormY: ny,
      initialRect: {
        x: mask.x,
        y: mask.y,
        width: mask.width,
        height: mask.height,
      },
    };
  };

  const handleResizePointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    mask: GraphicMask,
    handle: ResizeHandle
  ) => {
    if (e.button !== 0 || isClassMode) return;
    e.preventDefault();
    e.stopPropagation();

    const { nx, ny } = clientToNorm(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      type: 'resize',
      maskId: mask.id,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startNormX: nx,
      startNormY: ny,
      initialRect: {
        x: mask.x,
        y: mask.y,
        width: mask.width,
        height: mask.height,
      },
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    const { nx, ny } = clientToNorm(e.clientX, e.clientY);

    if (drag.type === 'draw') {
      const x = Math.min(drag.startNormX, nx);
      const y = Math.min(drag.startNormY, ny);
      const width = Math.abs(nx - drag.startNormX);
      const height = Math.abs(ny - drag.startNormY);
      setDrawDraft({ x, y, width, height });
      return;
    }

    if (drag.type === 'move' && drag.maskId) {
      const dx = nx - drag.startNormX;
      const dy = ny - drag.startNormY;
      const nextX = clamp(drag.initialRect.x + dx, 0, 1 - drag.initialRect.width);
      const nextY = clamp(drag.initialRect.y + dy, 0, 1 - drag.initialRect.height);
      onUpdateMask(drag.maskId, { x: nextX, y: nextY });
      return;
    }

    if (drag.type === 'resize' && drag.maskId && drag.handle) {
      const minSize = 0.02;
      const dx = nx - drag.startNormX;
      const dy = ny - drag.startNormY;
      let { x, y, width, height } = drag.initialRect;
      const right = x + width;
      const bottom = y + height;

      if (drag.handle.includes('w')) {
        const newX = clamp(x + dx, 0, right - minSize);
        width = right - newX;
        x = newX;
      }
      if (drag.handle.includes('e')) {
        width = clamp(width + dx, minSize, 1 - x);
      }
      if (drag.handle.includes('n')) {
        const newY = clamp(y + dy, 0, bottom - minSize);
        height = bottom - newY;
        y = newY;
      }
      if (drag.handle.includes('s')) {
        height = clamp(height + dy, minSize, 1 - y);
      }

      onUpdateMask(drag.maskId, { x, y, width, height });
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    if (drag.type === 'draw') {
      const { nx, ny } = clientToNorm(e.clientX, e.clientY);
      const x = Math.min(drag.startNormX, nx);
      const y = Math.min(drag.startNormY, ny);
      const width = Math.abs(nx - drag.startNormX);
      const height = Math.abs(ny - drag.startNormY);
      setDrawDraft(null);
      if (width >= 0.015 && height >= 0.015) {
        onAddMask({ x, y, width, height });
      }
    }

    dragRef.current = null;
  };

  const passThrough =
    activeTool === 'pan' || activeTool === 'zoom-box' || activeTool === 'text';

  return (
    <div
      ref={overlayRef}
      onPointerDown={handleBackgroundPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
        setDrawDraft(null);
      }}
      className={`absolute inset-0 z-10 select-none ${
        passThrough
          ? 'pointer-events-none'
          : activeTool === 'mask'
          ? 'cursor-crosshair'
          : ''
      }`}
    >
      {masks.map((mask) => {
        const theme = MASK_COLOR_STYLES[mask.color];
        const isSelected = !isClassMode && mask.id === selectedMaskId;
        const showToolbarBelow = mask.y < 0.14;

        if (isClassMode && mask.revealed) {
          return (
            <div
              key={mask.id}
              onPointerDown={(e) => handleMaskPointerDown(e, mask)}
              title="Cliquer pour masquer à nouveau"
              style={{
                left: `${mask.x * 100}%`,
                top: `${mask.y * 100}%`,
                width: `${mask.width * 100}%`,
                height: `${mask.height * 100}%`,
              }}
              className="group absolute rounded-md border-2 border-transparent hover:border-dashed hover:border-indigo-400/80 hover:bg-indigo-500/10 transition-colors cursor-pointer flex items-center justify-center"
            >
              <span className="opacity-0 group-hover:opacity-100 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[11px] font-bold pointer-events-none transition-opacity">
                Recacher
              </span>
            </div>
          );
        }

        return (
          <div
            key={mask.id}
            onPointerDown={(e) => handleMaskPointerDown(e, mask)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            title={isClassMode ? 'Cliquer pour révéler' : 'Glisser pour déplacer'}
            style={{
              left: `${mask.x * 100}%`,
              top: `${mask.y * 100}%`,
              width: `${mask.width * 100}%`,
              height: `${mask.height * 100}%`,
            }}
            className={`absolute rounded-md border-2 transition-opacity flex items-center justify-center ${
              isClassMode
                ? `${theme.fill} ${theme.border} shadow-sm cursor-pointer hover:brightness-105`
                : mask.revealed
                ? `${theme.fill} ${theme.border} opacity-25 border-dashed cursor-move`
                : `${theme.fill} ${theme.border} shadow-sm cursor-move`
            } ${isSelected ? 'ring-2 ring-indigo-500 ring-offset-1 z-20' : ''}`}
          >
            {mask.label && (
              <span
                className={`px-2 py-0.5 text-xs sm:text-sm font-extrabold truncate max-w-full pointer-events-none ${theme.text}`}
              >
                {mask.label}
              </span>
            )}

            {/* Poignées de redimensionnement en Mode Préparation */}
            {isSelected &&
              HANDLE_CONFIG.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  aria-label={`Redimensionner ${h.id}`}
                  onPointerDown={(e) => handleResizePointerDown(e, mask, h.id)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className={`absolute w-3 h-3 rounded-full bg-white border-2 border-indigo-600 shadow-xs ${h.posClass} ${h.cursorClass}`}
                />
              ))}

            {/* Mini-inspecteur flottant du cache sélectionné */}
            {isSelected && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className={`absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white shadow-xl border border-slate-700 whitespace-nowrap ${
                  showToolbarBelow ? 'top-full mt-2.5' : 'bottom-full mb-2.5'
                }`}
              >
                <div className="flex items-center gap-1 pr-1.5 border-r border-slate-700">
                  {COLOR_KEYS.map((colorKey) => (
                    <button
                      key={colorKey}
                      type="button"
                      title={MASK_COLOR_STYLES[colorKey].label}
                      onClick={() => onUpdateMask(mask.id, { color: colorKey })}
                      className={`w-4 h-4 rounded-full ${MASK_COLOR_STYLES[colorKey].swatch} cursor-pointer ${
                        mask.color === colorKey ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-900' : ''
                      }`}
                    />
                  ))}
                </div>

                <input
                  type="text"
                  value={mask.label ?? ''}
                  onChange={(e) => onUpdateMask(mask.id, { label: e.target.value })}
                  placeholder="Étiquette…"
                  className="w-24 px-2 py-0.5 rounded-md bg-slate-800 border border-slate-600 text-xs font-semibold text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                />

                <button
                  type="button"
                  title={mask.revealed ? 'Masquer à nouveau' : 'Aperçu dessous (translucide)'}
                  onClick={() => onUpdateMask(mask.id, { revealed: !mask.revealed })}
                  className="p-1 rounded-md hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  {mask.revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  title="Dupliquer ce cache"
                  onClick={() => onDuplicateMask(mask.id)}
                  className="p-1 rounded-md hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  title="Supprimer ce cache (Suppr)"
                  onClick={() => onDeleteMask(mask.id)}
                  className="p-1 rounded-md hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        );
      })}

      {/* Aperçu en direct pendant le tracé d'un nouveau cache */}
      {drawDraft && (
        <div
          style={{
            left: `${drawDraft.x * 100}%`,
            top: `${drawDraft.y * 100}%`,
            width: `${drawDraft.width * 100}%`,
            height: `${drawDraft.height * 100}%`,
          }}
          className="absolute rounded-md border-2 border-dashed border-indigo-600 bg-indigo-500/25 pointer-events-none"
        />
      )}
    </div>
  );
}
