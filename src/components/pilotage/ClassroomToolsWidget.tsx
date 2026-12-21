import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Check,
  Copy,
  Dices,
  Eraser,
  GripHorizontal,
  ListOrdered,
  Maximize2,
  Minimize2,
  RefreshCw,
  Shuffle,
  Sparkles,
  StickyNote,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { FONT_STYLE_OPTIONS } from '../../data/defaultWorkspace';
import { computeStudentStrengthsAndWeaknesses } from '../../data/studentsData';
import { playTimerSound } from '../../services/soundEffects';
import type { StudentProfile, TextFontStyle } from '../../types/workspace';

interface ClassroomToolsWidgetProps {
  isOpen: boolean;
  isExpanded: boolean;
  students: StudentProfile[];
  absentStudentIds: string[];
  quickNotes: string;
  onUpdateQuickNotes: (next: string) => void;
  onClose: () => void;
  onToggleExpand: () => void;
  onOpenStudentsPage?: () => void;
}

type ToolTab = 'draw' | 'groups' | 'notes';
type GroupSplitMode = 'byCount' | 'bySize';
type GroupStrategy = 'random' | 'balanced';
type NotesSize = 'normal' | 'large' | 'xlarge';

interface PoolEntry {
  id: string;
  displayName: string;
  balanceScore: number;
}

const GROUP_CARD_THEMES = [
  'border-indigo-200 bg-indigo-50/70 text-indigo-950',
  'border-sky-200 bg-sky-50/70 text-sky-950',
  'border-emerald-200 bg-emerald-50/70 text-emerald-950',
  'border-amber-200 bg-amber-50/70 text-amber-950',
  'border-rose-200 bg-rose-50/70 text-rose-950',
  'border-violet-200 bg-violet-50/70 text-violet-950',
  'border-teal-200 bg-teal-50/70 text-teal-950',
  'border-orange-200 bg-orange-50/70 text-orange-950',
];

const GROUP_BADGE_THEMES = [
  'bg-indigo-600 text-white',
  'bg-sky-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-rose-600 text-white',
  'bg-violet-600 text-white',
  'bg-teal-600 text-white',
  'bg-orange-600 text-white',
];

const NOTES_SIZE_CLASSES: Record<NotesSize, string> = {
  normal: 'text-lg leading-relaxed',
  large: 'text-2xl leading-relaxed',
  xlarge: 'text-3xl leading-snug',
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function ClassroomToolsWidget({
  isOpen,
  isExpanded,
  students,
  absentStudentIds,
  quickNotes,
  onUpdateQuickNotes,
  onClose,
  onToggleExpand,
  onOpenStudentsPage,
}: ClassroomToolsWidgetProps) {
  const [activeTab, setActiveTab] = useState<ToolTab>('draw');

  // Floating position & drag
  const [pos, setPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 460) : 640,
    y: 78,
  }));
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Tirage au sort state
  const [fallbackCount, setFallbackCount] = useState(24);
  const [excludeAbsents, setExcludeAbsents] = useState(true);
  const [withoutReplacement, setWithoutReplacement] = useState(true);
  const [playChime, setPlayChime] = useState(true);
  const [drawnIds, setDrawnIds] = useState<string[]>([]);
  const [rollingName, setRollingName] = useState<string | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<PoolEntry | null>(null);
  const [isRolling, setIsRolling] = useState(false);

  const rollIntervalRef = useRef<number | null>(null);
  const rollTimeoutRef = useRef<number | null>(null);

  // Groupes state
  const [groupSplitMode, setGroupSplitMode] = useState<GroupSplitMode>('byCount');
  const [groupCount, setGroupCount] = useState(4);
  const [groupSize, setGroupSize] = useState(4);
  const [groupStrategy, setGroupStrategy] = useState<GroupStrategy>('random');
  const [generatedGroups, setGeneratedGroups] = useState<PoolEntry[][]>([]);
  const [copiedGroups, setCopiedGroups] = useState(false);

  // Consignes rapides state
  const [notesFontStyle, setNotesFontStyle] = useState<TextFontStyle>('cursive');
  const [notesSize, setNotesSize] = useState<NotesSize>('large');

  const clearRollTimers = () => {
    if (rollIntervalRef.current !== null) {
      window.clearInterval(rollIntervalRef.current);
      rollIntervalRef.current = null;
    }
    if (rollTimeoutRef.current !== null) {
      window.clearTimeout(rollTimeoutRef.current);
      rollTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearRollTimers();
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => ({
        x: clamp(prev.x, 12, Math.max(12, window.innerWidth - 450)),
        y: clamp(prev.y, 12, Math.max(12, window.innerHeight - 280)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const absentSet = useMemo(() => new Set(absentStudentIds), [absentStudentIds]);

  // Build VPI-safe pool entries
  const fullPool: PoolEntry[] = useMemo(() => {
    if (students.length === 0) {
      return Array.from({ length: fallbackCount }, (_, idx) => ({
        id: `fallback_${idx + 1}`,
        displayName: `Élève ${idx + 1}`,
        balanceScore: 2.5,
      }));
    }

    const firstCounts = new Map<string, number>();
    for (const s of students) {
      const key = s.firstName.trim().toLowerCase();
      firstCounts.set(key, (firstCounts.get(key) ?? 0) + 1);
    }

    return students.map((s) => {
      const key = s.firstName.trim().toLowerCase();
      const duplicate = (firstCounts.get(key) ?? 0) > 1;
      const initial = s.lastName.trim() ? ` ${s.lastName.trim()[0].toUpperCase()}.` : '';
      const summary = computeStudentStrengthsAndWeaknesses(s);
      return {
        id: s.id,
        displayName: duplicate ? `${s.firstName.trim()}${initial}` : s.firstName.trim(),
        balanceScore: summary.averageScore ?? 2.5,
      };
    });
  }, [students, fallbackCount]);

  const activePool = useMemo(() => {
    if (students.length > 0 && excludeAbsents) {
      return fullPool.filter((entry) => !absentSet.has(entry.id));
    }
    return fullPool;
  }, [students.length, excludeAbsents, fullPool, absentSet]);

  const remainingPool = useMemo(() => {
    if (!withoutReplacement) return activePool;
    const drawnSet = new Set(drawnIds);
    return activePool.filter((e) => !drawnSet.has(e.id));
  }, [activePool, withoutReplacement, drawnIds]);

  const handleDrawStudent = () => {
    if (activePool.length === 0) return;

    const candidates =
      withoutReplacement && remainingPool.length > 0 ? remainingPool : activePool;

    // Auto reset if sans-remise pool was exhausted
    const shouldResetDrawn = withoutReplacement && remainingPool.length === 0;

    clearRollTimers();
    setIsRolling(true);

    const winner = candidates[Math.floor(Math.random() * candidates.length)];

    rollIntervalRef.current = window.setInterval(() => {
      const randomPreview = candidates[Math.floor(Math.random() * candidates.length)];
      setRollingName(randomPreview.displayName);
    }, 70);

    rollTimeoutRef.current = window.setTimeout(() => {
      clearRollTimers();
      setIsRolling(false);
      setRollingName(null);
      setSelectedEntry(winner);
      if (withoutReplacement) {
        setDrawnIds((prev) => (shouldResetDrawn ? [winner.id] : [...prev, winner.id]));
      }
      if (playChime) {
        playTimerSound('chime');
      }
    }, 850);
  };

  const handleResetDraw = () => {
    clearRollTimers();
    setIsRolling(false);
    setRollingName(null);
    setSelectedEntry(null);
    setDrawnIds([]);
  };

  const handleGenerateGroups = () => {
    if (activePool.length === 0) {
      setGeneratedGroups([]);
      return;
    }

    const numGroups =
      groupSplitMode === 'byCount'
        ? Math.min(groupCount, activePool.length)
        : Math.max(1, Math.ceil(activePool.length / groupSize));

    const buckets: PoolEntry[][] = Array.from({ length: numGroups }, () => []);

    if (groupStrategy === 'balanced' && students.length > 0) {
      // Add slight random jitter so repeated "Remélanger" creates varied balanced mixes
      const sorted = [...activePool]
        .map((entry) => ({
          entry,
          sortKey: entry.balanceScore + (Math.random() - 0.5) * 0.35,
        }))
        .sort((a, b) => b.sortKey - a.sortKey)
        .map((x) => x.entry);

      // Snake draft across buckets
      sorted.forEach((entry, idx) => {
        const cycle = Math.floor(idx / numGroups);
        const offset = idx % numGroups;
        const targetBucket = cycle % 2 === 0 ? offset : numGroups - 1 - offset;
        buckets[targetBucket].push(entry);
      });
    } else {
      const shuffled = shuffleArray(activePool);
      shuffled.forEach((entry, idx) => {
        buckets[idx % numGroups].push(entry);
      });
    }

    setGeneratedGroups(buckets);
    setCopiedGroups(false);
  };

  // Auto-populate groups cleanly the first time user opens the Groups tab
  useEffect(() => {
    if (isOpen && activeTab === 'groups' && generatedGroups.length === 0 && activePool.length > 0) {
      handleGenerateGroups();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeTab]);

  const handleCopyGroups = async () => {
    if (generatedGroups.length === 0) return;
    const text = generatedGroups
      .map(
        (grp, idx) =>
          `Groupe ${idx + 1} (${grp.length}) : ${grp.map((s) => s.displayName).join(', ')}`
      )
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedGroups(true);
      window.setTimeout(() => setCopiedGroups(false), 1800);
    } catch {
      // Ignore clipboard failures cleanly
    }
  };

  const handleAddNumberedStep = () => {
    const lines = quickNotes
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    let maxStep = 0;
    for (const line of lines) {
      const m = /^(\d+)[.)]\s+/.exec(line);
      if (m) {
        maxStep = Math.max(maxStep, Number(m[1]));
      }
    }
    const nextStep = maxStep > 0 ? maxStep + 1 : lines.length + 1;
    const prefix = quickNotes.trim().length > 0 && !quickNotes.endsWith('\n') ? '\n' : '';
    onUpdateQuickNotes(`${quickNotes}${prefix}${nextStep}. `);
  };

  const handlePointerDownHeader = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isExpanded) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveHeader = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || isExpanded) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setPos({
      x: clamp(dragRef.current.origX + dx, 12, Math.max(12, window.innerWidth - 450)),
      y: clamp(dragRef.current.origY + dy, 12, Math.max(12, window.innerHeight - 280)),
    });
  };

  const handlePointerUpHeader = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
  };

  if (!isOpen) return null;

  const fontClass =
    FONT_STYLE_OPTIONS.find((f) => f.id === notesFontStyle)?.className ??
    'font-classroom-cursive';

  const tabs: { id: ToolTab; label: string; icon: typeof Shuffle }[] = [
    { id: 'draw', label: 'Tirage', icon: Dices },
    { id: 'groups', label: 'Groupes', icon: Users },
    { id: 'notes', label: 'Consignes', icon: StickyNote },
  ];

  const renderContent = () => (
    <div className="flex flex-1 flex-col overflow-y-auto p-4">
      {/* TAB 1: TIRAGE AU SORT */}
      {activeTab === 'draw' && (
        <div className="flex flex-1 flex-col gap-4">
          {/* Controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2.5 text-xs">
            {students.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={excludeAbsents}
                    onChange={(e) => setExcludeAbsents(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Exclure absents ({absentStudentIds.length})</span>
                </label>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-slate-600">Effectif :</span>
                <button
                  type="button"
                  onClick={() => setFallbackCount((c) => Math.max(2, c - 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100"
                >
                  -
                </button>
                <span className="w-6 text-center font-bold text-slate-900">{fallbackCount}</span>
                <button
                  type="button"
                  onClick={() => setFallbackCount((c) => Math.min(40, c + 1))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-bold text-slate-700 hover:bg-slate-100"
                >
                  +
                </button>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWithoutReplacement((v) => !v)}
                className={`rounded-lg border px-2 py-1 font-semibold transition ${
                  withoutReplacement
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {withoutReplacement ? 'Sans remise' : 'Avec remise'}
              </button>

              <button
                type="button"
                onClick={() => setPlayChime((v) => !v)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                title={playChime ? 'Couper le carillon' : 'Activer le carillon'}
              >
                {playChime ? (
                  <Volume2 className="h-3.5 w-3.5 text-indigo-600" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          {/* Result Display Stage */}
          <div
            className={`flex flex-1 flex-col items-center justify-center rounded-2xl border-2 p-6 text-center transition ${
              isRolling
                ? 'border-amber-300 bg-amber-50/70'
                : selectedEntry
                  ? 'border-indigo-300 bg-gradient-to-br from-indigo-50 via-white to-sky-50'
                  : 'border-dashed border-slate-200 bg-slate-50/60'
            }`}
          >
            <p className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              {isRolling
                ? 'Tirage en cours...'
                : selectedEntry
                  ? 'Élève désigné'
                  : 'Prêt pour le tirage'}
            </p>

            <p
              className={`mt-3 font-extrabold tracking-tight transition ${
                isExpanded ? 'text-6xl' : 'text-4xl'
              } ${
                isRolling
                  ? 'scale-105 text-amber-800'
                  : selectedEntry
                    ? 'text-indigo-950'
                    : 'text-slate-300'
              }`}
            >
              {isRolling
                ? (rollingName ?? '...')
                : (selectedEntry?.displayName ?? '— — —')}
            </p>

            {withoutReplacement && activePool.length > 0 && (
              <p className="mt-4 text-xs font-medium text-slate-500">
                Restants dans le chapeau :{' '}
                <span className="font-bold text-slate-800">
                  {remainingPool.length} / {activePool.length}
                </span>
              </p>
            )}
          </div>

          {/* Primary Draw Action */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isRolling || activePool.length === 0}
              onClick={handleDrawStudent}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Shuffle className="h-4 w-4" />
              <span>
                {withoutReplacement && remainingPool.length === 0 && drawnIds.length > 0
                  ? 'Nouveau tour & tirer un élève'
                  : 'Tirer un élève'}
              </span>
            </button>

            {(drawnIds.length > 0 || selectedEntry) && (
              <button
                type="button"
                onClick={handleResetDraw}
                className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                title="Réinitialiser la pioche"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}
          </div>

          {students.length === 0 && onOpenStudentsPage && (
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Mode numéroté actif (aucune fiche élève).</span>
              <button
                type="button"
                onClick={onOpenStudentsPage}
                className="font-semibold text-indigo-600 hover:underline"
              >
                Importer une liste
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: GÉNÉRATEUR DE GROUPES */}
      {activeTab === 'groups' && (
        <div className="flex flex-1 flex-col gap-3.5">
          {/* Controls */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setGroupSplitMode('byCount')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    groupSplitMode === 'byCount'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Nb de groupes
                </button>
                <button
                  type="button"
                  onClick={() => setGroupSplitMode('bySize')}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    groupSplitMode === 'bySize'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Taille d’équipe
                </button>
              </div>

              {groupSplitMode === 'byCount' ? (
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-slate-600">Groupes :</span>
                  <button
                    type="button"
                    onClick={() => setGroupCount((c) => Math.max(2, c - 1))}
                    className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-bold"
                  >
                    -
                  </button>
                  <span className="w-5 text-center font-bold text-slate-900">{groupCount}</span>
                  <button
                    type="button"
                    onClick={() => setGroupCount((c) => Math.min(8, c + 1))}
                    className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-bold"
                  >
                    +
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-slate-600">Élèves / gr. :</span>
                  <button
                    type="button"
                    onClick={() => setGroupSize((s) => Math.max(2, s - 1))}
                    className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-bold"
                  >
                    -
                  </button>
                  <span className="w-5 text-center font-bold text-slate-900">{groupSize}</span>
                  <button
                    type="button"
                    onClick={() => setGroupSize((s) => Math.min(6, s + 1))}
                    className="flex h-6 w-6 items-center justify-center rounded border border-slate-200 bg-white font-bold"
                  >
                    +
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {students.length > 0 ? (
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setGroupStrategy('random')}
                    className={`rounded-md px-2 py-1 font-medium transition ${
                      groupStrategy === 'random'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Aléatoire
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupStrategy('balanced')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition ${
                      groupStrategy === 'balanced'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                    title="Équilibre les groupes selon les points forts/besoins A/PA/NA sans rien afficher aux élèves"
                  >
                    <Sparkles className="h-3 w-3" />
                    Équilibré (A/PA/NA)
                  </button>
                </div>
              ) : (
                <span className="text-[11px] text-slate-500">
                  {activePool.length} élèves numérotés
                </span>
              )}

              {students.length > 0 && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={excludeAbsents}
                    onChange={(e) => setExcludeAbsents(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Hors absents ({absentStudentIds.length})</span>
                </label>
              )}
            </div>
          </div>

          {/* Groups Grid */}
          <div
            className={`grid flex-1 gap-2.5 overflow-y-auto ${
              isExpanded ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'
            }`}
          >
            {generatedGroups.map((members, idx) => (
              <div
                key={`grp_${idx}`}
                className={`flex flex-col rounded-xl border p-3 ${
                  GROUP_CARD_THEMES[idx % GROUP_CARD_THEMES.length]
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      GROUP_BADGE_THEMES[idx % GROUP_BADGE_THEMES.length]
                    }`}
                  >
                    Groupe {idx + 1}
                  </span>
                  <span className="text-[11px] font-semibold opacity-70">{members.length}</span>
                </div>
                <ul className="space-y-1">
                  {members.map((member) => (
                    <li
                      key={member.id}
                      className={`truncate font-semibold ${isExpanded ? 'text-lg' : 'text-sm'}`}
                    >
                      {member.displayName}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGenerateGroups}
              disabled={activePool.length === 0}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Remélanger les groupes</span>
            </button>

            <button
              type="button"
              onClick={handleCopyGroups}
              disabled={generatedGroups.length === 0}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              title="Copier les groupes"
            >
              {copiedGroups ? (
                <Check className="h-4 w-4 text-emerald-600" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>{copiedGroups ? 'Copié' : 'Copier'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: CONSIGNES RAPIDES */}
      {activeTab === 'notes' && (
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2 text-xs">
            {/* Font style */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
              {FONT_STYLE_OPTIONS.map((font) => (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => setNotesFontStyle(font.id)}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    notesFontStyle === font.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {font.label}
                </button>
              ))}
            </div>

            {/* Text size */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5">
              {(
                [
                  { id: 'normal', label: 'Normal' },
                  { id: 'large', label: 'Grand' },
                  { id: 'xlarge', label: 'Géant' },
                ] as const
              ).map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => setNotesSize(sz.id)}
                  className={`rounded-md px-2 py-1 font-medium transition ${
                    notesSize === sz.id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={quickNotes}
            onChange={(e) => onUpdateQuickNotes(e.target.value)}
            placeholder="Écrivez vos consignes d'activité pour la classe :&#10;1. Coller la fiche dans le cahier bleu&#10;2. Faire l'exercice 2 au crayon à papier..."
            className={`min-h-[220px] flex-1 resize-none rounded-2xl border border-amber-200 bg-amber-50/40 p-4 text-slate-900 outline-none transition focus:border-amber-400 focus:bg-white ${fontClass} ${NOTES_SIZE_CLASSES[notesSize]}`}
          />

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleAddNumberedStep}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
            >
              <ListOrdered className="h-3.5 w-3.5" />
              <span>+ Étape numérotée</span>
            </button>

            {quickNotes.length > 0 && (
              <button
                type="button"
                onClick={() => onUpdateQuickNotes('')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Effacer</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  // Mode Focus plein écran VPI
  if (isExpanded) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm md:p-8">
        <div className="flex h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Shuffle className="h-4 w-4" />
              </span>
              <span className="text-sm font-bold text-slate-900">Outils rapides de classe</span>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleExpand}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                title="Revenir en fenêtre flottante"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                title="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {renderContent()}
        </div>
      </div>
    );
  }

  // Floating draggable card
  return (
    <div
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-40 flex h-[500px] w-[420px] max-w-[94vw] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl ring-1 ring-slate-900/5"
    >
      {/* Draggable header */}
      <div
        onPointerDown={handlePointerDownHeader}
        onPointerMove={handlePointerMoveHeader}
        onPointerUp={handlePointerUpHeader}
        className="flex cursor-grab items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 active:cursor-grabbing"
      >
        <div className="flex items-center gap-2">
          <GripHorizontal className="h-4 w-4 text-slate-400" />
          <span className="text-xs font-bold text-slate-800">Outils rapides</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleExpand}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
            title="Mode Focus plein écran VPI"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-100 hover:text-rose-700"
            title="Fermer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 border-b border-slate-200 bg-slate-50/50 p-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {renderContent()}
    </div>
  );
}
