import { useCallback, useEffect, useState, type DragEvent } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  FileText,
  FolderSearch,
  Image as ImageIcon,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Presentation,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import {
  createDefaultHomeworkData,
  createDefaultNotebookData,
  createDefaultRitualsData,
  PAPER_STYLE_OPTIONS,
  SESSION_COLORS,
} from '../data/defaultWorkspace';
import { formatBytes, revealAsset } from '../services/storageClient';
import type { ImportedAssetDescriptor } from '../types/electron';
import type {
  AppMode,
  ClassHouse,
  GraphicMask,
  HomeworkData,
  NotebookPageData,
  PaperStyle,
  RitualsData,
  SessionItem,
  SupportItem,
  TextAnnotation,
  VpiDocumentViewState,
} from '../types/workspace';
import { HomeworkStudio } from './HomeworkStudio';
import { NotebookStudio } from './NotebookStudio';
import { RitualsStudio } from './RitualsStudio';
import { DocumentStudio } from './studio/DocumentStudio';
import { SessionIconGlyph } from './SessionIconBadge';
import { LofiClassroomStandby } from './vpi/LofiClassroomStandby';

interface MainStageProps {
  session: SessionItem | null;
  activeSupport: SupportItem | null;
  dayDateKey?: string;
  houses: ClassHouse[];
  mode: AppMode;
  focusMode: boolean;
  isFullscreen: boolean;
  hasPrevSession?: boolean;
  hasNextSession?: boolean;
  onPrevSession?: () => void;
  onNextSession?: () => void;
  onToggleFocusMode: () => void;
  onToggleFullscreen: () => void;
  onAdjustHousePoints: (houseId: string, delta: number) => void;
  onSelectSupport: (supportId: string) => void;
  onRenameSupport: (supportId: string, title: string) => void;
  onReorderSupports: (fromIndex: number, toIndex: number) => void;
  onDeleteSupport: (supportId: string) => void;
  onCreateCroppedSlide: (asset: ImportedAssetDescriptor, suggestedTitle: string) => void;
  onChangePaperStyle: (supportId: string, paperStyle: PaperStyle) => void;
  onUpdateSupportMasks: (supportId: string, masks: GraphicMask[]) => void;
  onUpdateSupportTextAnnotations: (supportId: string, annotations: TextAnnotation[]) => void;
  onUpdateSupportNotebookData: (supportId: string, data: NotebookPageData) => void;
  onUpdateSupportHomeworkData: (supportId: string, data: HomeworkData) => void;
  onUpdateSupportRitualsData: (supportId: string, data: RitualsData) => void;
  onExportSupportPdf: (suggestedName: string) => void;
  onPickFiles: () => void;
  onDropFiles: (files: FileList) => void;
  onAddNotebook: (paperStyle: PaperStyle) => void;
  onAddHomework: () => void;
  onAddRituals: () => void;
  onAddSession: () => void;
  onDocumentViewStateChange?: (view: VpiDocumentViewState) => void;
}

function SupportTabIcon({ kind }: { kind: SupportItem['kind'] }) {
  switch (kind) {
    case 'pdf':
      return <FileText className="w-4 h-4 text-rose-600 shrink-0" />;
    case 'image':
      return <ImageIcon className="w-4 h-4 text-sky-600 shrink-0" />;
    case 'notebook':
      return <NotebookPen className="w-4 h-4 text-indigo-600 shrink-0" />;
    case 'homework':
      return <ClipboardList className="w-4 h-4 text-violet-600 shrink-0" />;
    case 'rituals':
      return <Sun className="w-4 h-4 text-amber-500 shrink-0" />;
  }
}

export function MainStage({
  session,
  activeSupport,
  dayDateKey,
  houses,
  mode,
  focusMode,
  isFullscreen,
  hasPrevSession = false,
  hasNextSession = false,
  onPrevSession,
  onNextSession,
  onToggleFocusMode,
  onToggleFullscreen,
  onAdjustHousePoints,
  onSelectSupport,
  onRenameSupport,
  onReorderSupports,
  onDeleteSupport,
  onCreateCroppedSlide,
  onChangePaperStyle,
  onUpdateSupportMasks,
  onUpdateSupportTextAnnotations,
  onUpdateSupportNotebookData,
  onUpdateSupportHomeworkData,
  onUpdateSupportRitualsData,
  onExportSupportPdf,
  onPickFiles,
  onDropFiles,
  onAddNotebook,
  onAddHomework,
  onAddRituals,
  onAddSession,
  onDocumentViewStateChange,
}: MainStageProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [paperMenuOpen, setPaperMenuOpen] = useState(false);
  const [editingSupportId, setEditingSupportId] = useState<string | null>(null);
  const [editingSupportTitle, setEditingSupportTitle] = useState('');
  const [dragSlideIndex, setDragSlideIndex] = useState<number | null>(null);
  const [slideMenuOpen, setSlideMenuOpen] = useState(false);
  const [initialPageEdge, setInitialPageEdge] = useState<'first' | 'last'>('first');
  const isClassMode = mode === 'classe';

  const supports = session?.supports ?? [];
  const currentSupportIndex = activeSupport
    ? supports.findIndex((s) => s.id === activeSupport.id)
    : -1;
  const hasPrevSupport = currentSupportIndex > 0;
  const hasNextSupport =
    currentSupportIndex >= 0 && currentSupportIndex < supports.length - 1;
  const canGoPrev = hasPrevSupport || hasPrevSession;
  const canGoNext = hasNextSupport || hasNextSession;

  const handleSelectSupportDirect = useCallback(
    (supportId: string) => {
      setInitialPageEdge('first');
      onSelectSupport(supportId);
    },
    [onSelectSupport]
  );

  const handleGoNextSupport = useCallback(() => {
    if (hasNextSupport) {
      setInitialPageEdge('first');
      onSelectSupport(supports[currentSupportIndex + 1].id);
      return;
    }
    if (hasNextSession && onNextSession) {
      setInitialPageEdge('first');
      onNextSession();
    }
  }, [hasNextSupport, supports, currentSupportIndex, onSelectSupport, hasNextSession, onNextSession]);

  const handleGoPrevSupport = useCallback(() => {
    if (hasPrevSupport) {
      setInitialPageEdge('last');
      onSelectSupport(supports[currentSupportIndex - 1].id);
      return;
    }
    if (hasPrevSession && onPrevSession) {
      setInitialPageEdge('last');
      onPrevSession();
    }
  }, [hasPrevSupport, supports, currentSupportIndex, onSelectSupport, hasPrevSession, onPrevSession]);

  // Enchaînement clavier sur les supports non-DocumentStudio (Cahier, Tableau blanc, Devoirs, Rituels) et séances vides
  useEffect(() => {
    if (!session) return;
    if (activeSupport && (activeSupport.kind === 'pdf' || activeSupport.kind === 'image')) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (canGoNext) {
          e.preventDefault();
          handleGoNextSupport();
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (canGoPrev) {
          e.preventDefault();
          handleGoPrevSupport();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, activeSupport, canGoNext, canGoPrev, handleGoNextSupport, handleGoPrevSupport]);

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!session || !e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (!session) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  if (!session) {
    if (isClassMode) {
      return (
        <main className="flex-1 flex flex-col min-w-0 relative overflow-hidden">
          <LofiClassroomStandby
            sessionTitle={null}
            houses={houses}
            clockPlacement="top-center"
          />
        </main>
      );
    }

    return (
      <main className="flex-1 flex items-center justify-center p-8 bg-[#F6F4EF]">
        <div className="max-w-md text-center bg-white rounded-3xl border border-slate-200/80 p-8 shadow-sm">
          <BookOpen className="w-12 h-12 text-indigo-600 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-slate-900 mb-2">Aucune séance sélectionnée</h2>
          <p className="text-sm text-slate-600 mb-5">
            Créez une séance dans la frise de gauche pour y glisser vos PDF, images ou pages de cahier.
          </p>
          <button
            type="button"
            onClick={onAddSession}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer"
          >
            + Créer une séance
          </button>
        </div>
      </main>
    );
  }

  const theme = SESSION_COLORS[session.color];

  return (
    <main
      className="flex-1 flex flex-col min-w-0 bg-[#F6F4EF] relative overflow-hidden"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* En-tête de la séance active (visible uniquement en Mode Préparation) */}
      {!isClassMode && (
        <div className="no-print shrink-0 bg-white/95 border-b border-slate-200/80 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onToggleFocusMode}
              title={focusMode ? 'Afficher la frise des séances' : 'Mode Focus (masquer la frise)'}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              {focusMode ? (
                <>
                  <PanelLeftOpen className="w-4 h-4 text-indigo-600" />
                  <span>Frise</span>
                </>
              ) : (
                <>
                  <PanelLeftClose className="w-4 h-4 text-slate-600" />
                  <span>Focus</span>
                </>
              )}
            </button>

            <div
              className={`w-9 h-9 rounded-xl shrink-0 flex items-center justify-center ${theme.iconBg} ${theme.iconText}`}
            >
              <SessionIconGlyph icon={session.icon} className="w-5 h-5" />
            </div>

            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 truncate">{session.title}</h2>
              <p className="text-xs font-semibold text-slate-500 tabular-nums">
                {session.startTime} – {session.endTime} · {session.supports.length} support
                {session.supports.length > 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onPickFiles}
              className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importer PDF / Images</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPaperMenuOpen((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <NotebookPen className="w-3.5 h-3.5 text-amber-700" />
                <span>+ Cahier</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {paperMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setPaperMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-30">
                    {PAPER_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onAddNotebook(opt.id);
                          setPaperMenuOpen(false);
                        }}
                        className="w-full text-left px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onAddNotebook('blank')}
              title="Ajouter une diapo Tableau blanc vierge (idéal avec Sablier / Sonomètre)"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Presentation className="w-3.5 h-3.5 text-slate-700" />
              <span>+ Tableau blanc</span>
            </button>

            <button
              type="button"
              onClick={onAddHomework}
              className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ClipboardList className="w-3.5 h-3.5 text-violet-700" />
              <span>+ Devoirs</span>
            </button>

            <button
              type="button"
              onClick={onAddRituals}
              className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sun className="w-3.5 h-3.5 text-amber-600" />
              <span>+ Rituels</span>
            </button>
          </div>
        </div>
      )}

      {/* Ruban Diaporama des supports (Mode Préparation) */}
      {!isClassMode && session.supports.length > 0 && (
        <div className="no-print shrink-0 bg-white/80 border-b border-slate-200/80 px-4 sm:px-5 py-2 flex items-center gap-2 overflow-x-auto">
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0 mr-1">
            Diaporama ({session.supports.length})
          </span>
          {session.supports.map((support, index) => {
            const isSelected = activeSupport?.id === support.id;
            const isEditing = editingSupportId === support.id;

            if (isEditing) {
              return (
                <input
                  key={support.id}
                  autoFocus
                  value={editingSupportTitle}
                  onChange={(e) => setEditingSupportTitle(e.target.value)}
                  onBlur={() => {
                    const clean = editingSupportTitle.trim();
                    if (clean) onRenameSupport(support.id, clean);
                    setEditingSupportId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const clean = editingSupportTitle.trim();
                      if (clean) onRenameSupport(support.id, clean);
                      setEditingSupportId(null);
                    }
                    if (e.key === 'Escape') setEditingSupportId(null);
                  }}
                  className="px-3 py-1.5 rounded-xl border-2 border-indigo-500 bg-white text-xs font-bold text-slate-900 w-44 focus:outline-none shrink-0"
                />
              );
            }

            return (
              <div
                key={support.id}
                draggable
                onDragStart={() => setDragSlideIndex(index)}
                onDragOver={(e) => {
                  if (dragSlideIndex === null || dragSlideIndex === index) return;
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragSlideIndex !== null && dragSlideIndex !== index) {
                    onReorderSupports(dragSlideIndex, index);
                  }
                  setDragSlideIndex(null);
                }}
                onDragEnd={() => setDragSlideIndex(null)}
                onClick={() => handleSelectSupportDirect(support.id)}
                onDoubleClick={() => {
                  setEditingSupportId(support.id);
                  setEditingSupportTitle(support.title);
                }}
                title="Cliquer pour ouvrir · Double-cliquer pour renommer · Glisser pour réordonner"
                className={`group flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold shrink-0 transition-all cursor-pointer select-none ${
                  isSelected
                    ? 'bg-white border-indigo-500 text-indigo-800 shadow-xs ring-2 ring-indigo-100'
                    : 'bg-white/70 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center shrink-0 tabular-nums ${
                    isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {index + 1}
                </span>
                <SupportTabIcon kind={support.kind} />
                <span className="max-w-44 truncate">{support.title}</span>
                <button
                  type="button"
                  title="Renommer cette diapo"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingSupportId(support.id);
                    setEditingSupportTitle(support.title);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 opacity-0 group-hover:opacity-100 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  title="Retirer cette diapo"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSupport(support.id);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Zone centrale d'affichage du support */}
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
          isClassMode ? 'p-0' : 'p-4'
        }`}
      >
        {!activeSupport ? (
          isClassMode ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <LofiClassroomStandby
                sessionTitle={session.title}
                houses={houses}
                clockPlacement="top-center"
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <EmptySessionDropzone
                sessionTitle={session.title}
                isClassMode={false}
                onPickFiles={onPickFiles}
                onAddNotebook={() => onAddNotebook('seyes')}
                onAddHomework={onAddHomework}
                onAddRituals={onAddRituals}
              />
            </div>
          )
        ) : (
          <SupportViewer
            key={activeSupport.id}
            support={activeSupport}
            dayDateKey={dayDateKey}
            houses={houses}
            isClassMode={isClassMode}
            isFullscreen={isFullscreen}
            initialPageEdge={initialPageEdge}
            hasPrevSupport={canGoPrev}
            hasNextSupport={canGoNext}
            onPrevSupport={handleGoPrevSupport}
            onNextSupport={handleGoNextSupport}
            onToggleFullscreen={onToggleFullscreen}
            onAdjustHousePoints={onAdjustHousePoints}
            onCreateCroppedSlide={onCreateCroppedSlide}
            onChangePaperStyle={(style) => onChangePaperStyle(activeSupport.id, style)}
            onChangeMasks={(masks) => onUpdateSupportMasks(activeSupport.id, masks)}
            onChangeTextAnnotations={(annotations) =>
              onUpdateSupportTextAnnotations(activeSupport.id, annotations)
            }
            onChangeNotebookData={(data) =>
              onUpdateSupportNotebookData(activeSupport.id, data)
            }
            onChangeHomeworkData={(data) =>
              onUpdateSupportHomeworkData(activeSupport.id, data)
            }
            onChangeRitualsData={(data) =>
              onUpdateSupportRitualsData(activeSupport.id, data)
            }
            onExportPdf={() => onExportSupportPdf(activeSupport.title)}
            onDocumentViewStateChange={onDocumentViewStateChange}
          />
        )}
      </div>

      {/* Contrôle Diaporama discret en Mode Classe (enchaîne supports et séances) */}
      {isClassMode && (session.supports.length > 1 || hasPrevSession || hasNextSession) && (
          <div className="no-print absolute top-3 left-3 z-30 flex flex-col items-start gap-1.5">
            <div className="flex items-center gap-1 px-2 py-1.5 rounded-full bg-slate-900/75 hover:bg-slate-900/95 text-white backdrop-blur-xs shadow-lg opacity-75 hover:opacity-100 transition-opacity">
              <button
                type="button"
                disabled={!canGoPrev}
                onClick={handleGoPrevSupport}
                title={
                  hasPrevSupport
                    ? 'Diapo précédente (←)'
                    : 'Séance précédente (←)'
                }
                className="p-1 rounded-full hover:bg-white/15 disabled:opacity-30 cursor-pointer disabled:cursor-default"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => session.supports.length > 1 && setSlideMenuOpen((v) => !v)}
                className="px-2.5 py-0.5 rounded-full hover:bg-white/15 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                {session.supports.length > 1 ? (
                  <>
                    <span className="tabular-nums text-amber-300">
                      {Math.max(0, currentSupportIndex) + 1}/{session.supports.length}
                    </span>
                    <span className="max-w-44 truncate">{activeSupport?.title}</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                  </>
                ) : (
                  <span className="max-w-48 truncate">
                    {activeSupport?.title ?? session.title}
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={!canGoNext}
                onClick={handleGoNextSupport}
                title={
                  hasNextSupport
                    ? 'Diapo suivante (→)'
                    : 'Séance suivante (→)'
                }
                className="p-1 rounded-full hover:bg-white/15 disabled:opacity-30 cursor-pointer disabled:cursor-default"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {slideMenuOpen && (
              <div className="w-64 rounded-2xl bg-slate-900/95 text-white border border-white/15 shadow-2xl p-1.5 space-y-0.5 backdrop-blur-md">
                {session.supports.map((support, index) => {
                  const isSelected = activeSupport?.id === support.id;
                  return (
                    <button
                      key={support.id}
                      type="button"
                      onClick={() => {
                        handleSelectSupportDirect(support.id);
                        setSlideMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <span className="w-4 text-amber-300 font-black tabular-nums">
                        {index + 1}.
                      </span>
                      <span className="truncate">{support.title}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
      )}

      {/* Overlay glisser-déposer */}
      {isDraggingOver && (
        <div className="absolute inset-3 rounded-3xl border-4 border-dashed border-indigo-500 bg-indigo-600/10 backdrop-blur-[2px] z-40 flex items-center justify-center pointer-events-none">
          <div className="bg-white rounded-3xl px-8 py-6 shadow-2xl border border-indigo-200 text-center">
            <FilePlus2 className="w-12 h-12 text-indigo-600 mx-auto mb-2" />
            <p className="text-lg font-extrabold text-slate-900">
              Déposez vos PDF ou images ici
            </p>
            <p className="text-sm text-slate-600 mt-1">
              Ils seront copiés dans votre dossier local pour « {session.title} ».
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

interface EmptySessionDropzoneProps {
  sessionTitle: string;
  isClassMode: boolean;
  onPickFiles: () => void;
  onAddNotebook: () => void;
  onAddHomework: () => void;
  onAddRituals: () => void;
}

function EmptySessionDropzone({
  sessionTitle,
  isClassMode,
  onPickFiles,
  onAddNotebook,
  onAddHomework,
  onAddRituals,
}: EmptySessionDropzoneProps) {
  return (
    <div className="flex-1 rounded-3xl border-2 border-dashed border-slate-300 bg-white flex flex-col items-center justify-center p-8 text-center">
      <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
        <FilePlus2 className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-extrabold text-slate-900">
        {isClassMode ? 'Aucun support dans cette séance' : 'Glissez vos PDF ou images ici'}
      </h2>
      <p className="text-sm text-slate-600 max-w-lg mt-1.5">
        {isClassMode
          ? `Passez en mode Préparation pour ajouter un PDF, une image ou une page de cahier à « ${sessionTitle} ».`
          : `Tout fichier déposé dans ${sessionTitle} est copié directement dans votre dossier local sur le disque (aucune perte possible).`}
      </p>

      {!isClassMode && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onPickFiles}
            className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <FolderSearch className="w-4 h-4" />
            <span>Parcourir mes fichiers (PDF, PNG, JPG…)</span>
          </button>
          <button
            type="button"
            onClick={onAddNotebook}
            className="px-4 py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <NotebookPen className="w-4 h-4 text-amber-700" />
            <span>Page de cahier Seyès</span>
          </button>
          <button
            type="button"
            onClick={onAddHomework}
            className="px-4 py-3 rounded-2xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-900 text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <ClipboardList className="w-4 h-4 text-violet-700" />
            <span>Cahier de texte</span>
          </button>
          <button
            type="button"
            onClick={onAddRituals}
            className="px-4 py-3 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-sm font-bold flex items-center gap-2 cursor-pointer"
          >
            <Sun className="w-4 h-4 text-amber-600" />
            <span>Rituels du matin</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface SupportViewerProps {
  support: SupportItem;
  dayDateKey?: string;
  houses: ClassHouse[];
  isClassMode: boolean;
  isFullscreen: boolean;
  initialPageEdge: 'first' | 'last';
  hasPrevSupport: boolean;
  hasNextSupport: boolean;
  onPrevSupport: () => void;
  onNextSupport: () => void;
  onToggleFullscreen: () => void;
  onAdjustHousePoints: (houseId: string, delta: number) => void;
  onCreateCroppedSlide: (asset: ImportedAssetDescriptor, suggestedTitle: string) => void;
  onChangePaperStyle: (style: PaperStyle) => void;
  onChangeMasks: (masks: GraphicMask[]) => void;
  onChangeTextAnnotations: (annotations: TextAnnotation[]) => void;
  onChangeNotebookData: (data: NotebookPageData) => void;
  onChangeHomeworkData: (data: HomeworkData) => void;
  onChangeRitualsData: (data: RitualsData) => void;
  onExportPdf: () => void;
  onDocumentViewStateChange?: (view: VpiDocumentViewState) => void;
}

function SupportViewer({
  support,
  dayDateKey,
  houses,
  isClassMode,
  isFullscreen,
  initialPageEdge,
  hasPrevSupport,
  hasNextSupport,
  onPrevSupport,
  onNextSupport,
  onToggleFullscreen,
  onAdjustHousePoints,
  onCreateCroppedSlide,
  onChangePaperStyle,
  onChangeMasks,
  onChangeTextAnnotations,
  onChangeNotebookData,
  onChangeHomeworkData,
  onChangeRitualsData,
  onExportPdf,
  onDocumentViewStateChange,
}: SupportViewerProps) {
  if ((support.kind === 'pdf' || support.kind === 'image') && support.asset) {
    const isPdf = support.kind === 'pdf';
    return (
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
          isClassMode
            ? 'bg-slate-100'
            : 'rounded-2xl bg-white border border-slate-200 shadow-xs'
        }`}
      >
        {!isClassMode && (
          <div className="no-print shrink-0 px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-md text-xs font-extrabold ${
                  isPdf ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'
                }`}
              >
                {isPdf ? 'PDF' : 'IMAGE'}
              </span>
              <span className="text-sm font-bold text-slate-900 truncate">
                {support.asset.originalName}
              </span>
              <span className="text-xs font-medium text-slate-500 shrink-0">
                ({formatBytes(support.asset.sizeBytes)})
              </span>
            </div>

            <button
              type="button"
              onClick={() => void revealAsset(support.asset!.storedFileName)}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Afficher dans le Finder</span>
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0">
          <DocumentStudio
            kind={isPdf ? 'pdf' : 'image'}
            storedFileName={support.asset.storedFileName}
            title={support.title}
            masks={support.masks ?? []}
            textAnnotations={support.textAnnotations ?? []}
            isClassMode={isClassMode}
            initialPageEdge={initialPageEdge}
            hasPrevSupport={hasPrevSupport}
            hasNextSupport={hasNextSupport}
            onPrevSupport={onPrevSupport}
            onNextSupport={onNextSupport}
            onChangeMasks={onChangeMasks}
            onChangeTextAnnotations={onChangeTextAnnotations}
            onCreateCroppedSlide={onCreateCroppedSlide}
            onViewStateChange={onDocumentViewStateChange}
          />
        </div>
      </div>
    );
  }

  if (support.kind === 'notebook') {
    const paperStyle: PaperStyle = support.paperStyle ?? 'seyes';
    const notebookData = support.notebookData ?? createDefaultNotebookData(paperStyle);

    return (
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
          isClassMode
            ? ''
            : 'rounded-2xl border border-slate-300 shadow-xs bg-white'
        }`}
      >
        <NotebookStudio
          title={support.title}
          paperStyle={paperStyle}
          data={notebookData}
          isClassMode={isClassMode}
          onChangePaperStyle={onChangePaperStyle}
          onChangeData={onChangeNotebookData}
          onExportPdf={onExportPdf}
        />
      </div>
    );
  }

  if (support.kind === 'rituals') {
    const ritualsData = support.ritualsData ?? createDefaultRitualsData();

    return (
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden bg-white ${
          isClassMode ? '' : 'rounded-2xl border border-slate-200 shadow-xs'
        }`}
      >
        <RitualsStudio
          data={ritualsData}
          dayDateKey={dayDateKey}
          houses={houses}
          mode={isClassMode ? 'classe' : 'preparation'}
          isFullscreen={isFullscreen}
          onToggleFullscreen={onToggleFullscreen}
          onAdjustHousePoints={onAdjustHousePoints}
          onChange={onChangeRitualsData}
        />
      </div>
    );
  }

  // Cahier de texte
  const homeworkData = support.homeworkData ?? createDefaultHomeworkData();

  return (
    <div
      className={`flex-1 min-h-0 flex flex-col overflow-hidden bg-white ${
        isClassMode ? '' : 'rounded-2xl border border-slate-200 shadow-xs'
      }`}
    >
      <HomeworkStudio
        data={homeworkData}
        isClassMode={isClassMode}
        onChangeData={onChangeHomeworkData}
        onExportPdf={onExportPdf}
      />
    </div>
  );
}
