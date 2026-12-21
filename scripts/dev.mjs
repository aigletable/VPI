import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const DEV_URL = 'http://127.0.0.1:5173';

function runStep(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: rootDir, stdio: 'inherit' });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(1000, () => {
        req.destroy();
        retry();
      });
    };
    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Serveur Vite inaccessible sur ${url} après ${timeoutMs}ms`));
        return;
      }
      setTimeout(check, 250);
    };
    check();
  });
}

await runStep(process.execPath, [path.join(__dirname, 'build-electron.mjs')]);

const viteBin = path.join(rootDir, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite');
const viteProc = spawn(viteBin, ['--port', '5173', '--strictPort'], {
  cwd: rootDir,
  stdio: 'inherit',
});

let electronProc = null;
let shuttingDown = false;

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (electronProc && !electronProc.killed) {
    electronProc.kill('SIGTERM');
  }
  if (viteProc && !viteProc.killed) {
    viteProc.kill('SIGTERM');
  }
  setTimeout(() => process.exit(exitCode), 150);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

viteProc.on('exit', (code) => {
  if (!shuttingDown) {
    console.error(`[dev] Vite s'est arrêté de façon inattendue (code ${code ?? 0}).`);
    shutdown(code ?? 1);
  }
});

try {
  await waitForServer(DEV_URL);
  console.log(`[dev] Vite prêt sur ${DEV_URL}, lancement d'Electron...`);

  const electronBin = path.join(
    rootDir,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'electron.cmd' : 'electron'
  );
  const electronEnv = {
    ...process.env,
    VITE_DEV_SERVER_URL: DEV_URL,
  };
  delete electronEnv.ELECTRON_RUN_AS_NODE;

  electronProc = spawn(electronBin, ['.'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: electronEnv,
  });

  electronProc.on('exit', (code) => {
    shutdown(code ?? 0);
  });
} catch (err) {
  console.error('[dev] Erreur au démarrage :', err);
  shutdown(1);
}
