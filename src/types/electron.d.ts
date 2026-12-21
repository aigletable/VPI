import type {
  DisplayMode,
  DisplaysSnapshot,
  StorageInfo,
  VpiProjectionState,
  WorkspaceData,
} from './workspace';

export interface ImportedAssetDescriptor {
  storedFileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'pdf' | 'image';
}

export interface ChooseFolderResult {
  changed: boolean;
  info?: StorageInfo;
  workspace?: WorkspaceData | null;
}

export type PackKind = 'workspace' | 'day' | 'session';

export interface ExportPackResult {
  canceled: boolean;
  filePath?: string;
  assetCount?: number;
  sizeBytes?: number;
}

export interface ImportPackResult {
  canceled: boolean;
  kind?: PackKind;
  label?: string;
  payload?: unknown;
  importedAssets?: number;
}

export interface ExportPdfResult {
  canceled: boolean;
  filePath?: string;
}

export interface PickTextFileResult {
  canceled: boolean;
  fileName?: string;
  content?: string;
}

export interface UiUpdateManifest {
  buildId: string;
  appVersion: string;
  commitShort: string;
  commitMessage: string;
  publishedAt: string;
  bundleUrl: string;
  sizeBytes?: number;
}

export interface UiUpdateStatus {
  appVersion: string;
  installedBuildId: string | null;
  installedCommit: string | null;
  installedNotes: string | null;
  installedAt: string | null;
  usingDownloadedBundle: boolean;
  canRollback: boolean;
  repoUrl: string;
  isDevMode: boolean;
}

export interface UiUpdateCheckResult {
  ok: boolean;
  hasUpdate: boolean;
  status: UiUpdateStatus;
  manifest?: UiUpdateManifest;
  error?: string;
}

export interface UiUpdateInstallResult {
  ok: boolean;
  status: UiUpdateStatus;
  manifest?: UiUpdateManifest;
  canceled?: boolean;
  error?: string;
}

export interface ElectronAPI {
  loadWorkspace: () => Promise<WorkspaceData | null>;
  saveWorkspace: (data: WorkspaceData) => Promise<boolean>;
  getStorageInfo: () => Promise<StorageInfo>;
  openStorageFolder: () => Promise<boolean>;
  revealAsset: (storedFileName: string) => Promise<boolean>;
  revealPath: (targetPath: string) => Promise<boolean>;
  chooseStorageFolder: () => Promise<ChooseFolderResult>;
  pickFiles: () => Promise<ImportedAssetDescriptor[]>;
  pickTextFile: () => Promise<PickTextFileResult>;
  importFileFromPath: (sourcePath: string) => Promise<ImportedAssetDescriptor>;
  importFileFromBuffer: (payload: {
    originalName: string;
    mimeType: string;
    bytes: Uint8Array;
  }) => Promise<ImportedAssetDescriptor>;
  readAssetBuffer: (storedFileName: string) => Promise<Uint8Array>;
  deleteAsset: (storedFileName: string) => Promise<boolean>;
  exportPack: (args: { kind: PackKind; label: string; payload: unknown }) => Promise<ExportPackResult>;
  importPack: () => Promise<ImportPackResult>;
  exportCurrentViewToPdf: (suggestedName: string) => Promise<ExportPdfResult>;
  toggleFullscreen: () => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  getPathForFile: (file: File) => string;
  onFullscreenChange: (callback: (isFullscreen: boolean) => void) => () => void;
  getDisplaysInfo: () => Promise<DisplaysSnapshot>;
  openDisplaySettings: () => Promise<{ opened: boolean; platform: string }>;
  identifyDisplays: () => Promise<boolean>;
  applyDisplayLayout: (args: {
    mode: DisplayMode;
    teacherDisplayId?: number | null;
    studentDisplayId?: number | null;
    openVpiWindow?: boolean;
  }) => Promise<DisplaysSnapshot>;
  closeVpiWindow: () => Promise<DisplaysSnapshot>;
  syncVpiState: (state: VpiProjectionState) => Promise<boolean>;
  requestVpiState: () => Promise<VpiProjectionState | null>;
  onDisplaysChanged: (callback: (snapshot: DisplaysSnapshot) => void) => () => void;
  onVpiStateUpdate: (callback: (state: VpiProjectionState) => void) => () => void;
  onVpiClosed: (callback: () => void) => () => void;
  getUpdaterStatus: () => Promise<UiUpdateStatus>;
  checkUiUpdate: () => Promise<UiUpdateCheckResult>;
  installUiUpdate: () => Promise<UiUpdateInstallResult>;
  importUiUpdateZip: () => Promise<UiUpdateInstallResult>;
  rollbackUiUpdate: () => Promise<{ ok: boolean; restoredTo: 'previous' | 'builtin' }>;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
