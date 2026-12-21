import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Gauge,
  Loader2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Shuffle,
  Timer,
} from 'lucide-react';
import { AppSidebar } from './components/AppSidebar';
import {
  buildLiveStudentsList,
  ClassroomLiveView,
} from './components/classroom/ClassroomLiveView';
import { DisplaySettingsModal } from './components/DisplaySettingsModal';
import { HelpModal } from './components/HelpModal';
import { UpdateModal } from './components/UpdateModal';
import { HomeView } from './components/HomeView';
import { HousesClassView } from './components/houses/HousesClassView';
import { JournalWorkspaceView } from './components/journal/JournalWorkspaceView';
import { MainStage } from './components/MainStage';
import { ClassroomToolsWidget } from './components/pilotage/ClassroomToolsWidget';
import { NoiseGlyph } from './components/pilotage/ClimateIcons';
import { ClimateWidget } from './components/pilotage/ClimateWidget';
import { formatTimerSeconds, VisualTimerWidget } from './components/pilotage/VisualTimerWidget';
import { SoundMeterWidget } from './components/pilotage/SoundMeterWidget';
import { SessionModal, type SessionModalSaveValues } from './components/SessionModal';
import { StorageModal } from './components/StorageModal';
import { StudentsView } from './components/students/StudentsView';
import { TimelineSidebar } from './components/TimelineSidebar';
import { DayStripBar, TopBar } from './components/TopBar';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import {
  cloneDayWithFreshIds,
  cloneSessionWithFreshIds,
  cloneWorkspaceWithFreshIds,
  createDefaultHomeworkData,
  createDefaultNotebookData,
  createDefaultRitualsData,
  createDefaultWorkspace,
  createId,
  DEFAULT_SESSION_CLIMATE,
  NOISE_LEVEL_OPTIONS,
  normalizeWorkspaceDates,
} from './data/defaultWorkspace';
import {
  DEFAULT_HOUSES,
  ensureClassEvaluationsAndSync,
  ensureEvaluationSettings,
  normalizeStudentsForCe2,
} from './data/studentsData';
import {
  getDisciplineMeta,
  sortSessionsByStartTime,
} from './data/journalData';
import {
  buildTimetableFromRealWeek,
  syncSessionWithSequences,
} from './data/sessionSyncEngine';
import { playTimerSound } from './services/soundEffects';
import * as storageClient from './services/storageClient';
import type { ImportedAssetDescriptor, PackKind } from './types/electron';
import type {
  AppMode,
  AppPage,
  ClassEvaluation,
  ClassHouse,
  ClassroomLiveState,
  ClassroomPointPopupEvent,
  ClassroomSeatingPlan,
  DisplayMode,
  DisplaysSnapshot,
  EvaluationSettings,
  GraphicMask,
  HomeworkData,
  NeedsGroupSet,
  NotebookPageData,
  PaperStyle,
  PeriodTimetable,
  PlannerZoom,
  RitualsData,
  SchoolDay,
  SchoolPeriodId,
  SchoolWeekdayIndex,
  SessionClimate,
  SessionItem,
  StorageInfo,
  StudentProfile,
  SupportItem,
  TeachingSequence,
  TextAnnotation,
  TimerSoundKind,
  VpiDocumentViewState,
  WorkspaceData,
} from './types/workspace';
import {
  addDays,
  formatDayLabelFromDateKey,
  getPeriodInfoForDateKey,
  getTodayDateKey,
  parseDateKey,
  toDateKey,
} from './utils/calendar';

function ensureClassroomLive(raw?: ClassroomLiveState): ClassroomLiveState {
  if (!raw) {
    return {
      seatAssignments: {},
      behaviorByStudentId: {},
      pointsByStudentId: {},
      absentStudentIds: [],
      workStatusByStudentId: {},
      vpiHideBehaviorColors: false,
      viewStyle: 'iso',
      overlayMode: 'both',
      showNames: true,
      projectOnVpi: false,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    seatAssignments: raw.seatAssignments ?? {},
    behaviorByStudentId: raw.behaviorByStudentId ?? {},
    pointsByStudentId: raw.pointsByStudentId ?? {},
    absentStudentIds: raw.absentStudentIds ?? [],
    workStatusByStudentId: raw.workStatusByStudentId ?? {},
    vpiHideBehaviorColors: Boolean(raw.vpiHideBehaviorColors),
    viewStyle: raw.viewStyle ?? 'iso',
    overlayMode: raw.overlayMode ?? 'both',
    showNames: raw.showNames ?? true,
    projectOnVpi: Boolean(raw.projectOnVpi),
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  };
}

export function App() {
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [activeSupportId, setActiveSupportId] = useState<string>('');
  const [activePage, setActivePage] = useState<AppPage>('home');
  const [vpiPointPopups, setVpiPointPopups] = useState<ClassroomPointPopupEvent[]>([]);
  const handlePushClassroomPopup = useCallback((popup: ClassroomPointPopupEvent) => {
    const now = Date.now();
    setVpiPointPopups((prev) => [...prev.filter((p) => now - p.createdAt < 2200), popup]);
    window.setTimeout(() => {
      setVpiPointPopups((prev) => prev.filter((p) => p.id !== popup.id));
    }, 2200);
  }, []);
  const [requestedAgendaZoom, setRequestedAgendaZoom] = useState<PlannerZoom>('week');
  const [requestedAgendaNonce, setRequestedAgendaNonce] = useState(0);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone?: 'danger' | 'warning';
    onConfirm: () => void;
  } | null>(null);
  const [includeWednesday, setIncludeWednesday] = useState(true);
  const [mode, setMode] = useState<AppMode>('preparation');
  const [focusMode, setFocusMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('cockpit_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [toast, setToast] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<SessionItem | null>(null);
  const [modalTargetDayId, setModalTargetDayId] = useState<string | null>(null);
  const [storageModalOpen, setStorageModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [hasUpdateAvailable, setHasUpdateAvailable] = useState(false);

  // Vérification silencieuse de mise à jour au démarrage (Electron uniquement, hors dev)
  useEffect(() => {
    if (!storageClient.isElectronEnvironment()) return;
    const timer = window.setTimeout(() => {
      void storageClient
        .getUpdaterStatus()
        .then((st) => {
          if (st.isDevMode) return null;
          return storageClient.checkUiUpdate();
        })
        .then((res) => {
          if (res?.ok && res.hasUpdate) {
            setHasUpdateAvailable(true);
          }
        })
        .catch(() => {
          // Ignore silently if offline
        });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, []);
  const [packBusy, setPackBusy] = useState(false);
  const [lastExportSummary, setLastExportSummary] = useState<{
    filePath: string;
    assetCount: number;
    sizeBytes: number;
  } | null>(null);
  const [pendingWorkspaceImport, setPendingWorkspaceImport] = useState<{
    label: string;
    importedAssets: number;
    workspace: WorkspaceData;
  } | null>(null);

  // Minuteur visuel (persiste même réduit)
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerExpanded, setTimerExpanded] = useState(false);
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(300);
  const [timerRemainingSeconds, setTimerRemainingSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerFinished, setTimerFinished] = useState(false);
  const [timerSound, setTimerSound] = useState<TimerSoundKind>('chime');
  const [timerHideNumbers, setTimerHideNumbers] = useState(false);

  // Sonomètre visuel primaire (redimensionnable & déplaçable partout)
  const [soundMeterOpen, setSoundMeterOpen] = useState(false);
  const [soundMeterExpanded, setSoundMeterExpanded] = useState(false);

  // Affichage automatique et permanent sur le VPI (indépendant du fait que le widget soit réduit sur le PC)
  const [timerOnVpi, setTimerOnVpi] = useState(false);
  const [timerVisualMeta, setTimerVisualMeta] = useState<{
    visualMode: 'disc' | 'hourglass';
    widgetWidth: number;
    posNormX?: number;
    posNormY?: number;
    posVersion?: number;
  }>({ visualMode: 'hourglass', widgetWidth: 320 });
  const [soundMeterOnVpi, setSoundMeterOnVpi] = useState(false);
  const [soundMeterLive, setSoundMeterLive] = useState<{
    level: number;
    threshold: number;
    isOver: boolean;
    micActive: boolean;
    widgetWidth: number;
    posNormX?: number;
    posNormY?: number;
    posVersion?: number;
  }>({ level: 18, threshold: 65, isOver: false, micActive: false, widgetWidth: 300 });

  // Climat sonore, modalités & matériel
  const [climateOpen, setClimateOpen] = useState(false);
  const [climateExpanded, setClimateExpanded] = useState(false);
  const [climatePinnedBadge, setClimatePinnedBadge] = useState(false);

  // Outils transversaux rapides (Tirage, Groupes, Consignes)
  const [toolsOpen, setToolsOpen] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);

  // Double écran / Recopiage & Projection VPI Élèves
  const [displayMode, setDisplayMode] = useState<DisplayMode>(() => {
    try {
      const raw = window.localStorage.getItem('cockpit_display_prefs_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { mode?: DisplayMode };
        if (parsed.mode === 'dual' || parsed.mode === 'mirror') return parsed.mode;
      }
    } catch {
      // ignore
    }
    return 'dual';
  });
  const [displaysSnapshot, setDisplaysSnapshot] = useState<DisplaysSnapshot | null>(null);
  const [displayModalOpen, setDisplayModalOpen] = useState(false);
  const [displayBusy, setDisplayBusy] = useState(false);
  const [vpiBlackout, setVpiBlackout] = useState(false);
  const [documentViewState, setDocumentViewState] = useState<VpiDocumentViewState | null>(null);

  const hasLoadedRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((kind: 'info' | 'error', text: string) => {
    setToast({ kind, text });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshStorageInfo = useCallback(async () => {
    try {
      const info = await storageClient.getStorageInfo();
      setStorageInfo(info);
    } catch {
      // Ignore outside Electron
    }
  }, []);

  // Chargement initial depuis le disque
  useEffect(() => {
    let cancelled = false;

    async function init() {
      if (!storageClient.isElectronEnvironment()) {
        const fallbackBase = createDefaultWorkspace();
        const fallback: WorkspaceData = {
          ...fallbackBase,
          houses: fallbackBase.houses ?? DEFAULT_HOUSES,
          evaluationSettings: ensureEvaluationSettings(fallbackBase.evaluationSettings),
          timetables: fallbackBase.timetables ?? {},
          sequences: fallbackBase.sequences ?? [],
        };
        setWorkspace(fallback);
        setActiveSessionId(fallback.days[0]?.sessions[0]?.id ?? '');
        setActiveSupportId(fallback.days[0]?.sessions[0]?.supports[0]?.id ?? '');
        hasLoadedRef.current = true;
        return;
      }

      try {
        const [loaded, info, fsState] = await Promise.all([
          storageClient.loadWorkspace(),
          storageClient.getStorageInfo(),
          storageClient.isFullscreen(),
        ]);
        if (cancelled) return;

        const rawLoaded = loaded ?? createDefaultWorkspace();
        const dated = normalizeWorkspaceDates(rawLoaded);
        const normalizedStudents = dated.students
          ? normalizeStudentsForCe2(dated.students)
          : undefined;
        const syncedEvals = normalizedStudents
          ? ensureClassEvaluationsAndSync(normalizedStudents, dated.evaluations)
          : { evaluations: dated.evaluations ?? [], students: normalizedStudents };
        const ensuredSettings = ensureEvaluationSettings(dated.evaluationSettings);
        const initial: WorkspaceData = {
          ...dated,
          houses: dated.houses && dated.houses.length > 0 ? dated.houses : DEFAULT_HOUSES,
          evaluationSettings: ensuredSettings,
          students: syncedEvals.students,
          evaluations: syncedEvals.evaluations,
          timetables: dated.timetables ?? {},
          sequences: dated.sequences ?? [],
        };
        if (
          !loaded ||
          dated !== rawLoaded ||
          !dated.evaluationSettings ||
          !dated.houses ||
          dated.houses.length === 0 ||
          !dated.timetables ||
          !dated.sequences ||
          (!dated.evaluations && Boolean(normalizedStudents?.length))
        ) {
          await storageClient.saveWorkspace(initial);
        }

        const day = initial.days.find((d) => d.id === initial.activeDayId) ?? initial.days[0];
        const firstSession = day?.sessions[0];

        setWorkspace(initial);
        setStorageInfo(info);
        setIsFullscreen(fsState);
        setActiveSessionId(firstSession?.id ?? '');
        setActiveSupportId(firstSession?.supports[0]?.id ?? '');
        hasLoadedRef.current = true;
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        showToast('error', `Impossible de lire le dossier local : ${msg}`);
      }
    }

    void init();
    const unsubscribe = storageClient.subscribeFullscreen(setIsFullscreen);

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [showToast]);

  // Sauvegarde automatique atomique sur disque
  useEffect(() => {
    if (!hasLoadedRef.current || !workspace || !storageClient.isElectronEnvironment()) {
      return;
    }

    setSaveStatus('saving');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(() => {
      storageClient
        .saveWorkspace(workspace)
        .then(() => setSaveStatus('saved'))
        .catch(() => setSaveStatus('error'));
    }, 150);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [workspace]);

  // Décompte du minuteur (1 tick par seconde)
  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  // Détection de fin du minuteur (déclenche l'alerte sonore exactement une fois)
  useEffect(() => {
    if (timerRunning && timerRemainingSeconds === 0) {
      setTimerRunning(false);
      setTimerFinished(true);
      playTimerSound(timerSound);
    }
  }, [timerRunning, timerRemainingSeconds, timerSound]);

  // Raccourci clavier F pour le plein écran VPI
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isEditing) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (storageClient.isElectronEnvironment()) {
          void storageClient.toggleFullscreen();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeDay = useMemo(() => {
    if (!workspace) return null;
    return workspace.days.find((d) => d.id === workspace.activeDayId) ?? workspace.days[0] ?? null;
  }, [workspace]);

  const activeSession = useMemo(() => {
    if (!activeDay) return null;
    return activeDay.sessions.find((s) => s.id === activeSessionId) ?? activeDay.sessions[0] ?? null;
  }, [activeDay, activeSessionId]);

  const activeSupport = useMemo(() => {
    if (!activeSession) return null;
    return (
      activeSession.supports.find((sup) => sup.id === activeSupportId) ??
      activeSession.supports[0] ??
      null
    );
  }, [activeSession, activeSupportId]);

  const updateWorkspace = useCallback((updater: (prev: WorkspaceData) => WorkspaceData) => {
    setWorkspace((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      return {
        ...next,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleSelectDay = (dayId: string) => {
    if (!workspace) return;
    const nextDay = workspace.days.find((d) => d.id === dayId);
    const nextSession = nextDay?.sessions[0] ?? null;
    updateWorkspace((prev) => ({ ...prev, activeDayId: dayId }));
    setActiveSessionId(nextSession?.id ?? '');
    setActiveSupportId(nextSession?.supports[0]?.id ?? '');
  };

  const handleAddDay = (label: string) => {
    const newDayId = createId('day');
    updateWorkspace((prev) => ({
      ...prev,
      activeDayId: newDayId,
      days: [...prev.days, { id: newDayId, label, sessions: [] }],
    }));
    setActiveSessionId('');
    setActiveSupportId('');
  };

  const handleRenameDay = (dayId: string, label: string) => {
    updateWorkspace((prev) => ({
      ...prev,
      days: prev.days.map((d) => (d.id === dayId ? { ...d, label } : d)),
    }));
  };

  const handleDuplicateDay = (dayId: string) => {
    if (!workspace) return;
    const source = workspace.days.find((d) => d.id === dayId);
    if (!source) return;
    const copy = cloneDayWithFreshIds(source, `${source.label} (copie)`);
    const idx = workspace.days.findIndex((d) => d.id === dayId);
    const nextDays = [...workspace.days];
    nextDays.splice(idx + 1, 0, copy);
    updateWorkspace((prev) => ({
      ...prev,
      activeDayId: copy.id,
      days: nextDays,
    }));
    setActiveSessionId(copy.sessions[0]?.id ?? '');
    setActiveSupportId(copy.sessions[0]?.supports[0]?.id ?? '');
    showToast('info', `Journée « ${copy.label} » créée.`);
  };

  const handleDeleteDay = (dayId: string) => {
    if (!workspace || workspace.days.length <= 1) return;
    const targetDay = workspace.days.find((d) => d.id === dayId);
    const sessionCount = targetDay?.sessions.length ?? 0;
    setPendingConfirm({
      title: 'Supprimer cette journée ?',
      description: `La journée « ${targetDay?.label ?? ''} »${
        sessionCount > 0 ? ` et ses ${sessionCount} séance${sessionCount > 1 ? 's' : ''}` : ''
      } seront supprimées.`,
      confirmLabel: 'Supprimer la journée',
      tone: 'danger',
      onConfirm: () => {
        const remaining = workspace.days.filter((d) => d.id !== dayId);
        const nextDay = remaining[0];
        updateWorkspace((prev) => ({
          ...prev,
          days: remaining,
          activeDayId: prev.activeDayId === dayId ? nextDay.id : prev.activeDayId,
        }));
        setActiveSessionId(nextDay.sessions[0]?.id ?? '');
        setActiveSupportId(nextDay.sessions[0]?.supports[0]?.id ?? '');
      },
    });
  };

  const handleSelectSession = (sessionId: string) => {
    setActiveSessionId(sessionId);
    const session = activeDay?.sessions.find((s) => s.id === sessionId);
    setActiveSupportId(session?.supports[0]?.id ?? '');
  };

  const handleSaveSessionModal = (values: SessionModalSaveValues) => {
    const targetDayId = modalTargetDayId ?? activeDay?.id;
    if (!targetDayId) return;

    const existingDay = workspace?.days.find((d) => d.id === targetDayId);
    const targetDateKey = existingDay?.dateKey;
    const savedSessionId = editingSession ? editingSession.id : createId('sess');

    let toastDetail = '';

    updateWorkspace((prev) => {
      const nextDays = prev.days.map((day) => {
        if (day.id !== targetDayId) return day;
        if (editingSession) {
          return {
            ...day,
            sessions: day.sessions.map((s) =>
              s.id === editingSession.id
                ? {
                    ...s,
                    title: values.title,
                    startTime: values.startTime,
                    endTime: values.endTime,
                    color: values.color,
                    icon: values.icon,
                    disciplineId: values.disciplineId ?? s.disciplineId,
                    objective: values.objective,
                    competencyIds: values.competencyIds ?? s.competencyIds,
                  }
                : s
            ),
          };
        }
        const newSession: SessionItem = {
          id: savedSessionId,
          title: values.title,
          startTime: values.startTime,
          endTime: values.endTime,
          color: values.color,
          icon: values.icon,
          disciplineId: values.disciplineId,
          objective: values.objective,
          competencyIds: values.competencyIds,
          journalStatus: 'planned',
          supports: [],
        };
        return {
          ...day,
          sessions: sortSessionsByStartTime([...day.sessions, newSession]),
        };
      });

      const baseNext: WorkspaceData = {
        ...prev,
        days: nextDays,
      };

      if (!targetDateKey) return baseNext;

      const synced = syncSessionWithSequences(baseNext, targetDateKey, savedSessionId, {
        explicitSequenceId: values.sequenceLinkMode,
        autoCreateSequence: values.sequenceLinkMode !== 'none',
        preserveCustomCompetencies: true,
      });

      if (synced.syncedSequenceTitle) {
        toastDetail = `Synchronisé avec « ${synced.syncedSequenceTitle} »${
          synced.detectedCompetencyCount > 0
            ? ` (${synced.detectedCompetencyCount} comp. CE2)`
            : ''
        }.`;
      }
      return synced.workspace;
    });

    if (targetDayId === activeDay?.id && !editingSession) {
      setActiveSessionId(savedSessionId);
      setActiveSupportId('');
    }

    setSessionModalOpen(false);
    setEditingSession(null);
    setModalTargetDayId(null);
    if (toastDetail) {
      showToast('info', toastDetail);
    }
  };

  const handleDuplicateSession = (sessionId: string) => {
    if (!activeDay) return;
    const idx = activeDay.sessions.findIndex((s) => s.id === sessionId);
    if (idx < 0) return;
    const source = activeDay.sessions[idx];
    const copy = cloneSessionWithFreshIds(source, `${source.title} (copie)`);
    const nextSessions = [...activeDay.sessions];
    nextSessions.splice(idx + 1, 0, copy);

    updateWorkspace((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.id !== activeDay.id ? d : { ...d, sessions: nextSessions }
      ),
    }));
    setActiveSessionId(copy.id);
    setActiveSupportId(copy.supports[0]?.id ?? '');
    showToast('info', `Séance dupliquée : « ${copy.title} ».`);
  };

  const handleDeleteSession = (sessionId: string) => {
    if (!activeDay || !workspace) return;
    const targetSession = activeDay.sessions.find((s) => s.id === sessionId);
    const supportCount = targetSession?.supports.length ?? 0;
    setPendingConfirm({
      title: 'Supprimer cette séance ?',
      description: `La séance « ${targetSession?.title ?? 'sans titre'} »${
        supportCount > 0
          ? ` et ses ${supportCount} support${supportCount > 1 ? 's' : ''} associé${
              supportCount > 1 ? 's' : ''
            }`
          : ''
      } seront supprimés.`,
      confirmLabel: 'Supprimer la séance',
      tone: 'danger',
      onConfirm: () => {
        const remaining = activeDay.sessions.filter((s) => s.id !== sessionId);

        updateWorkspace((prev) => ({
          ...prev,
          days: prev.days.map((d) => (d.id === activeDay.id ? { ...d, sessions: remaining } : d)),
        }));

        if (activeSessionId === sessionId) {
          const next = remaining[0] ?? null;
          setActiveSessionId(next?.id ?? '');
          setActiveSupportId(next?.supports[0]?.id ?? '');
        }

        // Nettoyer les fichiers devenus orphelins
        if (targetSession && storageClient.isElectronEnvironment()) {
          const otherReferenced = new Set<string>();
          for (const day of workspace.days) {
            for (const sess of day.sessions) {
              if (sess.id === sessionId) continue;
              for (const sup of sess.supports) {
                if (sup.asset) otherReferenced.add(sup.asset.storedFileName);
              }
            }
          }
          for (const sup of targetSession.supports) {
            if (sup.asset && !otherReferenced.has(sup.asset.storedFileName)) {
              void storageClient.deleteAsset(sup.asset.storedFileName).then(refreshStorageInfo);
            }
          }
        }
      },
    });
  };

  const handleMoveSession = (sessionId: string, direction: 'up' | 'down') => {
    if (!activeDay) return;
    const idx = activeDay.sessions.findIndex((s) => s.id === sessionId);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= activeDay.sessions.length) return;

    const reordered = [...activeDay.sessions];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);

    updateWorkspace((prev) => ({
      ...prev,
      days: prev.days.map((d) => (d.id === activeDay.id ? { ...d, sessions: reordered } : d)),
    }));
  };

  const appendSupportsToSession = useCallback(
    (sessionId: string, newSupports: SupportItem[]) => {
      if (!activeDay || newSupports.length === 0) return;
      updateWorkspace((prev) => ({
        ...prev,
        days: prev.days.map((day) =>
          day.id !== activeDay.id
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) =>
                  sess.id === sessionId
                    ? { ...sess, supports: [...sess.supports, ...newSupports] }
                    : sess
                ),
              }
        ),
      }));
      setActiveSessionId(sessionId);
      setActiveSupportId(newSupports[0].id);
    },
    [activeDay, updateWorkspace]
  );

  const convertDescriptorsToSupports = (descriptors: ImportedAssetDescriptor[]): SupportItem[] => {
    const now = new Date().toISOString();
    return descriptors.map((item) => ({
      id: createId('sup'),
      title: storageClient.stripExtension(item.originalName),
      kind: item.kind,
      asset: {
        storedFileName: item.storedFileName,
        originalName: item.originalName,
        mimeType: item.mimeType,
        sizeBytes: item.sizeBytes,
      },
      createdAt: now,
    }));
  };

  const handlePickFiles = async () => {
    if (!activeSession) return;
    try {
      const descriptors = await storageClient.pickFiles();
      if (descriptors.length === 0) return;
      const supports = convertDescriptorsToSupports(descriptors);
      appendSupportsToSession(activeSession.id, supports);
      await refreshStorageInfo();
      showToast(
        'info',
        `${supports.length} fichier${supports.length > 1 ? 's' : ''} enregistré${
          supports.length > 1 ? 's' : ''
        } dans le dossier local.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleDropFilesOnSession = async (sessionId: string, files: FileList) => {
    try {
      const { imported, errors } = await storageClient.importDroppedFiles(files);
      if (imported.length > 0) {
        const supports = convertDescriptorsToSupports(imported);
        appendSupportsToSession(sessionId, supports);
        await refreshStorageInfo();
        showToast(
          'info',
          `${supports.length} support${supports.length > 1 ? 's' : ''} ajouté${
            supports.length > 1 ? 's' : ''
          } et copié${supports.length > 1 ? 's' : ''} sur le disque.`
        );
      }
      if (errors.length > 0) {
        showToast('error', errors[0]);
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleAddNotebook = (paperStyle: PaperStyle) => {
    if (!activeSession) return;
    const labelMap: Record<PaperStyle, string> = {
      seyes: 'Page de cahier Seyès',
      grid: 'Page petits carreaux',
      lined: 'Page lignée',
      blank: 'Page blanche',
      chalkboard: 'Tableau vert',
    };
    const count = activeSession.supports.filter((s) => s.kind === 'notebook').length + 1;
    const item: SupportItem = {
      id: createId('sup'),
      title: count > 1 ? `${labelMap[paperStyle]} (${count})` : labelMap[paperStyle],
      kind: 'notebook',
      paperStyle,
      notebookData: createDefaultNotebookData(paperStyle),
      createdAt: new Date().toISOString(),
    };
    appendSupportsToSession(activeSession.id, [item]);
  };

  const handleAddHomework = () => {
    if (!activeSession) return;
    const item: SupportItem = {
      id: createId('sup'),
      title: 'Cahier de texte',
      kind: 'homework',
      homeworkData: createDefaultHomeworkData(),
      createdAt: new Date().toISOString(),
    };
    appendSupportsToSession(activeSession.id, [item]);
  };

  const handleAddRituals = () => {
    if (!activeSession) return;
    const item: SupportItem = {
      id: createId('sup'),
      title: 'Rituels du matin',
      kind: 'rituals',
      ritualsData: createDefaultRitualsData(),
      createdAt: new Date().toISOString(),
    };
    appendSupportsToSession(activeSession.id, [item]);
  };

  const handleAdjustHousePoints = useCallback(
    (houseId: string, delta: number) => {
      updateWorkspace((prev) => ({
        ...prev,
        houses: (prev.houses ?? DEFAULT_HOUSES).map((h) =>
          h.id === houseId ? { ...h, points: Math.max(0, h.points + delta) } : h
        ),
      }));
      if (delta > 0) {
        playTimerSound('chime');
      }
    },
    [updateWorkspace]
  );

  const handleRenameSupport = useCallback(
    (supportId: string, title: string) => {
      if (!activeDay || !activeSession) return;
      updateWorkspace((prev) => ({
        ...prev,
        days: prev.days.map((day) =>
          day.id !== activeDay.id
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) =>
                  sess.id !== activeSession.id
                    ? sess
                    : {
                        ...sess,
                        supports: sess.supports.map((sup) =>
                          sup.id === supportId ? { ...sup, title } : sup
                        ),
                      }
                ),
              }
        ),
      }));
    },
    [activeDay, activeSession, updateWorkspace]
  );

  const handleReorderSupports = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (!activeDay || !activeSession || fromIndex === toIndex) return;
      updateWorkspace((prev) => ({
        ...prev,
        days: prev.days.map((day) =>
          day.id !== activeDay.id
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) => {
                  if (sess.id !== activeSession.id) return sess;
                  const list = [...sess.supports];
                  if (
                    fromIndex < 0 ||
                    fromIndex >= list.length ||
                    toIndex < 0 ||
                    toIndex >= list.length
                  ) {
                    return sess;
                  }
                  const [moved] = list.splice(fromIndex, 1);
                  list.splice(toIndex, 0, moved);
                  return { ...sess, supports: list };
                }),
              }
        ),
      }));
    },
    [activeDay, activeSession, updateWorkspace]
  );

  const handleCreateCroppedSlide = useCallback(
    (asset: ImportedAssetDescriptor, suggestedTitle: string) => {
      if (!activeDay || !activeSession) return;
      const newSupport: SupportItem = {
        id: createId('sup'),
        title: suggestedTitle,
        kind: 'image',
        asset: {
          storedFileName: asset.storedFileName,
          originalName: asset.originalName,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
        },
        masks: [],
        textAnnotations: [],
        createdAt: new Date().toISOString(),
      };

      updateWorkspace((prev) => ({
        ...prev,
        days: prev.days.map((day) =>
          day.id !== activeDay.id
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) => {
                  if (sess.id !== activeSession.id) return sess;
                  const activeIdx = sess.supports.findIndex((s) => s.id === activeSupportId);
                  const insertAt = activeIdx >= 0 ? activeIdx + 1 : sess.supports.length;
                  const nextSupports = [...sess.supports];
                  nextSupports.splice(insertAt, 0, newSupport);
                  return { ...sess, supports: nextSupports };
                }),
              }
        ),
      }));
      setActiveSupportId(newSupport.id);
      void refreshStorageInfo();
      showToast('info', `Diapo « ${suggestedTitle} » ajoutée au diaporama !`);
    },
    [activeDay, activeSession, activeSupportId, updateWorkspace, refreshStorageInfo, showToast]
  );

  const handleToggleSessionStepDone = useCallback(
    (sessionId: string, stepId: string) => {
      if (!activeDay) return;
      updateWorkspace((prev) => ({
        ...prev,
        days: prev.days.map((day) =>
          day.id !== activeDay.id
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) =>
                  sess.id !== sessionId
                    ? sess
                    : {
                        ...sess,
                        steps: (sess.steps ?? []).map((st) =>
                          st.id === stepId ? { ...st, done: !st.done } : st
                        ),
                      }
                ),
              }
        ),
      }));
    },
    [activeDay, updateWorkspace]
  );

  const handleStartTimerForMinutes = useCallback((minutes: number) => {
    const secs = Math.max(60, Math.round(minutes * 60));
    setTimerTotalSeconds(secs);
    setTimerRemainingSeconds(secs);
    setTimerFinished(false);
    setTimerRunning(true);
    setTimerOpen(true);
    setTimerExpanded(false);
    setTimerOnVpi(true);
  }, []);

  const handleDeleteSupport = (supportId: string) => {
    if (!activeDay || !activeSession || !workspace) return;
    const targetSupport = activeSession.supports.find((s) => s.id === supportId);
    setPendingConfirm({
      title: 'Supprimer ce support ?',
      description: `Le support « ${targetSupport?.title ?? 'sans titre'} » (et ses caches/annotations) sera retiré de cette séance.`,
      confirmLabel: 'Supprimer le support',
      tone: 'danger',
      onConfirm: () => {
        const remaining = activeSession.supports.filter((s) => s.id !== supportId);

        updateWorkspace((prev) => ({
          ...prev,
          days: prev.days.map((day) =>
            day.id !== activeDay.id
              ? day
              : {
                  ...day,
                  sessions: day.sessions.map((sess) =>
                    sess.id !== activeSession.id ? sess : { ...sess, supports: remaining }
                  ),
                }
          ),
        }));

        if (activeSupport?.id === supportId) {
          setActiveSupportId(remaining[0]?.id ?? '');
        }

        if (targetSupport?.asset && storageClient.isElectronEnvironment()) {
          const storedName = targetSupport.asset.storedFileName;
          let stillUsed = false;
          for (const day of workspace.days) {
            for (const sess of day.sessions) {
              for (const sup of sess.supports) {
                if (sup.id !== supportId && sup.asset?.storedFileName === storedName) {
                  stillUsed = true;
                }
              }
            }
          }
          if (!stillUsed) {
            void storageClient.deleteAsset(storedName).then(refreshStorageInfo);
          }
        }
      },
    });
  };

  const handleChangePaperStyle = (supportId: string, paperStyle: PaperStyle) => {
    if (!activeDay || !activeSession) return;
    updateWorkspace((prev) => ({
      ...prev,
      days: prev.days.map((day) =>
        day.id !== activeDay.id
          ? day
          : {
              ...day,
              sessions: day.sessions.map((sess) =>
                sess.id !== activeSession.id
                  ? sess
                  : {
                      ...sess,
                      supports: sess.supports.map((sup) =>
                        sup.id === supportId ? { ...sup, paperStyle } : sup
                      ),
                    }
              ),
            }
      ),
    }));
  };

  const updateActiveSupportField = useCallback(
    (supportId: string, patch: Partial<SupportItem>) => {
      if (!activeDay || !activeSession) return;
      updateWorkspace((prev) => ({
        ...prev,
        days: prev.days.map((day) =>
          day.id !== activeDay.id
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) =>
                  sess.id !== activeSession.id
                    ? sess
                    : {
                        ...sess,
                        supports: sess.supports.map((sup) =>
                          sup.id === supportId ? { ...sup, ...patch } : sup
                        ),
                      }
                ),
              }
        ),
      }));
    },
    [activeDay, activeSession, updateWorkspace]
  );

  const handleUpdateSupportMasks = useCallback(
    (supportId: string, masks: GraphicMask[]) => {
      updateActiveSupportField(supportId, { masks });
    },
    [updateActiveSupportField]
  );

  const handleUpdateSupportTextAnnotations = useCallback(
    (supportId: string, textAnnotations: TextAnnotation[]) => {
      updateActiveSupportField(supportId, { textAnnotations });
    },
    [updateActiveSupportField]
  );

  const handleUpdateSupportNotebookData = useCallback(
    (supportId: string, notebookData: NotebookPageData) => {
      updateActiveSupportField(supportId, { notebookData });
    },
    [updateActiveSupportField]
  );

  const handleUpdateSupportHomeworkData = useCallback(
    (supportId: string, homeworkData: HomeworkData) => {
      updateActiveSupportField(supportId, { homeworkData });
    },
    [updateActiveSupportField]
  );

  const handleUpdateSupportRitualsData = useCallback(
    (supportId: string, ritualsData: RitualsData) => {
      updateActiveSupportField(supportId, { ritualsData });
    },
    [updateActiveSupportField]
  );

  const handleChooseStorageFolder = async () => {
    try {
      const result = await storageClient.chooseStorageFolder();
      if (!result.changed) return;

      if (result.info) {
        setStorageInfo(result.info);
      }

      if (result.workspace) {
        const nextWorkspace = result.workspace;
        const day =
          nextWorkspace.days.find((d) => d.id === nextWorkspace.activeDayId) ??
          nextWorkspace.days[0];
        setWorkspace(nextWorkspace);
        setActiveSessionId(day?.sessions[0]?.id ?? '');
        setActiveSupportId(day?.sessions[0]?.supports[0]?.id ?? '');
        showToast('info', 'Dossier chargé avec ses données existantes.');
      } else if (workspace) {
        await storageClient.saveWorkspace(workspace);
        showToast('info', 'Nouveau dossier configuré et journée enregistrée.');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleUpdateSessionClimate = useCallback(
    (sessionId: string, climate: SessionClimate) => {
      if (!activeDay) return;
      updateWorkspace((prev) => ({
        ...prev,
        days: prev.days.map((day) =>
          day.id !== activeDay.id
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) =>
                  sess.id === sessionId ? { ...sess, climate } : sess
                ),
              }
        ),
      }));
    },
    [activeDay, updateWorkspace]
  );

  const handleUpdateStudents = useCallback(
    (nextStudents: StudentProfile[]) => {
      updateWorkspace((prev) => ({
        ...prev,
        students: nextStudents,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateEvaluationsAndStudents = useCallback(
    (evaluations: ClassEvaluation[], nextStudents: StudentProfile[]) => {
      updateWorkspace((prev) => ({
        ...prev,
        evaluations,
        students: nextStudents,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateEvaluationSettings = useCallback(
    (evaluationSettings: EvaluationSettings) => {
      updateWorkspace((prev) => ({
        ...prev,
        evaluationSettings,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateHouses = useCallback(
    (houses: ClassHouse[]) => {
      updateWorkspace((prev) => ({
        ...prev,
        houses,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateClassroomLive = useCallback(
    (classroomLive: ClassroomLiveState) => {
      updateWorkspace((prev) => ({
        ...prev,
        classroomLive,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateSeatingPlan = useCallback(
    (seatingPlan: ClassroomSeatingPlan) => {
      updateWorkspace((prev) => ({
        ...prev,
        seatingPlan,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateNeedsGroupSets = useCallback(
    (needsGroupSets: NeedsGroupSet[]) => {
      updateWorkspace((prev) => ({
        ...prev,
        needsGroupSets,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateTimetables = useCallback(
    (timetables: Partial<Record<SchoolPeriodId, PeriodTimetable>>) => {
      updateWorkspace((prev) => ({
        ...prev,
        timetables,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateSequences = useCallback(
    (sequences: TeachingSequence[]) => {
      updateWorkspace((prev) => ({
        ...prev,
        sequences,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateDayJournal = useCallback(
    (dateKey: string, updater: (day: SchoolDay) => SchoolDay) => {
      updateWorkspace((prev) => {
        const existing = prev.days.find((d) => d.dateKey === dateKey);
        const updatedDay = existing
          ? updater(existing)
          : updater({
              id: createId('day'),
              label: formatDayLabelFromDateKey(dateKey),
              dateKey,
              sessions: [],
            });

        let nextWs: WorkspaceData = {
          ...prev,
          days: existing
            ? prev.days.map((d) => (d.id === existing.id ? updatedDay : d))
            : [...prev.days, updatedDay],
        };

        // Synchroniser toutes les séances déjà liées à une séquence (sans auto-créer à chaque frappe)
        for (const sess of updatedDay.sessions) {
          if (sess.sequenceId) {
            nextWs = syncSessionWithSequences(nextWs, dateKey, sess.id, {
              autoCreateSequence: false,
              preserveCustomCompetencies: true,
            }).workspace;
          }
        }

        return nextWs;
      });
    },
    [updateWorkspace]
  );

  const handleAdoptWeekAsTimetable = useCallback(
    (mondayDateKey: string) => {
      if (!workspace) return;
      const pInfo = getPeriodInfoForDateKey(mondayDateKey);
      const nextTimetable = buildTimetableFromRealWeek(
        workspace.days,
        mondayDateKey,
        pInfo.periodId,
        includeWednesday
      );
      updateWorkspace((prev) => ({
        ...prev,
        timetables: {
          ...(prev.timetables ?? {}),
          [pInfo.periodId]: nextTimetable,
        },
      }));
      showToast(
        'info',
        `Cette semaine réelle a été adoptée comme nouvelle trame type (${pInfo.periodId}).`
      );
    },
    [workspace, includeWednesday, updateWorkspace, showToast]
  );

  const handleEnsureAndOpenPrepSheet = useCallback(
    (dateKey: string, session: SessionItem) => {
      if (!workspace) return null;
      const res = syncSessionWithSequences(workspace, dateKey, session.id, {
        forceCreateIfMissing: true,
        preserveCustomCompetencies: true,
      });
      updateWorkspace(() => res.workspace);
      if (res.syncedSequenceId && res.syncedSequenceSessionId) {
        showToast('info', `Fiche de prép synchronisée : ${res.syncedSequenceTitle}`);
        return {
          sequenceId: res.syncedSequenceId,
          sequenceSessionId: res.syncedSequenceSessionId,
        };
      }
      return null;
    },
    [workspace, updateWorkspace, showToast]
  );

  const handleExportSessionPack = useCallback(
    async (dateKey: string, sessionId: string) => {
      if (!workspace || !storageClient.isElectronEnvironment()) {
        showToast('info', "L'export Pack (.zip + PDF) nécessite l'application bureau.");
        return;
      }
      const day = workspace.days.find((d) => d.dateKey === dateKey);
      const sess = day?.sessions.find((s) => s.id === sessionId);
      if (!sess) return;
      try {
        const res = await storageClient.exportPack({
          kind: 'session',
          label: sess.title,
          payload: cloneSessionWithFreshIds(sess, sess.title),
        });
        if (!res.canceled && res.filePath) {
          showToast(
            'info',
            `Pack séance exporté (${res.assetCount ?? 0} document(s) inclus).`
          );
        }
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : String(err));
      }
    },
    [workspace, showToast]
  );

  const handleApplyTimetableToWeek = useCallback(
    (timetable: PeriodTimetable, mondayDateKey: string, strategy: 'merge' | 'replace') => {
      const monday = parseDateKey(mondayDateKey);
      const dayIndices: SchoolWeekdayIndex[] = timetable.includeWednesday
        ? [0, 1, 2, 3, 4]
        : [0, 1, 3, 4];

      updateWorkspace((prev) => {
        let nextDays = [...prev.days];

        for (const dayIdx of dayIndices) {
          const dateKey = toDateKey(addDays(monday, dayIdx));
          const slots = sortSessionsByStartTime(
            timetable.slots.filter((s) => s.dayIndex === dayIdx)
          );
          const existingIdx = nextDays.findIndex((d) => d.dateKey === dateKey);
          const existingDay: SchoolDay =
            existingIdx >= 0
              ? nextDays[existingIdx]
              : {
                  id: createId('day'),
                  label: formatDayLabelFromDateKey(dateKey),
                  dateKey,
                  sessions: [],
                };

          const baseSessions =
            strategy === 'replace'
              ? existingDay.sessions.filter((s) => !s.fromTimetableSlotId)
              : [...existingDay.sessions];

          const mergedSessions = [...baseSessions];
          for (const slot of slots) {
            const alreadyPresent =
              strategy === 'merge' &&
              mergedSessions.some(
                (s) =>
                  s.fromTimetableSlotId === slot.id ||
                  (s.startTime === slot.startTime && s.title === slot.title)
              );
            if (!alreadyPresent) {
              mergedSessions.push({
                id: createId('sess'),
                title: slot.title,
                startTime: slot.startTime,
                endTime: slot.endTime,
                color: slot.color,
                icon: slot.icon,
                disciplineId: slot.disciplineId,
                objective: slot.notes,
                journalStatus: 'planned',
                fromTimetableSlotId: slot.id,
                supports: [],
              });
            }
          }

          const updatedDay: SchoolDay = {
            ...existingDay,
            sessions: sortSessionsByStartTime(mergedSessions),
          };

          if (existingIdx >= 0) {
            nextDays[existingIdx] = updatedDay;
          } else {
            nextDays.push(updatedDay);
          }
        }

        return {
          ...prev,
          days: nextDays,
        };
      });

      showToast(
        'info',
        `Trame ${timetable.periodId} appliquée sur la semaine du ${formatDayLabelFromDateKey(
          mondayDateKey
        )}.`
      );
    },
    [updateWorkspace, showToast]
  );

  const handlePostponeSession = useCallback(
    (fromDateKey: string, sessionId: string, targetDateKey: string) => {
      updateWorkspace((prev) => {
        const sourceDay = prev.days.find((d) => d.dateKey === fromDateKey);
        const sourceSess = sourceDay?.sessions.find((s) => s.id === sessionId);
        if (!sourceDay || !sourceSess) return prev;

        const cloned = cloneSessionWithFreshIds(sourceSess);
        const targetSession: SessionItem = {
          ...cloned,
          journalStatus: 'planned',
          postponedToDateKey: undefined,
        };

        let nextDays = prev.days.map((d) =>
          d.id !== sourceDay.id
            ? d
            : {
                ...d,
                sessions: d.sessions.map((s) =>
                  s.id === sessionId
                    ? {
                        ...s,
                        journalStatus: 'postponed' as const,
                        postponedToDateKey: targetDateKey,
                      }
                    : s
                ),
              }
        );

        const targetIdx = nextDays.findIndex((d) => d.dateKey === targetDateKey);
        if (targetIdx >= 0) {
          const td = nextDays[targetIdx];
          nextDays[targetIdx] = {
            ...td,
            sessions: sortSessionsByStartTime([...td.sessions, targetSession]),
          };
        } else {
          nextDays = [
            ...nextDays,
            {
              id: createId('day'),
              label: formatDayLabelFromDateKey(targetDateKey),
              dateKey: targetDateKey,
              sessions: [targetSession],
            },
          ];
        }

        const nextSequences =
          sourceSess.sequenceId && sourceSess.sequenceSessionId && prev.sequences
            ? prev.sequences.map((seq) =>
                seq.id !== sourceSess.sequenceId
                  ? seq
                  : {
                      ...seq,
                      sessions: seq.sessions.map((ss) =>
                        ss.id === sourceSess.sequenceSessionId
                          ? {
                              ...ss,
                              scheduledDateKey: targetDateKey,
                              linkedSessionId: targetSession.id,
                              status: 'scheduled' as const,
                            }
                          : ss
                      ),
                    }
              )
            : prev.sequences;

        return {
          ...prev,
          days: nextDays,
          sequences: nextSequences,
        };
      });

      showToast('info', `Séance reportée au ${formatDayLabelFromDateKey(targetDateKey)}.`);
    },
    [updateWorkspace, showToast]
  );

  const handleMoveSessionBetweenDays = useCallback(
    (fromDateKey: string, sessionId: string, targetDateKey: string) => {
      if (fromDateKey === targetDateKey) return;
      updateWorkspace((prev) => {
        const sourceDay = prev.days.find((d) => d.dateKey === fromDateKey);
        const movingSess = sourceDay?.sessions.find((s) => s.id === sessionId);
        if (!sourceDay || !movingSess) return prev;

        let nextDays = prev.days.map((d) =>
          d.id === sourceDay.id
            ? { ...d, sessions: d.sessions.filter((s) => s.id !== sessionId) }
            : d
        );

        const targetIdx = nextDays.findIndex((d) => d.dateKey === targetDateKey);
        if (targetIdx >= 0) {
          const td = nextDays[targetIdx];
          nextDays[targetIdx] = {
            ...td,
            sessions: sortSessionsByStartTime([...td.sessions, movingSess]),
          };
        } else {
          nextDays = [
            ...nextDays,
            {
              id: createId('day'),
              label: formatDayLabelFromDateKey(targetDateKey),
              dateKey: targetDateKey,
              sessions: [movingSess],
            },
          ];
        }

        const nextSequences =
          movingSess.sequenceId && movingSess.sequenceSessionId && prev.sequences
            ? prev.sequences.map((seq) =>
                seq.id !== movingSess.sequenceId
                  ? seq
                  : {
                      ...seq,
                      sessions: seq.sessions.map((ss) =>
                        ss.id === movingSess.sequenceSessionId
                          ? { ...ss, scheduledDateKey: targetDateKey }
                          : ss
                      ),
                    }
              )
            : prev.sequences;

        return {
          ...prev,
          days: nextDays,
          sequences: nextSequences,
        };
      });

      showToast('info', `Séance déplacée vers ${formatDayLabelFromDateKey(targetDateKey)}.`);
    },
    [updateWorkspace, showToast]
  );

  const handleScheduleSequenceSession = useCallback(
    ({
      sequenceId,
      sequenceSessionId,
      dateKey,
      startTime,
      endTime,
      attachPrepPdf,
    }: {
      sequenceId: string;
      sequenceSessionId: string;
      dateKey: string;
      startTime: string;
      endTime: string;
      attachPrepPdf: boolean;
    }) => {
      updateWorkspace((prev) => {
        const seq = (prev.sequences ?? []).find((s) => s.id === sequenceId);
        const seqSess = seq?.sessions.find((ss) => ss.id === sequenceSessionId);
        if (!seq || !seqSess) return prev;

        const discMeta = getDisciplineMeta(seq.disciplineId);
        const supports: SupportItem[] = [];
        if (attachPrepPdf && seqSess.prepSheet.pdfAsset) {
          supports.push({
            id: createId('sup'),
            title: seqSess.prepSheet.pdfAsset.originalName.replace(/\.pdf$/i, ''),
            kind: 'pdf',
            asset: { ...seqSess.prepSheet.pdfAsset },
            masks: [],
            textAnnotations: [],
            createdAt: new Date().toISOString(),
          });
        }

        const newSession: SessionItem = {
          id: createId('sess'),
          title: `${seqSess.title}`,
          startTime,
          endTime,
          color: discMeta.sessionColor,
          icon: discMeta.sessionIcon,
          disciplineId: seq.disciplineId,
          competencyIds: [...seq.competencyIds],
          sequenceId: seq.id,
          sequenceSessionId: seqSess.id,
          objective: seqSess.objective || seqSess.prepSheet.objectives,
          journalStatus: 'planned',
          supports,
        };

        let nextDays = [...prev.days];
        const targetIdx = nextDays.findIndex((d) => d.dateKey === dateKey);
        if (targetIdx >= 0) {
          const td = nextDays[targetIdx];
          nextDays[targetIdx] = {
            ...td,
            sessions: sortSessionsByStartTime([...td.sessions, newSession]),
          };
        } else {
          nextDays = [
            ...nextDays,
            {
              id: createId('day'),
              label: formatDayLabelFromDateKey(dateKey),
              dateKey,
              sessions: [newSession],
            },
          ];
        }

        const nextSequences = (prev.sequences ?? []).map((s) =>
          s.id !== sequenceId
            ? s
            : {
                ...s,
                sessions: s.sessions.map((ss) =>
                  ss.id === sequenceSessionId
                    ? {
                        ...ss,
                        scheduledDateKey: dateKey,
                        linkedSessionId: newSession.id,
                        status: 'scheduled' as const,
                      }
                    : ss
                ),
                updatedAt: new Date().toISOString(),
              }
        );

        return {
          ...prev,
          days: nextDays,
          sequences: nextSequences,
        };
      });

      showToast(
        'info',
        `Séance placée dans le Cahier Journal (${formatDayLabelFromDateKey(dateKey)}).`
      );
    },
    [updateWorkspace, showToast]
  );

  const handleUpdateQuickNotes = useCallback(
    (quickNotes: string) => {
      updateWorkspace((prev) => ({
        ...prev,
        quickNotes,
      }));
    },
    [updateWorkspace]
  );

  const handleChangeMode = useCallback((nextMode: AppMode) => {
    setMode(nextMode);
    setFocusMode(nextMode === 'classe');
  }, []);

  // --- Actions du Calendrier 3 niveaux ---
  const ensureDayForDateKey = useCallback(
    (dateKey: string): string | null => {
      if (!workspace) return null;
      const existing = workspace.days.find((d) => d.dateKey === dateKey);
      if (existing) return existing.id;

      const newDay: SchoolDay = {
        id: createId('day'),
        label: formatDayLabelFromDateKey(dateKey),
        dateKey,
        sessions: [],
      };
      updateWorkspace((prev) => {
        if (prev.days.some((d) => d.dateKey === dateKey)) return prev;
        return { ...prev, days: [...prev.days, newDay] };
      });
      return newDay.id;
    },
    [workspace, updateWorkspace]
  );

  const handleOpenPlanner = useCallback((zoom: PlannerZoom) => {
    setRequestedAgendaZoom(zoom);
    setRequestedAgendaNonce((n) => n + 1);
    setActivePage('journal');
  }, []);

  const handleOpenDayInCockpit = useCallback(
    (dateKey: string, sessionId?: string) => {
      if (!workspace) return;
      const existing = workspace.days.find((d) => d.dateKey === dateKey);
      if (existing) {
        updateWorkspace((prev) => ({ ...prev, activeDayId: existing.id }));
        const targetSess =
          (sessionId && existing.sessions.find((s) => s.id === sessionId)) ||
          existing.sessions[0] ||
          null;
        setActiveSessionId(targetSess?.id ?? '');
        setActiveSupportId(targetSess?.supports[0]?.id ?? '');
      } else {
        const newDay: SchoolDay = {
          id: createId('day'),
          label: formatDayLabelFromDateKey(dateKey),
          dateKey,
          sessions: [],
        };
        updateWorkspace((prev) => ({
          ...prev,
          activeDayId: newDay.id,
          days: [...prev.days, newDay],
        }));
        setActiveSessionId('');
        setActiveSupportId('');
      }
      setActivePage('cockpit');
    },
    [workspace, updateWorkspace]
  );

  const handleOpenTodayCockpit = useCallback(() => {
    const todayKey = getTodayDateKey();
    const dayOfWeek = new Date().getDay();
    if (workspace?.days.some((d) => d.dateKey === todayKey) || (dayOfWeek >= 1 && dayOfWeek <= 5)) {
      handleOpenDayInCockpit(todayKey);
    } else {
      setActivePage('cockpit');
    }
  }, [workspace, handleOpenDayInCockpit]);

  const handleOpenNewSessionModalForDate = useCallback(
    (dateKey: string) => {
      const dayId = ensureDayForDateKey(dateKey);
      if (!dayId) return;
      setModalTargetDayId(dayId);
      setEditingSession(null);
      setSessionModalOpen(true);
    },
    [ensureDayForDateKey]
  );

  const handleEditSessionForDate = useCallback(
    (dateKey: string, session: SessionItem) => {
      const existing = workspace?.days.find((d) => d.dateKey === dateKey);
      if (!existing) return;
      setModalTargetDayId(existing.id);
      setEditingSession(session);
      setSessionModalOpen(true);
    },
    [workspace]
  );

  const handleDeleteSessionForDate = useCallback(
    (dateKey: string, sessionId: string) => {
      if (!workspace) return;
      const day = workspace.days.find((d) => d.dateKey === dateKey);
      if (!day) return;
      const targetSession = day.sessions.find((s) => s.id === sessionId);
      setPendingConfirm({
        title: 'Supprimer cette séance ?',
        description: `La séance « ${targetSession?.title ?? 'sans titre'} » du ${day.label} sera supprimée de votre agenda.`,
        confirmLabel: 'Supprimer la séance',
        tone: 'danger',
        onConfirm: () => {
          const remaining = day.sessions.filter((s) => s.id !== sessionId);

          updateWorkspace((prev) => ({
            ...prev,
            days: prev.days.map((d) => (d.id === day.id ? { ...d, sessions: remaining } : d)),
          }));

          if (activeSessionId === sessionId) {
            setActiveSessionId(remaining[0]?.id ?? '');
            setActiveSupportId(remaining[0]?.supports[0]?.id ?? '');
          }

          if (targetSession && storageClient.isElectronEnvironment()) {
            const otherReferenced = new Set<string>();
            for (const d of workspace.days) {
              for (const s of d.sessions) {
                if (s.id === sessionId) continue;
                for (const sup of s.supports) {
                  if (sup.asset) otherReferenced.add(sup.asset.storedFileName);
                }
              }
            }
            for (const sup of targetSession.supports) {
              if (sup.asset && !otherReferenced.has(sup.asset.storedFileName)) {
                void storageClient.deleteAsset(sup.asset.storedFileName).then(refreshStorageInfo);
              }
            }
          }
        },
      });
    },
    [workspace, activeSessionId, updateWorkspace, refreshStorageInfo]
  );

  const appendSupportsToDateSession = useCallback(
    (dateKey: string, sessionId: string, newSupports: SupportItem[]) => {
      if (newSupports.length === 0) return;
      updateWorkspace((prev) => {
        const nextDays = prev.days.map((day) =>
          day.dateKey !== dateKey
            ? day
            : {
                ...day,
                sessions: day.sessions.map((sess) =>
                  sess.id === sessionId
                    ? { ...sess, supports: [...sess.supports, ...newSupports] }
                    : sess
                ),
              }
        );
        const withSupports: WorkspaceData = { ...prev, days: nextDays };
        return syncSessionWithSequences(withSupports, dateKey, sessionId, {
          autoCreateSequence: true,
          preserveCustomCompetencies: true,
        }).workspace;
      });
    },
    [updateWorkspace]
  );

  const handleDropFilesOnDateSession = async (
    dateKey: string,
    sessionId: string,
    files: FileList
  ) => {
    try {
      const { imported, errors } = await storageClient.importDroppedFiles(files);
      if (imported.length > 0) {
        const supports = convertDescriptorsToSupports(imported);
        appendSupportsToDateSession(dateKey, sessionId, supports);
        await refreshStorageInfo();
        showToast(
          'info',
          `${supports.length} fichier${supports.length > 1 ? 's' : ''} ajouté${
            supports.length > 1 ? 's' : ''
          } dans la séance.`
        );
      }
      if (errors.length > 0) {
        showToast('error', errors[0]);
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handlePickFilesForDateSession = async (dateKey: string, sessionId: string) => {
    try {
      const descriptors = await storageClient.pickFiles();
      if (descriptors.length === 0) return;
      const supports = convertDescriptorsToSupports(descriptors);
      appendSupportsToDateSession(dateKey, sessionId, supports);
      await refreshStorageInfo();
      showToast(
        'info',
        `${supports.length} fichier${supports.length > 1 ? 's' : ''} enregistré${
          supports.length > 1 ? 's' : ''
        } dans la séance.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const handleExportPack = async (kind: PackKind) => {
    if (!workspace || !activeDay) return;
    try {
      setPackBusy(true);
      setLastExportSummary(null);

      let label = 'Semaine_classe';
      let payload: unknown = workspace;

      if (kind === 'day') {
        label = activeDay.label;
        payload = activeDay;
      } else if (kind === 'session') {
        if (!activeSession) {
          showToast('error', 'Aucune séance active à exporter.');
          return;
        }
        label = activeSession.title;
        payload = activeSession;
      }

      const result = await storageClient.exportPack({ kind, label, payload });
      if (result.canceled || !result.filePath) return;

      setLastExportSummary({
        filePath: result.filePath,
        assetCount: result.assetCount ?? 0,
        sizeBytes: result.sizeBytes ?? 0,
      });
      showToast('info', 'Pack portable (.classe.zip) enregistré !');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setPackBusy(false);
    }
  };

  const handleImportPack = async () => {
    if (!workspace || !activeDay) return;
    try {
      setPackBusy(true);
      setLastExportSummary(null);

      const result = await storageClient.importPack();
      if (result.canceled || !result.kind || !result.payload) return;

      const assetCount = result.importedAssets ?? 0;

      if (result.kind === 'session') {
        const importedSession = cloneSessionWithFreshIds(result.payload as SessionItem);
        updateWorkspace((prev) => ({
          ...prev,
          days: prev.days.map((d) =>
            d.id !== activeDay.id
              ? d
              : { ...d, sessions: [...d.sessions, importedSession] }
          ),
        }));
        setActiveSessionId(importedSession.id);
        setActiveSupportId(importedSession.supports[0]?.id ?? '');
        await refreshStorageInfo();
        showToast(
          'info',
          `Séance « ${importedSession.title} » importée (${assetCount} fichier${
            assetCount > 1 ? 's' : ''
          }).`
        );
        return;
      }

      if (result.kind === 'day') {
        const importedDay = cloneDayWithFreshIds(result.payload as SchoolDay);
        updateWorkspace((prev) => ({
          ...prev,
          activeDayId: importedDay.id,
          days: [...prev.days, importedDay],
        }));
        setActiveSessionId(importedDay.sessions[0]?.id ?? '');
        setActiveSupportId(importedDay.sessions[0]?.supports[0]?.id ?? '');
        await refreshStorageInfo();
        showToast(
          'info',
          `Journée « ${importedDay.label} » importée (${assetCount} fichier${
            assetCount > 1 ? 's' : ''
          }).`
        );
        return;
      }

      if (result.kind === 'workspace') {
        const cloned = cloneWorkspaceWithFreshIds(result.payload as WorkspaceData);
        const normalizedStudents = cloned.students
          ? normalizeStudentsForCe2(cloned.students)
          : undefined;
        const syncedEvals = normalizedStudents
          ? ensureClassEvaluationsAndSync(normalizedStudents, cloned.evaluations)
          : { evaluations: cloned.evaluations ?? [], students: normalizedStudents };
        const importedWs: WorkspaceData = {
          ...cloned,
          houses: cloned.houses && cloned.houses.length > 0 ? cloned.houses : DEFAULT_HOUSES,
          evaluationSettings: ensureEvaluationSettings(cloned.evaluationSettings),
          students: syncedEvals.students,
          evaluations: syncedEvals.evaluations,
        };
        setPendingWorkspaceImport({
          label: result.label ?? 'Semaine importée',
          importedAssets: assetCount,
          workspace: importedWs,
        });
        await refreshStorageInfo();
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    } finally {
      setPackBusy(false);
    }
  };

  const handleResolvePendingWorkspaceImport = (strategy: 'merge' | 'replace' | 'cancel') => {
    if (!pendingWorkspaceImport) return;
    const importedWs = pendingWorkspaceImport.workspace;
    setPendingWorkspaceImport(null);

    if (strategy === 'cancel') return;

    if (strategy === 'replace') {
      const firstDay = importedWs.days[0];
      setWorkspace(importedWs);
      setActiveSessionId(firstDay?.sessions[0]?.id ?? '');
      setActiveSupportId(firstDay?.sessions[0]?.supports[0]?.id ?? '');
      showToast('info', 'Semaine remplacée par le pack importé.');
      return;
    }

    // Fusionner : ajouter les jours importés à la semaine actuelle
    const firstImportedDay = importedWs.days[0];
    updateWorkspace((prev) => ({
      ...prev,
      activeDayId: firstImportedDay?.id ?? prev.activeDayId,
      days: [...prev.days, ...importedWs.days],
    }));
    if (firstImportedDay) {
      setActiveSessionId(firstImportedDay.sessions[0]?.id ?? '');
      setActiveSupportId(firstImportedDay.sessions[0]?.supports[0]?.id ?? '');
    }
    showToast(
      'info',
      `${importedWs.days.length} journée${importedWs.days.length > 1 ? 's' : ''} ajoutée${
        importedWs.days.length > 1 ? 's' : ''
      } à votre semaine.`
    );
  };

  const handleExportSupportPdf = async (suggestedName: string) => {
    try {
      const result = await storageClient.exportCurrentViewToPdf(suggestedName);
      if (result.canceled || !result.filePath) return;
      showToast('info', 'PDF enregistré ! Vous pouvez le partager ou le lire sur tablette.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : String(err));
    }
  };

  const absentStudentIds = useMemo(() => {
    if (!activeDay) return [];
    const ids = new Set<string>();
    for (const sess of activeDay.sessions) {
      for (const sup of sess.supports) {
        if (sup.kind === 'rituals' && sup.ritualsData?.attendance) {
          for (const [stuId, rec] of Object.entries(sup.ritualsData.attendance)) {
            if (rec.status === 'absent') {
              ids.add(stuId);
            }
          }
        }
      }
    }
    return Array.from(ids);
  }, [activeDay]);

  const activeSessionIndex = useMemo(() => {
    if (!activeDay || !activeSession) return -1;
    return activeDay.sessions.findIndex((s) => s.id === activeSession.id);
  }, [activeDay, activeSession]);

  const hasPrevSession = activeSessionIndex > 0;
  const hasNextSession =
    Boolean(activeDay) &&
    activeSessionIndex >= 0 &&
    activeSessionIndex < (activeDay?.sessions.length ?? 0) - 1;

  const handleGoNextSession = useCallback(() => {
    if (!activeDay || activeSessionIndex < 0) return;
    const nextSess = activeDay.sessions[activeSessionIndex + 1];
    if (!nextSess) return;
    setActiveSessionId(nextSess.id);
    setActiveSupportId(nextSess.supports[0]?.id ?? '');
  }, [activeDay, activeSessionIndex]);

  const handleGoPrevSession = useCallback(() => {
    if (!activeDay || activeSessionIndex <= 0) return;
    const prevSess = activeDay.sessions[activeSessionIndex - 1];
    if (!prevSess) return;
    setActiveSessionId(prevSess.id);
    setActiveSupportId(prevSess.supports[prevSess.supports.length - 1]?.id ?? '');
  }, [activeDay, activeSessionIndex]);

  const saveDisplayPrefs = useCallback(
    (nextMode: DisplayMode, teacherId?: number | null, studentId?: number | null) => {
      try {
        window.localStorage.setItem(
          'cockpit_display_prefs_v1',
          JSON.stringify({
            mode: nextMode,
            teacherDisplayId: teacherId ?? null,
            studentDisplayId: studentId ?? null,
          })
        );
      } catch {
        // ignore
      }
    },
    []
  );

  // Détection et suivi temps réel des écrans Electron (Double écran / Recopie)
  useEffect(() => {
    if (!storageClient.isElectronEnvironment()) return;
    let active = true;

    async function initDisplays() {
      try {
        const snap = await storageClient.getDisplaysInfo();
        if (!active) return;
        setDisplaysSnapshot(snap);

        let saved: {
          mode?: DisplayMode;
          teacherDisplayId?: number | null;
          studentDisplayId?: number | null;
        } | null = null;
        try {
          const raw = window.localStorage.getItem('cockpit_display_prefs_v1');
          if (raw) saved = JSON.parse(raw);
        } catch {
          saved = null;
        }

        const effectiveMode: DisplayMode =
          saved?.mode === 'dual' || saved?.mode === 'mirror'
            ? saved.mode
            : snap.displays.length >= 2
            ? 'dual'
            : 'mirror';
        setDisplayMode(effectiveMode);

        // Si un 2e écran est déjà présent en mode Double écran, ouvrir automatiquement le VPI sur le 2e écran
        if (effectiveMode === 'dual' && snap.displays.length >= 2) {
          const applied = await storageClient.applyDisplayLayout({
            mode: 'dual',
            teacherDisplayId: saved?.teacherDisplayId ?? snap.teacherDisplayId,
            studentDisplayId: saved?.studentDisplayId ?? snap.studentDisplayId,
            openVpiWindow: true,
          });
          if (active) setDisplaysSnapshot(applied);
        }
      } catch {
        // ignore
      }
    }

    void initDisplays();

    const unsubChanged = storageClient.subscribeDisplaysChanged((snap) => {
      if (active) setDisplaysSnapshot(snap);
    });
    const unsubClosed = storageClient.subscribeVpiClosed(() => {
      if (active) {
        setDisplaysSnapshot((prev) => (prev ? { ...prev, vpiOpen: false } : prev));
      }
    });

    return () => {
      active = false;
      unsubChanged();
      unsubClosed();
    };
  }, []);

  // Réinitialiser le viewState PDF si le support actif change vers un non-PDF/image
  useEffect(() => {
    if (!activeSupport?.asset) {
      setDocumentViewState(null);
    }
  }, [activeSupport?.id, activeSupport?.asset]);

  // Synchroniser en temps réel la fenêtre Écran Élèves (VPI)
  useEffect(() => {
    if (!displaysSnapshot?.vpiOpen || !storageClient.isElectronEnvironment()) return;
    const liveConfig = ensureClassroomLive(workspace?.classroomLive);
    const liveViewStudents = liveConfig.projectOnVpi
      ? buildLiveStudentsList(
          workspace?.students ?? [],
          workspace?.houses ?? DEFAULT_HOUSES,
          liveConfig
        )
      : [];

    void storageClient.syncVpiState({
      blackout: vpiBlackout,
      sessionTitle: activeSession?.title ?? null,
      dayDateKey: activeDay?.dateKey,
      support: activeSupport ?? null,
      houses: workspace?.houses ?? DEFAULT_HOUSES,
      documentView: documentViewState,
      classroomLiveView: {
        active: Boolean(liveConfig.projectOnVpi),
        viewStyle: liveConfig.viewStyle ?? 'iso',
        overlayMode: liveConfig.overlayMode,
        showNames: liveConfig.showNames,
        hideBehaviorColors: Boolean(liveConfig.vpiHideBehaviorColors),
        pointPopups: vpiPointPopups,
        students: liveViewStudents,
      },
      timer: {
        visible: timerOnVpi,
        visualMode: timerVisualMeta.visualMode,
        isExpanded: timerExpanded,
        widgetWidth: timerVisualMeta.widgetWidth,
        totalSeconds: timerTotalSeconds,
        remainingSeconds: timerRemainingSeconds,
        isRunning: timerRunning,
        finished: timerFinished,
        hideNumbers: timerHideNumbers,
        posNormX: timerVisualMeta.posNormX,
        posNormY: timerVisualMeta.posNormY,
        posVersion: timerVisualMeta.posVersion,
      },
      soundMeter: {
        visible: soundMeterOnVpi,
        isExpanded: soundMeterExpanded,
        widgetWidth: soundMeterLive.widgetWidth,
        level: soundMeterLive.level,
        threshold: soundMeterLive.threshold,
        isOver: soundMeterLive.isOver,
        micActive: soundMeterLive.micActive,
        posNormX: soundMeterLive.posNormX,
        posNormY: soundMeterLive.posNormY,
        posVersion: soundMeterLive.posVersion,
      },
    });
  }, [
    displaysSnapshot?.vpiOpen,
    vpiBlackout,
    activeSession?.title,
    activeDay?.dateKey,
    activeSupport,
    workspace?.houses,
    workspace?.students,
    workspace?.classroomLive,
    vpiPointPopups,
    documentViewState,
    timerExpanded,
    timerOnVpi,
    timerVisualMeta,
    timerTotalSeconds,
    timerRemainingSeconds,
    timerRunning,
    timerFinished,
    timerHideNumbers,
    soundMeterExpanded,
    soundMeterOnVpi,
    soundMeterLive,
  ]);

  const handleRefreshDisplays = useCallback(async () => {
    if (!storageClient.isElectronEnvironment()) return;
    try {
      const snap = await storageClient.getDisplaysInfo();
      setDisplaysSnapshot(snap);
    } catch {
      // ignore
    }
  }, []);

  const handleChangeDisplayMode = useCallback(
    async (nextMode: DisplayMode) => {
      setDisplayMode(nextMode);
      if (!storageClient.isElectronEnvironment()) {
        saveDisplayPrefs(nextMode);
        return;
      }
      setDisplayBusy(true);
      try {
        const snap = await storageClient.applyDisplayLayout({
          mode: nextMode,
          teacherDisplayId: displaysSnapshot?.teacherDisplayId,
          studentDisplayId: displaysSnapshot?.studentDisplayId,
          openVpiWindow: nextMode === 'dual' && (displaysSnapshot?.displays.length ?? 0) >= 2,
        });
        setDisplaysSnapshot(snap);
        saveDisplayPrefs(nextMode, snap.teacherDisplayId, snap.studentDisplayId);
        showToast(
          'info',
          nextMode === 'dual'
            ? snap.displays.length >= 2
              ? 'Mode Double écran activé : le VPI Élèves est affiché sur le 2e écran.'
              : 'Mode Double écran sélectionné. Branchez ou étendez un 2e écran (ou ouvrez l’aperçu VPI).'
            : 'Mode Recopiage d’écran activé (fenêtre VPI fermée).'
        );
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : String(err));
      } finally {
        setDisplayBusy(false);
      }
    },
    [displaysSnapshot, saveDisplayPrefs, showToast]
  );

  const handleAssignTeacherDisplay = useCallback(
    async (teacherId: number) => {
      if (!storageClient.isElectronEnvironment()) return;
      setDisplayBusy(true);
      try {
        const others = (displaysSnapshot?.displays ?? []).filter((d) => d.id !== teacherId);
        const nextStudentId =
          displaysSnapshot?.studentDisplayId && displaysSnapshot.studentDisplayId !== teacherId
            ? displaysSnapshot.studentDisplayId
            : others[0]?.id ?? teacherId;
        const snap = await storageClient.applyDisplayLayout({
          mode: 'dual',
          teacherDisplayId: teacherId,
          studentDisplayId: nextStudentId,
          openVpiWindow: displaysSnapshot?.vpiOpen ?? true,
        });
        setDisplaysSnapshot(snap);
        saveDisplayPrefs('dual', snap.teacherDisplayId, snap.studentDisplayId);
      } finally {
        setDisplayBusy(false);
      }
    },
    [displaysSnapshot, saveDisplayPrefs]
  );

  const handleAssignStudentDisplay = useCallback(
    async (studentId: number) => {
      if (!storageClient.isElectronEnvironment()) return;
      setDisplayBusy(true);
      try {
        const others = (displaysSnapshot?.displays ?? []).filter((d) => d.id !== studentId);
        const nextTeacherId =
          displaysSnapshot?.teacherDisplayId && displaysSnapshot.teacherDisplayId !== studentId
            ? displaysSnapshot.teacherDisplayId
            : others[0]?.id ?? studentId;
        const snap = await storageClient.applyDisplayLayout({
          mode: 'dual',
          teacherDisplayId: nextTeacherId,
          studentDisplayId: studentId,
          openVpiWindow: true,
        });
        setDisplaysSnapshot(snap);
        saveDisplayPrefs('dual', snap.teacherDisplayId, snap.studentDisplayId);
      } finally {
        setDisplayBusy(false);
      }
    },
    [displaysSnapshot, saveDisplayPrefs]
  );

  const handleSwapDisplays = useCallback(async () => {
    if (!storageClient.isElectronEnvironment() || !displaysSnapshot) return;
    if (displaysSnapshot.displays.length < 2) return;
    setDisplayBusy(true);
    try {
      const nextTeacher = displaysSnapshot.studentDisplayId;
      const nextStudent = displaysSnapshot.teacherDisplayId;
      const snap = await storageClient.applyDisplayLayout({
        mode: 'dual',
        teacherDisplayId: nextTeacher,
        studentDisplayId: nextStudent,
        openVpiWindow: true,
      });
      setDisplaysSnapshot(snap);
      saveDisplayPrefs('dual', snap.teacherDisplayId, snap.studentDisplayId);
      showToast('info', 'Écran Prof et Écran Élèves (VPI) inversés !');
    } finally {
      setDisplayBusy(false);
    }
  }, [displaysSnapshot, saveDisplayPrefs, showToast]);

  const handleIdentifyDisplays = useCallback(async () => {
    if (!storageClient.isElectronEnvironment()) return;
    await storageClient.identifyDisplays();
  }, []);

  const handleToggleVpiWindow = useCallback(async () => {
    if (!storageClient.isElectronEnvironment()) return;
    setDisplayBusy(true);
    try {
      if (displaysSnapshot?.vpiOpen) {
        const snap = await storageClient.closeVpiWindow();
        setDisplaysSnapshot(snap);
      } else {
        setDisplayMode('dual');
        const snap = await storageClient.applyDisplayLayout({
          mode: 'dual',
          teacherDisplayId: displaysSnapshot?.teacherDisplayId,
          studentDisplayId: displaysSnapshot?.studentDisplayId,
          openVpiWindow: true,
        });
        setDisplaysSnapshot(snap);
        saveDisplayPrefs('dual', snap.teacherDisplayId, snap.studentDisplayId);
      }
    } finally {
      setDisplayBusy(false);
    }
  }, [displaysSnapshot, saveDisplayPrefs]);

  const handleOpenSystemDisplaySettings = useCallback(async () => {
    if (!storageClient.isElectronEnvironment()) {
      showToast('info', 'Disponible uniquement dans l’application bureau.');
      return;
    }
    const res = await storageClient.openDisplaySettings();
    if (res.opened) {
      showToast(
        'info',
        res.platform === 'darwin'
          ? 'Réglages Moniteurs ouverts — choisissez « Écran étendu » pour votre VPI.'
          : 'Paramètres d’affichage ouverts — choisissez « Étendre ces affichages ».'
      );
    } else {
      showToast(
        'error',
        'Ouverture automatique refusée par le système. Utilisez Win+P (PC) ou Réglages → Moniteurs (Mac).'
      );
    }
  }, [showToast]);

  if (!workspace || !activeDay) {
    return (
      <div className="h-screen w-screen flex bg-[#F6F4EF] text-[#1A2230]">
        <div className="hidden sm:flex w-56 shrink-0 bg-[#FBF9F5] border-r border-[#E6E1D8] p-4 flex-col gap-3">
          <div className="h-9 rounded-xl bg-[#EFECE5]" />
          <div className="h-8 rounded-lg bg-[#EFECE5]/80 mt-4" />
          <div className="h-8 rounded-lg bg-[#EFECE5]/70" />
          <div className="h-8 rounded-lg bg-[#EFECE5]/70" />
          <div className="h-8 rounded-lg bg-[#EFECE5]/60" />
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className="rounded-2xl bg-white border border-[#E6E1D8] px-6 py-5 shadow-xs flex items-center gap-3.5">
            <Loader2 className="w-5 h-5 animate-spin text-[#2451B2]" />
            <div>
              <div className="text-sm font-semibold text-[#1A2230]">
                Ouverture de votre espace CE2…
              </div>
              <div className="text-xs text-[#7C8799]">
                Chargement de vos séances et fichiers locaux
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeClimate: SessionClimate = activeSession?.climate ?? DEFAULT_SESSION_CLIMATE;
  const activeNoiseTheme =
    NOISE_LEVEL_OPTIONS.find((n) => n.id === activeClimate.noiseLevel) ?? NOISE_LEVEL_OPTIONS[1];
  const hideTopBar = activePage === 'cockpit' && mode === 'classe' && isFullscreen;
  const effectiveSidebarCollapsed =
    sidebarCollapsed || (activePage === 'cockpit' && mode === 'classe');

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-[#F6F4EF] relative">
      {!hideTopBar && (
        <AppSidebar
          activePage={activePage}
          mode={mode}
          displayMode={displayMode}
          vpiOpen={Boolean(displaysSnapshot?.vpiOpen)}
          collapsed={effectiveSidebarCollapsed}
          saveStatus={saveStatus}
          todaySessionCount={activeDay.sessions.length}
          studentCount={(workspace.students ?? []).length}
          onToggleCollapse={() => {
            setSidebarCollapsed((prev) => {
              const next = !prev;
              try {
                window.localStorage.setItem('cockpit_sidebar_collapsed', next ? '1' : '0');
              } catch {
                // Ignore localStorage error
              }
              return next;
            });
          }}
          onChangePage={setActivePage}
          onOpenDisplaySettings={() => {
            void handleRefreshDisplays();
            setDisplayModalOpen(true);
          }}
          onOpenStorageModal={() => {
            void refreshStorageInfo();
            setLastExportSummary(null);
            setStorageModalOpen(true);
          }}
          onOpenHelpModal={() => setHelpModalOpen(true)}
          hasUpdateAvailable={hasUpdateAvailable}
          onOpenUpdateModal={() => setUpdateModalOpen(true)}
        />
      )}

      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {!hideTopBar && (
          <TopBar
            activePage={activePage}
            activeDayLabel={activeDay.label}
            mode={mode}
            focusMode={focusMode}
            isFullscreen={isFullscreen}
            timerOpen={timerOpen}
            timerRunning={timerRunning}
            timerFinished={timerFinished}
            timerRemainingSeconds={timerRemainingSeconds}
            soundMeterOpen={soundMeterOpen}
            climateOpen={climateOpen}
            activeNoiseLevel={activeClimate.noiseLevel}
            toolsOpen={toolsOpen}
            displayMode={displayMode}
            vpiOpen={Boolean(displaysSnapshot?.vpiOpen)}
            vpiBlackout={vpiBlackout}
            timerOnVpi={timerOnVpi}
            soundMeterOnVpi={soundMeterOnVpi}
            onChangeMode={handleChangeMode}
            onToggleFocusMode={() => setFocusMode((prev) => !prev)}
            onToggleTimer={() => {
              setTimerOpen((prev) => {
                const next = !prev;
                if (next) setTimerOnVpi(true);
                return next;
              });
              setTimerExpanded(false);
            }}
            onToggleSoundMeter={() => {
              setSoundMeterOpen((prev) => {
                const next = !prev;
                if (next) setSoundMeterOnVpi(true);
                return next;
              });
              setSoundMeterExpanded(false);
            }}
            onToggleClimate={() => {
              setClimateOpen((prev) => !prev);
              setClimateExpanded(false);
            }}
            onToggleTools={() => {
              setToolsOpen((prev) => !prev);
              setToolsExpanded(false);
            }}
            onToggleFullscreen={() => {
              if (storageClient.isElectronEnvironment()) {
                void storageClient.toggleFullscreen();
              }
            }}
            onOpenDisplaySettings={() => {
              void handleRefreshDisplays();
              setDisplayModalOpen(true);
            }}
            onToggleVpiBlackout={() => setVpiBlackout((prev) => !prev)}
          />
        )}

      {!hideTopBar && activePage === 'cockpit' && mode === 'preparation' && (
        <DayStripBar
          days={workspace.days}
          activeDayId={activeDay.id}
          onSelectDay={handleSelectDay}
          onAddDay={handleAddDay}
          onRenameDay={handleRenameDay}
          onDuplicateDay={handleDuplicateDay}
          onDeleteDay={handleDeleteDay}
          onOpenWeekPlanner={() => handleOpenPlanner('week')}
        />
      )}

      {hideTopBar && (
        <div className="no-print fixed top-3 right-3 z-40 flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-slate-900/70 hover:bg-slate-900/95 text-white backdrop-blur-xs shadow-lg opacity-45 hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => {
              setTimerOpen((prev) => {
                const next = !prev;
                if (next) setTimerOnVpi(true);
                return next;
              });
              setTimerExpanded(false);
            }}
            title="Minuteur visuel"
            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              timerFinished
                ? 'bg-[#C23B3B] text-white'
                : timerRunning
                ? 'bg-[#1D7A52] text-white'
                : 'hover:bg-white/15'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>
              {timerRunning || timerFinished
                ? formatTimerSeconds(timerRemainingSeconds)
                : 'Minuteur'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSoundMeterOpen((prev) => {
                const next = !prev;
                if (next) setSoundMeterOnVpi(true);
                return next;
              });
              setSoundMeterExpanded(false);
            }}
            title="Sonomètre visuel primaire"
            className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 cursor-pointer ${
              soundMeterOpen ? 'bg-indigo-600 text-white' : 'hover:bg-white/15'
            }`}
          >
            <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            <span>Sonomètre</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setClimateOpen((prev) => !prev);
              setClimateExpanded(false);
            }}
            title={`Climat : ${activeNoiseTheme.label}`}
            className="px-2.5 py-1 rounded-full text-xs font-bold hover:bg-white/15 flex items-center gap-1.5 cursor-pointer"
          >
            <span className={`w-2 h-2 rounded-full ${activeNoiseTheme.dotClass}`} />
            <NoiseGlyph level={activeClimate.noiseLevel} className="w-3.5 h-3.5" />
            <span>Climat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setToolsOpen((prev) => !prev);
              setToolsExpanded(false);
            }}
            title="Outils rapides (Tirage au sort, Groupes, Consignes)"
            className="px-2.5 py-1 rounded-full text-xs font-bold hover:bg-white/15 flex items-center gap-1.5 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Outils</span>
          </button>
          <button
            type="button"
            onClick={() => setFocusMode((prev) => !prev)}
            title={focusMode ? 'Afficher la frise des séances' : 'Masquer la frise des séances'}
            className="px-2.5 py-1 rounded-full text-xs font-bold hover:bg-white/15 flex items-center gap-1 cursor-pointer"
          >
            {focusMode ? (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftClose className="w-3.5 h-3.5" />
            )}
            <span>Séances</span>
          </button>
          <button
            type="button"
            onClick={() => handleChangeMode('preparation')}
            title="Revenir en mode Préparation"
            className="px-2.5 py-1 rounded-full text-xs font-bold hover:bg-white/15 flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Préparation</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (storageClient.isElectronEnvironment()) {
                void storageClient.toggleFullscreen();
              }
            }}
            title="Quitter le plein écran (F)"
            className="px-2.5 py-1 rounded-full text-xs font-bold hover:bg-white/15 flex items-center gap-1 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Quitter</span>
          </button>
        </div>
      )}

      {activePage === 'home' && (
        <HomeView
          days={workspace.days}
          students={workspace.students ?? []}
          houses={workspace.houses ?? DEFAULT_HOUSES}
          storageInfo={storageInfo}
          onOpenTodayCockpit={handleOpenTodayCockpit}
          onOpenSessionInCockpit={handleOpenDayInCockpit}
          onOpenPlanner={handleOpenPlanner}
          onOpenJournal={() => setActivePage('journal')}
          onOpenClassroom={() => setActivePage('classroom')}
          onOpenHouses={() => setActivePage('houses')}
          onOpenStudents={() => setActivePage('students')}
          onOpenStorageModal={() => {
            void refreshStorageInfo();
            setLastExportSummary(null);
            setStorageModalOpen(true);
          }}
        />
      )}

      {activePage === 'classroom' && (
        <ClassroomLiveView
          students={workspace.students ?? []}
          houses={workspace.houses ?? DEFAULT_HOUSES}
          classroomLive={ensureClassroomLive(workspace.classroomLive)}
          vpiOpen={Boolean(displaysSnapshot?.vpiOpen)}
          onChangeClassroomLive={handleUpdateClassroomLive}
          onChangeStudents={handleUpdateStudents}
          onAdjustHousePoints={handleAdjustHousePoints}
          onOpenStudentsPage={() => setActivePage('students')}
          onPointPopup={handlePushClassroomPopup}
          onToast={(msg) => showToast('info', msg)}
        />
      )}

      {activePage === 'houses' && (
        <HousesClassView
          students={workspace.students ?? []}
          houses={workspace.houses ?? DEFAULT_HOUSES}
          evaluations={workspace.evaluations ?? []}
          evaluationSettings={ensureEvaluationSettings(workspace.evaluationSettings)}
          seatingPlan={workspace.seatingPlan}
          needsGroupSets={workspace.needsGroupSets ?? []}
          onChangeStudents={handleUpdateStudents}
          onChangeEvaluations={handleUpdateEvaluationsAndStudents}
          onChangeHouses={handleUpdateHouses}
          onChangeSeatingPlan={handleUpdateSeatingPlan}
          onChangeNeedsGroupSets={handleUpdateNeedsGroupSets}
          onOpenStudentsPage={() => setActivePage('students')}
          onOpenClassroomPage={() => setActivePage('classroom')}
          onExportPdf={(suggestedName) => handleExportSupportPdf(suggestedName)}
          onToast={showToast}
        />
      )}

      {activePage === 'students' && (
        <StudentsView
          students={workspace.students ?? []}
          evaluations={workspace.evaluations ?? []}
          houses={workspace.houses ?? DEFAULT_HOUSES}
          evaluationSettings={ensureEvaluationSettings(workspace.evaluationSettings)}
          onChangeStudents={handleUpdateStudents}
          onChangeEvaluations={handleUpdateEvaluationsAndStudents}
          onChangeEvaluationSettings={handleUpdateEvaluationSettings}
          onExportPdf={(suggestedName) => handleExportSupportPdf(suggestedName)}
          onToast={showToast}
        />
      )}

      {activePage === 'journal' && (
        <JournalWorkspaceView
          days={workspace.days}
          timetables={workspace.timetables ?? {}}
          sequences={workspace.sequences ?? []}
          houses={workspace.houses ?? DEFAULT_HOUSES}
          needsGroupSets={workspace.needsGroupSets ?? []}
          activePeriodId={ensureEvaluationSettings(workspace.evaluationSettings).activePeriod}
          includeWednesday={includeWednesday}
          requestedZoom={requestedAgendaZoom}
          requestedZoomNonce={requestedAgendaNonce}
          onToggleWednesday={() => setIncludeWednesday((prev) => !prev)}
          onChangeTimetables={handleUpdateTimetables}
          onChangeSequences={handleUpdateSequences}
          onUpdateDay={handleUpdateDayJournal}
          onAddSessionForDate={handleOpenNewSessionModalForDate}
          onEditSessionForDate={handleEditSessionForDate}
          onDeleteSessionForDate={handleDeleteSessionForDate}
          onDropFilesOnSession={(dateKey, sessionId, files) =>
            void handleDropFilesOnDateSession(dateKey, sessionId, files)
          }
          onPickFilesForSession={(dateKey, sessionId) =>
            void handlePickFilesForDateSession(dateKey, sessionId)
          }
          onOpenSessionInCockpit={handleOpenDayInCockpit}
          onApplyTimetableToWeek={handleApplyTimetableToWeek}
          onAdoptWeekAsTimetable={handleAdoptWeekAsTimetable}
          onEnsureAndOpenPrepSheet={handleEnsureAndOpenPrepSheet}
          onExportSessionPack={(dateKey, sessionId) =>
            void handleExportSessionPack(dateKey, sessionId)
          }
          onPostponeSession={handlePostponeSession}
          onMoveSessionBetweenDays={handleMoveSessionBetweenDays}
          onScheduleSequenceSession={handleScheduleSequenceSession}
          onAttachPdfToPlannedSession={(dateKey, sessionId, asset) => {
            const support: SupportItem = {
              id: createId('sup'),
              title: asset.originalName.replace(/\.pdf$/i, ''),
              kind: 'pdf',
              asset: { ...asset },
              masks: [],
              textAnnotations: [],
              createdAt: new Date().toISOString(),
            };
            appendSupportsToDateSession(dateKey, sessionId, [support]);
            showToast('info', 'Fiche PDF ajoutée comme support dans le Pilotage VPI.');
          }}
          onExportPdf={(suggestedName) => handleExportSupportPdf(suggestedName)}
          onToast={showToast}
        />
      )}

      {activePage === 'cockpit' && (
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {!focusMode && (
            <TimelineSidebar
              dayLabel={activeDay.label}
              sessions={activeDay.sessions}
              activeSessionId={activeSession?.id ?? ''}
              mode={mode}
              onSelectSession={handleSelectSession}
              onAddSession={() => {
                setModalTargetDayId(activeDay.id);
                setEditingSession(null);
                setSessionModalOpen(true);
              }}
              onEditSession={(session) => {
                setModalTargetDayId(activeDay.id);
                setEditingSession(session);
                setSessionModalOpen(true);
              }}
              onDuplicateSession={handleDuplicateSession}
              onDeleteSession={handleDeleteSession}
              onMoveSession={handleMoveSession}
              onDropFilesOnSession={(sessionId, files) => {
                void handleDropFilesOnSession(sessionId, files);
              }}
              onToggleSessionStepDone={handleToggleSessionStepDone}
              onStartTimerForMinutes={handleStartTimerForMinutes}
            />
          )}

          <MainStage
            session={activeSession}
            activeSupport={activeSupport}
            dayDateKey={activeDay.dateKey}
            houses={workspace.houses ?? DEFAULT_HOUSES}
            mode={mode}
            focusMode={focusMode}
            isFullscreen={isFullscreen}
            hasPrevSession={hasPrevSession}
            hasNextSession={hasNextSession}
            onPrevSession={handleGoPrevSession}
            onNextSession={handleGoNextSession}
            onToggleFocusMode={() => setFocusMode((prev) => !prev)}
            onToggleFullscreen={() => {
              if (storageClient.isElectronEnvironment()) {
                void storageClient.toggleFullscreen();
              }
            }}
            onAdjustHousePoints={handleAdjustHousePoints}
            onSelectSupport={setActiveSupportId}
            onRenameSupport={handleRenameSupport}
            onReorderSupports={handleReorderSupports}
            onDeleteSupport={handleDeleteSupport}
            onCreateCroppedSlide={handleCreateCroppedSlide}
            onChangePaperStyle={handleChangePaperStyle}
            onUpdateSupportMasks={handleUpdateSupportMasks}
            onUpdateSupportTextAnnotations={handleUpdateSupportTextAnnotations}
            onUpdateSupportNotebookData={handleUpdateSupportNotebookData}
            onUpdateSupportHomeworkData={handleUpdateSupportHomeworkData}
            onUpdateSupportRitualsData={handleUpdateSupportRitualsData}
            onExportSupportPdf={(suggestedName) => void handleExportSupportPdf(suggestedName)}
            onPickFiles={() => void handlePickFiles()}
            onDropFiles={(files) => {
              if (activeSession) {
                void handleDropFilesOnSession(activeSession.id, files);
              }
            }}
            onAddNotebook={handleAddNotebook}
            onAddHomework={handleAddHomework}
            onAddRituals={handleAddRituals}
            onAddSession={() => {
              setModalTargetDayId(activeDay.id);
              setEditingSession(null);
              setSessionModalOpen(true);
            }}
            onDocumentViewStateChange={setDocumentViewState}
          />
        </div>
      )}
      </div>

      <SessionModal
        isOpen={sessionModalOpen}
        initialSession={editingSession}
        dateKey={
          (modalTargetDayId
            ? workspace.days.find((d) => d.id === modalTargetDayId)?.dateKey
            : activeDay.dateKey) ?? undefined
        }
        sequences={workspace.sequences ?? []}
        onClose={() => {
          setSessionModalOpen(false);
          setEditingSession(null);
          setModalTargetDayId(null);
        }}
        onSave={handleSaveSessionModal}
      />

      <StorageModal
        isOpen={storageModalOpen}
        info={storageInfo}
        activeDayLabel={activeDay.label}
        activeSessionTitle={activeSession?.title ?? null}
        busy={packBusy}
        lastExportSummary={lastExportSummary}
        pendingWorkspaceImport={pendingWorkspaceImport}
        onClose={() => {
          setStorageModalOpen(false);
          setPendingWorkspaceImport(null);
        }}
        onOpenFolder={() => void storageClient.openStorageFolder()}
        onChooseFolder={() => void handleChooseStorageFolder()}
        onExportPack={(kind) => void handleExportPack(kind)}
        onImportPack={() => void handleImportPack()}
        onResolvePendingWorkspaceImport={handleResolvePendingWorkspaceImport}
      />

      <HelpModal isOpen={helpModalOpen} onClose={() => setHelpModalOpen(false)} />
      <UpdateModal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
        onUpdateAvailabilityChange={setHasUpdateAvailable}
        onToast={showToast}
      />

      <DisplaySettingsModal
        isOpen={displayModalOpen}
        displayMode={displayMode}
        snapshot={displaysSnapshot}
        vpiBlackout={vpiBlackout}
        busy={displayBusy}
        onClose={() => setDisplayModalOpen(false)}
        onChangeMode={(nextMode) => void handleChangeDisplayMode(nextMode)}
        onAssignTeacherDisplay={(id) => void handleAssignTeacherDisplay(id)}
        onAssignStudentDisplay={(id) => void handleAssignStudentDisplay(id)}
        onSwapDisplays={() => void handleSwapDisplays()}
        onIdentifyDisplays={() => void handleIdentifyDisplays()}
        onToggleVpiWindow={() => void handleToggleVpiWindow()}
        onToggleVpiBlackout={() => setVpiBlackout((prev) => !prev)}
        onOpenSystemDisplaySettings={() => void handleOpenSystemDisplaySettings()}
        onRefreshDisplays={() => void handleRefreshDisplays()}
      />

      <VisualTimerWidget
        isOpen={timerOpen}
        isExpanded={timerExpanded}
        totalSeconds={timerTotalSeconds}
        remainingSeconds={timerRemainingSeconds}
        isRunning={timerRunning}
        finished={timerFinished}
        soundKind={timerSound}
        hideNumbers={timerHideNumbers}
        showOnVpi={timerOnVpi}
        onToggleShowOnVpi={() => setTimerOnVpi((prev) => !prev)}
        onVisualStateChange={setTimerVisualMeta}
        onMinimizeOnPc={() => {
          setTimerOpen(false);
          setTimerExpanded(false);
        }}
        onClose={() => {
          setTimerOpen(false);
          setTimerExpanded(false);
          setTimerOnVpi(false);
        }}
        onToggleExpand={() => setTimerExpanded((prev) => !prev)}
        onSelectDuration={(seconds) => {
          setTimerRunning(false);
          setTimerFinished(false);
          setTimerTotalSeconds(seconds);
          setTimerRemainingSeconds(seconds);
        }}
        onToggleRun={() => {
          if (timerRemainingSeconds === 0) {
            setTimerRemainingSeconds(timerTotalSeconds);
            setTimerFinished(false);
            setTimerRunning(true);
            return;
          }
          setTimerFinished(false);
          setTimerRunning((prev) => !prev);
        }}
        onReset={() => {
          setTimerRunning(false);
          setTimerFinished(false);
          setTimerRemainingSeconds(timerTotalSeconds);
        }}
        onAddMinute={() => {
          setTimerFinished(false);
          setTimerTotalSeconds((prev) => prev + 60);
          setTimerRemainingSeconds((prev) => prev + 60);
        }}
        onChangeSound={setTimerSound}
        onToggleHideNumbers={() => setTimerHideNumbers((prev) => !prev)}
        onTestSound={() => playTimerSound(timerSound)}
      />

      <SoundMeterWidget
        isOpen={soundMeterOpen}
        isExpanded={soundMeterExpanded}
        showOnVpi={soundMeterOnVpi}
        onToggleShowOnVpi={() => setSoundMeterOnVpi((prev) => !prev)}
        onLiveStateChange={setSoundMeterLive}
        onMinimizeOnPc={() => {
          setSoundMeterOpen(false);
          setSoundMeterExpanded(false);
        }}
        onClose={() => {
          setSoundMeterOpen(false);
          setSoundMeterExpanded(false);
          setSoundMeterOnVpi(false);
        }}
        onToggleExpand={() => setSoundMeterExpanded((prev) => !prev)}
      />

      {activeSession && (
        <ClimateWidget
          sessionTitle={activeSession.title}
          climate={activeClimate}
          isOpen={climateOpen}
          isExpanded={climateExpanded}
          isPinnedBadge={climatePinnedBadge}
          onChangeClimate={(nextClimate) =>
            handleUpdateSessionClimate(activeSession.id, nextClimate)
          }
          onClose={() => {
            setClimateOpen(false);
            setClimateExpanded(false);
            setClimatePinnedBadge(false);
          }}
          onToggleExpand={() => setClimateExpanded((prev) => !prev)}
          onTogglePinnedBadge={() => {
            if (climateOpen) {
              setClimatePinnedBadge(true);
              setClimateOpen(false);
              setClimateExpanded(false);
            } else {
              setClimateOpen(true);
            }
          }}
        />
      )}

      <ClassroomToolsWidget
        isOpen={toolsOpen}
        isExpanded={toolsExpanded}
        students={workspace.students ?? []}
        absentStudentIds={absentStudentIds}
        quickNotes={workspace.quickNotes ?? ''}
        onUpdateQuickNotes={handleUpdateQuickNotes}
        onClose={() => {
          setToolsOpen(false);
          setToolsExpanded(false);
        }}
        onToggleExpand={() => setToolsExpanded((prev) => !prev)}
        onOpenStudentsPage={() => {
          setToolsOpen(false);
          setToolsExpanded(false);
          setActivePage('students');
        }}
      />

      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium ${
            toast.kind === 'error'
              ? 'bg-[#C23B3B] text-white border-[#A62F2F]'
              : 'bg-[#1A2230] text-white border-[#1A2230]'
          }`}
        >
          {toast.text}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        tone={pendingConfirm?.tone ?? 'danger'}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => pendingConfirm?.onConfirm()}
      />
    </div>
  );
}

export default App;
