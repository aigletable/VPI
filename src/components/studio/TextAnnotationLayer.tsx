import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Copy, Minus, Plus, Square, Trash2 } from 'lucide-react';
import { FONT_STYLE_OPTIONS, INK_COLORS } from '../../data/defaultWorkspace';
import type { InkColor, TextAnnotation, TextFontStyle } from '../../types/workspace';
import type { StudioTool } from './MaskLayer';

interface TextAnnotationLayerProps {
  annotations: TextAnnotation[];
  docPixelHeight: number;
  activeTool: StudioTool;
  selectedTextId: string | null;
  editingTextId: string | null;
  onSelectText: (id: string | null) => void;
  onSetEditingText: (id: string | null) => void;
  onAddTextAt: (pos: { x: number; y: number }) => void;
  onUpdateText: (id: string, patch: Partial<TextAnnotation>) => void;
  onDuplicateText: (id: string) => void;
  onDeleteText: (id: string) => void;
}

const INK_KEYS: InkColor[] = ['blue', 'black', 'red', 'green', 'violet', 'white'];

const FONT_CLASS_MAP: Record<TextFontStyle, string> = {
  cursive: 'font-classroom-cursive',
  script: 'font-classroom-script',
  uppercase: 'font-classroom-uppercase',
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

interface TextItemProps {
  item: TextAnnotation;
  docPixelHeight: number;
  isSelected: boolean;
  isEditing: boolean;
  onSelect: () => void;
  onStartEdit: () => void;
  onStopEdit: (emptyText: boolean) => void;
  onMoveStart: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onMoveEnd: () => void;
  onUpdate: (patch: Partial<TextAnnotation>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function TextAnnotationItem({
  item,
  docPixelHeight,
  isSelected,
  isEditing,
  onSelect,
  onStartEdit,
  onStopEdit,
  onMoveStart,
  onMove,
  onMoveEnd,
  onUpdate,
  onDuplicate,
  onDelete,
}: TextItemProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const ink = INK_COLORS[item.color];
  const fontClass = FONT_CLASS_MAP[item.fontStyle];
  const fontSizePx = Math.max(11, Math.round((item.fontSizePct / 100) * Math.max(docPixelHeight, 320)));
  const showToolbarBelow = item.y < 0.16;

  // Focus et ajustement automatique de la taille du textarea en édition
  useEffect(() => {
    const el = textareaRef.current;
    if (!isEditing || !el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  }, [isEditing]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!isEditing || !el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [isEditing, item.text, fontSizePx, item.fontStyle]);

  return (
    <div
      style={{
        left: `${item.x * 100}%`,
        top: `${item.y * 100}%`,
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (isEditing) return;
        onSelect();
        onMoveStart(e);
      }}
      onPointerMove={(e) => {
        if (!isEditing) onMove(e);
      }}
      onPointerUp={() => {
        if (!isEditing) onMoveEnd();
      }}
      onPointerCancel={() => {
        if (!isEditing) onMoveEnd();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onStartEdit();
      }}
      className={`absolute pointer-events-auto group ${
        isEditing ? 'z-30' : isSelected ? 'z-25 cursor-move' : 'z-20 cursor-pointer'
      }`}
    >
      <div
        className={`relative rounded-md transition-shadow ${
          item.hasBackground ? 'bg-white/95 px-2 py-0.5 shadow-xs border border-slate-200/80' : 'px-1'
        } ${
          isSelected || isEditing
            ? 'ring-2 ring-indigo-500 bg-white/80'
            : 'hover:ring-1 hover:ring-indigo-400/70'
        }`}
      >
        {isEditing ? (
          <textarea
            ref={textareaRef}
            rows={1}
            value={item.text}
            placeholder="Écrire ici…"
            onChange={(e) => onUpdate({ text: e.target.value })}
            onBlur={() => onStopEdit(item.text.trim().length === 0)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onStopEdit(item.text.trim().length === 0);
              }
            }}
            style={{
              fontSize: `${fontSizePx}px`,
              lineHeight: item.fontStyle === 'cursive' ? 1.55 : 1.3,
              minWidth: '140px',
            }}
            className={`bg-transparent resize-none overflow-hidden focus:outline-none whitespace-pre ${fontClass} ${ink.textClass} ${ink.caretClass}`}
          />
        ) : (
          <div
            title="Cliquer pour déplacer · Double-cliquer pour modifier"
            style={{
              fontSize: `${fontSizePx}px`,
              lineHeight: item.fontStyle === 'cursive' ? 1.55 : 1.3,
            }}
            className={`whitespace-pre-wrap select-none ${fontClass} ${ink.textClass}`}
          >
            {item.text || <span className="opacity-40 italic">Texte vide</span>}
          </div>
        )}
      </div>

      {/* Mini-barre d'édition flottante (police, couleur, taille, fond, dupliquer, supprimer) */}
      {(isSelected || isEditing) && (
        <div
          onPointerDown={(e) => {
            e.stopPropagation();
            // Empêche le textarea de perdre le focus au clic sur un bouton de style
            e.preventDefault();
          }}
          className={`absolute left-0 z-40 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white shadow-xl border border-slate-700 whitespace-nowrap ${
            showToolbarBelow ? 'top-full mt-2' : 'bottom-full mb-2'
          }`}
        >
          {/* Choix de police */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-700">
            {FONT_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdate({ fontStyle: opt.id })}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                  item.fontStyle === opt.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Couleurs d'encre */}
          <div className="flex items-center gap-1 pr-1.5 border-r border-slate-700">
            {INK_KEYS.map((colorKey) => (
              <button
                key={colorKey}
                type="button"
                title={INK_COLORS[colorKey].label}
                onClick={() => onUpdate({ color: colorKey })}
                className={`w-4 h-4 rounded-full ${INK_COLORS[colorKey].swatchClass} cursor-pointer ${
                  item.color === colorKey
                    ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-900'
                    : ''
                }`}
              />
            ))}
          </div>

          {/* Taille */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-700">
            <button
              type="button"
              title="Réduire la taille"
              onClick={() =>
                onUpdate({ fontSizePct: clamp(Number((item.fontSizePct - 0.35).toFixed(2)), 1.0, 8.0) })
              }
              className="p-1 rounded-md hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Agrandir la taille"
              onClick={() =>
                onUpdate({ fontSizePct: clamp(Number((item.fontSizePct + 0.35).toFixed(2)), 1.0, 8.0) })
              }
              className="p-1 rounded-md hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Fond opaque blanc */}
          <button
            type="button"
            title={item.hasBackground ? 'Fond transparent' : 'Ajouter un fond blanc lisible'}
            onClick={() => onUpdate({ hasBackground: !item.hasBackground })}
            className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
              item.hasBackground
                ? 'bg-white text-slate-900'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Square className="w-3 h-3" />
            <span>Fond</span>
          </button>

          <button
            type="button"
            title="Dupliquer"
            onClick={onDuplicate}
            className="p-1 rounded-md hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            title="Supprimer (Suppr)"
            onClick={onDelete}
            className="p-1 rounded-md hover:bg-rose-600 text-rose-300 hover:text-white cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function TextAnnotationLayer({
  annotations,
  docPixelHeight,
  activeTool,
  selectedTextId,
  editingTextId,
  onSelectText,
  onSetEditingText,
  onAddTextAt,
  onUpdateText,
  onDuplicateText,
  onDeleteText,
}: TextAnnotationLayerProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const moveDragRef = useRef<{
    id: string;
    startNormX: number;
    startNormY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const clientToNorm = (clientX: number, clientY: number) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) {
      return { nx: 0, ny: 0 };
    }
    return {
      nx: clamp((clientX - rect.left) / rect.width, 0, 0.96),
      ny: clamp((clientY - rect.top) / rect.height, 0, 0.96),
    };
  };

  const handleBackgroundPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (activeTool !== 'text') return;
    if (e.target !== e.currentTarget) return;

    e.preventDefault();
    e.stopPropagation();
    const { nx, ny } = clientToNorm(e.clientX, e.clientY);
    onAddTextAt({ x: nx, y: ny });
  };

  const passThrough = activeTool === 'pan' || activeTool === 'zoom-box' || activeTool === 'mask';

  return (
    <div
      ref={overlayRef}
      onPointerDown={handleBackgroundPointerDown}
      className={`absolute inset-0 z-[15] ${
        passThrough
          ? 'pointer-events-none'
          : activeTool === 'text'
          ? 'pointer-events-auto cursor-text'
          : 'pointer-events-none'
      }`}
    >
      {annotations.map((item) => (
        <TextAnnotationItem
          key={item.id}
          item={item}
          docPixelHeight={docPixelHeight}
          isSelected={selectedTextId === item.id}
          isEditing={editingTextId === item.id}
          onSelect={() => onSelectText(item.id)}
          onStartEdit={() => {
            onSelectText(item.id);
            onSetEditingText(item.id);
          }}
          onStopEdit={(emptyText) => {
            if (emptyText) {
              onDeleteText(item.id);
            } else {
              onSetEditingText(null);
            }
          }}
          onMoveStart={(e) => {
            const { nx, ny } = clientToNorm(e.clientX, e.clientY);
            e.currentTarget.setPointerCapture(e.pointerId);
            moveDragRef.current = {
              id: item.id,
              startNormX: nx,
              startNormY: ny,
              origX: item.x,
              origY: item.y,
            };
          }}
          onMove={(e) => {
            const drag = moveDragRef.current;
            if (!drag || drag.id !== item.id) return;
            const { nx, ny } = clientToNorm(e.clientX, e.clientY);
            onUpdateText(item.id, {
              x: clamp(drag.origX + (nx - drag.startNormX), 0, 0.95),
              y: clamp(drag.origY + (ny - drag.startNormY), 0, 0.95),
            });
          }}
          onMoveEnd={() => {
            moveDragRef.current = null;
          }}
          onUpdate={(patch) => onUpdateText(item.id, patch)}
          onDuplicate={() => onDuplicateText(item.id)}
          onDelete={() => onDeleteText(item.id)}
        />
      ))}
    </div>
  );
}
