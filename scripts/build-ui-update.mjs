import JSZip from 'jszip';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const outDir = path.join(rootDir, 'updates');

const REPO_URL = 'https://github.com/aigletable/VPI';
const BUNDLE_URL = `${REPO_URL}/releases/download/ui-latest/ui-bundle.zip`;

function safeGit(cmd) {
  try {
    return execSync(cmd, { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function addDirToZip(zip, dirPath, basePath = '') {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const absPath = path.join(dirPath, entry.name);
    const relPath = basePath ? `${basePath}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      addDirToZip(zip, absPath, relPath);
    } else if (entry.isFile()) {
      zip.file(relPath, fs.readFileSync(absPath));
    }
  }
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('[build-ui-update] dist/index.html introuvable. Lancez d’abord npm run build:web.');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const notesArgIdx = process.argv.indexOf('--notes');
const cliNotes = notesArgIdx >= 0 ? process.argv[notesArgIdx + 1] : '';

const commitShort =
  process.env.GITHUB_SHA?.slice(0, 7) ||
  safeGit('git rev-parse --short HEAD') ||
  new Date().toISOString().slice(0, 10).replace(/-/g, '');
const commitMessage =
  cliNotes ||
  safeGit('git log -1 --pretty=%s') ||
  'Mise à jour de l’application Poste CE2';
const buildId = `${pkg.version}-${commitShort}-${Date.now()}`;

fs.mkdirSync(outDir, { recursive: true });

const zip = new JSZip();
addDirToZip(zip, distDir);
const zipBuffer = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 },
});

const zipPath = path.join(outDir, 'ui-bundle.zip');
fs.writeFileSync(zipPath, zipBuffer);

const manifest = {
  buildId,
  appVersion: pkg.version,
  commitShort,
  commitMessage,
  publishedAt: new Date().toISOString(),
  bundleUrl: BUNDLE_URL,
  sizeBytes: zipBuffer.byteLength,
};

const manifestPath = path.join(outDir, 'manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

console.log(
  `[build-ui-update] Pack généré : ${zipPath} (${(zipBuffer.byteLength / 1024).toFixed(0)} Ko) · commit=${commitShort}`
);
