import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import JSZip from 'jszip';

export type PackKind = 'workspace' | 'day' | 'session';

export interface ClassePackManifest {
  format: 'poste-de-pilotage-pack';
  version: 1;
  kind: PackKind;
  exportedAt: string;
  label: string;
  payload: unknown;
}

export interface PackExportSummary {
  filePath: string;
  assetCount: number;
  sizeBytes: number;
}

export interface PackImportSummary {
  kind: PackKind;
  label: string;
  payload: unknown;
  importedAssets: number;
}

export interface ImportedAssetDescriptor {
  storedFileName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'pdf' | 'image';
}

export interface StorageInfo {
  dataDir: string;
  assetsDir: string;
  assetCount: number;
  totalBytes: number;
}

interface AppSettings {
  dataDir: string;
}

const MIME_BY_EXT: Record<string, { mimeType: string; kind: 'pdf' | 'image' }> = {
  '.pdf': { mimeType: 'application/pdf', kind: 'pdf' },
  '.png': { mimeType: 'image/png', kind: 'image' },
  '.jpg': { mimeType: 'image/jpeg', kind: 'image' },
  '.jpeg': { mimeType: 'image/jpeg', kind: 'image' },
  '.webp': { mimeType: 'image/webp', kind: 'image' },
  '.gif': { mimeType: 'image/gif', kind: 'image' },
  '.svg': { mimeType: 'image/svg+xml', kind: 'image' },
};

function getSettingsFilePath(): string {
  return path.join(app.getPath('userData'), 'app-settings.json');
}

function getDefaultDataDir(): string {
  return path.join(app.getPath('documents'), 'PosteDePilotageClasse');
}

function sanitizeFileName(name: string): string {
  const base = path.basename(name);
  const ext = path.extname(base);
  const stem = base.slice(0, base.length - ext.length);
  const safeStem = stem
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'fichier';
  const safeExt = ext.toLowerCase();
  return `${safeStem}${safeExt}`;
}

export function ensureDataDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
}

export function getDataDir(): string {
  const settingsPath = getSettingsFilePath();
  let dataDir = getDefaultDataDir();

  try {
    if (fs.existsSync(settingsPath)) {
      const raw = fs.readFileSync(settingsPath, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      if (typeof parsed.dataDir === 'string' && parsed.dataDir.trim().length > 0) {
        dataDir = path.resolve(parsed.dataDir);
      }
    }
  } catch {
    dataDir = getDefaultDataDir();
  }

  ensureDataDir(dataDir);
  return dataDir;
}

export function setDataDir(newDir: string): string {
  const resolved = path.resolve(newDir);
  ensureDataDir(resolved);
  const settingsDir = path.dirname(getSettingsFilePath());
  fs.mkdirSync(settingsDir, { recursive: true });
  const tmpPath = `${getSettingsFilePath()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify({ dataDir: resolved }, null, 2), 'utf-8');
  fs.renameSync(tmpPath, getSettingsFilePath());
  return resolved;
}

export function getAssetsDir(): string {
  const dataDir = getDataDir();
  return path.join(dataDir, 'assets');
}

export function resolveAssetPath(storedFileName: string): string {
  const safeName = path.basename(storedFileName);
  return path.join(getAssetsDir(), safeName);
}

export function loadWorkspace(): unknown | null {
  const workspacePath = path.join(getDataDir(), 'workspace.json');
  if (!fs.existsSync(workspacePath)) {
    return null;
  }
  const raw = fs.readFileSync(workspacePath, 'utf-8');
  return JSON.parse(raw);
}

export function saveWorkspace(data: unknown): void {
  const dataDir = getDataDir();
  ensureDataDir(dataDir);
  const workspacePath = path.join(dataDir, 'workspace.json');
  const tmpPath = `${workspacePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, workspacePath);
}

function buildUniqueStoredName(originalName: string): string {
  const safeName = sanitizeFileName(originalName);
  const stamp = Date.now().toString(36);
  const rand = crypto.randomBytes(3).toString('hex');
  return `${stamp}_${rand}_${safeName}`;
}

export function importFileFromPath(sourcePath: string): ImportedAssetDescriptor {
  const ext = path.extname(sourcePath).toLowerCase();
  const typeInfo = MIME_BY_EXT[ext];
  if (!typeInfo) {
    throw new Error(`Format non pris en charge (${ext || 'inconnu'}). Formats acceptés : PDF, PNG, JPG, WEBP, GIF, SVG.`);
  }

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Fichier introuvable : ${sourcePath}`);
  }

  const originalName = path.basename(sourcePath);
  const storedFileName = buildUniqueStoredName(originalName);
  const destPath = resolveAssetPath(storedFileName);

  ensureDataDir(getDataDir());
  fs.copyFileSync(sourcePath, destPath);
  const stat = fs.statSync(destPath);

  return {
    storedFileName,
    originalName,
    mimeType: typeInfo.mimeType,
    sizeBytes: stat.size,
    kind: typeInfo.kind,
  };
}

export function importFileFromBuffer(
  originalName: string,
  mimeType: string,
  bytes: Uint8Array
): ImportedAssetDescriptor {
  let ext = path.extname(originalName).toLowerCase();
  if (!ext && mimeType === 'application/pdf') {
    ext = '.pdf';
  }
  const typeInfo = MIME_BY_EXT[ext];
  if (!typeInfo) {
    throw new Error(`Format non pris en charge (${originalName}). Formats acceptés : PDF, PNG, JPG, WEBP, GIF, SVG.`);
  }

  const storedFileName = buildUniqueStoredName(originalName);
  const destPath = resolveAssetPath(storedFileName);

  ensureDataDir(getDataDir());
  fs.writeFileSync(destPath, Buffer.from(bytes));

  return {
    storedFileName,
    originalName: path.basename(originalName),
    mimeType: typeInfo.mimeType,
    sizeBytes: bytes.byteLength,
    kind: typeInfo.kind,
  };
}

export function readAssetBuffer(storedFileName: string): Uint8Array {
  const target = resolveAssetPath(storedFileName);
  if (!fs.existsSync(target)) {
    throw new Error(`Fichier introuvable sur le disque : ${storedFileName}`);
  }
  const buf = fs.readFileSync(target);
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

export function deleteAsset(storedFileName: string): void {
  const target = resolveAssetPath(storedFileName);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
}

export function getStorageInfo(): StorageInfo {
  const dataDir = getDataDir();
  const assetsDir = path.join(dataDir, 'assets');
  let assetCount = 0;
  let totalBytes = 0;

  if (fs.existsSync(assetsDir)) {
    const entries = fs.readdirSync(assetsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && !entry.name.startsWith('.')) {
        assetCount += 1;
        const stat = fs.statSync(path.join(assetsDir, entry.name));
        totalBytes += stat.size;
      }
    }
  }

  return {
    dataDir,
    assetsDir,
    assetCount,
    totalBytes,
  };
}

function collectStoredFileNames(node: unknown, out: Set<string>): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectStoredFileNames(item, out);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (
    typeof record.storedFileName === 'string' &&
    record.storedFileName.trim().length > 0
  ) {
    out.add(path.basename(record.storedFileName));
  }

  for (const val of Object.values(record)) {
    if (val && typeof val === 'object') {
      collectStoredFileNames(val, out);
    }
  }
}

function remapStoredFileNames(node: unknown, map: Map<string, string>): unknown {
  if (Array.isArray(node)) {
    return node.map((item) => remapStoredFileNames(item, map));
  }
  if (!node || typeof node !== 'object') {
    return node;
  }

  const record = node as Record<string, unknown>;
  const cloned: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    if (key === 'storedFileName' && typeof val === 'string') {
      const base = path.basename(val);
      cloned[key] = map.get(base) ?? base;
    } else {
      cloned[key] = remapStoredFileNames(val, map);
    }
  }
  return cloned;
}

export async function exportPackToFile(
  destPath: string,
  args: { kind: PackKind; label: string; payload: unknown }
): Promise<PackExportSummary> {
  const zip = new JSZip();
  const manifest: ClassePackManifest = {
    format: 'poste-de-pilotage-pack',
    version: 1,
    kind: args.kind,
    exportedAt: new Date().toISOString(),
    label: args.label,
    payload: args.payload,
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  const storedNames = new Set<string>();
  collectStoredFileNames(args.payload, storedNames);

  let assetCount = 0;
  for (const storedName of storedNames) {
    const assetPath = resolveAssetPath(storedName);
    if (fs.existsSync(assetPath)) {
      const buf = fs.readFileSync(assetPath);
      zip.file(`assets/${storedName}`, buf);
      assetCount += 1;
    }
  }

  const zipBuffer = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const tmpPath = `${destPath}.tmp`;
  fs.writeFileSync(tmpPath, zipBuffer);
  fs.renameSync(tmpPath, destPath);

  return {
    filePath: destPath,
    assetCount,
    sizeBytes: zipBuffer.byteLength,
  };
}

export async function importPackFromFile(sourcePath: string): Promise<PackImportSummary> {
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Fichier introuvable : ${sourcePath}`);
  }

  const rawZip = fs.readFileSync(sourcePath);
  const zip = await JSZip.loadAsync(rawZip);
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error("Ce fichier n'est pas un pack Poste de pilotage valide (manifest.json absent).");
  }

  const manifestText = await manifestFile.async('string');
  const manifest = JSON.parse(manifestText) as Partial<ClassePackManifest>;

  if (
    manifest.format !== 'poste-de-pilotage-pack' ||
    (manifest.kind !== 'workspace' && manifest.kind !== 'day' && manifest.kind !== 'session') ||
    !manifest.payload
  ) {
    throw new Error('Format de pack non reconnu ou corrompu.');
  }

  const referenced = new Set<string>();
  collectStoredFileNames(manifest.payload, referenced);

  ensureDataDir(getDataDir());
  const remap = new Map<string, string>();
  let importedAssets = 0;

  for (const oldStoredName of referenced) {
    const zipEntry = zip.file(`assets/${oldStoredName}`);
    if (!zipEntry) continue;

    const bytes = await zipEntry.async('nodebuffer');
    // Extraire le nom d'origine après "<stamp>_<rand>_" si présent
    const stripped = oldStoredName.replace(/^[a-z0-9]+_[a-f0-9]{6}_/i, '');
    const newStoredName = buildUniqueStoredName(stripped || oldStoredName);
    const destAssetPath = resolveAssetPath(newStoredName);

    fs.writeFileSync(destAssetPath, bytes);
    remap.set(oldStoredName, newStoredName);
    importedAssets += 1;
  }

  const remappedPayload = remapStoredFileNames(manifest.payload, remap);

  return {
    kind: manifest.kind,
    label: typeof manifest.label === 'string' ? manifest.label : 'Pack importé',
    payload: remappedPayload,
    importedAssets,
  };
}
