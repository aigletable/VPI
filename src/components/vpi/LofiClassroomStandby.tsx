import { useEffect, useRef, useState } from 'react';
import { CloudRain, EyeOff, Sun, Sunset } from 'lucide-react';
import type {
  BehaviorColor,
  ClassHouse,
  ClassroomOverlayMode,
  ClassroomPointPopupEvent,
  VpiClassroomLiveStudent,
} from '../../types/workspace';
import { HouseEmblem } from '../houses/HouseEmblem';

export type LofiAmbientTheme = 'lofi' | 'morning' | 'rain';

export type ClassroomHighlightFilter = BehaviorColor | 'absent' | 'help' | 'done' | 'all';

const THEME_STORAGE_KEY = 'vpi_lofi_theme_v1';

const BEHAVIOR_HEX: Record<BehaviorColor, string> = {
  green: '#22c55e',
  yellow: '#facc15',
  orange: '#f97316',
  red: '#ef4444',
};

export type ClassroomPointPopup = ClassroomPointPopupEvent;

export interface ClassroomCameraCommand {
  kind: 'zoomIn' | 'zoomOut' | 'reset';
  nonce: number;
}

export interface LofiClassroomStandbyProps {
  sessionTitle?: string | null;
  houses?: ClassHouse[];
  isPaused?: boolean;
  showThemeSwitcher?: boolean;
  themeOverride?: LofiAmbientTheme;
  clockPlacement?: 'top-left' | 'top-center';
  liveStudents?: VpiClassroomLiveStudent[];
  overlayMode?: ClassroomOverlayMode | 'none';
  showNames?: boolean;
  hideBehaviorColors?: boolean;
  highlightBehaviorFilter?: ClassroomHighlightFilter;
  highlightHouseId?: string | 'all';
  selectedStudentId?: string | null;
  swapMode?: boolean;
  pointPopups?: ClassroomPointPopup[];
  hideClockHud?: boolean;
  hideHousesRibbon?: boolean;
  enableCameraControls?: boolean;
  cameraCommand?: ClassroomCameraCommand | null;
  onZoomPercentChange?: (pct: number) => void;
  onSelectStudent?: (studentId: string | null, anchor?: { x: number; y: number }) => void;
  onClickSeat?: (seatIndex: number) => void;
  onMoveSeat?: (fromSeatIndex: number, toSeatIndex: number) => void;
}

interface ThemePalette {
  bgOuter: string;
  bgInner: string;
  skyTop: string;
  skyBottom: string;
  cloudFill: string;
  corridorGlass: string;
  wallLeft: string;
  wallBack: string;
  wallRight: string;
  wallTrim: string;
  floorLight: string;
  floorBase: string;
  floorDark: string;
  floorGrid: string;
  sunBeam: string;
  ambientOverlay: string;
  vignetteColor: string;
  rain: boolean;
}

const THEMES: Record<LofiAmbientTheme, ThemePalette> = {
  lofi: {
    bgOuter: '#221916',
    bgInner: '#47362e',
    skyTop: '#60a5fa',
    skyBottom: '#fde68a',
    cloudFill: 'rgba(255, 255, 255, 0.90)',
    corridorGlass: 'rgba(254, 243, 199, 0.62)',
    wallLeft: '#f6f0e6',
    wallBack: '#f0e7d8',
    wallRight: '#e7ddd0',
    wallTrim: '#634433',
    floorLight: '#e49154',
    floorBase: '#d88244',
    floorDark: '#ca7438',
    floorGrid: 'rgba(120, 50, 14, 0.13)',
    sunBeam: 'rgba(255, 224, 150, 0.22)',
    ambientOverlay: 'rgba(255, 175, 88, 0.03)',
    vignetteColor: 'rgba(24, 16, 12, 0.14)',
    rain: false,
  },
  morning: {
    bgOuter: '#1f2d29',
    bgInner: '#3a534c',
    skyTop: '#38bdf8',
    skyBottom: '#e0f2fe',
    cloudFill: 'rgba(255, 255, 255, 0.94)',
    corridorGlass: 'rgba(224, 242, 254, 0.68)',
    wallLeft: '#fbf8f3',
    wallBack: '#f5f0e8',
    wallRight: '#ede6dc',
    wallTrim: '#6a4e3b',
    floorLight: '#ec9c5e',
    floorBase: '#e28d4d',
    floorDark: '#d47f40',
    floorGrid: 'rgba(130, 58, 18, 0.11)',
    sunBeam: 'rgba(255, 253, 228, 0.25)',
    ambientOverlay: 'rgba(255, 252, 238, 0.02)',
    vignetteColor: 'rgba(14, 24, 21, 0.11)',
    rain: false,
  },
  rain: {
    bgOuter: '#172130',
    bgInner: '#2a3c52',
    skyTop: '#64748b',
    skyBottom: '#cbd5e1',
    cloudFill: 'rgba(241, 245, 249, 0.72)',
    corridorGlass: 'rgba(186, 206, 228, 0.48)',
    wallLeft: '#e1dcd4',
    wallBack: '#d7d1c8',
    wallRight: '#cbc4b9',
    wallTrim: '#4c3a2e',
    floorLight: '#c87740',
    floorBase: '#bc6d36',
    floorDark: '#ae622d',
    floorGrid: 'rgba(80, 32, 10, 0.15)',
    sunBeam: 'rgba(186, 220, 248, 0.13)',
    ambientOverlay: 'rgba(42, 78, 122, 0.08)',
    vignetteColor: 'rgba(12, 18, 28, 0.20)',
    rain: true,
  },
};

const SHIRT_COLORS = [
  '#e07a5f',
  '#81b29a',
  '#f2cc8f',
  '#6d9dc5',
  '#b5838d',
  '#e5989b',
  '#84a59d',
  '#f6bd60',
  '#7678ed',
  '#52b788',
];
const HAIR_COLORS = ['#3d2314', '#1f1612', '#6f4528', '#b87d3b', '#d9a05b', '#8c3b2b'];
const SKIN_TONES = ['#f7d3ba', '#eec09e', '#d99b72', '#b87852', '#8d5538'];
const BAG_COLORS = ['#ec4899', '#3b82f6', '#10b981', '#f97316', '#8b5cf6'];
const POUCH_COLORS = ['#ec4899', '#3b82f6', '#10b981', '#f97316', '#475569'];

const DEFAULT_VPI_SLIDES = [
  {
    title: 'Géométrie : Les Solides',
    sub: 'Cube • Cylindre • Pavé droit • Pyramide',
    accent: '#0284c7',
  },
  {
    title: 'Français • Lecture',
    sub: 'Max et les Maximonstres • Le présent',
    accent: '#059669',
  },
  {
    title: 'Classe de CE2',
    sub: 'Temps calme & autonomie',
    accent: '#7c3aed',
  },
];

export interface SeatCoords {
  x: number;
  y: number;
  deskY: number;
  hasSorter?: boolean;
}

// 26 élèves exactement selon le plan : 4 rangées gauche (4, 2, 4, 2) + 4 rangées droite (2, 4, 4, 4)
export const SEAT_LAYOUT: SeatCoords[] = [
  // Côté gauche (12 élèves)
  { x: 10.0, y: 42.5, deskY: 45.5, hasSorter: true },
  { x: 17.5, y: 42.5, deskY: 45.5 },
  { x: 25.0, y: 42.5, deskY: 45.5, hasSorter: true },
  { x: 32.5, y: 42.5, deskY: 45.5 },

  { x: 10.0, y: 52.5, deskY: 55.5, hasSorter: true },
  { x: 17.5, y: 52.5, deskY: 55.5 },

  { x: 10.0, y: 62.5, deskY: 65.5, hasSorter: true },
  { x: 17.5, y: 62.5, deskY: 65.5 },
  { x: 25.0, y: 62.5, deskY: 65.5, hasSorter: true },
  { x: 32.5, y: 62.5, deskY: 65.5 },

  { x: 12.5, y: 72.5, deskY: 75.5 },
  { x: 30.5, y: 72.5, deskY: 75.5 },

  // Côté droit (14 élèves)
  { x: 65.0, y: 36.5, deskY: 39.5 },
  { x: 75.0, y: 36.5, deskY: 39.5 },

  { x: 54.0, y: 46.5, deskY: 49.5, hasSorter: true },
  { x: 63.0, y: 46.5, deskY: 49.5 },
  { x: 72.0, y: 46.5, deskY: 49.5 },
  { x: 81.0, y: 46.5, deskY: 49.5 },

  { x: 54.0, y: 56.5, deskY: 59.5, hasSorter: true },
  { x: 63.0, y: 56.5, deskY: 59.5 },
  { x: 72.0, y: 56.5, deskY: 59.5 },
  { x: 81.0, y: 56.5, deskY: 59.5 },

  { x: 54.0, y: 66.5, deskY: 69.5 },
  { x: 63.0, y: 66.5, deskY: 69.5 },
  { x: 72.0, y: 66.5, deskY: 69.5 },
  { x: 81.0, y: 66.5, deskY: 69.5 },
];

export const SCHOOL_DESKS = [
  // Côté gauche
  { x: 7.5, y: 44.0, w: 28, d: 4.8 },
  { x: 7.5, y: 54.0, w: 14, d: 4.8 },
  { x: 7.5, y: 64.0, w: 28, d: 4.8 },
  { x: 9.5, y: 74.0, w: 9, d: 4.8 },
  { x: 27.5, y: 74.0, w: 8, d: 4.8 },
  // Côté droit
  { x: 62.0, y: 38.0, w: 16, d: 4.8 },
  { x: 51.5, y: 48.0, w: 33, d: 4.8 },
  { x: 51.5, y: 58.0, w: 33, d: 4.8 },
  { x: 51.5, y: 68.0, w: 33, d: 4.8 },
];

type DestKey =
  | 'central_library'
  | 'reading_sofa'
  | 'pc_corner'
  | 'round_table'
  | 'vpi'
  | 'teacher_desk';
type FacingDir = 'down' | 'up' | 'left' | 'right';

const DESTINATIONS: Record<
  DestKey,
  { emoji: string; spots: { x: number; y: number; facing: FacingDir }[] }
> = {
  central_library: {
    emoji: '📚',
    spots: [
      { x: 43.0, y: 18.0, facing: 'right' },
      { x: 57.5, y: 18.0, facing: 'left' },
    ],
  },
  reading_sofa: {
    emoji: '🛋️',
    spots: [
      { x: 50.0, y: 37.5, facing: 'up' },
      { x: 64.0, y: 24.0, facing: 'left' },
    ],
  },
  pc_corner: {
    emoji: '💻',
    spots: [
      { x: 15.0, y: 10.5, facing: 'up' },
      { x: 25.0, y: 10.5, facing: 'up' },
    ],
  },
  round_table: {
    emoji: '📖',
    spots: [
      { x: 20.5, y: 21.0, facing: 'right' },
      { x: 33.5, y: 21.0, facing: 'left' },
    ],
  },
  vpi: {
    emoji: '📽️',
    spots: [
      { x: 44.0, y: 91.5, facing: 'down' },
      { x: 53.0, y: 91.5, facing: 'down' },
    ],
  },
  teacher_desk: {
    emoji: '👩‍🏫',
    spots: [
      { x: 73.0, y: 80.5, facing: 'down' },
      { x: 67.5, y: 87.0, facing: 'right' },
    ],
  },
};

interface StudentEntity {
  id: number;
  homeX: number;
  homeY: number;
  deskY: number;
  hasSorter: boolean;
  x: number;
  y: number;
  facing: FacingDir;
  targetFacing: FacingDir;
  state: 'writing' | 'raising' | 'whispering' | 'walking_to' | 'busy' | 'walking_back';
  waypoints: { x: number; y: number }[];
  timer: number;
  bubble: string | null;
  shirt: string;
  outfitKind: 'collar' | 'stripe' | 'overall';
  hair: string;
  hairStyle: number;
  skin: string;
  bagColor: string;
  pouchColor: string;
  hasBottle: boolean;
  animPhase: number;
  blinkOffset: number;
}

function buildPathTo(fromX: number, fromY: number, toX: number, toY: number) {
  const centerAisleX = 43.5;
  const midAisleY = 36.5;
  const frontAisleY = 81.0;
  const pts: { x: number; y: number }[] = [];

  const stepOutY = fromY > 34 && fromY < 78 ? fromY - 2.2 : fromY;
  if (Math.abs(stepOutY - fromY) > 0.2) {
    pts.push({ x: fromX, y: stepOutY });
  }
  pts.push({ x: centerAisleX, y: stepOutY });

  if (toY > 78) {
    pts.push({ x: centerAisleX, y: frontAisleY });
    pts.push({ x: toX, y: frontAisleY });
  } else {
    pts.push({ x: centerAisleX, y: midAisleY });
    if (toX > 52) {
      pts.push({ x: 61.5, y: midAisleY });
      pts.push({ x: 61.5, y: toY });
    } else {
      pts.push({ x: toX, y: midAisleY });
    }
  }

  pts.push({ x: toX, y: toY });
  return pts;
}

function buildPathHome(fromX: number, fromY: number, homeX: number, homeY: number) {
  const centerAisleX = 43.5;
  const midAisleY = 36.5;
  const frontAisleY = 81.0;
  const stepOutY = homeY - 2.2;
  const pts: { x: number; y: number }[] = [];

  if (fromY > 78) {
    pts.push({ x: centerAisleX, y: frontAisleY });
  } else {
    if (fromX > 52) {
      pts.push({ x: 61.5, y: midAisleY });
    }
    pts.push({ x: centerAisleX, y: midAisleY });
  }

  pts.push({ x: centerAisleX, y: stepOutY });
  pts.push({ x: homeX, y: stepOutY });
  pts.push({ x: homeX, y: homeY });
  return pts;
}

function stepEntityAlongPath(
  entity: { x: number; y: number; facing: FacingDir; waypoints: { x: number; y: number }[] },
  dt: number,
  speed: number,
  onDone: () => void
) {
  if (!entity.waypoints || entity.waypoints.length === 0) {
    onDone();
    return;
  }
  const target = entity.waypoints[0];
  const dx = target.x - entity.x;
  const dy = target.y - entity.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 0.45) {
    entity.x = target.x;
    entity.y = target.y;
    entity.waypoints.shift();
    if (entity.waypoints.length === 0) {
      onDone();
    }
  } else {
    entity.x += (dx / dist) * speed * dt;
    entity.y += (dy / dist) * speed * dt;
    entity.facing =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 'right'
          : 'left'
        : dy > 0
          ? 'down'
          : 'up';
  }
}

function loadSavedTheme(): LofiAmbientTheme {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'lofi' || raw === 'morning' || raw === 'rain') {
      return raw;
    }
  } catch {
    // ignore
  }
  return 'lofi';
}

function truncateText(value: string, maxLen: number): string {
  const clean = value.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function shadeHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return hex;
  const num = parseInt(full, 16);
  let r = (num >> 16) & 255;
  let g = (num >> 8) & 255;
  let b = num & 255;
  if (amount >= 0) {
    r = Math.round(r + (255 - r) * amount);
    g = Math.round(g + (255 - g) * amount);
    b = Math.round(b + (255 - b) * amount);
  } else {
    const f = 1 + amount;
    r = Math.round(r * f);
    g = Math.round(g * f);
    b = Math.round(b * f);
  }
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function LofiClassroomStandby({
  sessionTitle = null,
  houses = [],
  isPaused = false,
  showThemeSwitcher = true,
  themeOverride,
  clockPlacement = 'top-left',
  liveStudents,
  overlayMode = 'none',
  showNames = false,
  hideBehaviorColors = false,
  highlightBehaviorFilter = 'all',
  highlightHouseId = 'all',
  selectedStudentId = null,
  swapMode = false,
  pointPopups = [],
  hideClockHud = false,
  hideHousesRibbon = false,
  enableCameraControls = false,
  cameraCommand = null,
  onZoomPercentChange,
  onSelectStudent,
  onClickSeat,
  onMoveSeat,
}: LofiClassroomStandbyProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [themeKey, setThemeKey] = useState<LofiAmbientTheme>(loadSavedTheme);
  const effectiveTheme: LofiAmbientTheme = themeOverride ?? themeKey;
  const [now, setNow] = useState(() => new Date());
  const [hoverInteractive, setHoverInteractive] = useState(false);
  const [isPanningUi, setIsPanningUi] = useState(false);

  const hasHousesRibbon = !hideHousesRibbon && houses.length > 0;

  const themeKeyRef = useRef<LofiAmbientTheme>(effectiveTheme);
  const sessionTitleRef = useRef<string | null>(sessionTitle);
  const housesRef = useRef<ClassHouse[]>(houses);
  const hasHousesRibbonRef = useRef<boolean>(hasHousesRibbon);
  const liveStudentsRef = useRef<VpiClassroomLiveStudent[] | undefined>(liveStudents);
  const overlayModeRef = useRef<ClassroomOverlayMode | 'none'>(overlayMode);
  const showNamesRef = useRef<boolean>(showNames);
  const hideBehaviorColorsRef = useRef<boolean>(hideBehaviorColors);
  const highlightBehaviorFilterRef = useRef<ClassroomHighlightFilter>(highlightBehaviorFilter);
  const highlightHouseIdRef = useRef<string | 'all'>(highlightHouseId);
  const selectedStudentIdRef = useRef<string | null>(selectedStudentId);
  const swapModeRef = useRef<boolean>(swapMode);
  const pointPopupsRef = useRef<ClassroomPointPopup[]>(pointPopups);
  const onSelectStudentRef = useRef(onSelectStudent);
  const onClickSeatRef = useRef(onClickSeat);
  const onMoveSeatRef = useRef(onMoveSeat);
  const enableCameraControlsRef = useRef<boolean>(enableCameraControls);
  const onZoomPercentChangeRef = useRef(onZoomPercentChange);
  const camApiRef = useRef<{
    applyCommand: (cmd: ClassroomCameraCommand) => void;
  } | null>(null);

  useEffect(() => {
    themeKeyRef.current = effectiveTheme;
  }, [effectiveTheme]);

  useEffect(() => {
    sessionTitleRef.current = sessionTitle;
  }, [sessionTitle]);

  useEffect(() => {
    housesRef.current = houses;
  }, [houses]);

  useEffect(() => {
    hasHousesRibbonRef.current = hasHousesRibbon;
  }, [hasHousesRibbon]);

  useEffect(() => {
    liveStudentsRef.current = liveStudents;
  }, [liveStudents]);

  useEffect(() => {
    overlayModeRef.current = overlayMode;
  }, [overlayMode]);

  useEffect(() => {
    showNamesRef.current = showNames;
  }, [showNames]);

  useEffect(() => {
    hideBehaviorColorsRef.current = hideBehaviorColors;
  }, [hideBehaviorColors]);

  useEffect(() => {
    highlightBehaviorFilterRef.current = highlightBehaviorFilter;
  }, [highlightBehaviorFilter]);

  useEffect(() => {
    highlightHouseIdRef.current = highlightHouseId;
  }, [highlightHouseId]);

  useEffect(() => {
    selectedStudentIdRef.current = selectedStudentId;
  }, [selectedStudentId]);

  useEffect(() => {
    swapModeRef.current = swapMode;
  }, [swapMode]);

  useEffect(() => {
    pointPopupsRef.current = pointPopups;
  }, [pointPopups]);

  useEffect(() => {
    onSelectStudentRef.current = onSelectStudent;
  }, [onSelectStudent]);

  useEffect(() => {
    onClickSeatRef.current = onClickSeat;
  }, [onClickSeat]);

  useEffect(() => {
    onMoveSeatRef.current = onMoveSeat;
  }, [onMoveSeat]);

  useEffect(() => {
    enableCameraControlsRef.current = enableCameraControls;
  }, [enableCameraControls]);

  useEffect(() => {
    onZoomPercentChangeRef.current = onZoomPercentChange;
  }, [onZoomPercentChange]);

  useEffect(() => {
    if (cameraCommand && camApiRef.current) {
      camApiRef.current.applyCommand(cameraCommand);
    }
  }, [cameraCommand]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === THEME_STORAGE_KEY &&
        (e.newValue === 'lofi' || e.newValue === 'morning' || e.newValue === 'rain')
      ) {
        setThemeKey(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleSelectTheme = (next: LofiAmbientTheme) => {
    setThemeKey(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const students: StudentEntity[] = SEAT_LAYOUT.map((seat, idx) => ({
      id: idx,
      homeX: seat.x,
      homeY: seat.y,
      deskY: seat.deskY,
      hasSorter: Boolean(seat.hasSorter),
      x: seat.x,
      y: seat.y,
      facing: 'down',
      targetFacing: 'down',
      state: 'writing',
      waypoints: [],
      timer: 4.0 + ((idx * 2.9) % 10),
      bubble: null,
      shirt: SHIRT_COLORS[idx % SHIRT_COLORS.length],
      outfitKind: idx % 5 === 0 ? 'overall' : idx % 3 === 0 ? 'stripe' : 'collar',
      hair: HAIR_COLORS[(idx * 2) % HAIR_COLORS.length],
      hairStyle: idx % 6,
      skin: SKIN_TONES[idx % SKIN_TONES.length],
      bagColor: BAG_COLORS[idx % BAG_COLORS.length],
      pouchColor: POUCH_COLORS[idx % POUCH_COLORS.length],
      hasBottle: idx % 3 === 0,
      animPhase: (idx * 1.37) % (Math.PI * 2),
      blinkOffset: (idx * 0.91) % 5.4,
    }));

    type TeacherStop = 'desk' | 'vpi' | 'board';
    const teacher: {
      x: number;
      y: number;
      facing: FacingDir;
      state: 'seated_desk' | 'at_vpi' | 'at_board' | 'walking';
      nextStop: TeacherStop;
      waypoints: { x: number; y: number }[];
      timer: number;
    } = {
      x: 84.5,
      y: 91.0,
      facing: 'up',
      state: 'seated_desk',
      nextStop: 'vpi',
      waypoints: [],
      timer: 10,
    };

    let elapsedStart = 0;
    let launchedFirst = false;
    let nextWalkCooldown = 14.0;

    const dustMotes = Array.from({ length: 24 }, (_, i) => ({
      x: 6 + ((i * 23) % 86),
      y: 6 + ((i * 31) % 86),
      z: 8 + ((i * 19) % 64),
      r: 1.0 + (i % 3) * 0.45,
      vz: 0.7 + (i % 4) * 0.28,
      phase: i * 0.8,
    }));

    const rainDrops = Array.from({ length: 50 }, (_, i) => ({
      x: ((i * 97) % 1400) / 1400,
      y: ((i * 53) % 900) / 900,
      len: 10 + (i % 4) * 3,
      speed: 0.24 + (i % 5) * 0.04,
    }));

    let viewW = 1000;
    let viewH = 650;
    let isoOriginX = 500;
    let isoOriginY = 120;
    let tileW = 4.95;
    let tileH = 2.475; // Ratio strict 2:1
    let scale = 1;
    let chibiScale = 1.1;

    // Caméra Pan & Zoom (en espace monde autour du centre de la vue)
    let camZoom = 1;
    let camPanX = 0;
    let camPanY = 0;
    let spacePressed = false;
    let panState: {
      active: boolean;
      startX: number;
      startY: number;
      originPanX: number;
      originPanY: number;
      pointerId: number;
      moved: boolean;
    } | null = null;

    const clampCam = () => {
      camZoom = Math.max(0.65, Math.min(2.6, camZoom));
      const maxPanX = Math.max(120, viewW * 0.65 * camZoom);
      const maxPanY = Math.max(100, viewH * 0.65 * camZoom);
      camPanX = Math.max(-maxPanX, Math.min(maxPanX, camPanX));
      camPanY = Math.max(-maxPanY, Math.min(maxPanY, camPanY));
    };

    const emitZoomPct = () => {
      onZoomPercentChangeRef.current?.(Math.round(camZoom * 100));
    };

    const zoomAroundScreenPoint = (targetZoom: number, sx: number, sy: number) => {
      const clampedTarget = Math.max(0.65, Math.min(2.6, targetZoom));
      const wx = (sx - viewW * 0.5 - camPanX) / camZoom + viewW * 0.5;
      const wy = (sy - viewH * 0.5 - camPanY) / camZoom + viewH * 0.5;
      camZoom = clampedTarget;
      camPanX = sx - viewW * 0.5 - (wx - viewW * 0.5) * camZoom;
      camPanY = sy - viewH * 0.5 - (wy - viewH * 0.5) * camZoom;
      clampCam();
      emitZoomPct();
    };

    const screenToWorld = (sx: number, sy: number) => ({
      x: (sx - viewW * 0.5 - camPanX) / camZoom + viewW * 0.5,
      y: (sy - viewH * 0.5 - camPanY) / camZoom + viewH * 0.5,
    });

    const worldToScreen = (wx: number, wy: number) => ({
      x: (wx - viewW * 0.5) * camZoom + viewW * 0.5 + camPanX,
      y: (wy - viewH * 0.5) * camZoom + viewH * 0.5 + camPanY,
    });

    camApiRef.current = {
      applyCommand: (cmd: ClassroomCameraCommand) => {
        if (cmd.kind === 'reset') {
          camZoom = 1;
          camPanX = 0;
          camPanY = 0;
          emitZoomPct();
        } else if (cmd.kind === 'zoomIn') {
          zoomAroundScreenPoint(camZoom * 1.22, viewW * 0.5, viewH * 0.5);
        } else if (cmd.kind === 'zoomOut') {
          zoomAroundScreenPoint(camZoom / 1.22, viewW * 0.5, viewH * 0.5);
        }
      },
    };

    const updateLayoutMetrics = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(320, rect.width);
      viewH = Math.max(240, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      scale = Math.min(viewW / 980, viewH / 630);
      chibiScale = scale * 1.1;
      tileW = 4.95 * scale;
      tileH = tileW * 0.5;
      const wallHeight = 104 * scale;
      isoOriginX = viewW * 0.5;
      const ribbonOffset = hasHousesRibbonRef.current ? 18 : 0;
      isoOriginY = Math.max(
        wallHeight + 12 * scale,
        (viewH - 590 * scale) * 0.5 + wallHeight - ribbonOffset
      );
    };

    const resizeObserver = new ResizeObserver(updateLayoutMetrics);
    resizeObserver.observe(container);
    updateLayoutMetrics();

    const toIso = (gx: number, gy: number, gz = 0) => ({
      x: isoOriginX + (gx - gy) * tileW,
      y: isoOriginY + (gx + gy) * tileH - gz * scale,
    });

    const fromIso = (sx: number, sy: number) => {
      const dx = (sx - isoOriginX) / tileW;
      const dy = (sy - isoOriginY) / tileH;
      return {
        x: (dx + dy) / 2,
        y: (dy - dx) / 2,
      };
    };

    const drawIsoPoly = (
      points: { x: number; y: number }[],
      fill: string | CanvasGradient | null,
      stroke: string | null = null,
      lineWidth = 0.85
    ) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = Math.max(0.5, lineWidth * scale);
        ctx.stroke();
      }
    };

    const drawContactShadow = (x: number, y: number, w: number, d: number, alpha = 0.13) => {
      drawIsoPoly(
        [
          toIso(x + 0.3, y + 0.5, 0.08),
          toIso(x + w + 0.6, y + 0.5, 0.08),
          toIso(x + w + 0.6, y + d + 0.8, 0.08),
          toIso(x + 0.3, y + d + 0.8, 0.08),
        ],
        `rgba(44, 24, 12, ${alpha})`
      );
    };

    const drawIsoBox = (
      x: number,
      y: number,
      w: number,
      d: number,
      zBottom: number,
      zTop: number,
      colors: { top: string | CanvasGradient; left: string; right: string },
      stroke: string | null = 'rgba(72, 42, 20, 0.28)',
      highlightTop = true
    ) => {
      const p100 = toIso(x + w, y, zBottom);
      const p110 = toIso(x + w, y + d, zBottom);
      const p010 = toIso(x, y + d, zBottom);

      const p001 = toIso(x, y, zTop);
      const p101 = toIso(x + w, y, zTop);
      const p111 = toIso(x + w, y + d, zTop);
      const p011 = toIso(x, y + d, zTop);

      drawIsoPoly([p010, p110, p111, p011], colors.left, stroke, 0.72);
      drawIsoPoly([p100, p110, p111, p101], colors.right, stroke, 0.72);
      drawIsoPoly([p001, p101, p111, p011], colors.top, stroke, 0.72);

      if (highlightTop && zTop - zBottom >= 0.4) {
        ctx.strokeStyle = 'rgba(255, 252, 240, 0.38)';
        ctx.lineWidth = Math.max(0.55, 0.8 * scale);
        ctx.beginPath();
        ctx.moveTo(p011.x, p011.y);
        ctx.lineTo(p001.x, p001.y);
        ctx.lineTo(p101.x, p101.y);
        ctx.stroke();
      }
    };

    const sendStudentTo = (student: StudentEntity, destKey: DestKey) => {
      if (student.state === 'walking_to' || student.state === 'walking_back') return;
      const dest = DESTINATIONS[destKey];
      const spot = dest.spots[Math.floor(Math.random() * dest.spots.length)];
      student.targetFacing = spot.facing;
      student.waypoints = buildPathTo(student.x, student.y, spot.x, spot.y);
      student.state = 'walking_to';
      student.bubble = dest.emoji;
    };

    const drawRightWindowWithBlind = (
      yStart: number,
      width: number,
      zBot: number,
      zTop: number,
      palette: ThemePalette,
      activeTheme: LofiAmbientTheme,
      time: number,
      idx: number
    ) => {
      const p1 = toIso(99.8, yStart, zBot);
      const p2 = toIso(99.8, yStart + width, zBot);
      const p3 = toIso(99.8, yStart + width, zTop);
      const p4 = toIso(99.8, yStart, zTop);

      // Extérieur animé clippé dans la vitre
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.lineTo(p4.x, p4.y);
      ctx.closePath();

      const grad = ctx.createLinearGradient(p4.x, p4.y, p2.x, p2.y);
      grad.addColorStop(0, palette.skyTop);
      grad.addColorStop(1, palette.skyBottom);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.clip();

      const cloudDrift = ((time * 1.4 + idx * 5) % (width + 14)) - 7;
      const cloudPos = toIso(99.8, yStart + cloudDrift, zBot + (zTop - zBot) * 0.42);
      ctx.fillStyle = palette.cloudFill;
      ctx.beginPath();
      ctx.ellipse(cloudPos.x, cloudPos.y, 12 * scale, 4.8 * scale, -0.25, 0, Math.PI * 2);
      ctx.fill();

      const sway = Math.sin(time * 1.2 + idx) * 2.0 * scale;
      const treePos = toIso(99.8, yStart + width * 0.65, zBot + 8);
      ctx.fillStyle =
        activeTheme === 'rain' ? 'rgba(44, 78, 68, 0.58)' : 'rgba(74, 138, 68, 0.52)';
      ctx.beginPath();
      ctx.arc(treePos.x + sway, treePos.y, 11 * scale, 0, Math.PI * 2);
      ctx.fill();

      if (palette.rain) {
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
        ctx.lineWidth = Math.max(0.7, 0.9 * scale);
        ctx.beginPath();
        for (let d = 0; d < 5; d++) {
          const rx = p4.x + ((d * 17 + time * 20) % 45) * scale;
          const ry = p4.y + ((d * 23 + time * 90) % 55) * scale;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 2.2 * scale, ry + 7 * scale);
        }
        ctx.stroke();
      }
      ctx.restore();

      drawIsoPoly([p1, p2, p3, p4], null, '#f8fafc', 1.9);

      // Store enrouleur beige baissé à mi-hauteur
      const blindBot = zBot + (zTop - zBot) * 0.42;
      drawIsoPoly(
        [
          toIso(99.7, yStart, blindBot),
          toIso(99.7, yStart + width, blindBot),
          p3,
          p4,
        ],
        '#eadfce',
        'rgba(148, 132, 108, 0.65)',
        1.0
      );

      // Traverse métallique
      const transZ = zTop - 11;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = Math.max(0.8, 1.2 * scale);
      ctx.beginPath();
      const t1 = toIso(99.7, yStart, transZ);
      const t2 = toIso(99.7, yStart + width, transZ);
      ctx.moveTo(t1.x, t1.y);
      ctx.lineTo(t2.x, t2.y);
      ctx.stroke();
    };

    const drawRoomArchitecture = (
      palette: ThemePalette,
      activeTheme: LofiAmbientTheme,
      time: number
    ) => {
      const c00 = toIso(0, 0, 0);
      const c10 = toIso(100, 0, 0);
      const c11 = toIso(100, 100, 0);
      const c01 = toIso(0, 100, 0);

      // Double ombre portée douce sous le socle
      drawIsoPoly(
        [
          toIso(-1.5, -1.5, -16),
          toIso(101.5, -1.5, -16),
          toIso(101.5, 101.5, -16),
          toIso(-1.5, 101.5, -16),
        ],
        'rgba(0, 0, 0, 0.16)'
      );
      drawIsoPoly(
        [
          toIso(0, 0, -12.5),
          toIso(100, 0, -12.5),
          toIso(100, 100, -12.5),
          toIso(0, 100, -12.5),
        ],
        'rgba(0, 0, 0, 0.26)'
      );

      // Épaisseur du socle
      drawIsoPoly(
        [c01, c11, toIso(100, 100, -10), toIso(0, 100, -10)],
        '#844b26',
        '#462612',
        1.1
      );
      drawIsoPoly(
        [c10, c11, toIso(100, 100, -10), toIso(100, 0, -10)],
        '#6b3b1c',
        '#462612',
        1.1
      );

      // Sol lino terracotta chaud avec dégradé lumineux côté fenêtres
      const floorGrad = ctx.createLinearGradient(c11.x, c11.y, c00.x, c00.y);
      floorGrad.addColorStop(0, palette.floorLight);
      floorGrad.addColorStop(0.55, palette.floorBase);
      floorGrad.addColorStop(1, palette.floorDark);
      drawIsoPoly([c00, c10, c11, c01], floorGrad, palette.wallTrim, 1.5);

      ctx.save();
      ctx.strokeStyle = palette.floorGrid;
      ctx.lineWidth = Math.max(0.55, 0.75 * scale);
      for (let g = 10; g < 100; g += 10) {
        const a1 = toIso(g, 0, 0);
        const a2 = toIso(g, 100, 0);
        ctx.beginPath();
        ctx.moveTo(a1.x, a1.y);
        ctx.lineTo(a2.x, a2.y);
        ctx.stroke();
        const b1 = toIso(0, g, 0);
        const b2 = toIso(100, g, 0);
        ctx.beginPath();
        ctx.moveTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.stroke();
      }
      ctx.restore();

      // Occlusion ambiante douce au sol le long des murs
      const aoLeftGrad = ctx.createLinearGradient(
        toIso(0, 50, 0.05).x,
        toIso(0, 50, 0.05).y,
        toIso(8, 50, 0.05).x,
        toIso(8, 50, 0.05).y
      );
      aoLeftGrad.addColorStop(0, 'rgba(68, 36, 16, 0.14)');
      aoLeftGrad.addColorStop(1, 'rgba(68, 36, 16, 0)');
      drawIsoPoly(
        [toIso(0, 0, 0.05), toIso(8, 0, 0.05), toIso(8, 100, 0.05), toIso(0, 100, 0.05)],
        aoLeftGrad
      );

      const aoBackGrad = ctx.createLinearGradient(
        toIso(50, 0, 0.05).x,
        toIso(50, 0, 0.05).y,
        toIso(50, 8, 0.05).x,
        toIso(50, 8, 0.05).y
      );
      aoBackGrad.addColorStop(0, 'rgba(68, 36, 16, 0.14)');
      aoBackGrad.addColorStop(1, 'rgba(68, 36, 16, 0)');
      drawIsoPoly(
        [toIso(0, 0, 0.05), toIso(100, 0, 0.05), toIso(100, 8, 0.05), toIso(0, 8, 0.05)],
        aoBackGrad
      );

      const wallH = 104;

      // --- 1. MUR FOND-GAUCHE (x = 0, y = 0..100) ---
      const w00 = toIso(0, 0, wallH);
      const w01 = toIso(0, 100, wallH);
      drawIsoPoly([c00, c01, w01, w00], palette.wallLeft, palette.wallTrim, 1.5);

      // Plinthe mur gauche
      drawIsoPoly(
        [toIso(0.1, 0, 0), toIso(0.1, 100, 0), toIso(0.1, 100, 4), toIso(0.1, 0, 4)],
        '#854d27',
        null
      );

      // Longue verrière intérieure haute à montants jaunes (y = 4..78)
      const glassZ0 = 60;
      const glassZ1 = 98;
      drawIsoPoly(
        [
          toIso(0.2, 4, glassZ0),
          toIso(0.2, 78, glassZ0),
          toIso(0.2, 78, glassZ1),
          toIso(0.2, 4, glassZ1),
        ],
        palette.corridorGlass,
        '#eab308',
        2.1
      );
      for (let vy = 4; vy <= 78; vy += 12.3) {
        const b = toIso(0.3, vy, glassZ0);
        const t = toIso(0.3, vy, glassZ1);
        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = Math.max(1.4, 2.3 * scale);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }

      // Frise chronologique colorée sous la verrière
      const friezeColors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
      for (let i = 0; i < 6; i++) {
        const fy = 40 + i * 5.8;
        drawIsoPoly(
          [
            toIso(0.3, fy, 52),
            toIso(0.3, fy + 5.2, 52),
            toIso(0.3, fy + 5.2, 58.5),
            toIso(0.3, fy, 58.5),
          ],
          friezeColors[i],
          'rgba(30, 41, 59, 0.35)',
          0.65
        );
      }

      // Affiches de conjugaison à gauche de la carte du monde
      drawIsoPoly(
        [toIso(0.3, 24, 28), toIso(0.3, 35, 28), toIso(0.3, 35, 48), toIso(0.3, 24, 48)],
        '#fffbeb',
        '#d97706',
        0.9
      );

      // Fanion bleu Serdaigle
      drawIsoPoly(
        [
          toIso(0.3, 37, 48),
          toIso(0.3, 42, 48),
          toIso(0.3, 42, 33),
          toIso(0.3, 39.5, 29),
          toIso(0.3, 37, 33),
        ],
        '#1e3a8a',
        '#93c5fd',
        0.95
      );

      // Grande Carte du Monde bleue
      drawIsoPoly(
        [toIso(0.3, 44, 26), toIso(0.3, 62, 26), toIso(0.3, 62, 48), toIso(0.3, 44, 48)],
        '#38bdf8',
        '#0369a1',
        1.1
      );
      drawIsoPoly(
        [toIso(0.4, 47, 35), toIso(0.4, 52, 34), toIso(0.4, 51, 43), toIso(0.4, 46, 42)],
        '#4ade80',
        null
      );
      drawIsoPoly(
        [toIso(0.4, 55, 32), toIso(0.4, 60, 33), toIso(0.4, 59, 44), toIso(0.4, 54, 43)],
        '#4ade80',
        null
      );

      // 6 cadres « Proclamations »
      for (let col = 0; col < 2; col++) {
        for (let row = 0; row < 3; row++) {
          const py = 65 + col * 6.2;
          const pz = 22 + row * 9.2;
          drawIsoPoly(
            [
              toIso(0.3, py, pz),
              toIso(0.3, py + 5.0, pz),
              toIso(0.3, py + 5.0, pz + 7.8),
              toIso(0.3, py, pz + 7.8),
            ],
            '#f5ebd6',
            'rgba(120, 53, 15, 0.55)',
            0.75
          );
        }
      }

      // PORTE 1 : Porte principale de la classe près de l'angle avant-gauche (y = 81..94)
      drawIsoPoly(
        [toIso(0.2, 81, 0), toIso(0.2, 94, 0), toIso(0.2, 94, 72), toIso(0.2, 81, 72)],
        '#b45309',
        '#451a03',
        1.5
      );
      drawIsoPoly(
        [toIso(0.35, 82.2, 0), toIso(0.35, 92.8, 0), toIso(0.35, 92.8, 69), toIso(0.35, 82.2, 69)],
        '#d97706',
        '#78350f',
        1.0
      );
      drawIsoPoly(
        [
          toIso(0.35, 82.2, 72),
          toIso(0.35, 92.8, 72),
          toIso(0.35, 92.8, 92),
          toIso(0.35, 82.2, 92),
        ],
        palette.corridorGlass,
        '#eab308',
        1.2
      );
      const handleP = toIso(0.5, 90.8, 33);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(0.8, 1.1 * scale);
      ctx.beginPath();
      ctx.arc(handleP.x, handleP.y, 2.3 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // --- 2. MUR FOND-DROIT (y = 0, x = 0..100) ---
      const w10 = toIso(100, 0, wallH);
      drawIsoPoly([c00, c10, w10, w00], palette.wallBack, palette.wallTrim, 1.5);

      drawIsoPoly(
        [toIso(0, 0.1, 0), toIso(100, 0.1, 0), toIso(100, 0.1, 4), toIso(0, 0.1, 4)],
        '#854d27',
        null
      );

      // Bande murale jaune à gauche du fond
      drawIsoPoly(
        [toIso(1, 0.2, 22), toIso(44, 0.2, 22), toIso(44, 0.2, 36), toIso(1, 0.2, 36)],
        '#facc15',
        null
      );

      // Grand poster nocturne du château de Poudlard
      drawIsoPoly(
        [toIso(34, 0.3, 56), toIso(58, 0.3, 56), toIso(58, 0.3, 85), toIso(34, 0.3, 85)],
        '#1e293b',
        '#475569',
        1.2
      );
      const moonP = toIso(39.0, 0.4, 78);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(moonP.x, moonP.y, 4.4 * scale, 0, Math.PI * 2);
      ctx.fill();
      drawIsoPoly(
        [toIso(43, 0.4, 58), toIso(55, 0.4, 58), toIso(52, 0.4, 77), toIso(46, 0.4, 75)],
        '#f59e0b',
        null
      );

      // Petit fanion Poudlard vert/or à gauche du poster
      drawIsoPoly(
        [
          toIso(28, 0.3, 72),
          toIso(32, 0.3, 72),
          toIso(32, 0.3, 62),
          toIso(30, 0.3, 59),
          toIso(28, 0.3, 62),
        ],
        '#166534',
        '#fde047',
        0.85
      );

      // 4 petits fanions dynamiques aux couleurs des Maisons sur guirlande à gauche de la porte bleue
      const activeHouses = housesRef.current;
      const defaultPennants = ['#d97706', '#0284c7', '#059669', '#e11d48'];
      const gL = toIso(60.5, 0.35, 70);
      const gR = toIso(73.5, 0.35, 70);
      const gM = toIso(67.0, 0.35, 67.5);
      ctx.strokeStyle = 'rgba(92, 56, 30, 0.50)';
      ctx.lineWidth = Math.max(0.6, 0.9 * scale);
      ctx.beginPath();
      ctx.moveTo(gL.x, gL.y);
      ctx.quadraticCurveTo(gM.x, gM.y, gR.x, gR.y);
      ctx.stroke();
      for (let h = 0; h < 4; h++) {
        const px = 61.8 + h * 2.9;
        const drop = h === 1 || h === 2 ? 0.9 : 0.2;
        const color = activeHouses[h]?.colorHex || defaultPennants[h];
        drawIsoPoly(
          [
            toIso(px, 0.35, 69.5 - drop),
            toIso(px + 2.0, 0.35, 69.5 - drop),
            toIso(px + 1.0, 0.35, 63.5 - drop),
          ],
          color,
          'rgba(30, 20, 12, 0.35)',
          0.55
        );
      }

      // PORTE 2 : Porte bleue encadrée de jaune vif au fond à droite + affiche dorée
      drawIsoPoly(
        [toIso(76, 0.2, 0), toIso(89, 0.2, 0), toIso(89, 0.2, 88), toIso(76, 0.2, 88)],
        '#eab308',
        '#a16207',
        1.5
      );
      drawIsoPoly(
        [
          toIso(77.5, 0.3, 0),
          toIso(87.5, 0.3, 0),
          toIso(87.5, 0.3, 67),
          toIso(77.5, 0.3, 67),
        ],
        '#1d4ed8',
        '#1e3a8a',
        1.0
      );
      drawIsoPoly(
        [
          toIso(77.5, 0.3, 69),
          toIso(87.5, 0.3, 69),
          toIso(87.5, 0.3, 86),
          toIso(77.5, 0.3, 86),
        ],
        palette.corridorGlass,
        '#a16207',
        0.9
      );
      drawIsoPoly(
        [
          toIso(79.5, 0.4, 22),
          toIso(85.5, 0.4, 22),
          toIso(85.5, 0.4, 59),
          toIso(79.5, 0.4, 59),
        ],
        '#f5d08a',
        '#78350f',
        0.95
      );

      // --- 3. MUR AVANT-DROIT (x = 100, y = 0..100) : Fenêtres stores beiges + rebord bleu + 2 piliers ---
      const rightWallH = 82;
      const rw10 = toIso(100, 0, rightWallH);
      const rw11 = toIso(100, 100, rightWallH);
      drawIsoPoly([c10, c11, rw11, rw10], palette.wallRight, palette.wallTrim, 1.5);

      // Rebord bleu vif
      drawIsoBox(
        98.2,
        1,
        1.8,
        98,
        22,
        24.5,
        { top: '#2563eb', left: '#1d4ed8', right: '#1e40af' },
        '#1e3a8a',
        false
      );

      // 4 grandes fenêtres à stores beiges
      [6, 26, 54, 76].forEach((wy, idx) => {
        const wWidth = idx < 2 ? 17 : 19;
        drawRightWindowWithBlind(wy, wWidth, 25, 76, palette, activeTheme, time, idx);
      });

      // Deux gros piliers gris
      [23.5, 48.5].forEach((py) => {
        drawIsoBox(
          96.5,
          py,
          3.5,
          3.8,
          0,
          rightWallH,
          { top: '#9ca3af', left: '#6b7280', right: '#4b5563' },
          'rgba(55, 65, 81, 0.55)'
        );
      });

      // Globe terrestre posé sur le rebord bleu côté fenêtres droites
      const winGlobe = toIso(98.8, 66, 27.5);
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = Math.max(0.8, 1.1 * scale);
      ctx.beginPath();
      ctx.arc(winGlobe.x, winGlobe.y, 4.0 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rayons de lumière douce filtrant sous les stores beiges
      const sunPulse = 0.90 + 0.10 * Math.sin(time * 0.45);
      ctx.save();
      ctx.globalAlpha = sunPulse;
      [6, 26, 54, 76].forEach((wy) => {
        const p1 = toIso(99, wy, 25);
        const p2 = toIso(99, wy + 17, 25);
        const f2 = toIso(68, wy + 22, 0.2);
        const f1 = toIso(68, wy + 4, 0.2);
        const rayGrad = ctx.createLinearGradient(p1.x, p1.y, f1.x, f1.y);
        rayGrad.addColorStop(0, palette.sunBeam);
        rayGrad.addColorStop(1, 'rgba(255, 220, 150, 0)');
        drawIsoPoly([p1, p2, f2, f1], rayGrad, null);
      });
      ctx.restore();
    };

    const drawIsoWhiteboardAndChest = () => {
      drawContactShadow(7, 95.5, 16, 4.0, 0.16);
      // Vieux coffre en bois à sangles verticales à gauche
      drawIsoBox(
        7,
        95.5,
        16,
        4.0,
        0,
        12.5,
        { top: '#6b4226', left: '#523019', right: '#3d2210' },
        'rgba(39, 20, 8, 0.65)'
      );
      [10.5, 19.5].forEach((sx) => {
        drawIsoBox(
          sx,
          95.4,
          1.0,
          4.2,
          0,
          12.7,
          { top: '#c29663', left: '#a87946', right: '#8c6239' },
          'rgba(61, 34, 16, 0.55)'
        );
      });

      // Grand tableau blanc de géométrie ("Solides")
      const bBL = toIso(5, 98.0, 15);
      const bBR = toIso(35, 98.0, 15);
      const bTR = toIso(35, 98.0, 44);
      const bTL = toIso(5, 98.0, 44);
      drawIsoPoly([bBL, bBR, bTR, bTL], '#ffffff', '#94a3b8', 1.7);

      // Contenu du tableau blanc en vraie perspective isométrique
      const boardW = 30 * tileW;
      const boardH = 29 * scale;
      const shear = tileH / tileW;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bBL.x, bBL.y);
      ctx.lineTo(bBR.x, bBR.y);
      ctx.lineTo(bTR.x, bTR.y);
      ctx.lineTo(bTL.x, bTL.y);
      ctx.closePath();
      ctx.clip();

      ctx.transform(1, shear, 0, 1, bTL.x, bTL.y);

      const nowDate = new Date();
      const dateStr = nowDate.toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
      const dateLabel = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);

      ctx.fillStyle = '#1e293b';
      ctx.font = `700 ${Math.max(5.5, Math.round(boardH * 0.11))}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(dateLabel, boardW * 0.5, boardH * 0.16, boardW * 0.9);

      // Carte mentale "Solides"
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.55)';
      ctx.lineWidth = Math.max(0.6, boardH * 0.025);
      [
        [0.24, 0.34],
        [0.76, 0.34],
        [0.26, 0.72],
        [0.74, 0.72],
        [0.5, 0.78],
      ].forEach(([tx, ty]) => {
        ctx.beginPath();
        ctx.moveTo(boardW * 0.5, boardH * 0.5);
        ctx.lineTo(boardW * tx, boardH * ty);
        ctx.stroke();
      });

      // Petits solides dessinés au tableau (cube, triangle/pyramide, disque)
      ctx.fillStyle = 'rgba(14, 165, 233, 0.25)';
      ctx.fillRect(boardW * 0.17, boardH * 0.27, boardW * 0.08, boardH * 0.13);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
      ctx.beginPath();
      ctx.arc(boardW * 0.78, boardH * 0.34, boardH * 0.07, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0284c7';
      ctx.font = `700 ${Math.max(6, Math.round(boardH * 0.13))}px system-ui, -apple-system, sans-serif`;
      ctx.fillText('Les Solides', boardW * 0.5, boardH * 0.5, boardW * 0.65);

      ctx.restore();

      // Balai Nimbus posé au-dessus du tableau blanc
      const broomL = toIso(10, 97.8, 45.2);
      const broomR = toIso(31, 97.8, 45.2);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = Math.max(1.4, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(broomL.x, broomL.y);
      ctx.lineTo(broomR.x, broomR.y);
      ctx.stroke();

      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.moveTo(broomR.x - 4 * scale, broomR.y);
      ctx.lineTo(broomR.x + 5 * scale, broomR.y - 3 * scale);
      ctx.lineTo(broomR.x + 5 * scale, broomR.y + 3 * scale);
      ctx.closePath();
      ctx.fill();
    };

    const drawIsoVpi = (time: number) => {
      drawContactShadow(37, 96.5, 29, 3.0, 0.16);
      drawIsoBox(
        37,
        96.5,
        29,
        3.0,
        0,
        12.5,
        { top: '#d4a373', left: '#b07b4b', right: '#8c5d34' },
        'rgba(74, 44, 20, 0.45)'
      );

      // Bande murale bleu cyan au-dessus du VPI
      drawIsoPoly(
        [
          toIso(36, 98.2, 48),
          toIso(67, 98.2, 48),
          toIso(67, 98.2, 52),
          toIso(36, 98.2, 52),
        ],
        '#0284c7',
        null
      );

      // Cadre extérieur blanc/noir du VPI
      const pBL = toIso(38, 98.0, 13);
      const pBR = toIso(65, 98.0, 13);
      const pTR = toIso(65, 98.0, 45);
      const pTL = toIso(38, 98.0, 45);
      drawIsoPoly([pBL, pBR, pTR, pTL], '#f8fafc', '#1e293b', 1.8);

      // Surface active projetée
      const iBL = toIso(39.2, 97.9, 14.8);
      const iBR = toIso(63.8, 97.9, 14.8);
      const iTR = toIso(63.8, 97.9, 43.2);
      const iTL = toIso(39.2, 97.9, 43.2);

      const slideIdx = Math.floor(time / 10) % DEFAULT_VPI_SLIDES.length;
      const fallbackSlide = DEFAULT_VPI_SLIDES[slideIdx];
      const activeTitle = sessionTitleRef.current;

      const grad = ctx.createLinearGradient(iTL.x, iTL.y, iBR.x, iBR.y);
      grad.addColorStop(0, '#f0f9ff');
      grad.addColorStop(1, '#bae6fd');
      drawIsoPoly([iBL, iBR, iTR, iTL], grad, fallbackSlide.accent, 1.2);

      // Contenu VPI en vraie perspective isométrique
      const screenW = (63.8 - 39.2) * tileW;
      const screenH = (43.2 - 14.8) * scale;
      const shear = tileH / tileW;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(iBL.x, iBL.y);
      ctx.lineTo(iBR.x, iBR.y);
      ctx.lineTo(iTR.x, iTR.y);
      ctx.lineTo(iTL.x, iTL.y);
      ctx.closePath();
      ctx.clip();

      ctx.transform(1, shear, 0, 1, iTL.x, iTL.y);

      ctx.fillStyle = fallbackSlide.accent;
      ctx.fillRect(0, 0, screenW, screenH * 0.24);

      const heading = activeTitle ? truncateText(activeTitle, 22) : fallbackSlide.title;
      const subHeading = activeTitle ? 'Classe de CE2' : fallbackSlide.sub;

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(6, Math.round(screenH * 0.12))}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(heading, screenW * 0.5, screenH * 0.12, screenW * 0.92);

      ctx.fillStyle = '#1e3a8a';
      ctx.font = `600 ${Math.max(5.5, Math.round(screenH * 0.10))}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(subHeading, screenW * 0.5, screenH * 0.44, screenW * 0.92);

      ctx.strokeStyle = 'rgba(2, 132, 199, 0.28)';
      ctx.lineWidth = Math.max(0.6, screenH * 0.02);
      ctx.beginPath();
      ctx.moveTo(screenW * 0.18, screenH * 0.63);
      ctx.lineTo(screenW * 0.82, screenH * 0.63);
      ctx.moveTo(screenW * 0.24, screenH * 0.75);
      ctx.lineTo(screenW * 0.76, screenH * 0.75);
      ctx.stroke();

      ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.beginPath();
      ctx.arc(screenW * 0.22, screenH * 0.84, screenH * 0.065, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.75)';
      ctx.fillRect(screenW * 0.73, screenH * 0.78, screenH * 0.11, screenH * 0.11);

      ctx.restore();

      // Barre de son + projecteur Epson blanc + faisceau doux
      drawIsoBox(
        46,
        97.6,
        11,
        0.8,
        45.2,
        46.8,
        { top: '#1e293b', left: '#0f172a', right: '#020617' },
        null,
        false
      );
      const projTip = toIso(51.5, 93.0, 51);
      const projBase = toIso(51.5, 98.0, 48);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(1.5, 2.8 * scale);
      ctx.beginPath();
      ctx.moveTo(projBase.x, projBase.y);
      ctx.lineTo(projTip.x, projTip.y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(0.85, 1.3 * scale);
      drawRoundedRectPath(
        ctx,
        projTip.x - 5.5 * scale,
        projTip.y - 2.8 * scale,
        11 * scale,
        5.6 * scale,
        1.8 * scale
      );
      ctx.fill();
      ctx.stroke();

      drawIsoPoly([projTip, iTL, iTR], 'rgba(186, 230, 253, 0.22)', null);
    };

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let hoveredSeatIndex: number | null = null;
    let dragState: {
      active: boolean;
      fromSeat: number;
      startX: number;
      startY: number;
      curX: number;
      curY: number;
      targetSeat: number | null;
      pointerId: number;
    } | null = null;

    const isStudentDimmed = (live?: VpiClassroomLiveStudent): boolean => {
      if (!live) return false;
      const bFilter = highlightBehaviorFilterRef.current;
      const hFilter = highlightHouseIdRef.current;
      if (hFilter !== 'all' && live.houseId !== hFilter) return true;
      if (bFilter !== 'all') {
        if (bFilter === 'absent') return !live.absent;
        if (bFilter === 'done') return live.workStatus !== 'done';
        if (bFilter === 'help') return live.workStatus !== 'help';
        return live.behavior !== bFilter || Boolean(live.absent);
      }
      return false;
    };

    const drawLiveSeatAura = (
      seatX: number,
      seatY: number,
      live: VpiClassroomLiveStudent,
      mode: ClassroomOverlayMode | 'none',
      isSelected: boolean,
      isHovered: boolean,
      time: number
    ) => {
      const floorCenter = toIso(seatX, seatY + 1.0, 0.2);
      const rx = 14.5 * chibiScale;
      const ry = 7.4 * chibiScale;
      const dimmed = isStudentDimmed(live);
      const hideColors = hideBehaviorColorsRef.current;

      // Signal vs Bruit : aucun gros disque vert fluo sous les élèves calmes !
      // Seuls les rappels (Jaune / Orange / Rouge) reçoivent un halo au sol.
      if (
        !hideColors &&
        !live.absent &&
        live.behavior !== 'green' &&
        (mode === 'behavior' || mode === 'both')
      ) {
        const bCol = BEHAVIOR_HEX[live.behavior];
        const mult = mode === 'both' ? 0.92 : 1.02;
        ctx.save();
        if (dimmed) ctx.globalAlpha = 0.25;
        ctx.fillStyle = `${bCol}55`;
        ctx.strokeStyle = bCol;
        ctx.lineWidth = Math.max(1.6, 2.6 * chibiScale);
        ctx.beginPath();
        ctx.ellipse(floorCenter.x, floorCenter.y, rx * mult, ry * mult, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (isHovered && !isSelected) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.strokeStyle = '#2451B2';
        ctx.lineWidth = Math.max(1.8, 2.6 * chibiScale);
        ctx.beginPath();
        ctx.ellipse(floorCenter.x, floorCenter.y, rx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (isSelected) {
        const pulse = reducedMotion ? 1.24 : 1.22 + Math.sin(time * 4.5) * 0.06;
        ctx.save();
        ctx.strokeStyle = '#2451B2';
        ctx.fillStyle = 'rgba(36, 81, 178, 0.14)';
        ctx.lineWidth = Math.max(2.0, 3.0 * chibiScale);
        ctx.beginPath();
        ctx.ellipse(floorCenter.x, floorCenter.y, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };

    const drawEmptySwapTarget = (
      seatX: number,
      seatY: number,
      time: number,
      isDropTarget = false
    ) => {
      const floorCenter = toIso(seatX, seatY + 1.0, 0.25);
      const pulse = reducedMotion ? 0.9 : 0.72 + 0.28 * Math.sin(time * 4.0);
      ctx.save();
      ctx.strokeStyle = isDropTarget
        ? '#2451B2'
        : `rgba(255, 255, 255, ${pulse.toFixed(2)})`;
      ctx.fillStyle = isDropTarget
        ? 'rgba(36, 81, 178, 0.30)'
        : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = Math.max(1.5, (isDropTarget ? 2.8 : 1.9) * chibiScale);
      if (!isDropTarget) ctx.setLineDash([3.5 * chibiScale, 2.5 * chibiScale]);
      ctx.beginPath();
      ctx.ellipse(
        floorCenter.x,
        floorCenter.y,
        (isDropTarget ? 14 : 12) * chibiScale,
        (isDropTarget ? 7 : 6) * chibiScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawStudentNameTag = (
      x: number,
      y: number,
      live: VpiClassroomLiveStudent,
      mode: ClassroomOverlayMode | 'none',
      isSelected: boolean,
      isHovered: boolean,
      dimmed: boolean
    ) => {
      const hideColors = hideBehaviorColorsRef.current;
      const label = truncateText(live.displayName, 12);
      const fontSize = Math.max(10, Math.round(11.2 * chibiScale));
      const statusGlyph = live.absent
        ? 'Abs.'
        : live.workStatus === 'done'
          ? '✓'
          : live.workStatus === 'help'
            ? '?'
            : '';

      ctx.save();
      if (dimmed && !isSelected && !isHovered) ctx.globalAlpha = 0.26;
      ctx.font = `${isSelected || isHovered ? 700 : 600} ${fontSize}px -apple-system, BlinkMacSystemFont, system-ui, sans-serif`;
      const textW = ctx.measureText(label).width;
      const statusW = statusGlyph ? ctx.measureText(` ${statusGlyph}`).width + 3 * chibiScale : 0;
      const showDot = !hideColors && !live.absent;
      const dotR = showDot ? 3.1 * chibiScale : 0;
      const dotGap = showDot ? dotR * 2 + 4 * chibiScale : 0;
      const padX = 6 * chibiScale;
      const pillW = textW + statusW + dotGap + padX * 2;
      const pillH = fontSize + 6.5 * chibiScale;
      const pillX = x - pillW / 2;
      const pillY = y - pillH;

      const isHouseMode = mode === 'houses' || mode === 'both';
      const showHouseColor = isHouseMode && Boolean(live.houseColorHex);
      const isAlert = !hideColors && !live.absent && live.behavior !== 'green';
      const borderColor = isSelected
        ? '#2451B2'
        : isHovered
          ? '#1D4294'
          : isAlert
            ? BEHAVIOR_HEX[live.behavior]
            : showHouseColor
              ? shadeHex(live.houseColorHex!, -0.15)
              : 'rgba(26, 34, 48, 0.30)';

      ctx.fillStyle = isSelected
        ? '#2451B2'
        : live.absent
          ? 'rgba(83, 94, 112, 0.88)'
          : showHouseColor
            ? shadeHex(live.houseColorHex!, -0.32)
            : isHovered
              ? 'rgba(26, 34, 48, 0.96)'
              : 'rgba(26, 34, 48, 0.86)';
      ctx.strokeStyle = isSelected ? '#ffffff' : borderColor;
      ctx.lineWidth = Math.max(1.1, (isSelected || isHovered || isAlert || showHouseColor ? 2.1 : 1.3) * chibiScale);
      drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fill();
      ctx.stroke();

      if (showDot) {
        ctx.fillStyle = BEHAVIOR_HEX[live.behavior];
        ctx.beginPath();
        ctx.arc(pillX + padX + dotR, pillY + pillH / 2, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const textX = pillX + padX + dotGap;
      ctx.fillText(label, textX, pillY + pillH / 2 + 0.5);

      if (statusGlyph) {
        ctx.fillStyle = live.absent
          ? '#fde68a'
          : live.workStatus === 'done'
            ? '#4ade80'
            : '#93c5fd';
        ctx.fillText(` ${statusGlyph}`, textX + textW, pillY + pillH / 2 + 0.5);
      }

      ctx.restore();
    };

    const drawFloatingBubble = (x: number, y: number, glyph: string) => {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.42)';
      ctx.lineWidth = Math.max(0.8, 1.05 * chibiScale);
      drawRoundedRectPath(
        ctx,
        x - 10.5 * chibiScale,
        y - 8.5 * chibiScale,
        21 * chibiScale,
        14.5 * chibiScale,
        7 * chibiScale
      );
      ctx.fill();
      ctx.stroke();
      ctx.font = `${Math.max(8, Math.round(10 * chibiScale))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#451a03';
      ctx.fillText(glyph, x, y - 1.2 * chibiScale);
      ctx.restore();
    };

    const drawStudentHair = (
      hx: number,
      hy: number,
      hairColor: string,
      styleIdx: number
    ) => {
      const r = 5.9 * chibiScale;
      ctx.fillStyle = hairColor;
      ctx.strokeStyle = 'rgba(58, 37, 24, 0.45)';
      ctx.lineWidth = Math.max(0.65, 0.9 * chibiScale);

      if (styleIdx === 1) {
        ctx.beginPath();
        ctx.arc(hx - 5.5 * chibiScale, hy + 1.0 * chibiScale, 2.7 * chibiScale, 0, Math.PI * 2);
        ctx.arc(hx + 5.5 * chibiScale, hy + 1.0 * chibiScale, 2.7 * chibiScale, 0, Math.PI * 2);
        ctx.fill();
      } else if (styleIdx === 4) {
        ctx.beginPath();
        ctx.arc(hx - 4.1 * chibiScale, hy - 3.5 * chibiScale, 2.9 * chibiScale, 0, Math.PI * 2);
        ctx.arc(hx + 4.1 * chibiScale, hy - 3.5 * chibiScale, 2.9 * chibiScale, 0, Math.PI * 2);
        ctx.arc(hx, hy - 5.1 * chibiScale, 3.2 * chibiScale, 0, Math.PI * 2);
        ctx.fill();
      } else if (styleIdx === 5) {
        ctx.beginPath();
        ctx.arc(hx, hy - 6.5 * chibiScale, 3.0 * chibiScale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(hx, hy - 1.4 * chibiScale, r, Math.PI * 0.88, Math.PI * 2.12);
      if (styleIdx === 0 || styleIdx === 1) {
        ctx.lineTo(hx + r, hy + 2.5 * chibiScale);
        ctx.lineTo(hx + 3.3 * chibiScale, hy - 0.5 * chibiScale);
        ctx.lineTo(hx - 3.3 * chibiScale, hy - 0.5 * chibiScale);
        ctx.lineTo(hx - r, hy + 2.5 * chibiScale);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = Math.max(0.7, 1.0 * chibiScale);
      ctx.beginPath();
      ctx.arc(hx, hy - 2.0 * chibiScale, r * 0.65, Math.PI * 1.18, Math.PI * 1.55);
      ctx.stroke();
    };

    const drawIsoStudent = (
      s: StudentEntity,
      time: number,
      liveOverlay?: {
        live: VpiClassroomLiveStudent;
        mode: ClassroomOverlayMode | 'none';
        showNames: boolean;
        isSelected: boolean;
      }
    ) => {
      const isSeated =
        s.state === 'writing' || s.state === 'raising' || s.state === 'whispering';
      const bob = reducedMotion
        ? 0
        : isSeated
          ? Math.sin(time * 2.0 + s.animPhase) * 0.42 * chibiScale
          : Math.abs(Math.sin(time * 8.0 + s.animPhase)) * 1.9 * chibiScale;

      const base = toIso(s.x, s.y, isSeated ? 5 : 0);
      const inkCol = 'rgba(58, 37, 24, 0.58)';
      const isAbsent = Boolean(liveOverlay?.live.absent);
      const isDimmed = isStudentDimmed(liveOverlay?.live);

      ctx.save();
      if (isAbsent) {
        ctx.globalAlpha = 0.34;
      } else if (isDimmed && !liveOverlay?.isSelected) {
        ctx.globalAlpha = 0.24;
      }

      ctx.fillStyle = 'rgba(32, 18, 10, 0.18)';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + 2 * chibiScale, 6.9 * chibiScale, 3.5 * chibiScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (!isSeated) {
        const legSwing = Math.sin(time * 8.0 + s.animPhase) * 2.1 * chibiScale;
        ctx.strokeStyle = '#3d4f63';
        ctx.lineWidth = Math.max(1.5, 2.2 * chibiScale);
        ctx.beginPath();
        ctx.moveTo(base.x - 2.0 * chibiScale, base.y - 4.8 * chibiScale);
        ctx.lineTo(base.x - 2.0 * chibiScale, base.y + 1.0 * chibiScale + legSwing);
        ctx.moveTo(base.x + 2.0 * chibiScale, base.y - 4.8 * chibiScale);
        ctx.lineTo(base.x + 2.0 * chibiScale, base.y + 1.0 * chibiScale - legSwing);
        ctx.stroke();
      }

      const bodyY = base.y - 9.6 * chibiScale - bob;
      const showHouseColors =
        Boolean(liveOverlay?.live.houseColorHex) &&
        (liveOverlay?.mode === 'houses' || liveOverlay?.mode === 'both');
      const houseHex = showHouseColors ? liveOverlay!.live.houseColorHex! : null;
      ctx.fillStyle = houseHex ?? s.shirt;
      ctx.strokeStyle = houseHex ? shadeHex(houseHex, -0.35) : inkCol;
      ctx.lineWidth = Math.max(0.85, (houseHex ? 1.45 : 1.15) * chibiScale);
      drawRoundedRectPath(
        ctx,
        base.x - 6.1 * chibiScale,
        bodyY - 4.7 * chibiScale,
        12.2 * chibiScale,
        10.4 * chibiScale,
        4.5 * chibiScale
      );
      ctx.fill();
      ctx.stroke();

      if (!houseHex) {
        if (s.outfitKind === 'stripe') {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.fillRect(
            base.x - 5.2 * chibiScale,
            bodyY - 0.5 * chibiScale,
            10.4 * chibiScale,
            1.9 * chibiScale
          );
        } else if (s.outfitKind === 'overall') {
          ctx.fillStyle = '#475569';
          ctx.fillRect(
            base.x - 4.0 * chibiScale,
            bodyY - 1.2 * chibiScale,
            8.0 * chibiScale,
            6.2 * chibiScale
          );
        }
      }

      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.ellipse(base.x, bodyY - 4.3 * chibiScale, 2.8 * chibiScale, 1.25 * chibiScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (s.state === 'raising') {
        ctx.strokeStyle = s.skin;
        ctx.lineWidth = Math.max(1.5, 2.4 * chibiScale);
        ctx.beginPath();
        ctx.moveTo(base.x + 4.7 * chibiScale, bodyY - 2.0 * chibiScale);
        ctx.lineTo(base.x + 7.4 * chibiScale, bodyY - 12.8 * chibiScale);
        ctx.stroke();
      } else if (isSeated) {
        const writeWiggle = Math.sin(time * 3.4 + s.animPhase) * 1.1 * chibiScale;
        ctx.strokeStyle = s.skin;
        ctx.lineWidth = Math.max(1.2, 2.0 * chibiScale);
        ctx.beginPath();
        ctx.moveTo(base.x + 4.4 * chibiScale, bodyY - 0.5 * chibiScale);
        ctx.lineTo(base.x + 2.5 * chibiScale + writeWiggle, bodyY + 4.2 * chibiScale);
        ctx.stroke();
      }

      const headY = bodyY - 9.4 * chibiScale;
      ctx.fillStyle = s.skin;
      ctx.strokeStyle = inkCol;
      ctx.lineWidth = Math.max(0.8, 1.15 * chibiScale);
      ctx.beginPath();
      ctx.arc(base.x - 5.8 * chibiScale, headY + 0.5 * chibiScale, 1.4 * chibiScale, 0, Math.PI * 2);
      ctx.arc(base.x + 5.8 * chibiScale, headY + 0.5 * chibiScale, 1.4 * chibiScale, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(base.x, headY, 5.9 * chibiScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (s.facing === 'down' || s.facing === 'left' || s.facing === 'right') {
        ctx.fillStyle = 'rgba(244, 114, 132, 0.36)';
        ctx.beginPath();
        ctx.ellipse(base.x - 3.2 * chibiScale, headY + 2.0 * chibiScale, 1.45 * chibiScale, 0.88 * chibiScale, 0, 0, Math.PI * 2);
        ctx.ellipse(base.x + 3.2 * chibiScale, headY + 2.0 * chibiScale, 1.45 * chibiScale, 0.88 * chibiScale, 0, 0, Math.PI * 2);
        ctx.fill();

        const blinkCycle = (time + s.blinkOffset) % 5.4;
        const isBlinking = blinkCycle > 5.24;
        ctx.fillStyle = '#291a12';
        ctx.strokeStyle = '#291a12';
        if (isBlinking) {
          ctx.lineWidth = Math.max(0.7, 0.95 * chibiScale);
          ctx.beginPath();
          ctx.moveTo(base.x - 2.7 * chibiScale, headY + 1.0 * chibiScale);
          ctx.lineTo(base.x - 1.1 * chibiScale, headY + 1.0 * chibiScale);
          ctx.moveTo(base.x + 1.1 * chibiScale, headY + 1.0 * chibiScale);
          ctx.lineTo(base.x + 2.7 * chibiScale, headY + 1.0 * chibiScale);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(base.x - 1.9 * chibiScale, headY + 1.0 * chibiScale, 1.05 * chibiScale, 0, Math.PI * 2);
          ctx.arc(base.x + 1.9 * chibiScale, headY + 1.0 * chibiScale, 1.05 * chibiScale, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(base.x - 2.2 * chibiScale, headY + 0.65 * chibiScale, 0.36 * chibiScale, 0, Math.PI * 2);
          ctx.arc(base.x + 1.6 * chibiScale, headY + 0.65 * chibiScale, 0.36 * chibiScale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawStudentHair(base.x, headY, s.hair, s.hairStyle);
      ctx.restore();

      if (!liveOverlay && s.bubble) {
        drawFloatingBubble(base.x, headY - 14.5 * chibiScale, s.bubble);
      }
    };

    const drawIsoTeacher = (time: number) => {
      const isSeated = teacher.state === 'seated_desk';
      const bob = isSeated
        ? Math.sin(time * 2.0) * 0.45 * chibiScale
        : Math.abs(Math.sin(time * 5.0)) * 1.4 * chibiScale;
      const base = toIso(teacher.x, teacher.y, isSeated ? 3 : 0);

      if (isSeated) {
        drawIsoBox(
          teacher.x - 2.2,
          teacher.y - 2.0,
          4.4,
          4.0,
          0,
          8,
          { top: '#0284c7', left: '#0369a1', right: '#075985' },
          'rgba(12, 74, 110, 0.6)'
        );
      }

      ctx.fillStyle = 'rgba(32, 18, 10, 0.22)';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + 2 * chibiScale, 8.6 * chibiScale, 4.4 * chibiScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Robe noire à motifs floraux
      const bodyY = base.y - 15.5 * chibiScale - bob;
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = Math.max(0.9, 1.3 * chibiScale);
      drawRoundedRectPath(
        ctx,
        base.x - 7.1 * chibiScale,
        bodyY - 5.6 * chibiScale,
        14.2 * chibiScale,
        16.2 * chibiScale,
        4.6 * chibiScale
      );
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f472b6';
      ctx.fillRect(base.x - 2.8 * chibiScale, bodyY - 1 * chibiScale, 1.9 * chibiScale, 1.9 * chibiScale);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(base.x + 1.9 * chibiScale, bodyY + 2.8 * chibiScale, 1.9 * chibiScale, 1.9 * chibiScale);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(base.x - 0.9 * chibiScale, bodyY + 5.6 * chibiScale, 1.9 * chibiScale, 1.9 * chibiScale);

      // Cheveux longs bruns bouclés
      const headY = bodyY - 11.4 * chibiScale;
      ctx.fillStyle = '#291711';
      drawRoundedRectPath(
        ctx,
        base.x - 8.1 * chibiScale,
        headY - 4.8 * chibiScale,
        16.2 * chibiScale,
        15.2 * chibiScale,
        6.8 * chibiScale
      );
      ctx.fill();

      ctx.fillStyle = '#f7d3ba';
      ctx.strokeStyle = 'rgba(58, 37, 24, 0.58)';
      ctx.lineWidth = Math.max(0.85, 1.15 * chibiScale);
      ctx.beginPath();
      ctx.arc(base.x, headY, 6.5 * chibiScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(244, 114, 132, 0.30)';
      ctx.beginPath();
      ctx.ellipse(base.x - 3.4 * chibiScale, headY + 2.1 * chibiScale, 1.5 * chibiScale, 0.9 * chibiScale, 0, 0, Math.PI * 2);
      ctx.ellipse(base.x + 3.4 * chibiScale, headY + 2.1 * chibiScale, 1.5 * chibiScale, 0.9 * chibiScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const tBlink = (time + 1.8) % 5.8;
      if (tBlink <= 5.65) {
        ctx.fillStyle = '#291a12';
        ctx.beginPath();
        ctx.arc(base.x - 2.0 * chibiScale, headY + 0.9 * chibiScale, 1.0 * chibiScale, 0, Math.PI * 2);
        ctx.arc(base.x + 2.0 * chibiScale, headY + 0.9 * chibiScale, 1.0 * chibiScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(base.x - 2.25 * chibiScale, headY + 0.55 * chibiScale, 0.34 * chibiScale, 0, Math.PI * 2);
        ctx.arc(base.x + 1.75 * chibiScale, headY + 0.55 * chibiScale, 0.34 * chibiScale, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#291711';
      ctx.beginPath();
      ctx.arc(base.x, headY - 1.9 * chibiScale, 6.7 * chibiScale, Math.PI * 0.94, Math.PI * 2.06);
      ctx.fill();
    };

    const buildRenderables = (time: number) => {
      const list: { depth: number; draw: () => void }[] = [];

      const woodDesk = { top: '#edd4ad', left: '#d4b483', right: '#bc9967' };
      const woodCabinet = { top: '#cfa876', left: '#b58d5b', right: '#997344' };
      const yellowSteel = '#eab308';

      // 1. Fond-gauche : Armoire haute + cartons, Coin PC + casiers bleus, Panneau liège UK, Table ronde
      list.push({
        depth: 10,
        draw: () => {
          drawContactShadow(2.5, 1.5, 9.5, 6.0, 0.14);
          drawIsoBox(2.5, 1.5, 9.5, 6.0, 0, 56, woodCabinet, 'rgba(92, 60, 30, 0.45)');
          drawIsoBox(
            3.5,
            2.0,
            7.5,
            4.5,
            56,
            65,
            { top: '#d6b88d', left: '#b89668', right: '#9c7b50' },
            'rgba(92, 60, 30, 0.45)'
          );
        },
      });

      list.push({
        depth: 27,
        draw: () => {
          drawContactShadow(13, 1.5, 22, 7.0, 0.13);
          drawIsoBox(13, 1.5, 22, 7.0, 0, 16, woodDesk);
          [16, 24].forEach((px, idx) => {
            const glow = 0.88 + 0.12 * Math.sin(time * 1.4 + idx);
            drawIsoBox(
              px,
              3,
              4.8,
              1.2,
              16,
              22,
              { top: '#1e293b', left: `rgba(56, 189, 248, ${glow})`, right: '#0f172a' },
              '#090d16',
              false
            );
          });
          drawIsoBox(
            30,
            2.2,
            4.5,
            5.2,
            16,
            28,
            { top: '#93c5fd', left: '#60a5fa', right: '#3b82f6' },
            'rgba(29, 78, 216, 0.55)'
          );
        },
      });

      // Panneau d'affichage en liège sur cadre tubulaire jaune + 2 Union Jack
      list.push({
        depth: 24,
        draw: () => {
          drawContactShadow(3.5, 14.5, 11.5, 1.2, 0.10);
          drawIsoBox(
            3.5,
            14.5,
            11.5,
            1.2,
            4,
            41,
            { top: '#eab308', left: '#c9975b', right: '#a87943' },
            'rgba(202, 138, 4, 0.6)'
          );
          const lBot = toIso(3.5, 15.1, 0);
          const lTop = toIso(3.5, 15.1, 44);
          const rBot = toIso(15.0, 15.1, 0);
          const rTop = toIso(15.0, 15.1, 44);
          ctx.strokeStyle = yellowSteel;
          ctx.lineWidth = Math.max(1.4, 2.3 * scale);
          ctx.beginPath();
          ctx.moveTo(lBot.x, lBot.y);
          ctx.lineTo(lTop.x, lTop.y);
          ctx.lineTo(rTop.x, rTop.y);
          ctx.lineTo(rBot.x, rBot.y);
          ctx.stroke();

          [4.6, 13.8].forEach((fx) => {
            const fp = toIso(fx, 15.8, 29);
            const fw = 5.6 * scale;
            const fh = 7.4 * scale;
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(fp.x - fw / 2, fp.y, fw, fh);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(0.75, 1.2 * scale);
            ctx.beginPath();
            ctx.moveTo(fp.x - fw / 2, fp.y);
            ctx.lineTo(fp.x + fw / 2, fp.y + fh);
            ctx.moveTo(fp.x + fw / 2, fp.y);
            ctx.lineTo(fp.x - fw / 2, fp.y + fh);
            ctx.stroke();
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = Math.max(0.7, 1.0 * scale);
            ctx.beginPath();
            ctx.moveTo(fp.x, fp.y);
            ctx.lineTo(fp.x, fp.y + fh);
            ctx.moveTo(fp.x - fw / 2, fp.y + fh / 2);
            ctx.lineTo(fp.x + fw / 2, fp.y + fh / 2);
            ctx.stroke();
          });
        },
      });

      // Table ronde d'atelier + 4 tabourets gris + livre ouvert
      list.push({
        depth: 48,
        draw: () => {
          [
            [21, 18],
            [33, 18],
            [22, 24],
            [32, 24],
          ].forEach(([tx, ty]) => {
            drawIsoBox(
              tx - 1.4,
              ty - 1.4,
              2.8,
              2.8,
              0,
              9.5,
              { top: '#cbd5e1', left: '#94a3b8', right: '#64748b' },
              'rgba(51, 65, 85, 0.45)'
            );
          });
          drawIsoBox(
            26,
            20,
            2.4,
            2.4,
            0,
            14.5,
            { top: '#64748b', left: '#475569', right: '#334155' },
            'rgba(30, 41, 59, 0.5)'
          );
          const tc = toIso(27.2, 21.2, 15);
          ctx.save();
          ctx.translate(tc.x, tc.y);
          ctx.scale(1, 0.5);
          ctx.beginPath();
          ctx.arc(0, 0, 38 * scale, 0, Math.PI * 2);
          ctx.fillStyle = '#edd4ad';
          ctx.fill();
          ctx.lineWidth = Math.max(1.2, 2.2 * scale);
          ctx.strokeStyle = '#8c6239';
          ctx.stroke();
          ctx.restore();

          // Livre illustré ouvert sur la table ronde
          drawIsoBox(
            25.4,
            19.8,
            3.6,
            2.6,
            15.2,
            15.8,
            { top: '#fffbeb', left: '#e2e8f0', right: '#cbd5e1' },
            'rgba(71, 85, 105, 0.45)',
            false
          );
        },
      });

      // 2. Grande bibliothèque centrale séparatrice + photocopieur noir + colonne de jeux + fauteuil violet au plaid lunaire
      list.push({
        depth: 68,
        draw: () => {
          drawContactShadow(46, 2, 8.0, 23.0, 0.16);
          drawIsoBox(46, 2, 8.0, 16.0, 0, 25, woodCabinet, 'rgba(92, 60, 30, 0.45)');

          // Photocopieur noir posé sur le meuble bas
          drawIsoBox(
            46.8,
            10.5,
            6.4,
            6.2,
            25,
            34.5,
            { top: '#334155', left: '#1e293b', right: '#0f172a' },
            'rgba(0, 0, 0, 0.55)',
            false
          );

          // Colonne d'étagères + piles de boîtes de jeux de société colorées
          drawIsoBox(46, 18, 8.0, 7.0, 0, 38, woodCabinet, 'rgba(92, 60, 30, 0.45)');
          const gameColors = ['#ef4444', '#22c55e', '#eab308', '#3b82f6', '#f97316', '#a855f7'];
          for (let i = 0; i < 6; i++) {
            const z0 = 23 + i * 3.1;
            drawIsoBox(
              46.3,
              18.4,
              7.4,
              6.2,
              z0,
              z0 + 2.7,
              {
                top: gameColors[i],
                left: gameColors[(i + 1) % 6],
                right: gameColors[(i + 2) % 6],
              },
              'rgba(30, 41, 59, 0.45)',
              false
            );
          }

          // Fauteuil club violet recouvert du plaid bleu nuit lunaire
          drawContactShadow(45.5, 25.0, 9.0, 8.5, 0.15);
          drawIsoBox(
            45.5,
            25.0,
            9.0,
            8.5,
            0,
            10.5,
            { top: '#6b5b7b', left: '#524461', right: '#3e334a' },
            'rgba(39, 31, 48, 0.55)'
          );
          drawIsoBox(
            45.5,
            25.0,
            9.0,
            2.4,
            10.5,
            20.5,
            { top: '#6b5b7b', left: '#524461', right: '#3e334a' },
            'rgba(39, 31, 48, 0.55)'
          );
          drawIsoBox(
            45.5,
            25.0,
            2.0,
            8.5,
            10.5,
            16,
            { top: '#6b5b7b', left: '#524461', right: '#3e334a' },
            'rgba(39, 31, 48, 0.55)'
          );
          drawIsoBox(
            52.5,
            25.0,
            2.0,
            8.5,
            10.5,
            16,
            { top: '#6b5b7b', left: '#524461', right: '#3e334a' },
            'rgba(39, 31, 48, 0.55)'
          );

          // Plaid bleu nuit à lune/étoiles
          drawIsoBox(
            47.2,
            24.8,
            5.6,
            3.2,
            13,
            21.2,
            { top: '#1e3a8a', left: '#172554', right: '#1e40af' },
            'rgba(15, 23, 42, 0.6)',
            false
          );
          const moonPlaid = toIso(50.0, 28.1, 17);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(moonPlaid.x, moonPlaid.y, 2.0 * scale, 0, Math.PI * 2);
          ctx.fill();
        },
      });

      // 3. Zone fond-droite : Fauteuil vert, Présentoir noir, Armoire métallique grise
      list.push({
        depth: 75,
        draw: () => {
          drawContactShadow(57.5, 5.5, 8.5, 8.0, 0.14);
          drawIsoBox(
            57.5,
            5.5,
            8.5,
            8.0,
            0,
            10,
            { top: '#16a34a', left: '#15803d', right: '#166534' },
            'rgba(5, 46, 22, 0.5)'
          );
          drawIsoBox(
            57.5,
            5.5,
            8.5,
            2.4,
            10,
            20,
            { top: '#22c55e', left: '#15803d', right: '#166534' },
            'rgba(5, 46, 22, 0.5)'
          );

          drawContactShadow(68.5, 6.0, 5.0, 7.5, 0.14);
          drawIsoBox(
            68.5,
            6.0,
            5.0,
            7.5,
            0,
            32,
            { top: '#1f2937', left: '#111827', right: '#030712' },
            'rgba(0, 0, 0, 0.6)',
            false
          );

          drawContactShadow(89.5, 2.0, 7.5, 8.5, 0.14);
          drawIsoBox(
            89.5,
            2.0,
            7.5,
            8.5,
            0,
            44,
            { top: '#d1d5db', left: '#9ca3af', right: '#6b7280' },
            'rgba(55, 65, 81, 0.55)'
          );
        },
      });

      // 4. Tables scolaires doubles à pieds jaunes (exactement selon le plan)
      SCHOOL_DESKS.forEach((dk) => {
        list.push({
          depth: dk.x + dk.w / 2 + dk.y + dk.d / 2,
          draw: () => {
            drawContactShadow(dk.x, dk.y, dk.w, dk.d, 0.12);
            drawIsoBox(
              dk.x + 0.9,
              dk.y + 0.7,
              1.0,
              1.0,
              0,
              13.5,
              { top: yellowSteel, left: '#ca8a04', right: '#a16207' },
              'rgba(113, 63, 18, 0.45)',
              false
            );
            drawIsoBox(
              dk.x + dk.w - 1.9,
              dk.y + dk.d - 1.7,
              1.0,
              1.0,
              0,
              13.5,
              { top: yellowSteel, left: '#ca8a04', right: '#a16207' },
              'rgba(113, 63, 18, 0.45)',
              false
            );
            drawIsoBox(
              dk.x + 1.4,
              dk.y + 0.5,
              dk.w - 2.8,
              dk.d - 1.0,
              10.5,
              13.5,
              { top: '#d4b483', left: '#b89668', right: '#9c7b50' },
              'rgba(120, 53, 15, 0.35)',
              false
            );
            drawIsoBox(dk.x, dk.y, dk.w, dk.d, 13.5, 15.3, woodDesk, 'rgba(107, 76, 46, 0.45)');
          },
        });
      });

      // 5. Chaises, cartables, cahiers, trousses, gourdes, trieurs STRICTEMENT FIXÉS à s.homeX / s.homeY / s.deskY
      const liveList = liveStudentsRef.current;
      const liveBySeat = new Map<number, VpiClassroomLiveStudent>();
      if (liveList) {
        liveList.forEach((ls) => liveBySeat.set(ls.seatIndex, ls));
      }
      const activeOverlayMode = overlayModeRef.current;
      const activeShowNames = showNamesRef.current;
      const activeSelectedId = selectedStudentIdRef.current;
      const activeSwapMode = swapModeRef.current;

      students.forEach((s) => {
        const liveStudent = liveList ? liveBySeat.get(s.id) : undefined;
        const isOccupied = !liveList || Boolean(liveStudent);

        if (liveStudent && (activeOverlayMode !== 'none' || liveStudent.studentId === activeSelectedId || hoveredSeatIndex === s.id)) {
          list.push({
            depth: s.homeX + s.homeY - 1.2,
            draw: () =>
              drawLiveSeatAura(
                s.homeX,
                s.homeY,
                liveStudent,
                activeOverlayMode,
                liveStudent.studentId === activeSelectedId,
                hoveredSeatIndex === s.id,
                time
              ),
          });
        } else if (liveList && !liveStudent && (activeSwapMode || dragState?.active)) {
          list.push({
            depth: s.homeX + s.homeY - 1.2,
            draw: () =>
              drawEmptySwapTarget(
                s.homeX,
                s.homeY,
                time,
                dragState?.active && dragState.targetSeat === s.id
              ),
          });
        }

        const showHouseColorsForSeat =
          Boolean(liveStudent?.houseColorHex) &&
          (activeOverlayMode === 'houses' || activeOverlayMode === 'both');
        const seatHouseHex = showHouseColorsForSeat ? liveStudent!.houseColorHex! : null;
        const seatDimmed = Boolean(liveStudent && isStudentDimmed(liveStudent) && liveStudent.studentId !== activeSelectedId);

        list.push({
          depth: s.homeX + s.homeY - 0.5,
          draw: () => {
            ctx.save();
            if (seatDimmed) ctx.globalAlpha = 0.28;
            drawIsoBox(
              s.homeX - 1.5,
              s.homeY - 1.3,
              3.0,
              2.6,
              7.5,
              9.2,
              seatHouseHex
                ? {
                    top: shadeHex(seatHouseHex, 0.16),
                    left: shadeHex(seatHouseHex, -0.1),
                    right: shadeHex(seatHouseHex, -0.28),
                  }
                : { top: '#d4a373', left: yellowSteel, right: '#ca8a04' },
              seatHouseHex ? shadeHex(seatHouseHex, -0.45) : 'rgba(113, 63, 18, 0.45)'
            );
            drawIsoBox(
              s.homeX - 1.5,
              s.homeY - 1.7,
              3.0,
              0.7,
              9.2,
              16.5,
              seatHouseHex
                ? {
                    top: shadeHex(seatHouseHex, 0.25),
                    left: seatHouseHex,
                    right: shadeHex(seatHouseHex, -0.25),
                  }
                : { top: '#d4a373', left: '#b58352', right: '#996b3d' },
              seatHouseHex ? shadeHex(seatHouseHex, -0.45) : 'rgba(92, 60, 30, 0.45)'
            );
            if (isOccupied) {
              drawIsoBox(
                s.homeX - 1.1,
                s.homeY - 2.3,
                2.2,
                0.8,
                9.5,
                14.5,
                seatHouseHex
                  ? {
                      top: shadeHex(seatHouseHex, 0.35),
                      left: seatHouseHex,
                      right: shadeHex(seatHouseHex, -0.3),
                    }
                  : { top: s.bagColor, left: '#1e293b', right: '#0f172a' },
                seatHouseHex ? shadeHex(seatHouseHex, -0.45) : null,
                false
              );
            }
            ctx.restore();
          },
        });

        // Plateau de table individuel coloré aux couleurs de la Maison de l'élève
        if (seatHouseHex) {
          list.push({
            depth: s.homeX + s.deskY + 1.0,
            draw: () => {
              ctx.save();
              if (seatDimmed) ctx.globalAlpha = 0.28;
              drawIsoBox(
                s.homeX - 3.3,
                s.deskY - 1.5,
                6.6,
                4.8,
                13.5,
                15.45,
                {
                  top: shadeHex(seatHouseHex, 0.28),
                  left: seatHouseHex,
                  right: shadeHex(seatHouseHex, -0.25),
                },
                shadeHex(seatHouseHex, -0.42)
              );
              ctx.restore();
            },
          });
        }

        list.push({
          depth: s.homeX + s.deskY + 1.5,
          draw: () => {
            if (!isOccupied) return;
            drawIsoBox(
              s.homeX - 1.3,
              s.deskY - 0.6,
              2.6,
              1.9,
              15.3,
              15.8,
              { top: '#ffffff', left: '#e2e8f0', right: '#cbd5e1' },
              'rgba(100, 116, 139, 0.45)',
              false
            );
            drawIsoBox(
              s.homeX + 1.5,
              s.deskY,
              1.2,
              0.6,
              15.3,
              16.1,
              { top: s.pouchColor, left: '#1e293b', right: '#0f172a' },
              null,
              false
            );
            if (s.hasBottle) {
              drawIsoBox(
                s.homeX - 2.2,
                s.deskY + 0.6,
                0.7,
                0.7,
                15.3,
                17.8,
                { top: '#38bdf8', left: '#0284c7', right: '#0369a1' },
                null,
                false
              );
            }
            if (s.hasSorter) {
              drawIsoBox(
                s.homeX - 2.9,
                s.deskY - 0.7,
                1.2,
                2.1,
                15.3,
                19.6,
                { top: '#334155', left: '#1e293b', right: '#090d16' },
                'rgba(0, 0, 0, 0.5)',
                false
              );
            }
          },
        });

        if (isOccupied) {
          list.push({
            depth: s.x + s.y + 0.2,
            draw: () =>
              drawIsoStudent(
                s,
                time,
                liveStudent
                  ? {
                      live: liveStudent,
                      mode: activeOverlayMode,
                      showNames: activeShowNames,
                      isSelected: liveStudent.studentId === activeSelectedId,
                    }
                  : undefined
              ),
          });
        }
      });

      // 6. Maîtresse
      list.push({
        depth: teacher.x + teacher.y + 0.3,
        draw: () => drawIsoTeacher(time),
      });

      // 7. Mur avant : Tableau des Solides + Coffre, VPI, et Bureau en L à droite
      list.push({
        depth: 118.5,
        draw: () => drawIsoWhiteboardAndChest(),
      });

      list.push({
        depth: 150.5,
        draw: () => drawIsoVpi(time),
      });

      list.push({
        depth: 172,
        draw: () => {
          drawContactShadow(76, 84.0, 19.5, 5.2, 0.15);
          drawContactShadow(70, 84.0, 6.5, 12.5, 0.15);

          // Branche principale devant la maîtresse
          drawIsoBox(76, 84.0, 19.5, 5.2, 0, 16.5, woodDesk, 'rgba(92, 60, 30, 0.45)');
          // Retour du L avec caisson blanc à tiroirs côté allée centrale
          drawIsoBox(
            70,
            84.0,
            6.5,
            12.5,
            0,
            16.5,
            { top: '#f8fafc', left: '#e2e8f0', right: '#cbd5e1' },
            'rgba(71, 85, 105, 0.45)'
          );

          // Support surélevé avec PC portable + cafetière côté VPI
          drawIsoBox(
            70.5,
            91.0,
            5.0,
            3.8,
            16.5,
            22.5,
            { top: '#cbd5e1', left: '#94a3b8', right: '#64748b' },
            'rgba(51, 65, 85, 0.5)'
          );
          drawIsoBox(
            71.2,
            91.6,
            3.4,
            0.6,
            22.5,
            26.8,
            { top: '#38bdf8', left: '#0284c7', right: '#1e293b' },
            '#0f172a',
            false
          );
          drawIsoBox(
            70.8,
            93.2,
            1.6,
            1.4,
            16.5,
            20.5,
            { top: '#1e293b', left: '#0f172a', right: '#334155' },
            '#000000',
            false
          );

          // Vapeur douce au-dessus de la cafetière
          for (let v = 0; v < 2; v++) {
            const prog = (time * 0.45 + v * 0.5) % 1;
            const steamPt = toIso(71.6 + Math.sin(prog * 5 + v) * 0.4, 93.9, 21.0 + prog * 6.5);
            const alpha = Math.sin(prog * Math.PI) * 0.42;
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(steamPt.x, steamPt.y, (1.3 + prog * 1.1) * scale, 0, Math.PI * 2);
            ctx.fill();
          }

          // Cahiers jaunes, pot à crayons rouge & globe terrestre sur le bureau en L
          drawIsoBox(
            88,
            85.5,
            3.4,
            2.4,
            16.5,
            17.2,
            { top: '#facc15', left: '#eab308', right: '#ca8a04' },
            'rgba(133, 77, 14, 0.5)',
            false
          );
          drawIsoBox(
            83,
            85.8,
            1.5,
            1.5,
            16.5,
            18.8,
            { top: '#ef4444', left: '#dc2626', right: '#b91c1c' },
            'rgba(127, 29, 29, 0.5)',
            false
          );
          const deskGlobe = toIso(78.5, 86.5, 19.5);
          ctx.fillStyle = '#0ea5e9';
          ctx.strokeStyle = '#0369a1';
          ctx.lineWidth = Math.max(0.8, 1.1 * scale);
          ctx.beginPath();
          ctx.arc(deskGlobe.x, deskGlobe.y, 3.8 * scale, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        },
      });

      list.sort((a, b) => a.depth - b.depth);
      return list;
    };

    const getHitTarget = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const wPt = screenToWorld(clientX - rect.left, clientY - rect.top);
      const sx = wPt.x;
      const sy = wPt.y;
      const liveList = liveStudentsRef.current;

      if (liveList) {
        const liveBySeat = new Map<number, VpiClassroomLiveStudent>();
        liveList.forEach((ls) => liveBySeat.set(ls.seatIndex, ls));

        if (swapModeRef.current && onClickSeatRef.current) {
          for (let i = SEAT_LAYOUT.length - 1; i >= 0; i--) {
            const seat = SEAT_LAYOUT[i];
            const p = toIso(seat.x, seat.y, 8);
            if (Math.hypot(sx - p.x, sy - p.y) < 19 * chibiScale) {
              return { type: 'seat' as const, seatIndex: i };
            }
          }
          return null;
        }

        if (onSelectStudentRef.current || onClickSeatRef.current) {
          for (let i = SEAT_LAYOUT.length - 1; i >= 0; i--) {
            const live = liveBySeat.get(i);
            if (!live) continue;
            const seat = SEAT_LAYOUT[i];
            const p = toIso(seat.x, seat.y, 12);
            if (Math.hypot(sx - p.x, sy - p.y) < 19 * chibiScale) {
              return { type: 'live_student' as const, studentId: live.studentId, seatIndex: i };
            }
          }
          return null;
        }
      }

      for (let i = students.length - 1; i >= 0; i--) {
        const s = students[i];
        const p = toIso(s.x, s.y, 10);
        if (Math.hypot(sx - p.x, sy - p.y) < 17 * chibiScale) {
          return { type: 'student' as const, student: s };
        }
      }

      const g = fromIso(sx, sy);
      if (g.x >= 44 && g.x <= 56 && g.y >= 2 && g.y <= 25)
        return { type: 'zone' as const, key: 'central_library' as DestKey };
      if (g.x >= 44 && g.x <= 56 && g.y >= 25 && g.y <= 36)
        return { type: 'zone' as const, key: 'reading_sofa' as DestKey };
      if (g.x >= 12 && g.x <= 34 && g.y >= 2 && g.y <= 11)
        return { type: 'zone' as const, key: 'pc_corner' as DestKey };
      if (g.x >= 18 && g.x <= 36 && g.y >= 15 && g.y <= 29)
        return { type: 'zone' as const, key: 'round_table' as DestKey };
      if (g.x >= 37 && g.x <= 66 && g.y >= 90 && g.y <= 104)
        return { type: 'zone' as const, key: 'vpi' as DestKey };
      if (g.x >= 70 && g.x <= 96 && g.y >= 83 && g.y <= 99)
        return { type: 'zone' as const, key: 'teacher_desk' as DestKey };
      return null;
    };

    const findSeatAtScreen = (sx: number, sy: number, radiusPx: number): number | null => {
      let bestSeat: number | null = null;
      let bestDist = radiusPx;
      for (let i = SEAT_LAYOUT.length - 1; i >= 0; i--) {
        const seat = SEAT_LAYOUT[i];
        const p = toIso(seat.x, seat.y, 10);
        const d = Math.hypot(sx - p.x, sy - p.y);
        if (d < bestDist) {
          bestDist = d;
          bestSeat = i;
        }
      }
      return bestSeat;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const csx = e.clientX - rect.left;
      const csy = e.clientY - rect.top;
      const wPt = screenToWorld(csx, csy);
      const sx = wPt.x;
      const sy = wPt.y;

      if (panState) {
        const dx = csx - panState.startX;
        const dy = csy - panState.startY;
        if (!panState.moved && Math.hypot(dx, dy) > 4) {
          panState.moved = true;
          panState.active = true;
          setIsPanningUi(true);
        }
        if (panState.active) {
          camPanX = panState.originPanX + dx;
          camPanY = panState.originPanY + dy;
          clampCam();
          return;
        }
      }

      if (dragState) {
        dragState.curX = sx;
        dragState.curY = sy;
        if (!dragState.active && Math.hypot(sx - dragState.startX, sy - dragState.startY) > 8) {
          dragState.active = true;
        }
        if (dragState.active) {
          dragState.targetSeat = findSeatAtScreen(sx, sy, 26 * chibiScale);
          setHoverInteractive(true);
          return;
        }
      }

      const liveList = liveStudentsRef.current;
      if (liveList) {
        const hitSeat = findSeatAtScreen(sx, sy, 21 * chibiScale);
        if (swapModeRef.current) {
          hoveredSeatIndex = hitSeat;
          setHoverInteractive(hitSeat !== null);
        } else {
          const liveBySeat = new Map<number, VpiClassroomLiveStudent>();
          liveList.forEach((ls) => liveBySeat.set(ls.seatIndex, ls));
          const occupiedSeat = hitSeat !== null && liveBySeat.has(hitSeat) ? hitSeat : null;
          hoveredSeatIndex = occupiedSeat;
          setHoverInteractive(occupiedSeat !== null);
        }
        return;
      }

      hoveredSeatIndex = null;
      setHoverInteractive(Boolean(getHitTarget(e.clientX, e.clientY)));
    };

    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const csx = e.clientX - rect.left;
      const csy = e.clientY - rect.top;
      const wPt = screenToWorld(csx, csy);
      const sx = wPt.x;
      const sy = wPt.y;

      // Clic milieu, clic droit ou Espace+clic => déplacement caméra
      if (
        enableCameraControlsRef.current &&
        (e.button === 1 || e.button === 2 || (e.button === 0 && spacePressed))
      ) {
        e.preventDefault();
        panState = {
          active: false,
          startX: csx,
          startY: csy,
          originPanX: camPanX,
          originPanY: camPanY,
          pointerId: e.pointerId,
          moved: false,
        };
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        return;
      }

      if (e.button !== 0) return;
      const liveList = liveStudentsRef.current;
      if (liveList && onMoveSeatRef.current && !swapModeRef.current) {
        const seatIdx = findSeatAtScreen(sx, sy, 21 * chibiScale);
        const hasStudent =
          seatIdx !== null && liveList.some((ls) => ls.seatIndex === seatIdx);
        if (seatIdx !== null && hasStudent) {
          dragState = {
            active: false,
            fromSeat: seatIdx,
            startX: sx,
            startY: sy,
            curX: sx,
            curY: sy,
            targetSeat: seatIdx,
            pointerId: e.pointerId,
          };
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors
          }
          return;
        }
      }

      // Bouton gauche dans le vide (hors bureau élève) => pan caméra si activé
      if (enableCameraControlsRef.current && !swapModeRef.current) {
        panState = {
          active: false,
          startX: csx,
          startY: csy,
          originPanX: camPanX,
          originPanY: camPanY,
          pointerId: e.pointerId,
          moved: false,
        };
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
    };

    const performClickAt = (clientX: number, clientY: number) => {
      const hit = getHitTarget(clientX, clientY);

      if (liveStudentsRef.current && (onSelectStudentRef.current || onClickSeatRef.current)) {
        if (!hit) {
          if (!swapModeRef.current) onSelectStudentRef.current?.(null);
          return;
        }
        if (hit.type === 'seat') {
          onClickSeatRef.current?.(hit.seatIndex);
          return;
        }
        if (hit.type === 'live_student') {
          const seat = SEAT_LAYOUT[hit.seatIndex];
          const pWorld = seat ? toIso(seat.x, seat.y, 12) : undefined;
          const pScreen = pWorld ? worldToScreen(pWorld.x, pWorld.y) : undefined;
          onSelectStudentRef.current?.(hit.studentId, pScreen);
          return;
        }
        return;
      }

      if (!hit) return;

      if (hit.type === 'student') {
        const s = hit.student;
        if (s.state === 'writing' || s.state === 'raising' || s.state === 'whispering') {
          const keys = Object.keys(DESTINATIONS) as DestKey[];
          sendStudentTo(s, keys[Math.floor(Math.random() * keys.length)]);
        } else if (s.state === 'busy') {
          s.waypoints = buildPathHome(s.x, s.y, s.homeX, s.homeY);
          s.state = 'walking_back';
          s.bubble = null;
        }
      } else if (hit.type === 'zone') {
        const seated = students.filter(
          (st) => st.state === 'writing' || st.state === 'raising' || st.state === 'whispering'
        );
        if (seated.length > 0) {
          sendStudentTo(seated[Math.floor(Math.random() * seated.length)], hit.key);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (panState) {
        const finishedPan = panState;
        panState = null;
        setIsPanningUi(false);
        try {
          if (canvas.hasPointerCapture(finishedPan.pointerId)) {
            canvas.releasePointerCapture(finishedPan.pointerId);
          }
        } catch {
          // Ignore
        }
        if (finishedPan.moved) {
          return;
        }
      }

      if (dragState) {
        const finished = dragState;
        dragState = null;
        try {
          if (canvas.hasPointerCapture(finished.pointerId)) {
            canvas.releasePointerCapture(finished.pointerId);
          }
        } catch {
          // Ignore
        }
        if (finished.active) {
          if (
            finished.targetSeat !== null &&
            finished.targetSeat !== finished.fromSeat &&
            onMoveSeatRef.current
          ) {
            onMoveSeatRef.current(finished.fromSeat, finished.targetSeat);
          }
          return;
        }
      }
      performClickAt(e.clientX, e.clientY);
    };

    const onPointerCancel = () => {
      dragState = null;
      panState = null;
      setIsPanningUi(false);
    };

    const onWheel = (e: WheelEvent) => {
      if (!enableCameraControlsRef.current) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomAroundScreenPoint(camZoom * factor, sx, sy);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (enableCameraControlsRef.current) {
        e.preventDefault();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') spacePressed = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spacePressed = false;
    };

    const onPointerLeave = () => {
      hoveredSeatIndex = null;
      if (!dragState && !panState) setHoverInteractive(false);
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let lastNow = performance.now();

    const frame = (nowMs: number) => {
      const dt = Math.min((nowMs - lastNow) / 1000, 0.1);
      lastNow = nowMs;
      const time = nowMs / 1000;
      elapsedStart += dt;

      const activeTheme = themeKeyRef.current;
      const palette = THEMES[activeTheme];

      const liveModeActive = Boolean(liveStudentsRef.current);

      if (liveModeActive) {
        // En mode Ma Classe live : tous les vrais élèves restent assis à leur bureau pour que couleurs & prénoms restent nets
        students.forEach((s) => {
          s.x = s.homeX;
          s.y = s.homeY;
          s.state = 'writing';
          s.facing = 'down';
          s.bubble = null;
          s.waypoints = [];
        });
      } else {
        // Rythme apaisé validé : max 1 élève debout à la fois
        if (!launchedFirst && elapsedStart >= 3.5) {
          launchedFirst = true;
          sendStudentTo(students[2], 'central_library');
        }

        const activeWalkers = students.filter((st) =>
          ['walking_to', 'busy', 'walking_back'].includes(st.state)
        ).length;
        const microBubblesCount = students.filter((st) =>
          ['raising', 'whispering'].includes(st.state)
        ).length;

        nextWalkCooldown -= dt;
        if (nextWalkCooldown <= 0) {
          if (activeWalkers < 1) {
            const seated = students.filter((st) => st.state === 'writing');
            if (seated.length > 0) {
              const chosen = seated[Math.floor(Math.random() * seated.length)];
              const keys = Object.keys(DESTINATIONS) as DestKey[];
              sendStudentTo(chosen, keys[Math.floor(Math.random() * keys.length)]);
            }
          }
          nextWalkCooldown = 14 + Math.random() * 8;
        }

        students.forEach((s) => {
          if (s.state === 'walking_to' || s.state === 'walking_back') {
            stepEntityAlongPath(s, dt, 9.5, () => {
              if (s.state === 'walking_to') {
                s.state = 'busy';
                s.facing = s.targetFacing;
                s.timer = 5.5 + Math.random() * 3.5;
              } else {
                s.state = 'writing';
                s.facing = 'down';
                s.bubble = null;
                s.timer = 9 + Math.random() * 9;
              }
            });
          } else if (s.state === 'busy') {
            s.timer -= dt;
            if (s.timer <= 0) {
              s.waypoints = buildPathHome(s.x, s.y, s.homeX, s.homeY);
              s.state = 'walking_back';
              s.bubble = null;
            }
          } else {
            s.timer -= dt;
            if (s.timer <= 0) {
              if (s.state === 'raising' || s.state === 'whispering') {
                s.state = 'writing';
                s.bubble = null;
                s.timer = 9 + Math.random() * 9;
              } else if (microBubblesCount < 1 && Math.random() < 0.14) {
                const r = Math.random();
                if (r < 0.5) {
                  s.state = 'raising';
                  s.bubble = '💡';
                } else {
                  s.state = 'whispering';
                  s.bubble = '📖';
                }
                s.timer = 3.2 + Math.random() * 1.2;
              } else {
                s.timer = 9 + Math.random() * 9;
              }
            }
          }
        });
      }

      // Déplacement posé de la maîtresse : bureau en L (droite) ↔ VPI ↔ tableau blanc (gauche)
      if (teacher.state === 'walking') {
        stepEntityAlongPath(teacher, dt, 8.0, () => {
          if (teacher.nextStop === 'vpi') {
            teacher.state = 'at_vpi';
            teacher.facing = 'down';
            teacher.nextStop = 'board';
          } else if (teacher.nextStop === 'board') {
            teacher.state = 'at_board';
            teacher.facing = 'down';
            teacher.nextStop = 'desk';
          } else {
            teacher.state = 'seated_desk';
            teacher.facing = 'up';
            teacher.nextStop = 'vpi';
          }
          teacher.timer = 16 + Math.random() * 7;
        });
      } else {
        teacher.timer -= dt;
        if (teacher.timer <= 0) {
          if (teacher.nextStop === 'vpi') {
            teacher.waypoints = [{ x: 64.0, y: 92.0 }];
          } else if (teacher.nextStop === 'board') {
            teacher.waypoints = [{ x: 26.0, y: 92.0 }];
          } else {
            teacher.waypoints = [
              { x: 64.0, y: 91.0 },
              { x: 84.5, y: 91.0 },
            ];
          }
          teacher.state = 'walking';
        }
      }

      dustMotes.forEach((m) => {
        m.z += m.vz * dt;
        m.x += Math.sin(time * 0.65 + m.phase) * 0.4 * dt;
        if (m.z > 76) {
          m.z = 5;
        }
      });

      if (palette.rain) {
        rainDrops.forEach((r) => {
          r.y += r.speed * dt;
          r.x -= r.speed * 0.22 * dt;
          if (r.y > 1.02) {
            r.y = -0.02;
            r.x = (r.x + 1.37) % 1;
          }
          if (r.x < -0.05) {
            r.x += 1.05;
          }
        });
      }

      ctx.clearRect(0, 0, viewW, viewH);

      ctx.save();
      ctx.translate(viewW * 0.5 + camPanX, viewH * 0.5 + camPanY);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-viewW * 0.5, -viewH * 0.5);

      drawRoomArchitecture(palette, activeTheme, time);

      const renderables = buildRenderables(time);
      renderables.forEach((item) => item.draw());

      // Passe avant-plan dédiée : zéro occlusion sur les pilules prénoms
      if (liveStudentsRef.current) {
        const liveBySeat = new Map<number, VpiClassroomLiveStudent>();
        liveStudentsRef.current.forEach((ls) => liveBySeat.set(ls.seatIndex, ls));

        if (dragState?.active) {
          const srcSeat = SEAT_LAYOUT[dragState.fromSeat];
          if (srcSeat) {
            const pSrc = toIso(srcSeat.x, srcSeat.y, 12);
            const targetSeatObj =
              dragState.targetSeat !== null ? SEAT_LAYOUT[dragState.targetSeat] : null;
            const pDst = targetSeatObj
              ? toIso(targetSeatObj.x, targetSeatObj.y, 10)
              : { x: dragState.curX, y: dragState.curY };
            ctx.save();
            ctx.strokeStyle = '#2451B2';
            ctx.lineWidth = Math.max(2.2, 3.2 * chibiScale);
            ctx.setLineDash([6 * chibiScale, 4 * chibiScale]);
            ctx.beginPath();
            ctx.moveTo(pSrc.x, pSrc.y);
            ctx.lineTo(pDst.x, pDst.y);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(36, 81, 178, 0.22)';
            ctx.beginPath();
            ctx.arc(dragState.curX, dragState.curY, 12 * chibiScale, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        if (showNamesRef.current) {
          const orderedSeats = [...SEAT_LAYOUT].sort((a, b) => a.x + a.y - (b.x + b.y));
          orderedSeats.forEach((seat, _, arr) => {
            void arr;
            const seatIdx = SEAT_LAYOUT.indexOf(seat);
            const live = liveBySeat.get(seatIdx);
            if (!live) return;
            const headPos = toIso(seat.x, seat.y, 5);
            const yTop = headPos.y - 29 * chibiScale;
            drawStudentNameTag(
              headPos.x,
              yTop,
              live,
              overlayModeRef.current,
              live.studentId === selectedStudentIdRef.current,
              hoveredSeatIndex === seatIdx,
              isStudentDimmed(live)
            );
          });
        }
      }

      // Animations flottantes de points (+1 / +5 / -1) au-dessus des bureaux concernés
      const activePopups = pointPopupsRef.current;
      if (activePopups.length > 0 && liveStudentsRef.current) {
        const nowEpoch = Date.now();
        const liveArr = liveStudentsRef.current;
        activePopups.forEach((pop) => {
          const ageSec = (nowEpoch - pop.createdAt) / 1000;
          if (ageSec < 0 || ageSec > 1.8) return;
          const progress = ageSec / 1.8;
          const alpha = Math.max(0, 1 - progress * progress);

          const targetSeats: number[] = [];
          if (typeof pop.seatIndex === 'number') {
            targetSeats.push(pop.seatIndex);
          } else if (pop.houseId) {
            liveArr.forEach((ls) => {
              if (ls.houseId === pop.houseId) targetSeats.push(ls.seatIndex);
            });
          }

          targetSeats.forEach((seatIdx) => {
            const seat = SEAT_LAYOUT[seatIdx];
            if (!seat) return;
            const pos = toIso(seat.x, seat.y, 26 + progress * 22);
            const label = pop.delta > 0 ? `+${pop.delta}` : `${pop.delta}`;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.font = `900 ${Math.max(11, Math.round(14 * chibiScale))}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.lineWidth = Math.max(2.2, 3.2 * chibiScale);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
            ctx.strokeText(label, pos.x, pos.y);
            ctx.fillStyle = pop.delta > 0 ? '#4ade80' : '#fb7185';
            ctx.fillText(label, pos.x, pos.y);
            ctx.restore();
          });
        });
      }

      ctx.save();
      ctx.fillStyle =
        activeTheme === 'rain' ? 'rgba(186, 230, 253, 0.34)' : 'rgba(255, 246, 195, 0.62)';
      dustMotes.forEach((m) => {
        const p = toIso(m.x, m.y, m.z);
        ctx.beginPath();
        ctx.arc(p.x, p.y, m.r * scale, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();

      ctx.restore(); // Fin de transformation caméra Pan & Zoom

      ctx.fillStyle = palette.ambientOverlay;
      ctx.fillRect(0, 0, viewW, viewH);

      if (palette.rain) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
        ctx.lineWidth = Math.max(0.8, 1.1 * scale);
        ctx.beginPath();
        rainDrops.forEach((r) => {
          const rx = r.x * viewW;
          const ry = r.y * viewH;
          const rLen = r.len * scale;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - rLen * 0.25, ry + rLen);
        });
        ctx.stroke();
      }

      const vigGrad = ctx.createRadialGradient(
        viewW * 0.5,
        viewH * 0.48,
        Math.min(viewW, viewH) * 0.42,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.78
      );
      vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vigGrad.addColorStop(1, palette.vignetteColor);
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, viewW, viewH);

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      camApiRef.current = null;
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const palette = THEMES[effectiveTheme];
  const timeFormatted = now.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const dateFormatted = now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const grainSvg =
    "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

  return (
    <div
      ref={containerRef}
      style={{
        background: `radial-gradient(circle at 50% 42%, ${palette.bgInner} 0%, ${palette.bgOuter} 100%)`,
      }}
      className="relative flex-1 w-full h-full min-h-0 overflow-hidden select-none transition-colors duration-700"
    >
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${
          isPanningUi
            ? 'cursor-grabbing'
            : hoverInteractive
              ? 'cursor-pointer'
              : enableCameraControls
                ? 'cursor-grab'
                : 'cursor-default'
        }`}
      />

      <div
        aria-hidden="true"
        style={{ backgroundImage: grainSvg }}
        className="pointer-events-none absolute inset-0 opacity-[0.025]"
      />

      {!hideClockHud && (
        <div
          className={`pointer-events-none absolute top-4 z-20 flex flex-col gap-1.5 ${
            clockPlacement === 'top-center'
              ? 'left-1/2 -translate-x-1/2 items-center text-center'
              : 'left-4 items-start'
          }`}
        >
          <div className="px-4 py-2 rounded-2xl bg-stone-950/45 border border-amber-200/25 backdrop-blur-md shadow-lg text-amber-50 flex items-baseline gap-3">
            <span className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums leading-none">
              {timeFormatted}
            </span>
            <span className="text-xs sm:text-sm font-semibold capitalize text-amber-100/90">
              {dateFormatted}
            </span>
          </div>

          {isPaused ? (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-stone-950/50 border border-amber-200/25 text-xs font-bold text-amber-100 backdrop-blur-md shadow-md">
              <EyeOff className="w-3.5 h-3.5 text-amber-300" />
              <span>VPI en pause</span>
            </div>
          ) : sessionTitle ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-stone-950/45 border border-amber-300/25 text-xs sm:text-sm font-extrabold text-amber-100 backdrop-blur-md shadow-md max-w-md truncate">
              <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" />
              <span className="truncate">{sessionTitle}</span>
            </div>
          ) : null}
        </div>
      )}

      {hasHousesRibbon && (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[92%] px-3.5 py-2 rounded-2xl bg-stone-950/45 border border-amber-200/25 backdrop-blur-md shadow-xl flex flex-wrap items-center justify-center gap-3 sm:gap-5">
          {houses.map((house) => (
            <div key={house.id} className="flex items-center gap-2 min-w-0">
              <HouseEmblem
                emblem={house.emblem}
                colorHex={house.colorHex}
                imageFileName={house.imageFileName}
                alt={house.name}
                size="sm"
              />
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-xs font-bold text-amber-50 truncate max-w-[110px]">
                  {house.name}
                </span>
                <span
                  style={{ color: house.colorHex }}
                  className="text-xs sm:text-sm font-black tabular-nums brightness-125"
                >
                  {house.points} pts
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showThemeSwitcher && (
        <div className="no-print absolute bottom-4 right-4 z-20 flex items-center gap-1 p-1 rounded-2xl bg-stone-950/50 border border-amber-200/25 backdrop-blur-md shadow-lg opacity-55 hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => handleSelectTheme('morning')}
            title="Ambiance Matin clair"
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              effectiveTheme === 'morning'
                ? 'bg-amber-400/30 text-amber-50 border border-amber-300/45'
                : 'text-amber-100/80 hover:bg-white/10'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Matin</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectTheme('lofi')}
            title="Ambiance Doré lumineux"
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              effectiveTheme === 'lofi'
                ? 'bg-amber-400/30 text-amber-50 border border-amber-300/45'
                : 'text-amber-100/80 hover:bg-white/10'
            }`}
          >
            <Sunset className="w-3.5 h-3.5" />
            <span>Doré</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectTheme('rain')}
            title="Ambiance Pluie cosy"
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              effectiveTheme === 'rain'
                ? 'bg-sky-400/30 text-sky-50 border border-sky-300/45'
                : 'text-amber-100/80 hover:bg-white/10'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5" />
            <span>Pluie</span>
          </button>
        </div>
      )}
    </div>
  );
}
