import { app, BrowserWindow, dialog, ipcMain, net, protocol, screen, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as storage from './storage';
import * as updater from './updater';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'classe-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

let mainWindow: BrowserWindow | null = null;
let projectorWindow: BrowserWindow | null = null;
let projectorIsPreview = false;
let identifyWindows: BrowserWindow[] = [];
let assignedTeacherDisplayId: number | null = null;
let assignedStudentDisplayId: number | null = null;
let lastVpiState: unknown = null;

interface DisplayInfoPayload {
  id: number;
  index: number;
  label: string;
  isPrimary: boolean;
  internal: boolean;
  bounds: { x: number; y: number; width: number; height: number };
  workArea: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
}

interface DisplaysSnapshotPayload {
  displays: DisplayInfoPayload[];
  platform: string;
  vpiOpen: boolean;
  teacherDisplayId: number | null;
  studentDisplayId: number | null;
}

function getSortedDisplays(): Electron.Display[] {
  const primaryId = screen.getPrimaryDisplay().id;
  return [...screen.getAllDisplays()].sort((a, b) => {
    if (a.id === primaryId && b.id !== primaryId) return -1;
    if (b.id === primaryId && a.id !== primaryId) return 1;
    if (a.bounds.x !== b.bounds.x) return a.bounds.x - b.bounds.x;
    return a.bounds.y - b.bounds.y;
  });
}

function buildDisplaysSnapshot(): DisplaysSnapshotPayload {
  const sorted = getSortedDisplays();
  const primaryId = screen.getPrimaryDisplay().id;

  const displays: DisplayInfoPayload[] = sorted.map((d, idx) => {
    const isPrimary = d.id === primaryId;
    const rawLabel = typeof d.label === 'string' ? d.label.trim() : '';
    const fallbackLabel = isPrimary ? 'Écran principal' : `Écran externe ${idx + 1}`;
    return {
      id: d.id,
      index: idx + 1,
      label: rawLabel || fallbackLabel,
      isPrimary,
      internal: Boolean(d.internal),
      bounds: { ...d.bounds },
      workArea: { ...d.workArea },
      scaleFactor: d.scaleFactor || 1,
    };
  });

  const ids = new Set(displays.map((d) => d.id));
  if (assignedTeacherDisplayId === null || !ids.has(assignedTeacherDisplayId)) {
    assignedTeacherDisplayId = displays.find((d) => d.isPrimary)?.id ?? displays[0]?.id ?? null;
  }

  if (displays.length >= 2) {
    if (
      assignedStudentDisplayId === null ||
      !ids.has(assignedStudentDisplayId) ||
      assignedStudentDisplayId === assignedTeacherDisplayId
    ) {
      assignedStudentDisplayId =
        displays.find((d) => d.id !== assignedTeacherDisplayId)?.id ?? null;
    }
  } else {
    assignedStudentDisplayId = assignedTeacherDisplayId;
  }

  return {
    displays,
    platform: process.platform,
    vpiOpen: Boolean(projectorWindow && !projectorWindow.isDestroyed()),
    teacherDisplayId: assignedTeacherDisplayId,
    studentDisplayId: assignedStudentDisplayId,
  };
}

function notifyDisplaysChanged(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send('displays-changed', buildDisplaysSnapshot());
}

function closeIdentifyWindows(): void {
  for (const win of identifyWindows) {
    if (!win.isDestroyed()) {
      win.close();
    }
  }
  identifyWindows = [];
}

function closeProjectorWindow(): void {
  if (projectorWindow && !projectorWindow.isDestroyed()) {
    if (process.platform === 'darwin' && projectorWindow.isSimpleFullScreen()) {
      projectorWindow.setSimpleFullScreen(false);
    } else if (projectorWindow.isFullScreen()) {
      projectorWindow.setFullScreen(false);
    }
    projectorWindow.close();
  }
  projectorWindow = null;
}

function moveMainWindowToDisplay(display: Electron.Display): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const current = screen.getDisplayMatching(mainWindow.getBounds());
  if (current.id === display.id) return;

  const wasFullScreen = mainWindow.isFullScreen();
  if (wasFullScreen) {
    mainWindow.setFullScreen(false);
  }

  const wa = display.workArea;
  const curBounds = mainWindow.getBounds();
  const width = Math.min(Math.max(curBounds.width, 960), wa.width);
  const height = Math.min(Math.max(curBounds.height, 640), wa.height);
  const x = wa.x + Math.max(0, Math.floor((wa.width - width) / 2));
  const y = wa.y + Math.max(0, Math.floor((wa.height - height) / 2));

  mainWindow.setBounds({ x, y, width, height });
  if (wasFullScreen) {
    mainWindow.setFullScreen(true);
  }
  mainWindow.focus();
}

function loadAppIntoWindow(win: BrowserWindow, query?: Record<string, string>): void {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    if (query && Object.keys(query).length > 0) {
      const qs = new URLSearchParams(query).toString();
      const separator = devUrl.includes('?') ? '&' : '?';
      void win.loadURL(`${devUrl}${separator}${qs}`);
    } else {
      void win.loadURL(devUrl);
    }
    return;
  }

  const defaultIndex = path.join(__dirname, '../dist/index.html');
  const resolved = updater.resolveRendererIndexHtml(defaultIndex);

  if (resolved.isCustomBundle) {
    const handleFail = (
      _event: Electron.Event,
      errorCode: number,
      errorDesc: string,
      _validatedUrl: string,
      isMainFrame: boolean
    ) => {
      if (!isMainFrame || errorCode === -3) return;
      console.error('[updater] Échec chargement bundle mis à jour, retour arrière :', errorDesc);
      updater.rollbackUiUpdate();
      if (!win.isDestroyed()) {
        void win.loadFile(defaultIndex, query ? { query } : undefined);
      }
    };
    win.webContents.once('did-fail-load', handleFail);
  }

  void win.loadFile(resolved.indexPath, query ? { query } : undefined);
}

function reloadAllWindows(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    loadAppIntoWindow(mainWindow);
  }
  if (projectorWindow && !projectorWindow.isDestroyed()) {
    loadAppIntoWindow(projectorWindow, { view: 'vpi' });
  }
}

function openOrPositionProjectorWindow(
  studentDisplay: Electron.Display,
  singleScreenPreview: boolean
): void {
  if (projectorWindow && !projectorWindow.isDestroyed() && projectorIsPreview !== singleScreenPreview) {
    closeProjectorWindow();
  }

  if (!projectorWindow || projectorWindow.isDestroyed()) {
    projectorIsPreview = singleScreenPreview;

    const previewWidth = Math.min(1080, Math.max(720, studentDisplay.workArea.width - 80));
    const previewHeight = Math.min(680, Math.max(480, studentDisplay.workArea.height - 80));
    const previewX =
      studentDisplay.workArea.x + Math.floor((studentDisplay.workArea.width - previewWidth) / 2);
    const previewY =
      studentDisplay.workArea.y + Math.floor((studentDisplay.workArea.height - previewHeight) / 2);

    const win = new BrowserWindow({
      x: singleScreenPreview ? previewX : studentDisplay.bounds.x,
      y: singleScreenPreview ? previewY : studentDisplay.bounds.y,
      width: singleScreenPreview ? previewWidth : studentDisplay.bounds.width,
      height: singleScreenPreview ? previewHeight : studentDisplay.bounds.height,
      frame: singleScreenPreview,
      autoHideMenuBar: true,
      title: singleScreenPreview
        ? 'Écran Élèves (VPI) — Aperçu mono-écran'
        : 'Écran Élèves (VPI)',
      backgroundColor: '#0f172a',
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        plugins: true,
      },
    });

    projectorWindow = win;

    loadAppIntoWindow(win, { view: 'vpi' });

    win.once('ready-to-show', () => {
      if (win.isDestroyed()) return;
      if (!singleScreenPreview) {
        win.setBounds(studentDisplay.bounds);
        if (process.platform === 'darwin') {
          win.setSimpleFullScreen(true);
        } else {
          win.setFullScreen(true);
        }
      }
      if (lastVpiState !== null) {
        win.webContents.send('vpi-state', lastVpiState);
      }
    });

    win.on('closed', () => {
      if (projectorWindow === win) {
        projectorWindow = null;
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('vpi-closed');
        notifyDisplaysChanged();
      }
    });

    return;
  }

  // Fenêtre VPI déjà ouverte : repositionner sur l'écran Élèves choisi
  if (!singleScreenPreview) {
    if (process.platform === 'darwin' && projectorWindow.isSimpleFullScreen()) {
      projectorWindow.setSimpleFullScreen(false);
    } else if (projectorWindow.isFullScreen()) {
      projectorWindow.setFullScreen(false);
    }
    projectorWindow.setBounds(studentDisplay.bounds);
    if (process.platform === 'darwin') {
      projectorWindow.setSimpleFullScreen(true);
    } else {
      projectorWindow.setFullScreen(true);
    }
  }
  projectorWindow.showInactive();
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 960,
    minHeight: 640,
    title: 'Poste de pilotage — Journée de classe',
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      plugins: true,
    },
  });

  win.on('enter-full-screen', () => {
    win.webContents.send('fullscreen-changed', true);
  });

  win.on('leave-full-screen', () => {
    win.webContents.send('fullscreen-changed', false);
  });

  win.on('closed', () => {
    closeIdentifyWindows();
    closeProjectorWindow();
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  loadAppIntoWindow(win);

  return win;
}

function registerProtocol(): void {
  protocol.handle('classe-asset', (request) => {
    try {
      const parsed = new URL(request.url);
      const rawName = parsed.pathname.replace(/^\/+/, '');
      const decodedName = decodeURIComponent(rawName);
      if (!decodedName) {
        return new Response('Not found', { status: 404 });
      }
      const filePath = storage.resolveAssetPath(decodedName);
      if (!fs.existsSync(filePath)) {
        return new Response('File not found', { status: 404 });
      }
      return net.fetch(pathToFileURL(filePath).toString());
    } catch (error) {
      console.error('[classe-asset] Erreur lecture fichier :', error);
      return new Response('Internal error', { status: 500 });
    }
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle('workspace:load', () => {
    return storage.loadWorkspace();
  });

  ipcMain.handle('workspace:save', (_event, data: unknown) => {
    storage.saveWorkspace(data);
    return true;
  });

  ipcMain.handle('storage:info', () => {
    return storage.getStorageInfo();
  });

  ipcMain.handle('storage:openFolder', async () => {
    const dir = storage.getDataDir();
    await shell.openPath(dir);
    return true;
  });

  ipcMain.handle('storage:revealAsset', (_event, storedFileName: string) => {
    const filePath = storage.resolveAssetPath(storedFileName);
    if (fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath);
      return true;
    }
    return false;
  });

  ipcMain.handle('storage:chooseFolder', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Choisir le dossier de stockage de la classe',
      defaultPath: storage.getDataDir(),
      properties: ['openDirectory', 'createDirectory'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { changed: false };
    }

    const nextDir = result.filePaths[0];
    storage.setDataDir(nextDir);
    const info = storage.getStorageInfo();
    const workspace = storage.loadWorkspace();

    return {
      changed: true,
      info,
      workspace,
    };
  });

  ipcMain.handle('files:pick', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Importer des PDF ou images',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Documents PDF et Images',
          extensions: ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'],
        },
      ],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return [];
    }

    const imported: storage.ImportedAssetDescriptor[] = [];
    for (const filePath of result.filePaths) {
      imported.push(storage.importFileFromPath(filePath));
    }
    return imported;
  });

  ipcMain.handle('files:importPath', (_event, sourcePath: string) => {
    return storage.importFileFromPath(sourcePath);
  });

  ipcMain.handle(
    'files:importBytes',
    (_event, payload: { originalName: string; mimeType: string; bytes: Uint8Array }) => {
      return storage.importFileFromBuffer(payload.originalName, payload.mimeType, payload.bytes);
    }
  );

  ipcMain.handle('files:readAssetBuffer', (_event, storedFileName: string) => {
    return storage.readAssetBuffer(storedFileName);
  });

  ipcMain.handle('files:deleteAsset', (_event, storedFileName: string) => {
    storage.deleteAsset(storedFileName);
    return true;
  });

  ipcMain.handle('storage:revealPath', (_event, targetPath: string) => {
    if (typeof targetPath === 'string' && fs.existsSync(targetPath)) {
      shell.showItemInFolder(targetPath);
      return true;
    }
    return false;
  });

  ipcMain.handle(
    'pack:export',
    async (
      _event,
      args: { kind: storage.PackKind; label: string; payload: unknown }
    ) => {
      const safeStem =
        args.label
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z0-9._-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 50) || 'pack_classe';

      const result = await dialog.showSaveDialog({
        title: 'Exporter un pack portable (.classe.zip)',
        defaultPath: path.join(app.getPath('desktop'), `${safeStem}.classe.zip`),
        filters: [{ name: 'Pack Poste de pilotage (.zip)', extensions: ['zip'] }],
      });

      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }

      const summary = await storage.exportPackToFile(result.filePath, args);
      return { canceled: false, ...summary };
    }
  );

  ipcMain.handle('pack:import', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Importer un pack (.classe.zip)',
      properties: ['openFile'],
      filters: [{ name: 'Pack Poste de pilotage (.zip)', extensions: ['zip'] }],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const summary = await storage.importPackFromFile(result.filePaths[0]);
    return { canceled: false, ...summary };
  });

  ipcMain.handle('window:exportPdf', async (_event, suggestedName: string) => {
    if (!mainWindow) return { canceled: true };

    const safeStem =
      (suggestedName || 'document_classe')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 50) || 'document_classe';

    const result = await dialog.showSaveDialog({
      title: 'Enregistrer en PDF',
      defaultPath: path.join(app.getPath('desktop'), `${safeStem}.pdf`),
      filters: [{ name: 'Document PDF', extensions: ['pdf'] }],
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    const pdfBytes = await mainWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        top: 0.35,
        bottom: 0.35,
        left: 0.35,
        right: 0.35,
      },
    });

    fs.writeFileSync(result.filePath, pdfBytes);
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('files:pickTextFile', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Importer une liste ONDE (.csv / .txt)',
      properties: ['openFile'],
      filters: [{ name: 'Fichiers CSV / Texte ONDE', extensions: ['csv', 'txt'] }],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const raw = fs.readFileSync(filePath);
    let content = new TextDecoder('utf-8', { fatal: false }).decode(raw);
    if (content.includes('\uFFFD')) {
      try {
        content = new TextDecoder('windows-1252').decode(raw);
      } catch {
        content = raw.toString('latin1');
      }
    }
    content = content.replace(/^\uFEFF/, '');

    return {
      canceled: false,
      fileName: path.basename(filePath),
      content,
    };
  });

  ipcMain.handle('window:toggleFullscreen', () => {
    if (!mainWindow) return false;
    const nextState = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(nextState);
    return nextState;
  });

  ipcMain.handle('window:isFullscreen', () => {
    return mainWindow ? mainWindow.isFullScreen() : false;
  });

  ipcMain.handle('displays:info', () => {
    return buildDisplaysSnapshot();
  });

  ipcMain.handle('displays:openSettings', async () => {
    try {
      if (process.platform === 'darwin') {
        try {
          await shell.openExternal('x-apple.systempreferences:com.apple.Displays-Settings.extension');
        } catch {
          await shell.openExternal('x-apple.systempreferences:com.apple.preference.displays');
        }
        return { opened: true, platform: process.platform };
      }
      if (process.platform === 'win32') {
        await shell.openExternal('ms-settings:display');
        return { opened: true, platform: process.platform };
      }
      return { opened: false, platform: process.platform };
    } catch (error) {
      console.error('[displays:openSettings]', error);
      return { opened: false, platform: process.platform };
    }
  });

  ipcMain.handle('displays:identify', () => {
    closeIdentifyWindows();
    const snapshot = buildDisplaysSnapshot();
    for (const d of snapshot.displays) {
      const roleLabel =
        d.id === snapshot.teacherDisplayId && snapshot.displays.length >= 2
          ? 'Écran Prof'
          : d.id === snapshot.studentDisplayId && snapshot.displays.length >= 2
          ? 'Écran Élèves (VPI)'
          : d.isPrimary
          ? 'Écran Principal'
          : 'Écran Secondaire';

      const accent =
        d.id === snapshot.studentDisplayId && snapshot.displays.length >= 2
          ? '#10b981'
          : '#6366f1';

      const w = 340;
      const h = 152;
      const x = d.bounds.x + Math.floor((d.bounds.width - w) / 2);
      const y = d.bounds.y + Math.floor((d.bounds.height - h) / 2);

      const badgeWin = new BrowserWindow({
        x,
        y,
        width: w,
        height: h,
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        skipTaskbar: true,
        focusable: false,
        resizable: false,
        hasShadow: false,
      });

      const html = `<!DOCTYPE html>
<html><body style="margin:0;padding:8px;font-family:system-ui,-apple-system,sans-serif;background:transparent;overflow:hidden;">
  <div style="background:rgba(15,23,42,0.94);color:white;border:3px solid ${accent};border-radius:20px;padding:18px 22px;text-align:center;box-shadow:0 16px 36px rgba(0,0,0,0.35);">
    <div style="font-size:36px;font-weight:900;line-height:1.1;letter-spacing:-0.02em;">Écran ${d.index}</div>
    <div style="margin-top:8px;display:inline-block;padding:4px 12px;border-radius:999px;background:${accent};color:white;font-size:13px;font-weight:800;">${roleLabel}</div>
    <div style="margin-top:6px;font-size:12px;color:#cbd5e1;font-weight:600;">${d.bounds.width} × ${d.bounds.height}</div>
  </div>
</body></html>`;
      void badgeWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      identifyWindows.push(badgeWin);
    }

    setTimeout(() => {
      closeIdentifyWindows();
    }, 2600);

    return true;
  });

  ipcMain.handle(
    'displays:applyLayout',
    (
      _event,
      args: {
        mode: 'dual' | 'mirror';
        teacherDisplayId?: number | null;
        studentDisplayId?: number | null;
        openVpiWindow?: boolean;
      }
    ) => {
      const sorted = getSortedDisplays();
      const ids = new Set(sorted.map((d) => d.id));

      if (typeof args.teacherDisplayId === 'number' && ids.has(args.teacherDisplayId)) {
        assignedTeacherDisplayId = args.teacherDisplayId;
      }
      if (typeof args.studentDisplayId === 'number' && ids.has(args.studentDisplayId)) {
        assignedStudentDisplayId = args.studentDisplayId;
      }

      const snapshot = buildDisplaysSnapshot();
      const teacherDisplay =
        sorted.find((d) => d.id === snapshot.teacherDisplayId) ?? sorted[0];
      const studentDisplay =
        sorted.find((d) => d.id === snapshot.studentDisplayId) ??
        sorted.find((d) => d.id !== teacherDisplay.id) ??
        teacherDisplay;

      if (args.mode === 'mirror') {
        closeProjectorWindow();
        return buildDisplaysSnapshot();
      }

      if (teacherDisplay) {
        moveMainWindowToDisplay(teacherDisplay);
      }

      if (args.openVpiWindow !== false && studentDisplay) {
        const singleScreenPreview = sorted.length < 2;
        openOrPositionProjectorWindow(studentDisplay, singleScreenPreview);
      }

      return buildDisplaysSnapshot();
    }
  );

  ipcMain.handle('vpi:close', () => {
    closeProjectorWindow();
    return buildDisplaysSnapshot();
  });

  ipcMain.handle('vpi:syncState', (_event, state: unknown) => {
    lastVpiState = state;
    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.webContents.send('vpi-state', state);
    }
    return true;
  });

  ipcMain.handle('vpi:requestState', () => {
    return lastVpiState;
  });

  // Mises à jour 1-clic depuis GitHub Releases (sans Git ni Node chez l'enseignante)
  ipcMain.handle('updater:getStatus', () => {
    return updater.getUpdaterStatus();
  });

  ipcMain.handle('updater:check', async () => {
    return updater.checkForUiUpdate();
  });

  ipcMain.handle('updater:install', async () => {
    const result = await updater.downloadAndInstallUiUpdate();
    if (result.ok) {
      setTimeout(() => reloadAllWindows(), 150);
    }
    return result;
  });

  ipcMain.handle('updater:importZip', async () => {
    const picked = await dialog.showOpenDialog({
      title: 'Choisir un pack de mise à jour (.zip)',
      filters: [{ name: 'Pack de mise à jour ZIP', extensions: ['zip'] }],
      properties: ['openFile'],
    });
    if (picked.canceled || picked.filePaths.length === 0) {
      return { ok: false, canceled: true, status: updater.getUpdaterStatus() };
    }
    const zipBuffer = fs.readFileSync(picked.filePaths[0]);
    const result = await updater.installUiUpdateFromBuffer(zipBuffer, {
      commitMessage: `Importé depuis ${path.basename(picked.filePaths[0])}`,
    });
    if (result.ok) {
      setTimeout(() => reloadAllWindows(), 150);
    }
    return result;
  });

  ipcMain.handle('updater:rollback', () => {
    const res = updater.rollbackUiUpdate();
    if (res.ok) {
      setTimeout(() => reloadAllWindows(), 150);
    }
    return res;
  });
}

app.whenReady().then(() => {
  storage.getDataDir();
  registerProtocol();
  registerIpcHandlers();
  mainWindow = createMainWindow();

  screen.on('display-added', notifyDisplaysChanged);
  screen.on('display-removed', notifyDisplaysChanged);
  screen.on('display-metrics-changed', notifyDisplaysChanged);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
