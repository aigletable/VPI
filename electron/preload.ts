import { contextBridge, ipcRenderer, webUtils } from 'electron';

const electronAPI = {
  loadWorkspace: () => ipcRenderer.invoke('workspace:load'),
  saveWorkspace: (data: unknown) => ipcRenderer.invoke('workspace:save', data),
  getStorageInfo: () => ipcRenderer.invoke('storage:info'),
  openStorageFolder: () => ipcRenderer.invoke('storage:openFolder'),
  revealAsset: (storedFileName: string) => ipcRenderer.invoke('storage:revealAsset', storedFileName),
  chooseStorageFolder: () => ipcRenderer.invoke('storage:chooseFolder'),
  pickFiles: () => ipcRenderer.invoke('files:pick'),
  pickTextFile: () => ipcRenderer.invoke('files:pickTextFile'),
  importFileFromPath: (sourcePath: string) => ipcRenderer.invoke('files:importPath', sourcePath),
  importFileFromBuffer: (payload: { originalName: string; mimeType: string; bytes: Uint8Array }) =>
    ipcRenderer.invoke('files:importBytes', payload),
  readAssetBuffer: (storedFileName: string) =>
    ipcRenderer.invoke('files:readAssetBuffer', storedFileName),
  deleteAsset: (storedFileName: string) => ipcRenderer.invoke('files:deleteAsset', storedFileName),
  revealPath: (targetPath: string) => ipcRenderer.invoke('storage:revealPath', targetPath),
  exportPack: (args: { kind: 'workspace' | 'day' | 'session'; label: string; payload: unknown }) =>
    ipcRenderer.invoke('pack:export', args),
  importPack: () => ipcRenderer.invoke('pack:import'),
  exportCurrentViewToPdf: (suggestedName: string) =>
    ipcRenderer.invoke('window:exportPdf', suggestedName),
  toggleFullscreen: () => ipcRenderer.invoke('window:toggleFullscreen'),
  isFullscreen: () => ipcRenderer.invoke('window:isFullscreen'),
  getPathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file);
    } catch {
      return '';
    }
  },
  onFullscreenChange: (callback: (isFullscreen: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: boolean) => callback(state);
    ipcRenderer.on('fullscreen-changed', listener);
    return () => {
      ipcRenderer.removeListener('fullscreen-changed', listener);
    };
  },
  getDisplaysInfo: () => ipcRenderer.invoke('displays:info'),
  openDisplaySettings: () => ipcRenderer.invoke('displays:openSettings'),
  identifyDisplays: () => ipcRenderer.invoke('displays:identify'),
  applyDisplayLayout: (args: {
    mode: 'dual' | 'mirror';
    teacherDisplayId?: number | null;
    studentDisplayId?: number | null;
    openVpiWindow?: boolean;
  }) => ipcRenderer.invoke('displays:applyLayout', args),
  closeVpiWindow: () => ipcRenderer.invoke('vpi:close'),
  syncVpiState: (state: unknown) => ipcRenderer.invoke('vpi:syncState', state),
  requestVpiState: () => ipcRenderer.invoke('vpi:requestState'),
  onDisplaysChanged: (callback: (snapshot: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, snapshot: unknown) => callback(snapshot);
    ipcRenderer.on('displays-changed', listener);
    return () => {
      ipcRenderer.removeListener('displays-changed', listener);
    };
  },
  onVpiStateUpdate: (callback: (state: unknown) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: unknown) => callback(state);
    ipcRenderer.on('vpi-state', listener);
    return () => {
      ipcRenderer.removeListener('vpi-state', listener);
    };
  },
  onVpiClosed: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('vpi-closed', listener);
    return () => {
      ipcRenderer.removeListener('vpi-closed', listener);
    };
  },
  getUpdaterStatus: () => ipcRenderer.invoke('updater:getStatus'),
  checkUiUpdate: () => ipcRenderer.invoke('updater:check'),
  installUiUpdate: () => ipcRenderer.invoke('updater:install'),
  importUiUpdateZip: () => ipcRenderer.invoke('updater:importZip'),
  rollbackUiUpdate: () => ipcRenderer.invoke('updater:rollback'),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
