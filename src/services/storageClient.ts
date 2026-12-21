import type {
  ChooseFolderResult,
  ExportPackResult,
  ExportPdfResult,
  ImportedAssetDescriptor,
  ImportPackResult,
  PackKind,
  PickTextFileResult,
  UiUpdateCheckResult,
  UiUpdateInstallResult,
  UiUpdateStatus,
} from '../types/electron';
import type {
  DisplayMode,
  DisplaysSnapshot,
  StorageInfo,
  VpiProjectionState,
  WorkspaceData,
} from '../types/workspace';

function getApi() {
  if (!window.electronAPI) {
    throw new Error(
      "L'API Electron est absente. Lancez l'application avec la fenêtre bureau (npm run dev ou npm start)."
    );
  }
  return window.electronAPI;
}

export function isElectronEnvironment(): boolean {
  return Boolean(window.electronAPI);
}

export function getAssetUrl(storedFileName: string): string {
  return `classe-asset://file/${encodeURIComponent(storedFileName)}`;
}

export async function loadWorkspace(): Promise<WorkspaceData | null> {
  return getApi().loadWorkspace();
}

export async function saveWorkspace(data: WorkspaceData): Promise<boolean> {
  return getApi().saveWorkspace(data);
}

export async function getStorageInfo(): Promise<StorageInfo> {
  return getApi().getStorageInfo();
}

export async function openStorageFolder(): Promise<boolean> {
  return getApi().openStorageFolder();
}

export async function revealAsset(storedFileName: string): Promise<boolean> {
  return getApi().revealAsset(storedFileName);
}

export async function revealPath(targetPath: string): Promise<boolean> {
  return getApi().revealPath(targetPath);
}

export async function exportPack(args: {
  kind: PackKind;
  label: string;
  payload: unknown;
}): Promise<ExportPackResult> {
  return getApi().exportPack(args);
}

export async function importPack(): Promise<ImportPackResult> {
  return getApi().importPack();
}

export async function exportCurrentViewToPdf(suggestedName: string): Promise<ExportPdfResult> {
  return getApi().exportCurrentViewToPdf(suggestedName);
}

export async function chooseStorageFolder(): Promise<ChooseFolderResult> {
  return getApi().chooseStorageFolder();
}

export async function pickFiles(): Promise<ImportedAssetDescriptor[]> {
  return getApi().pickFiles();
}

export async function pickTextFile(): Promise<PickTextFileResult> {
  return getApi().pickTextFile();
}

export async function readAssetBuffer(storedFileName: string): Promise<Uint8Array> {
  return getApi().readAssetBuffer(storedFileName);
}

export async function deleteAsset(storedFileName: string): Promise<boolean> {
  return getApi().deleteAsset(storedFileName);
}

export async function toggleFullscreen(): Promise<boolean> {
  return getApi().toggleFullscreen();
}

export async function isFullscreen(): Promise<boolean> {
  return getApi().isFullscreen();
}

export function subscribeFullscreen(callback: (state: boolean) => void): () => void {
  if (!window.electronAPI) return () => {};
  return window.electronAPI.onFullscreenChange(callback);
}

export interface DropImportResult {
  imported: ImportedAssetDescriptor[];
  errors: string[];
}

export async function importDroppedFiles(fileList: FileList): Promise<DropImportResult> {
  const api = getApi();
  const imported: ImportedAssetDescriptor[] = [];
  const errors: string[] = [];

  for (const file of Array.from(fileList)) {
    try {
      const nativePath = api.getPathForFile(file);
      if (nativePath) {
        const result = await api.importFileFromPath(nativePath);
        imported.push(result);
      } else {
        const buffer = new Uint8Array(await file.arrayBuffer());
        const result = await api.importFileFromBuffer({
          originalName: file.name,
          mimeType: file.type,
          bytes: buffer,
        });
        imported.push(result);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${file.name} : ${msg}`);
    }
  }

  return { imported, errors };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} Ko`;
  const mb = kb / 1024;
  return `${mb.toFixed(1).replace('.', ',')} Mo`;
}

export function stripExtension(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '');
}

export async function importImageBuffer(
  originalName: string,
  bytes: Uint8Array,
  mimeType = 'image/png'
): Promise<ImportedAssetDescriptor> {
  return getApi().importFileFromBuffer({
    originalName,
    mimeType,
    bytes,
  });
}

export async function getDisplaysInfo(): Promise<DisplaysSnapshot> {
  return getApi().getDisplaysInfo();
}

export async function openDisplaySettings(): Promise<{ opened: boolean; platform: string }> {
  return getApi().openDisplaySettings();
}

export async function identifyDisplays(): Promise<boolean> {
  return getApi().identifyDisplays();
}

export async function applyDisplayLayout(args: {
  mode: DisplayMode;
  teacherDisplayId?: number | null;
  studentDisplayId?: number | null;
  openVpiWindow?: boolean;
}): Promise<DisplaysSnapshot> {
  return getApi().applyDisplayLayout(args);
}

export async function closeVpiWindow(): Promise<DisplaysSnapshot> {
  return getApi().closeVpiWindow();
}

export async function syncVpiState(state: VpiProjectionState): Promise<boolean> {
  if (!window.electronAPI) return false;
  return window.electronAPI.syncVpiState(state);
}

export async function requestVpiState(): Promise<VpiProjectionState | null> {
  if (!window.electronAPI) return null;
  return window.electronAPI.requestVpiState();
}

export function subscribeDisplaysChanged(
  callback: (snapshot: DisplaysSnapshot) => void
): () => void {
  if (!window.electronAPI) return () => {};
  return window.electronAPI.onDisplaysChanged(callback);
}

export function subscribeVpiState(callback: (state: VpiProjectionState) => void): () => void {
  if (!window.electronAPI) return () => {};
  return window.electronAPI.onVpiStateUpdate(callback);
}

export function subscribeVpiClosed(callback: () => void): () => void {
  if (!window.electronAPI) return () => {};
  return window.electronAPI.onVpiClosed(callback);
}

export async function getUpdaterStatus(): Promise<UiUpdateStatus> {
  return getApi().getUpdaterStatus();
}

export async function checkUiUpdate(): Promise<UiUpdateCheckResult> {
  return getApi().checkUiUpdate();
}

export async function installUiUpdate(): Promise<UiUpdateInstallResult> {
  return getApi().installUiUpdate();
}

export async function importUiUpdateZip(): Promise<UiUpdateInstallResult> {
  return getApi().importUiUpdateZip();
}

export async function rollbackUiUpdate(): Promise<{
  ok: boolean;
  restoredTo: 'previous' | 'builtin';
}> {
  return getApi().rollbackUiUpdate();
}
