import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flashlight,
  Hand,
  Layers,
  Loader2,
  Maximize,
  MousePointer2,
  MoveHorizontal,
  PanelTopClose,
  ScanSearch,
  Scissors,
  SlidersHorizontal,
  SquareDashed,
  Type,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { createId } from '../../data/defaultWorkspace';
import { getAssetUrl, importImageBuffer, readAssetBuffer } from '../../services/storageClient';
import type { ImportedAssetDescriptor } from '../../types/electron';
import type {
  GraphicMask,
  InkColor,
  TextAnnotation,
  TextFontStyle,
  VpiDocumentViewState,
} from '../../types/workspace';
import { MaskLayer, type StudioTool } from './MaskLayer';
import { TextAnnotationLayer } from './TextAnnotationLayer';
import { CurtainOverlay, SpotlightOverlay } from './VpiOverlayTools';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface DocumentStudioProps {
  kind: 'pdf' | 'image';
  storedFileName: string;
  title: string;
  masks: GraphicMask[];
  textAnnotations: TextAnnotation[];
  isClassMode: boolean;
  initialPageEdge?: 'first' | 'last';
  hasNextSupport?: boolean;
  hasPrevSupport?: boolean;
  readOnlyMirror?: boolean;
  externalViewState?: VpiDocumentViewState | null;
  onViewStateChange?: (view: VpiDocumentViewState) => void;
  onChangeMasks: (masks: GraphicMask[]) => void;
  onChangeTextAnnotations: (annotations: TextAnnotation[]) => void;
  onNextSupport?: () => void;
  onPrevSupport?: () => void;
  onCreateCroppedSlide?: (asset: ImportedAssetDescriptor, suggestedTitle: string) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

interface PageThumbnailProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  isActive: boolean;
  maskCount: number;
  onSelect: () => void;
}

function PageThumbnail({ pdfDoc, pageNum, isActive, maskCount, onSelect }: PageThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function renderThumb() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      try {
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const targetWidth = 128;
        const scale = targetWidth / baseViewport.width;
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const ctx = canvas.getContext('2d');
        if (!ctx || cancelled) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        renderTask = task;
        await task.promise;
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name !== 'RenderingCancelledException') {
          // Miniature non critique
        }
      }
    }

    void renderThumb();

    return () => {
      cancelled = true;
      if (renderTask) {
        renderTask.cancel();
      }
    };
  }, [pdfDoc, pageNum]);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full rounded-xl p-2 border-2 transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
        isActive
          ? 'border-indigo-600 bg-indigo-50 shadow-xs'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <canvas ref={canvasRef} className="block rounded-xs shadow-xs bg-white max-w-full" />
      <div className="w-full flex items-center justify-between text-[11px] font-bold px-1">
        <span className={isActive ? 'text-indigo-800' : 'text-slate-600'}>Page {pageNum}</span>
        {maskCount > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-white text-[10px]">
            {maskCount}
          </span>
        )}
      </div>
    </button>
  );
}

export function DocumentStudio({
  kind,
  storedFileName,
  title,
  masks,
  textAnnotations,
  isClassMode,
  initialPageEdge = 'first',
  hasNextSupport = false,
  hasPrevSupport = false,
  readOnlyMirror = false,
  externalViewState = null,
  onViewStateChange,
  onChangeMasks,
  onChangeTextAnnotations,
  onNextSupport,
  onPrevSupport,
  onCreateCroppedSlide,
}: DocumentStudioProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const docRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(1);
  const [pageNumber, setPageNumber] = useState(1);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [zoom, setZoom] = useState(1);
  const [settledZoom, setSettledZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [activeTool, setActiveTool] = useState<StudioTool>('interact');
  const [spacePressed, setSpacePressed] = useState(false);
  const [selectedMaskId, setSelectedMaskId] = useState<string | null>(null);
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [lastTextStyle, setLastTextStyle] = useState<{
    fontStyle: TextFontStyle;
    color: InkColor;
    fontSizePct: number;
    hasBackground: boolean;
  }>({
    fontStyle: 'cursive',
    color: 'blue',
    fontSizePct: 2.6,
    hasBackground: false,
  });
  const [curtainActive, setCurtainActive] = useState(false);
  const [spotlightActive, setSpotlightActive] = useState(false);
  const [pageDrawerOpen, setPageDrawerOpen] = useState(false);
  const [classBarCollapsed, setClassBarCollapsed] = useState(false);
  const [croppingBusy, setCroppingBusy] = useState(false);

  const panDragRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const zoomBoxDragRef = useRef<{
    startNormX: number;
    startNormY: number;
    purpose: 'zoom-box' | 'crop-slide';
  } | null>(null);
  const [zoomBoxDraft, setZoomBoxDraft] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    purpose: 'zoom-box' | 'crop-slide';
  } | null>(null);

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const initialPageEdgeRef = useRef<'first' | 'last'>(initialPageEdge);
  const externalViewStateRef = useRef<VpiDocumentViewState | null>(externalViewState);
  const onViewStateChangeRef = useRef(onViewStateChange);
  zoomRef.current = zoom;
  panRef.current = pan;
  initialPageEdgeRef.current = initialPageEdge;
  externalViewStateRef.current = externalViewState;
  onViewStateChangeRef.current = onViewStateChange;

  // Synchronisation sortante (fenêtre Prof -> fenêtre VPI Élèves)
  useEffect(() => {
    if (readOnlyMirror || !onViewStateChangeRef.current) return;
    onViewStateChangeRef.current({
      storedFileName,
      pageNumber,
      zoom,
      pan,
      curtainActive,
      spotlightActive,
    });
  }, [readOnlyMirror, storedFileName, pageNumber, zoom, pan, curtainActive, spotlightActive]);

  // Synchronisation entrante (fenêtre VPI Élèves)
  useEffect(() => {
    if (!externalViewState || externalViewState.storedFileName !== storedFileName) return;
    setPageNumber(clamp(externalViewState.pageNumber, 1, Math.max(1, numPages)));
    setZoom(externalViewState.zoom);
    setSettledZoom(externalViewState.zoom);
    setPan(externalViewState.pan);
    setCurtainActive(externalViewState.curtainActive);
    setSpotlightActive(externalViewState.spotlightActive);
  }, [externalViewState, storedFileName, numPages]);

  // Observer la taille de la scène
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setStageSize({
        width: Math.floor(rect.width),
        height: Math.floor(rect.height),
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [pageDrawerOpen]);

  // Réinitialiser l'état visuel lorsqu'on change de document
  useEffect(() => {
    setZoom(1);
    setSettledZoom(1);
    setPan({ x: 0, y: 0 });
    setSelectedMaskId(null);
    setSelectedTextId(null);
    setEditingTextId(null);
    setActiveTool('interact');
    setPageDrawerOpen(false);
  }, [storedFileName]);

  // Désélectionner le cache quand on bascule en Mode Classe
  useEffect(() => {
    if (isClassMode) {
      setSelectedMaskId(null);
      if (activeTool === 'mask') {
        setActiveTool('interact');
      }
    } else {
      setClassBarCollapsed(false);
    }
  }, [isClassMode, activeTool]);

  // Debounce de la résolution PDF lors du zoom continu
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSettledZoom(zoom);
    }, 140);
    return () => window.clearTimeout(timer);
  }, [zoom]);

  // Charger le document PDF ou préparer l'image
  useEffect(() => {
    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    setLoading(true);
    setError(null);
    setPdfDoc(null);
    setNumPages(1);
    setPageNumber(1);
    setNaturalSize({ width: 0, height: 0 });

    if (kind === 'image') {
      setLoading(false);
      return;
    }

    async function loadPdf() {
      try {
        const rawBytes = await readAssetBuffer(storedFileName);
        if (cancelled) return;
        const dataCopy = new Uint8Array(rawBytes);
        const loadingTask = pdfjsLib.getDocument({ data: dataCopy });
        activeTask = loadingTask;
        const doc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        const ext = externalViewStateRef.current;
        if (ext && ext.storedFileName === storedFileName) {
          setPageNumber(clamp(ext.pageNumber, 1, doc.numPages));
        } else {
          setPageNumber(initialPageEdgeRef.current === 'last' ? doc.numPages : 1);
        }
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        setError(`Impossible d'afficher ce PDF : ${msg}`);
        setLoading(false);
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (activeTask) {
        void activeTask.destroy();
      }
    };
  }, [kind, storedFileName]);

  // Dimensions naturelles de la page courante (échelle 1)
  useEffect(() => {
    if (kind !== 'pdf' || !pdfDoc) return;
    let cancelled = false;
    pdfDoc
      .getPage(pageNumber)
      .then((page) => {
        if (cancelled) return;
        const vp = page.getViewport({ scale: 1 });
        setNaturalSize({ width: vp.width, height: vp.height });
      })
      .catch(() => {
        // géré par le rendu principal
      });
    return () => {
      cancelled = true;
    };
  }, [kind, pdfDoc, pageNumber]);

  // Calcul des dimensions ajustées à la scène (pour zoom = 1)
  const { baseFitScale, docWidth, docHeight } = useMemo(() => {
    if (
      stageSize.width < 40 ||
      stageSize.height < 40 ||
      naturalSize.width <= 0 ||
      naturalSize.height <= 0
    ) {
      return { baseFitScale: 1, docWidth: 0, docHeight: 0 };
    }
    const margin = isClassMode ? 12 : 24;
    const availW = Math.max(100, stageSize.width - margin);
    const availH = Math.max(100, stageSize.height - margin);
    const scale = Math.min(availW / naturalSize.width, availH / naturalSize.height);
    return {
      baseFitScale: scale,
      docWidth: Math.round(naturalSize.width * scale),
      docHeight: Math.round(naturalSize.height * scale),
    };
  }, [stageSize, naturalSize, isClassMode]);

  // Rendu haute netteté de la page PDF
  useEffect(() => {
    if (kind !== 'pdf' || !pdfDoc || !canvasRef.current || baseFitScale <= 0 || docWidth <= 0) {
      return;
    }

    let cancelled = false;

    async function renderPage() {
      const canvas = canvasRef.current;
      if (!canvas || !pdfDoc) return;

      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const targetScale = Math.max(0.1, baseFitScale * settledZoom);
        const viewport = page.getViewport({ scale: targetScale });
        const rawDpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const maxDim = Math.max(viewport.width * rawDpr, viewport.height * rawDpr);
        const dpr = maxDim > 4096 ? (4096 / Math.max(viewport.width, viewport.height)) : rawDpr;

        const ctx = canvas.getContext('2d');
        if (!ctx || cancelled) return;

        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));

        const task = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        renderTaskRef.current = task;
        await task.promise;
        if (renderTaskRef.current === task) {
          renderTaskRef.current = null;
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name !== 'RenderingCancelledException' && !cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          setError(`Erreur de rendu PDF : ${msg}`);
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [kind, pdfDoc, pageNumber, baseFitScale, settledZoom, docWidth]);

  // Actions de zoom
  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handleZoomByFactor = useCallback((factor: number) => {
    setZoom((prevZoom) => {
      const nextZoom = clamp(prevZoom * factor, 0.5, 5);
      if (Math.abs(nextZoom - 1) < 0.04) {
        setPan({ x: 0, y: 0 });
        return 1;
      }
      const ratio = nextZoom / prevZoom;
      setPan((prevPan) => ({
        x: prevPan.x * ratio,
        y: prevPan.y * ratio,
      }));
      return nextZoom;
    });
  }, []);

  const handleFitWidth = useCallback(() => {
    if (docWidth <= 0 || stageSize.width <= 0) return;
    const targetZoom = clamp((stageSize.width - 24) / docWidth, 0.5, 5);
    const scaledH = docHeight * targetZoom;
    const panY = scaledH > stageSize.height - 24 ? (scaledH - stageSize.height) / 2 + 12 : 0;
    setZoom(targetZoom);
    setPan({ x: 0, y: panY });
  }, [docWidth, docHeight, stageSize]);

  // Molette / Pincement centré sur le curseur
  useEffect(() => {
    if (readOnlyMirror) return;
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rect = stageEl.getBoundingClientRect();
        const mx = e.clientX - rect.left - rect.width / 2;
        const my = e.clientY - rect.top - rect.height / 2;

        const prevZoom = zoomRef.current;
        const prevPan = panRef.current;
        const factor = Math.exp(-e.deltaY * 0.004);
        const nextZoom = clamp(prevZoom * factor, 0.5, 5);
        const ratio = nextZoom / prevZoom;

        setZoom(nextZoom);
        setPan({
          x: mx - (mx - prevPan.x) * ratio,
          y: my - (my - prevPan.y) * ratio,
        });
        return;
      }

      if (zoomRef.current > 1.02) {
        e.preventDefault();
        setPan((prev) => ({
          x: prev.x - e.deltaX,
          y: prev.y - e.deltaY,
        }));
      }
    };

    stageEl.addEventListener('wheel', onWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', onWheel);
  }, [readOnlyMirror]);

  // Caches graphiques de la page courante
  const pageMasks = useMemo(
    () => masks.filter((m) => m.page === pageNumber),
    [masks, pageNumber]
  );

  const maskCountByPage = useMemo(() => {
    const map = new Map<number, number>();
    for (const m of masks) {
      map.set(m.page, (map.get(m.page) ?? 0) + 1);
    }
    return map;
  }, [masks]);

  const handleAddMask = useCallback(
    (rect: { x: number; y: number; width: number; height: number }) => {
      const nextMask: GraphicMask = {
        id: createId('mask'),
        page: pageNumber,
        ...rect,
        color: 'slate',
        revealed: false,
      };
      onChangeMasks([...masks, nextMask]);
      if (!isClassMode) {
        setSelectedMaskId(nextMask.id);
        setActiveTool('interact');
      }
    },
    [masks, pageNumber, isClassMode, onChangeMasks]
  );

  const handleUpdateMask = useCallback(
    (id: string, patch: Partial<GraphicMask>) => {
      onChangeMasks(masks.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    },
    [masks, onChangeMasks]
  );

  const handleDuplicateMask = useCallback(
    (id: string) => {
      const source = masks.find((m) => m.id === id);
      if (!source) return;
      const clone: GraphicMask = {
        ...source,
        id: createId('mask'),
        x: clamp(source.x + 0.025, 0, 1 - source.width),
        y: clamp(source.y + 0.025, 0, 1 - source.height),
      };
      onChangeMasks([...masks, clone]);
      setSelectedMaskId(clone.id);
    },
    [masks, onChangeMasks]
  );

  const handleDeleteMask = useCallback(
    (id: string) => {
      onChangeMasks(masks.filter((m) => m.id !== id));
      if (selectedMaskId === id) {
        setSelectedMaskId(null);
      }
    },
    [masks, selectedMaskId, onChangeMasks]
  );

  const handleSetAllPageMasksRevealed = useCallback(
    (revealed: boolean) => {
      onChangeMasks(
        masks.map((m) => (m.page === pageNumber ? { ...m, revealed } : m))
      );
    },
    [masks, pageNumber, onChangeMasks]
  );

  // Annotations texte clavier de la page courante
  const pageTextAnnotations = useMemo(
    () => textAnnotations.filter((t) => t.page === pageNumber),
    [textAnnotations, pageNumber]
  );

  const handleAddTextAt = useCallback(
    (pos: { x: number; y: number }) => {
      const nextItem: TextAnnotation = {
        id: createId('txt'),
        page: pageNumber,
        x: pos.x,
        y: pos.y,
        text: '',
        fontStyle: lastTextStyle.fontStyle,
        color: lastTextStyle.color,
        fontSizePct: lastTextStyle.fontSizePct,
        hasBackground: lastTextStyle.hasBackground,
      };
      onChangeTextAnnotations([...textAnnotations, nextItem]);
      setSelectedMaskId(null);
      setSelectedTextId(nextItem.id);
      setEditingTextId(nextItem.id);
      setActiveTool('interact');
    },
    [pageNumber, lastTextStyle, textAnnotations, onChangeTextAnnotations]
  );

  const handleUpdateText = useCallback(
    (id: string, patch: Partial<TextAnnotation>) => {
      if (
        patch.fontStyle !== undefined ||
        patch.color !== undefined ||
        patch.fontSizePct !== undefined ||
        patch.hasBackground !== undefined
      ) {
        setLastTextStyle((prev) => ({
          fontStyle: patch.fontStyle ?? prev.fontStyle,
          color: patch.color ?? prev.color,
          fontSizePct: patch.fontSizePct ?? prev.fontSizePct,
          hasBackground: patch.hasBackground ?? prev.hasBackground,
        }));
      }
      onChangeTextAnnotations(
        textAnnotations.map((t) => (t.id === id ? { ...t, ...patch } : t))
      );
    },
    [textAnnotations, onChangeTextAnnotations]
  );

  const handleDuplicateText = useCallback(
    (id: string) => {
      const source = textAnnotations.find((t) => t.id === id);
      if (!source) return;
      const clone: TextAnnotation = {
        ...source,
        id: createId('txt'),
        x: clamp(source.x + 0.03, 0, 0.94),
        y: clamp(source.y + 0.03, 0, 0.94),
      };
      onChangeTextAnnotations([...textAnnotations, clone]);
      setSelectedTextId(clone.id);
      setEditingTextId(null);
    },
    [textAnnotations, onChangeTextAnnotations]
  );

  const handleDeleteText = useCallback(
    (id: string) => {
      onChangeTextAnnotations(textAnnotations.filter((t) => t.id !== id));
      if (selectedTextId === id) setSelectedTextId(null);
      if (editingTextId === id) setEditingTextId(null);
    },
    [textAnnotations, selectedTextId, editingTextId, onChangeTextAnnotations]
  );

  const handleNextPageOrSupport = useCallback(() => {
    if (kind === 'pdf' && pageNumber < numPages) {
      setPageNumber((p) => Math.min(numPages, p + 1));
      setSelectedMaskId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
      return;
    }
    if (hasNextSupport && onNextSupport) {
      onNextSupport();
    }
  }, [kind, pageNumber, numPages, hasNextSupport, onNextSupport]);

  const handlePrevPageOrSupport = useCallback(() => {
    if (kind === 'pdf' && pageNumber > 1) {
      setPageNumber((p) => Math.max(1, p - 1));
      setSelectedMaskId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
      return;
    }
    if (hasPrevSupport && onPrevSupport) {
      onPrevSupport();
    }
  }, [kind, pageNumber, hasPrevSupport, onPrevSupport]);

  // Raccourcis clavier (navigation continue pages/diapos, zoom, suppression cache, espace pour déplacer)
  useEffect(() => {
    if (readOnlyMirror) return;
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return (
        el?.tagName === 'INPUT' ||
        el?.tagName === 'TEXTAREA' ||
        el?.tagName === 'SELECT' ||
        el?.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomByFactor(1.25);
        return;
      }
      if (e.key === '-') {
        e.preventDefault();
        handleZoomByFactor(0.8);
        return;
      }
      if (e.key === '0') {
        e.preventDefault();
        handleResetView();
        return;
      }

      if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        setActiveTool((prev) => (prev === 'text' ? 'interact' : 'text'));
        return;
      }

      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowRight' || e.key === 'PageDown')
      ) {
        if ((kind === 'pdf' && pageNumber < numPages) || hasNextSupport) {
          e.preventDefault();
          handleNextPageOrSupport();
        }
        return;
      }
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowLeft' || e.key === 'PageUp')
      ) {
        if ((kind === 'pdf' && pageNumber > 1) || hasPrevSupport) {
          e.preventDefault();
          handlePrevPageOrSupport();
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedTextId && !editingTextId) {
        e.preventDefault();
        handleDeleteText(selectedTextId);
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedMaskId && !isClassMode) {
        e.preventDefault();
        handleDeleteMask(selectedMaskId);
        return;
      }

      if (e.key === 'Escape') {
        if (spotlightActive) {
          setSpotlightActive(false);
          return;
        }
        if (curtainActive) {
          setCurtainActive(false);
          return;
        }
        if (selectedTextId || editingTextId) {
          setSelectedTextId(null);
          setEditingTextId(null);
          return;
        }
        if (selectedMaskId) {
          setSelectedMaskId(null);
          return;
        }
        if (activeTool !== 'interact') {
          setActiveTool('interact');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    kind,
    pageNumber,
    numPages,
    hasNextSupport,
    hasPrevSupport,
    handleNextPageOrSupport,
    handlePrevPageOrSupport,
    selectedMaskId,
    selectedTextId,
    editingTextId,
    isClassMode,
    spotlightActive,
    curtainActive,
    activeTool,
    handleZoomByFactor,
    handleResetView,
    handleDeleteMask,
    handleDeleteText,
    readOnlyMirror,
  ]);

  const effectiveTool: StudioTool = spacePressed ? 'pan' : activeTool;

  // Gestion du Pan et du Zoom-to-Box sur la scène
  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;

    if (effectiveTool === 'pan') {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        originX: pan.x,
        originY: pan.y,
      };
      return;
    }

    if ((effectiveTool === 'zoom-box' || effectiveTool === 'crop-slide') && docRef.current) {
      e.preventDefault();
      const rect = docRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      e.currentTarget.setPointerCapture(e.pointerId);
      const purpose = effectiveTool === 'crop-slide' ? 'crop-slide' : 'zoom-box';
      zoomBoxDragRef.current = { startNormX: nx, startNormY: ny, purpose };
      setZoomBoxDraft({ x: nx, y: ny, width: 0, height: 0, purpose });
      return;
    }

    if (e.target === e.currentTarget) {
      setSelectedMaskId(null);
      setSelectedTextId(null);
      setEditingTextId(null);
    }
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (panDragRef.current) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setPan({
        x: panDragRef.current.originX + dx,
        y: panDragRef.current.originY + dy,
      });
      return;
    }

    if (zoomBoxDragRef.current && docRef.current) {
      const rect = docRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
      const x = Math.min(zoomBoxDragRef.current.startNormX, nx);
      const y = Math.min(zoomBoxDragRef.current.startNormY, ny);
      const width = Math.abs(nx - zoomBoxDragRef.current.startNormX);
      const height = Math.abs(ny - zoomBoxDragRef.current.startNormY);
      setZoomBoxDraft({ x, y, width, height, purpose: zoomBoxDragRef.current.purpose });
    }
  };

  const captureNormalizedCropToSlide = useCallback(
    async (bx: number, by: number, bw: number, bh: number) => {
      if (!onCreateCroppedSlide || croppingBusy) return;
      setCroppingBusy(true);
      try {
        let sourceCanvas: HTMLCanvasElement;

        if (kind === 'pdf' && pdfDoc) {
          const page = await pdfDoc.getPage(pageNumber);
          const baseVp = page.getViewport({ scale: 1 });
          const captureScale = clamp(1800 / Math.max(400, baseVp.width), 1.8, 3.2);
          const vp = page.getViewport({ scale: captureScale });

          sourceCanvas = document.createElement('canvas');
          sourceCanvas.width = Math.max(1, Math.round(vp.width));
          sourceCanvas.height = Math.max(1, Math.round(vp.height));
          const sctx = sourceCanvas.getContext('2d');
          if (!sctx) throw new Error('Contexte graphique indisponible.');
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(0, 0, sourceCanvas.width, sourceCanvas.height);
          await page.render({ canvas: sourceCanvas, canvasContext: sctx, viewport: vp }).promise;
        } else {
          const rawBytes = await readAssetBuffer(storedFileName);
          const blob = new Blob([new Uint8Array(rawBytes)]);
          const objectUrl = URL.createObjectURL(blob);
          try {
            const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => reject(new Error("Impossible de décoder l'image source."));
              el.src = objectUrl;
            });
            sourceCanvas = document.createElement('canvas');
            sourceCanvas.width = Math.max(1, imgEl.naturalWidth || 1000);
            sourceCanvas.height = Math.max(1, imgEl.naturalHeight || 700);
            const sctx = sourceCanvas.getContext('2d');
            if (!sctx) throw new Error('Contexte graphique indisponible.');
            sctx.drawImage(imgEl, 0, 0);
          } finally {
            URL.revokeObjectURL(objectUrl);
          }
        }

        const sx = Math.max(0, Math.floor(bx * sourceCanvas.width));
        const sy = Math.max(0, Math.floor(by * sourceCanvas.height));
        const sw = Math.max(12, Math.min(sourceCanvas.width - sx, Math.round(bw * sourceCanvas.width)));
        const sh = Math.max(12, Math.min(sourceCanvas.height - sy, Math.round(bh * sourceCanvas.height)));

        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = sw;
        cropCanvas.height = sh;
        const cctx = cropCanvas.getContext('2d');
        if (!cctx) throw new Error('Contexte de découpe indisponible.');
        cctx.fillStyle = '#ffffff';
        cctx.fillRect(0, 0, sw, sh);
        cctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          cropCanvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Échec de génération PNG.'))),
            'image/png'
          );
        });
        const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
        const baseLabel = title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32) || 'extrait';
        const fileName = `${baseLabel}_p${pageNumber}_${Date.now().toString(36)}.png`;
        const asset = await importImageBuffer(fileName, pngBytes, 'image/png');
        const suggestedTitle = `${title} · Extrait p.${pageNumber}`;
        onCreateCroppedSlide(asset, suggestedTitle);
        setActiveTool('interact');
      } catch (err) {
        console.error('[DocumentStudio crop-slide]', err);
      } finally {
        setCroppingBusy(false);
      }
    },
    [onCreateCroppedSlide, croppingBusy, kind, pdfDoc, pageNumber, storedFileName, title]
  );

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (panDragRef.current) {
      panDragRef.current = null;
      return;
    }

    if (zoomBoxDragRef.current && docRef.current) {
      const rect = docRef.current.getBoundingClientRect();
      const nx = rect.width > 0 ? clamp((e.clientX - rect.left) / rect.width, 0, 1) : 0;
      const ny = rect.height > 0 ? clamp((e.clientY - rect.top) / rect.height, 0, 1) : 0;
      const bx = Math.min(zoomBoxDragRef.current.startNormX, nx);
      const by = Math.min(zoomBoxDragRef.current.startNormY, ny);
      const bw = Math.abs(nx - zoomBoxDragRef.current.startNormX);
      const bh = Math.abs(ny - zoomBoxDragRef.current.startNormY);
      const purpose = zoomBoxDragRef.current.purpose;

      zoomBoxDragRef.current = null;
      setZoomBoxDraft(null);

      if (purpose === 'crop-slide') {
        if (bw >= 0.03 && bh >= 0.03) {
          void captureNormalizedCropToSlide(bx, by, bw, bh);
        }
        return;
      }

      if (bw >= 0.03 && bh >= 0.03 && docWidth > 0 && docHeight > 0 && stageSize.width > 0) {
        const targetZoom = clamp(
          Math.min((stageSize.width * 0.92) / (docWidth * bw), (stageSize.height * 0.92) / (docHeight * bh)),
          0.5,
          5
        );
        const boxCenterX = bx + bw / 2;
        const boxCenterY = by + bh / 2;
        setZoom(targetZoom);
        setPan({
          x: (0.5 - boxCenterX) * (docWidth * targetZoom),
          y: (0.5 - boxCenterY) * (docHeight * targetZoom),
        });
        setActiveTool('interact');
      }
    }
  };

  const toggleCurtain = () => {
    setCurtainActive((prev) => {
      if (!prev) setSpotlightActive(false);
      return !prev;
    });
  };

  const toggleSpotlight = () => {
    setSpotlightActive((prev) => {
      if (!prev) setCurtainActive(false);
      return !prev;
    });
  };

  const hasHiddenMasks = pageMasks.some((m) => !m.revealed);
  const hasRevealedMasks = pageMasks.some((m) => m.revealed);

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden">
      {/* Barre d'outils Studio (Mode Préparation) */}
      {!isClassMode && (
        <div className="shrink-0 bg-white border-b border-[#E6E1D8] px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
          {/* Groupe 1 : Outils d'interaction */}
          <div className="flex items-center gap-1 bg-[#EFECE5] rounded-xl p-1 border border-[#E6E1D8]">
            <button
              type="button"
              onClick={() => setActiveTool('interact')}
              title="Sélectionner / déplacer un cache"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                effectiveTool === 'interact'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>Pointeur</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('pan')}
              title="Déplacer la vue (ou Espace + glisser)"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                effectiveTool === 'pan'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Main</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool(activeTool === 'zoom-box' ? 'interact' : 'zoom-box')}
              title="Zoomer sur une zone (tracer un rectangle)"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                effectiveTool === 'zoom-box'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ScanSearch className="w-3.5 h-3.5" />
              <span>Zoom zone</span>
            </button>

            {onCreateCroppedSlide && (
              <button
                type="button"
                disabled={croppingBusy}
                onClick={() =>
                  setActiveTool(activeTool === 'crop-slide' ? 'interact' : 'crop-slide')
                }
                title="Découper un exercice ou une image pour en faire une diapo dans la séance"
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  effectiveTool === 'crop-slide'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-700 hover:text-amber-800 hover:bg-amber-50'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>{croppingBusy ? 'Capture…' : 'Découper → Diapo'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTool(activeTool === 'mask' ? 'interact' : 'mask')}
              title="Tracer un cache graphique sur le document"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                effectiveTool === 'mask'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SquareDashed className="w-3.5 h-3.5" />
              <span>Tracer un cache</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool(activeTool === 'text' ? 'interact' : 'text')}
              title="Écrire au clavier sur le document (T)"
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                effectiveTool === 'text'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Type className="w-3.5 h-3.5" />
              <span>Texte</span>
            </button>
          </div>

          {/* Groupe 2 : Contrôles de zoom */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
            <button
              type="button"
              onClick={() => handleZoomByFactor(0.8)}
              title="Dézoomer (-)"
              className="p-1.5 rounded-lg text-slate-700 hover:bg-white cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-extrabold text-slate-800 tabular-nums min-w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => handleZoomByFactor(1.25)}
              title="Zoomer (+)"
              className="p-1.5 rounded-lg text-slate-700 hover:bg-white cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              title="Ajuster la page entière (0)"
              className="px-2 py-1 rounded-lg text-xs font-bold text-slate-700 hover:bg-white flex items-center gap-1 cursor-pointer"
            >
              <Maximize className="w-3.5 h-3.5" />
              <span>Page</span>
            </button>
            <button
              type="button"
              onClick={handleFitWidth}
              title="Ajuster à la largeur"
              className="px-2 py-1 rounded-lg text-xs font-bold text-slate-700 hover:bg-white flex items-center gap-1 cursor-pointer"
            >
              <MoveHorizontal className="w-3.5 h-3.5" />
              <span>Largeur</span>
            </button>
          </div>

          {/* Groupe 3 : Caches, Rideau, Projecteur & Pages */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {pageMasks.length > 0 && (
              <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                <span className="px-2 text-xs font-bold text-slate-700">
                  {pageMasks.length} cache{pageMasks.length > 1 ? 's' : ''}
                </span>
                {hasRevealedMasks && (
                  <button
                    type="button"
                    onClick={() => handleSetAllPageMasksRevealed(false)}
                    title="Masquer tous les caches de cette page"
                    className="px-2 py-1 rounded-lg bg-white text-slate-800 hover:bg-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Tout cacher</span>
                  </button>
                )}
                {hasHiddenMasks && (
                  <button
                    type="button"
                    onClick={() => handleSetAllPageMasksRevealed(true)}
                    title="Tout révéler (aperçu)"
                    className="px-2 py-1 rounded-lg bg-white text-slate-800 hover:bg-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Tout révéler</span>
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={toggleCurtain}
              title="Rideau d'écran"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                curtainActive
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <PanelTopClose className="w-3.5 h-3.5" />
              <span>Rideau</span>
            </button>

            <button
              type="button"
              onClick={toggleSpotlight}
              title="Projecteur (spot de concentration)"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                spotlightActive
                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Flashlight className="w-3.5 h-3.5" />
              <span>Projecteur</span>
            </button>

            {(kind === 'pdf' && numPages > 1) || hasPrevSupport || hasNextSupport ? (
              <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
                <button
                  type="button"
                  disabled={(kind !== 'pdf' || pageNumber <= 1) && !hasPrevSupport}
                  onClick={handlePrevPageOrSupport}
                  title={
                    kind === 'pdf' && pageNumber > 1
                      ? 'Page précédente (←)'
                      : 'Support / diapo précédente (←)'
                  }
                  className="p-1 rounded-lg hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {kind === 'pdf' && numPages > 1 && (
                  <span className="px-1.5 text-xs font-extrabold text-slate-800 tabular-nums">
                    {pageNumber} / {numPages}
                  </span>
                )}
                <button
                  type="button"
                  disabled={(kind !== 'pdf' || pageNumber >= numPages) && !hasNextSupport}
                  onClick={handleNextPageOrSupport}
                  title={
                    kind === 'pdf' && pageNumber < numPages
                      ? 'Page suivante (→)'
                      : 'Support / diapo suivante (→)'
                  }
                  className="p-1 rounded-lg hover:bg-white disabled:opacity-35 cursor-pointer disabled:cursor-default"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                {kind === 'pdf' && numPages > 1 && (
                  <button
                    type="button"
                    onClick={() => setPageDrawerOpen((prev) => !prev)}
                    className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      pageDrawerOpen
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Pages</span>
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Corps : Scène + éventuel tiroir de miniatures */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={() => {
            panDragRef.current = null;
            zoomBoxDragRef.current = null;
            setZoomBoxDraft(null);
          }}
          className={`relative flex-1 min-w-0 min-h-0 flex items-center justify-center overflow-hidden select-none ${
            isClassMode ? 'bg-slate-100' : 'bg-slate-200/75'
          } ${
            effectiveTool === 'pan'
              ? 'cursor-grab active:cursor-grabbing'
              : effectiveTool === 'zoom-box'
              ? 'cursor-zoom-in'
              : effectiveTool === 'crop-slide'
              ? 'cursor-crosshair'
              : ''
          }`}
        >
          {loading && (
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/90 border border-slate-200 shadow-sm text-sm font-semibold text-slate-700">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Chargement du document…</span>
            </div>
          )}

          {error && !loading && (
            <div className="max-w-md px-5 py-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold text-center">
              {error}
            </div>
          )}

          {/* Image cachée pour mesurer ses dimensions naturelles dès qu'elle est chargée */}
          {kind === 'image' && (
            <img
              src={getAssetUrl(storedFileName)}
              alt={title}
              onLoad={(e) => {
                const img = e.currentTarget;
                setNaturalSize({
                  width: img.naturalWidth || 1000,
                  height: img.naturalHeight || 700,
                });
              }}
              className="hidden"
            />
          )}

          {!loading && !error && docWidth > 0 && docHeight > 0 && (
            <div
              ref={docRef}
              style={{
                width: `${docWidth * zoom}px`,
                height: `${docHeight * zoom}px`,
                transform: `translate(${pan.x}px, ${pan.y}px)`,
              }}
              className="relative shrink-0 bg-white shadow-lg"
            >
              {kind === 'pdf' ? (
                <canvas ref={canvasRef} className="w-full h-full block" />
              ) : (
                <img
                  src={getAssetUrl(storedFileName)}
                  alt={title}
                  draggable={false}
                  className="w-full h-full block object-contain pointer-events-none"
                />
              )}

              {/* Couche de caches graphiques alignée sur le document */}
              <div className={readOnlyMirror ? 'pointer-events-none' : undefined}>
                <MaskLayer
                  masks={pageMasks}
                  isClassMode={isClassMode}
                  activeTool={effectiveTool}
                  selectedMaskId={selectedMaskId}
                  onSelectMask={(id) => {
                    setSelectedMaskId(id);
                    setSelectedTextId(null);
                    setEditingTextId(null);
                  }}
                  onAddMask={handleAddMask}
                  onUpdateMask={handleUpdateMask}
                  onDuplicateMask={handleDuplicateMask}
                  onDeleteMask={handleDeleteMask}
                />

                {/* Couche d'annotations texte au clavier (Cursive / Script / MAJ) */}
                <TextAnnotationLayer
                  annotations={pageTextAnnotations}
                  docPixelHeight={docHeight * zoom}
                  activeTool={effectiveTool}
                  selectedTextId={selectedTextId}
                  editingTextId={editingTextId}
                  onSelectText={(id) => {
                    setSelectedTextId(id);
                    if (id !== null) setSelectedMaskId(null);
                  }}
                  onSetEditingText={setEditingTextId}
                  onAddTextAt={handleAddTextAt}
                  onUpdateText={handleUpdateText}
                  onDuplicateText={handleDuplicateText}
                  onDeleteText={handleDeleteText}
                />
              </div>

              {/* Rectangle de sélection Zoom sur zone ou Découpe Diapo */}
              {zoomBoxDraft && (
                <div
                  style={{
                    left: `${zoomBoxDraft.x * 100}%`,
                    top: `${zoomBoxDraft.y * 100}%`,
                    width: `${zoomBoxDraft.width * 100}%`,
                    height: `${zoomBoxDraft.height * 100}%`,
                  }}
                  className={`absolute z-30 border-2 rounded-sm pointer-events-none flex items-start justify-end p-1 ${
                    zoomBoxDraft.purpose === 'crop-slide'
                      ? 'border-amber-500 bg-amber-400/20 border-dashed'
                      : 'border-sky-500 bg-sky-400/20'
                  }`}
                >
                  {zoomBoxDraft.purpose === 'crop-slide' && zoomBoxDraft.width > 0.08 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-black shadow-xs">
                      Diapo
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Rideau d'écran et Projecteur */}
          {curtainActive && <CurtainOverlay onClose={() => setCurtainActive(false)} />}
          {spotlightActive && <SpotlightOverlay onClose={() => setSpotlightActive(false)} />}

          {/* Pilule flottante compacte en Mode Classe */}
          {isClassMode && !readOnlyMirror && !classBarCollapsed && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-900/75 hover:bg-slate-900/95 text-white backdrop-blur-xs shadow-xl opacity-80 hover:opacity-100 transition-opacity max-w-[94vw] overflow-x-auto">
              {((kind === 'pdf' && numPages > 1) || hasPrevSupport || hasNextSupport) && (
                <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/20 shrink-0">
                  <button
                    type="button"
                    disabled={(kind !== 'pdf' || pageNumber <= 1) && !hasPrevSupport}
                    onClick={handlePrevPageOrSupport}
                    title={
                      kind === 'pdf' && pageNumber > 1
                        ? 'Page précédente (←)'
                        : 'Support précédent (←)'
                    }
                    className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35 cursor-pointer disabled:cursor-default"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {kind === 'pdf' && numPages > 1 && (
                    <span className="px-1 text-xs font-extrabold tabular-nums">
                      {pageNumber}/{numPages}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={(kind !== 'pdf' || pageNumber >= numPages) && !hasNextSupport}
                    onClick={handleNextPageOrSupport}
                    title={
                      kind === 'pdf' && pageNumber < numPages
                        ? 'Page suivante (→)'
                        : 'Support suivant (→)'
                    }
                    className="p-1.5 rounded-full hover:bg-white/15 disabled:opacity-35 cursor-pointer disabled:cursor-default"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Zoom rapide */}
              <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/20 shrink-0">
                <button
                  type="button"
                  onClick={() => handleZoomByFactor(0.8)}
                  title="Dézoomer (-)"
                  className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  title="Réinitialiser à 100% (0)"
                  className="px-1.5 py-1 rounded-full hover:bg-white/15 text-xs font-extrabold tabular-nums cursor-pointer"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomByFactor(1.25)}
                  title="Zoomer (+)"
                  className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>

              {/* Outils interactifs */}
              <div className="flex items-center gap-1 pr-1.5 border-r border-white/20 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTool('interact')}
                  title="Cliquer sur les caches pour révéler"
                  className={`px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    effectiveTool === 'interact' ? 'bg-white text-slate-900' : 'hover:bg-white/15'
                  }`}
                >
                  <MousePointer2 className="w-3.5 h-3.5" />
                  <span>Cliquer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool(activeTool === 'pan' ? 'interact' : 'pan')}
                  title="Déplacer le document"
                  className={`p-1.5 rounded-full cursor-pointer ${
                    effectiveTool === 'pan' ? 'bg-white text-slate-900' : 'hover:bg-white/15'
                  }`}
                >
                  <Hand className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool(activeTool === 'zoom-box' ? 'interact' : 'zoom-box')}
                  title="Zoomer sur une zone"
                  className={`px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    effectiveTool === 'zoom-box' ? 'bg-sky-400 text-slate-950' : 'hover:bg-white/15'
                  }`}
                >
                  <ScanSearch className="w-3.5 h-3.5" />
                  <span>Zone</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool(activeTool === 'mask' ? 'interact' : 'mask')}
                  title="Ajouter un cache rapide"
                  className={`p-1.5 rounded-full cursor-pointer ${
                    effectiveTool === 'mask' ? 'bg-indigo-400 text-slate-950' : 'hover:bg-white/15'
                  }`}
                >
                  <SquareDashed className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTool(activeTool === 'text' ? 'interact' : 'text')}
                  title="Écrire au clavier sur le document (T)"
                  className={`px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    effectiveTool === 'text' ? 'bg-emerald-400 text-slate-950' : 'hover:bg-white/15'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>Texte</span>
                </button>
              </div>

              {/* Tout cacher / révéler */}
              {pageMasks.length > 0 && (
                <div className="flex items-center gap-1 pr-1.5 border-r border-white/20 shrink-0">
                  {hasHiddenMasks && (
                    <button
                      type="button"
                      onClick={() => handleSetAllPageMasksRevealed(true)}
                      title="Tout révéler"
                      className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {hasRevealedMasks && (
                    <button
                      type="button"
                      onClick={() => handleSetAllPageMasksRevealed(false)}
                      title="Tout recacher"
                      className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Rideau & Projecteur */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={toggleCurtain}
                  title="Rideau d'écran"
                  className={`p-1.5 rounded-full cursor-pointer ${
                    curtainActive ? 'bg-indigo-400 text-slate-950' : 'hover:bg-white/15'
                  }`}
                >
                  <PanelTopClose className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleSpotlight}
                  title="Projecteur"
                  className={`p-1.5 rounded-full cursor-pointer ${
                    spotlightActive ? 'bg-amber-400 text-slate-950' : 'hover:bg-white/15'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                </button>
                {kind === 'pdf' && numPages > 1 && (
                  <button
                    type="button"
                    onClick={() => setPageDrawerOpen((prev) => !prev)}
                    title="Afficher les miniatures de pages"
                    className={`p-1.5 rounded-full cursor-pointer ${
                      pageDrawerOpen ? 'bg-white text-slate-900' : 'hover:bg-white/15'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setClassBarCollapsed(true)}
                  title="Masquer cette barre d'outils"
                  className="p-1.5 rounded-full hover:bg-white/15 text-white/75 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Bouton discret pour réafficher la barre en Mode Classe */}
          {isClassMode && !readOnlyMirror && classBarCollapsed && (
            <button
              type="button"
              onClick={() => setClassBarCollapsed(false)}
              title="Afficher les outils du document"
              className="absolute bottom-3 right-3 z-30 p-2 rounded-full bg-slate-900/45 hover:bg-slate-900/85 text-white backdrop-blur-xs shadow-md opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tiroir latéral des miniatures multi-pages */}
        {kind === 'pdf' && pdfDoc && numPages > 1 && pageDrawerOpen && (
          <aside className="w-44 shrink-0 bg-slate-50 border-l border-slate-200 flex flex-col overflow-hidden">
            <div className="px-3 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Pages ({numPages})
              </span>
              <button
                type="button"
                onClick={() => setPageDrawerOpen(false)}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
              {Array.from({ length: numPages }, (_, idx) => idx + 1).map((pageNum) => (
                <PageThumbnail
                  key={pageNum}
                  pdfDoc={pdfDoc}
                  pageNum={pageNum}
                  isActive={pageNumber === pageNum}
                  maskCount={maskCountByPage.get(pageNum) ?? 0}
                  onSelect={() => {
                    setPageNumber(pageNum);
                    setSelectedMaskId(null);
                    setSelectedTextId(null);
                    setEditingTextId(null);
                  }}
                />
              ))}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
