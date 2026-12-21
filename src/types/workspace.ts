export type SupportKind = 'pdf' | 'image' | 'notebook' | 'homework' | 'rituals';

export type WeatherKind =
  | 'sunny'
  | 'partly_cloudy'
  | 'cloudy'
  | 'rainy'
  | 'stormy'
  | 'snowy'
  | 'windy';

export interface AttendanceRecord {
  status: 'present' | 'absent';
  canteen: boolean;
}

export type RitualBlockKind = 'date' | 'weather' | 'houses' | 'message' | 'writing' | 'custom';

export interface RitualBlockConfig {
  id: string;
  kind: RitualBlockKind;
  title: string;
  visible: boolean;
  fullWidth?: boolean;
  paperStyle?: PaperStyle;
  fontStyle?: TextFontStyle;
  content?: string;
}

export interface RitualsData {
  dateOffsetDays: number; // -1 hier, 0 aujourd'hui, +1 demain, etc.
  dateFontStyle: TextFontStyle;
  weather: WeatherKind;
  temperature: string;
  seasonOverride?: 'auto' | 'printemps' | 'ete' | 'automne' | 'hiver';
  attendance: Record<string, AttendanceRecord>; // keyed by studentId
  manualPresentCount?: number;
  manualAbsentCount?: number;
  manualCanteenCount?: number;
  morningMessage: string;
  canteenMenu: string;
  blocks?: RitualBlockConfig[];
  updatedAt: string;
}

export type PaperStyle = 'seyes' | 'grid' | 'lined' | 'blank' | 'chalkboard';

export type SessionColor =
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'sky'
  | 'violet'
  | 'slate';

export type SessionIcon =
  | 'sun'
  | 'book'
  | 'calculator'
  | 'coffee'
  | 'palette'
  | 'globe'
  | 'music'
  | 'dumbbell'
  | 'clipboard'
  | 'sparkles';

export type AppMode = 'preparation' | 'classe';

export interface AssetMeta {
  storedFileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export type MaskColor = 'slate' | 'white' | 'indigo' | 'amber' | 'emerald' | 'rose';

export interface GraphicMask {
  id: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color: MaskColor;
  label?: string;
  revealed: boolean;
}

export type TextFontStyle = 'cursive' | 'script' | 'uppercase';

export type InkColor = 'blue' | 'black' | 'red' | 'green' | 'violet' | 'white';

export interface TextAnnotation {
  id: string;
  page: number;
  x: number;
  y: number;
  text: string;
  fontStyle: TextFontStyle;
  color: InkColor;
  fontSizePct: number;
  hasBackground: boolean;
}

export type NotebookScale = 'normal' | 'large' | 'xlarge';

export interface NotebookPageData {
  content: string;
  fontStyle: TextFontStyle;
  color: InkColor;
  scale: NotebookScale;
  showHeader: boolean;
  dateText: string;
  titleText: string;
}

export interface HomeworkEntry {
  id: string;
  subject: string;
  subjectColor: SessionColor;
  dueDate: string;
  content: string;
}

export interface HomeworkData {
  dateLabel: string;
  fontStyle: TextFontStyle;
  viewMode: 'cards' | 'seyes';
  entries: HomeworkEntry[];
}

export interface SupportItem {
  id: string;
  title: string;
  kind: SupportKind;
  paperStyle?: PaperStyle;
  asset?: AssetMeta;
  masks?: GraphicMask[];
  textAnnotations?: TextAnnotation[];
  notebookData?: NotebookPageData;
  homeworkData?: HomeworkData;
  ritualsData?: RitualsData;
  createdAt: string;
}

export type NoiseLevel = 'silence' | 'whisper' | 'group' | 'class';

export type WorkMode = 'individual' | 'pair' | 'group' | 'teacher';

export type MaterialKey =
  | 'notebook'
  | 'pencil'
  | 'slate'
  | 'book'
  | 'scissors'
  | 'glue'
  | 'ruler'
  | 'colored_pencils'
  | 'sheet'
  | 'headphones';

export type TimerSoundKind = 'chime' | 'bell' | 'mute';

export interface SessionClimate {
  noiseLevel: NoiseLevel;
  workMode: WorkMode;
  materials: MaterialKey[];
}

export interface SessionStep {
  id: string;
  title: string;
  durationMin: number;
  modality?: 'collectif' | 'individuel' | 'binome' | 'groupes' | 'atelier';
  notes?: string;
  done?: boolean;
}

export interface SessionItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  color: SessionColor;
  icon: SessionIcon;
  climate?: SessionClimate;
  supports: SupportItem[];
  steps?: SessionStep[];
  disciplineId?: string;
  competencyIds?: string[];
  sequenceId?: string;
  sequenceSessionId?: string;
  objective?: string;
  journalStatus?: 'planned' | 'done' | 'partial' | 'postponed';
  journalLog?: string;
  postponedToDateKey?: string;
  fromTimetableSlotId?: string;
}

export type AppPage =
  | 'home'
  | 'journal'
  | 'cockpit'
  | 'classroom'
  | 'houses'
  | 'students';

export type BehaviorColor = 'green' | 'yellow' | 'orange' | 'red';

export type ClassroomOverlayMode = 'behavior' | 'houses' | 'both';

export type ClassroomViewStyle = 'iso' | 'top2d';

export type ClassroomWorkStatus = 'idle' | 'done' | 'help';

export interface ClassroomPointPopupEvent {
  id: string;
  seatIndex?: number;
  houseId?: string;
  delta: number;
  createdAt: number;
}

export interface ClassroomLiveState {
  seatAssignments: Record<string, number>; // studentId -> seatIndex (0..25)
  behaviorByStudentId: Record<string, BehaviorColor>;
  pointsByStudentId?: Record<string, number>;
  absentStudentIds?: string[];
  workStatusByStudentId?: Record<string, ClassroomWorkStatus>;
  vpiHideBehaviorColors?: boolean;
  viewStyle?: ClassroomViewStyle;
  overlayMode: ClassroomOverlayMode;
  showNames: boolean;
  projectOnVpi?: boolean;
  updatedAt: string;
}

export interface VpiClassroomLiveStudent {
  studentId: string;
  seatIndex: number;
  displayName: string;
  houseId?: string;
  houseColorHex?: string;
  houseName?: string;
  behavior: BehaviorColor;
  points: number;
  absent?: boolean;
  workStatus?: ClassroomWorkStatus;
}

export interface VpiClassroomLiveViewState {
  active: boolean;
  viewStyle?: ClassroomViewStyle;
  overlayMode: ClassroomOverlayMode;
  showNames: boolean;
  hideBehaviorColors?: boolean;
  pointPopups?: ClassroomPointPopupEvent[];
  students: VpiClassroomLiveStudent[];
}

export type PlannerZoom = 'periods' | 'month' | 'week' | 'day';

export type AcquisitionLevel = 'A' | 'PA' | 'NA' | 'NE';

export type GradingDisplayMode = 'levels' | 'percent';

export type SchoolPeriodId = 'P1' | 'P2' | 'P3' | 'P4' | 'P5';

export type LsuPeriodicLevel =
  | 'non_atteints'
  | 'partiellement_atteints'
  | 'atteints'
  | 'depasses';

export type LsuCycle2Level =
  | 'insuffisante'
  | 'fragile'
  | 'satisfaisante'
  | 'tres_bonne';

export interface GradingLevelConfig {
  code: AcquisitionLevel;
  label: string;
  shortLabel: string;
  minPercent: number; // A: 75, PA: 45, NA: 0, NE: -1
  hex: string;
  lsuPeriodic: LsuPeriodicLevel;
  lsuCycle2: LsuCycle2Level;
}

export interface RadarPresetConfig {
  id: string;
  label: string;
  subjectIds: string[];
  strokeHex: string;
  compareStrokeHex: string;
}

export interface EvaluationSettings {
  levels: Record<AcquisitionLevel, GradingLevelConfig>;
  activePeriod: SchoolPeriodId;
  displayMode?: GradingDisplayMode;
  radarPresets: RadarPresetConfig[];
}

export interface ClassHouse {
  id: string;
  name: string;
  colorHex: string;
  emblem: string;
  imageFileName?: string;
  points: number;
  motto?: string;
  goalPoints?: number;
}

export interface SeatingDeskSlot {
  id: string;
  label: string;
  x: number; // % 0..100
  y: number; // % 0..100
  capacity: number; // 1, 2, 4 ou 6
  houseId?: string;
  studentIds: string[];
}

export interface ClassroomSeatingPlan {
  layoutName: string;
  boardPosition: 'top' | 'bottom';
  desks: SeatingDeskSlot[];
  updatedAt: string;
}

export interface NeedsGroup {
  id: string;
  name: string;
  colorHex: string;
  note?: string;
  studentIds: string[];
}

export interface NeedsGroupSet {
  id: string;
  title: string;
  strategy: 'homogeneous' | 'heterogeneous' | 'manual' | 'needs_thresholds' | 'pairs_tutoring';
  sourceLabel: string;
  groups: NeedsGroup[];
  rationaleByStudentId?: Record<string, string>;
  summaryNote?: string;
  createdAt: string;
}

export interface ParentMeetingEntry {
  id: string;
  date: string;
  attendees: string;
  summary: string;
  decisions: string;
  followUp?: string;
  pinned?: boolean;
}

export type SupportTag =
  | 'PAP'
  | 'PPRE'
  | 'PAI'
  | 'PPS'
  | 'APC'
  | 'RASED'
  | 'Dys'
  | 'TDAH'
  | 'Allophone';

export type StudentNoteCategory =
  | 'difficulte'
  | 'progres'
  | 'amenagement'
  | 'comportement'
  | 'parents';

export interface StudentNote {
  id: string;
  date: string;
  category: StudentNoteCategory;
  text: string;
}

export interface StudentEvaluation {
  id: string;
  evaluationId?: string;
  subjectId: string;
  competencyId?: string;
  notion?: string;
  period?: SchoolPeriodId;
  title: string;
  date: string;
  level: AcquisitionLevel;
  percentage?: number;
  gradingMode?: GradingDisplayMode;
  isMajorAssessment?: boolean;
  comment?: string;
}

export interface ClassEvaluationResult {
  level?: AcquisitionLevel;
  percentage?: number;
}

export interface ClassEvaluation {
  id: string;
  title: string;
  notion: string;
  subjectId: string;
  competencyId?: string;
  period: SchoolPeriodId;
  date: string;
  gradingMode: GradingDisplayMode;
  isMajorAssessment?: boolean;
  results: Record<string, ClassEvaluationResult>;
}

export interface LegalGuardian {
  id: string;
  firstName: string;
  lastName: string;
  relation?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface StudentProfile {
  id: string;
  firstName: string;
  lastName: string;
  birthDate?: string;
  level?: string;
  gender?: string;
  ine?: string;
  photoFileName?: string;
  houseId?: string;
  legalGuardians?: LegalGuardian[];
  guardians?: string;
  contactInfo?: string;
  tags: SupportTag[];
  difficultiesSummary?: string;
  keyFollowUpPoints?: string;
  parentMeetings?: ParentMeetingEntry[];
  notes: StudentNote[];
  evaluations: StudentEvaluation[];
}

export interface SchoolDay {
  id: string;
  label: string;
  dateKey?: string;
  dailySummary?: string;
  sessions: SessionItem[];
}

export type TimetableStepMinutes = 10 | 15 | 30 | 60;
export type SchoolWeekdayIndex = 0 | 1 | 2 | 3 | 4; // 0=Lundi .. 4=Vendredi

export interface TimetableSlot {
  id: string;
  dayIndex: SchoolWeekdayIndex;
  startTime: string;
  endTime: string;
  disciplineId: string;
  title: string;
  color: SessionColor;
  icon: SessionIcon;
  notes?: string;
}

export interface PeriodTimetable {
  periodId: SchoolPeriodId;
  stepMinutes: TimetableStepMinutes;
  includeWednesday: boolean;
  slots: TimetableSlot[];
  updatedAt: string;
}

export type PrepSheetMode = 'auto' | 'custom' | 'pdf';

export interface PrepSheetPhase {
  id: string;
  durationMin: number;
  title: string;
  modality: 'collectif' | 'individuel' | 'binome' | 'groupes' | 'atelier';
  teacherRole: string;
  studentActivity: string;
}

export interface PrepSheetData {
  mode: PrepSheetMode;
  objectives?: string;
  material?: string;
  differentiation?: string;
  assessment?: string;
  phases?: PrepSheetPhase[];
  pdfAsset?: AssetMeta;
  attachedPdfs?: AssetMeta[];
  updatedAt?: string;
}

export interface SequenceSessionPlan {
  id: string;
  order: number;
  title: string;
  durationMin: number;
  objective?: string;
  scheduledDateKey?: string;
  linkedSessionId?: string;
  status: 'draft' | 'scheduled' | 'done' | 'postponed';
  prepSheet: PrepSheetData;
}

export interface TeachingSequence {
  id: string;
  title: string;
  disciplineId: string;
  periodId: SchoolPeriodId;
  competencyIds: string[];
  description?: string;
  sessions: SequenceSessionPlan[];
  pdfAsset?: AssetMeta;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceData {
  version: number;
  activeDayId: string;
  days: SchoolDay[];
  students?: StudentProfile[];
  evaluations?: ClassEvaluation[];
  houses?: ClassHouse[];
  seatingPlan?: ClassroomSeatingPlan;
  needsGroupSets?: NeedsGroupSet[];
  evaluationSettings?: EvaluationSettings;
  timetables?: Partial<Record<SchoolPeriodId, PeriodTimetable>>;
  sequences?: TeachingSequence[];
  classroomLive?: ClassroomLiveState;
  quickNotes?: string;
  updatedAt: string;
}

export interface StorageInfo {
  dataDir: string;
  assetsDir: string;
  assetCount: number;
  totalBytes: number;
}

export type DisplayMode = 'dual' | 'mirror';

export interface DisplayInfo {
  id: number;
  index: number;
  label: string;
  isPrimary: boolean;
  internal: boolean;
  bounds: { x: number; y: number; width: number; height: number };
  workArea: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
}

export interface DisplaysSnapshot {
  displays: DisplayInfo[];
  platform: string;
  vpiOpen: boolean;
  teacherDisplayId: number | null;
  studentDisplayId: number | null;
}

export interface VpiDocumentViewState {
  storedFileName: string;
  pageNumber: number;
  zoom: number;
  pan: { x: number; y: number };
  curtainActive: boolean;
  spotlightActive: boolean;
}

export interface VpiTimerOverlayState {
  visible: boolean;
  visualMode: 'disc' | 'hourglass';
  isExpanded: boolean;
  widgetWidth: number;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  finished: boolean;
  hideNumbers: boolean;
  posNormX?: number;
  posNormY?: number;
  posVersion?: number;
}

export interface VpiSoundMeterOverlayState {
  visible: boolean;
  isExpanded: boolean;
  widgetWidth: number;
  level: number;
  threshold: number;
  isOver: boolean;
  micActive: boolean;
  posNormX?: number;
  posNormY?: number;
  posVersion?: number;
}

export interface VpiProjectionState {
  blackout: boolean;
  sessionTitle: string | null;
  dayDateKey?: string;
  support: SupportItem | null;
  houses: ClassHouse[];
  documentView: VpiDocumentViewState | null;
  timer: VpiTimerOverlayState;
  soundMeter?: VpiSoundMeterOverlayState;
  classroomLiveView?: VpiClassroomLiveViewState;
}
