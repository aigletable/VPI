import { app, net } from 'electron';
import JSZip from 'jszip';
import fs from 'node:fs';
import path from 'node:path';

export const GITHUB_OWNER = 'aigletable';
export const GITHUB_REPO = 'VPI';
export const REPO_URL = `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}`;
export const MANIFEST_URL = `${REPO_URL}/releases/download/ui-latest/manifest.json`;
export const BUNDLE_URL = `${REPO_URL}/releases/download/ui-latest/ui-bundle.zip`;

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
  error?: string;
}

interface InstalledMeta {
  buildId: string;
  appVersion?: string;
  commitShort?: string;
  commitMessage?: string;
  installedAt: string;
}

function getUpdatesRoot(): string {
  return path.join(app.getPath('userData'), 'ui-updates');
}

function getCurrentDir(): string {
  return path.join(getUpdatesRoot(), 'current');
}

function getPreviousDir(): string {
  return path.join(getUpdatesRoot(), 'previous');
}

function getStagingDir(): string {
  return path.join(getUpdatesRoot(), 'staging');
}

function readInstalledMeta(): InstalledMeta | null {
  try {
    const metaPath = path.join(getCurrentDir(), 'meta.json');
    if (!fs.existsSync(metaPath)) return null;
    const raw = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Partial<InstalledMeta>;
    if (!raw || typeof raw.buildId !== 'string') return null;
    return {
      buildId: raw.buildId,
      appVersion: typeof raw.appVersion === 'string' ? raw.appVersion : undefined,
      commitShort: typeof raw.commitShort === 'string' ? raw.commitShort : undefined,
      commitMessage: typeof raw.commitMessage === 'string' ? raw.commitMessage : undefined,
      installedAt:
        typeof raw.installedAt === 'string' ? raw.installedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function resolveRendererIndexHtml(defaultDistIndexPath: string): {
  indexPath: string;
  isCustomBundle: boolean;
} {
  try {
    const customIndex = path.join(getCurrentDir(), 'index.html');
    if (fs.existsSync(customIndex)) {
      const stat = fs.statSync(customIndex);
      if (stat.isFile() && stat.size > 100) {
        return { indexPath: customIndex, isCustomBundle: true };
      }
    }
  } catch {
    // Fallback silencieux vers le bundle intégré
  }
  return { indexPath: defaultDistIndexPath, isCustomBundle: false };
}

export function getUpdaterStatus(): UiUpdateStatus {
  const customExists = fs.existsSync(path.join(getCurrentDir(), 'index.html'));
  const prevExists = fs.existsSync(path.join(getPreviousDir(), 'index.html'));
  const meta = customExists ? readInstalledMeta() : null;

  return {
    appVersion: app.getVersion(),
    installedBuildId: meta?.buildId ?? null,
    installedCommit: meta?.commitShort ?? null,
    installedNotes: meta?.commitMessage ?? null,
    installedAt: meta?.installedAt ?? null,
    usingDownloadedBundle: customExists,
    canRollback: customExists || prevExists,
    repoUrl: REPO_URL,
    isDevMode: Boolean(process.env.VITE_DEV_SERVER_URL),
  };
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await net.fetch(url, {
      signal: controller.signal,
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

function validateManifest(raw: unknown): UiUpdateManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.buildId !== 'string' || !obj.buildId.trim()) return null;
  return {
    buildId: obj.buildId.trim(),
    appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : app.getVersion(),
    commitShort: typeof obj.commitShort === 'string' ? obj.commitShort : obj.buildId.slice(0, 7),
    commitMessage:
      typeof obj.commitMessage === 'string' && obj.commitMessage.trim()
        ? obj.commitMessage.trim()
        : 'Améliorations et corrections.',
    publishedAt:
      typeof obj.publishedAt === 'string' ? obj.publishedAt : new Date().toISOString(),
    bundleUrl:
      typeof obj.bundleUrl === 'string' && obj.bundleUrl.startsWith('https://')
        ? obj.bundleUrl
        : BUNDLE_URL,
    sizeBytes: typeof obj.sizeBytes === 'number' ? obj.sizeBytes : undefined,
  };
}

export async function checkForUiUpdate(): Promise<UiUpdateCheckResult> {
  const status = getUpdaterStatus();
  try {
    const res = await fetchWithTimeout(`${MANIFEST_URL}?t=${Date.now()}`, 10_000);
    if (res.status === 404) {
      return {
        ok: false,
        hasUpdate: false,
        status,
        error:
          "Aucune mise à jour n’a encore été publiée sur GitHub (la release « ui-latest » n’existe pas encore).",
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        hasUpdate: false,
        status,
        error: `Impossible de contacter le serveur de mise à jour (code ${res.status}).`,
      };
    }

    const json = await res.json();
    const manifest = validateManifest(json);
    if (!manifest) {
      return {
        ok: false,
        hasUpdate: false,
        status,
        error: 'Le fichier de mise à jour publié sur GitHub est invalide.',
      };
    }

    const hasUpdate = manifest.buildId !== status.installedBuildId;
    return {
      ok: true,
      hasUpdate,
      status,
      manifest,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const offline = /abort|timeout|ENOTFOUND|ERR_INTERNET|ERR_NAME_NOT_RESOLVED|network/i.test(msg);
    return {
      ok: false,
      hasUpdate: false,
      status,
      error: offline
        ? 'Pas de connexion Internet pour vérifier les mises à jour. Votre application fonctionne normalement hors ligne.'
        : `Erreur lors de la vérification : ${msg}`,
    };
  }
}

export async function installUiUpdateFromBuffer(
  zipBuffer: Buffer,
  meta: Partial<UiUpdateManifest> = {}
): Promise<UiUpdateInstallResult> {
  const rootDir = getUpdatesRoot();
  const stagingDir = getStagingDir();
  const currentDir = getCurrentDir();
  const previousDir = getPreviousDir();

  try {
    fs.mkdirSync(rootDir, { recursive: true });
    fs.rmSync(stagingDir, { recursive: true, force: true });
    fs.mkdirSync(stagingDir, { recursive: true });

    const zip = await JSZip.loadAsync(zipBuffer);
    const resolvedStagingRoot = path.resolve(stagingDir) + path.sep;
    let extractedFiles = 0;

    const entries = Object.values(zip.files);
    for (const entry of entries) {
      if (entry.dir) continue;
      // Normaliser et bloquer toute tentative de zip-slip
      const normalizedRel = entry.name.replace(/\\/g, '/').replace(/^\/+/, '');
      if (!normalizedRel || normalizedRel.includes('..')) {
        throw new Error(`Chemin invalide dans le pack : ${entry.name}`);
      }
      const targetPath = path.resolve(stagingDir, normalizedRel);
      if (!targetPath.startsWith(resolvedStagingRoot)) {
        throw new Error(`Chemin non autorisé dans le pack : ${entry.name}`);
      }
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      const content = await entry.async('nodebuffer');
      fs.writeFileSync(targetPath, content);
      extractedFiles++;
    }

    const stagingIndex = path.join(stagingDir, 'index.html');
    if (!fs.existsSync(stagingIndex) || extractedFiles < 2) {
      throw new Error('Pack de mise à jour incomplet (index.html ou ressources manquants).');
    }

    const installedMeta: InstalledMeta = {
      buildId: meta.buildId || `zip_${Date.now()}`,
      appVersion: meta.appVersion || app.getVersion(),
      commitShort: meta.commitShort || 'local',
      commitMessage: meta.commitMessage || 'Mise à jour installée depuis un fichier .zip',
      installedAt: new Date().toISOString(),
    };
    fs.writeFileSync(path.join(stagingDir, 'meta.json'), JSON.stringify(installedMeta, null, 2));

    // Bascule atomique avec sauvegarde dans previous/
    if (fs.existsSync(currentDir)) {
      fs.rmSync(previousDir, { recursive: true, force: true });
      fs.renameSync(currentDir, previousDir);
    }
    fs.renameSync(stagingDir, currentDir);

    const manifestOut: UiUpdateManifest = {
      buildId: installedMeta.buildId,
      appVersion: installedMeta.appVersion || app.getVersion(),
      commitShort: installedMeta.commitShort || 'local',
      commitMessage: installedMeta.commitMessage || '',
      publishedAt: meta.publishedAt || installedMeta.installedAt,
      bundleUrl: meta.bundleUrl || BUNDLE_URL,
      sizeBytes: zipBuffer.byteLength,
    };

    return {
      ok: true,
      status: getUpdaterStatus(),
      manifest: manifestOut,
    };
  } catch (err) {
    try {
      fs.rmSync(stagingDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup error
    }
    return {
      ok: false,
      status: getUpdaterStatus(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function downloadAndInstallUiUpdate(): Promise<UiUpdateInstallResult> {
  const check = await checkForUiUpdate();
  if (!check.ok || !check.manifest) {
    return {
      ok: false,
      status: getUpdaterStatus(),
      error: check.error || 'Impossible de récupérer les informations de mise à jour.',
    };
  }

  try {
    const url = check.manifest.bundleUrl || BUNDLE_URL;
    const res = await fetchWithTimeout(`${url}?t=${Date.now()}`, 45_000);
    if (!res.ok) {
      return {
        ok: false,
        status: getUpdaterStatus(),
        error: `Téléchargement interrompu (code ${res.status}). Réessayez plus tard.`,
      };
    }

    const arrayBuf = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.byteLength < 1024) {
      return {
        ok: false,
        status: getUpdaterStatus(),
        error: 'Le fichier téléchargé semble incomplet.',
      };
    }

    return await installUiUpdateFromBuffer(buffer, check.manifest);
  } catch (err) {
    return {
      ok: false,
      status: getUpdaterStatus(),
      error: `Échec du téléchargement : ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function rollbackUiUpdate(): { ok: boolean; restoredTo: 'previous' | 'builtin' } {
  const currentDir = getCurrentDir();
  const previousDir = getPreviousDir();

  try {
    if (fs.existsSync(path.join(previousDir, 'index.html'))) {
      fs.rmSync(currentDir, { recursive: true, force: true });
      fs.renameSync(previousDir, currentDir);
      return { ok: true, restoredTo: 'previous' };
    }
    fs.rmSync(currentDir, { recursive: true, force: true });
    return { ok: true, restoredTo: 'builtin' };
  } catch {
    return { ok: false, restoredTo: 'builtin' };
  }
}
