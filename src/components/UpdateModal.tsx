import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FolderArchive,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import * as storageClient from '../services/storageClient';
import type { UiUpdateManifest, UiUpdateStatus } from '../types/electron';
import { Modal } from './ui/Modal';

interface UpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdateAvailabilityChange?: (available: boolean) => void;
  onToast?: (kind: 'info' | 'error', text: string) => void;
}

export function UpdateModal({
  isOpen,
  onClose,
  onUpdateAvailabilityChange,
  onToast,
}: UpdateModalProps) {
  const [status, setStatus] = useState<UiUpdateStatus | null>(null);
  const [manifest, setManifest] = useState<UiUpdateManifest | null>(null);
  const [hasUpdate, setHasUpdate] = useState(false);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [upToDateConfirmed, setUpToDateConfirmed] = useState(false);

  const runCheck = useCallback(
    async (silent = false) => {
      if (!storageClient.isElectronEnvironment()) return;
      setChecking(true);
      if (!silent) {
        setErrorText(null);
        setUpToDateConfirmed(false);
      }
      try {
        const res = await storageClient.checkUiUpdate();
        setStatus(res.status);
        if (res.ok && res.manifest) {
          setManifest(res.manifest);
          setHasUpdate(res.hasUpdate);
          onUpdateAvailabilityChange?.(res.hasUpdate);
          if (!res.hasUpdate && !silent) {
            setUpToDateConfirmed(true);
          }
          setErrorText(null);
        } else {
          setHasUpdate(false);
          onUpdateAvailabilityChange?.(false);
          if (!silent) {
            setErrorText(res.error || 'Vérification impossible pour le moment.');
          }
        }
      } catch (err) {
        if (!silent) {
          setErrorText(err instanceof Error ? err.message : String(err));
        }
      } finally {
        setChecking(false);
      }
    },
    [onUpdateAvailabilityChange]
  );

  useEffect(() => {
    if (!isOpen || !storageClient.isElectronEnvironment()) return;
    void storageClient.getUpdaterStatus().then((st) => {
      setStatus(st);
      if (!st.isDevMode) {
        void runCheck(true);
      }
    });
  }, [isOpen, runCheck]);

  const handleInstall = async () => {
    setInstalling(true);
    setErrorText(null);
    try {
      const res = await storageClient.installUiUpdate();
      if (res.ok) {
        onUpdateAvailabilityChange?.(false);
        onToast?.('info', 'Mise à jour installée — rechargement de l’application…');
        onClose();
      } else {
        setErrorText(res.error || 'La mise à jour n’a pas pu être installée.');
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setInstalling(false);
    }
  };

  const handleImportZip = async () => {
    setInstalling(true);
    setErrorText(null);
    try {
      const res = await storageClient.importUiUpdateZip();
      if (res.canceled) return;
      if (res.ok) {
        onUpdateAvailabilityChange?.(false);
        onToast?.('info', 'Mise à jour installée depuis le fichier .zip — rechargement…');
        onClose();
      } else {
        setErrorText(res.error || 'Le fichier .zip n’a pas pu être installé.');
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setInstalling(false);
    }
  };

  const handleRollback = async () => {
    setInstalling(true);
    setErrorText(null);
    try {
      const res = await storageClient.rollbackUiUpdate();
      if (res.ok) {
        onToast?.(
          'info',
          res.restoredTo === 'previous'
            ? 'Retour à la version précédente effectué.'
            : 'Retour à la version d’origine effectué.'
        );
        onClose();
      } else {
        setErrorText('Impossible de restaurer la version précédente.');
      }
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : String(err));
    } finally {
      setInstalling(false);
    }
  };

  const busy = checking || installing;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mises à jour de l’application"
      subtitle="Rien à installer ni à paramétrer : vos séances, PDF et élèves restent intacts."
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center shrink-0">
          <Download className="w-5 h-5" />
        </div>
      }
      maxWidthClass="max-w-lg"
      bodyClassName="p-5 sm:p-6 space-y-4 overflow-y-auto"
    >
      {/* Version actuelle */}
      <div className="rounded-xl bg-[#FBF9F5] border border-[#E6E1D8] p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#7C8799]">Version installée</div>
          <div className="text-sm font-semibold text-[#1A2230] tabular-nums">
            Poste CE2 v{status?.appVersion ?? '0.1.0'}
            {status?.installedCommit ? ` · ${status.installedCommit}` : ''}
          </div>
          {status?.installedNotes && (
            <div className="text-xs text-[#535E70] mt-0.5 truncate">
              {status.installedNotes}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void runCheck(false)}
          className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] disabled:opacity-50 text-xs font-medium text-[#1A2230] flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
        >
          {checking ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2451B2]" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" />
          )}
          <span>{checking ? 'Vérification…' : 'Vérifier'}</span>
        </button>
      </div>

      {/* Mode développement */}
      {status?.isDevMode && (
        <div className="rounded-xl bg-[#FDF4E6] border border-[#B86B11]/25 px-3.5 py-2.5 text-xs text-[#B86B11]">
          Mode développement actif : l’interface se recharge déjà automatiquement depuis votre
          code local.
        </div>
      )}

      {/* Nouvelle mise à jour disponible */}
      {hasUpdate && manifest && (
        <div className="rounded-xl bg-[#EDF2FC] border border-[#C5D6F7] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[#1D4294]">
                Nouvelle mise à jour disponible
              </div>
              <div className="text-xs text-[#535E70] mt-0.5 tabular-nums">
                Publiée le {new Date(manifest.publishedAt).toLocaleDateString('fr-FR')}
                {manifest.sizeBytes
                  ? ` · ${storageClient.formatBytes(manifest.sizeBytes)}`
                  : ''}
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-white border border-[#C5D6F7]/70 px-3 py-2 text-xs text-[#1A2230]">
            {manifest.commitMessage}
          </div>

          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstall()}
            className="w-full min-h-[42px] px-4 py-2.5 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {installing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>
              {installing
                ? 'Installation et rechargement…'
                : 'Installer la mise à jour'}
            </span>
          </button>
        </div>
      )}

      {/* À jour */}
      {upToDateConfirmed && !hasUpdate && !errorText && (
        <div className="rounded-xl bg-[#EAF6F0] border border-[#1D7A52]/25 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-[#1D7A52]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Votre application est déjà à jour.</span>
        </div>
      )}

      {/* Message d'erreur / hors ligne */}
      {errorText && (
        <div className="rounded-xl bg-[#FDEEEE] border border-[#C23B3B]/25 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#C23B3B]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorText}</span>
        </div>
      )}

      {/* Rassurance données */}
      <div className="rounded-xl bg-[#EAF6F0]/70 border border-[#1D7A52]/20 p-3 flex items-start gap-2.5 text-xs text-[#1D7A52]">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          Vos données sont enregistrées séparément dans votre dossier local. Mettre à jour
          l’application ne supprime jamais vos séances, PDF, élèves ou évaluations.
        </span>
      </div>

      {/* Options de secours : ZIP clé USB & retour arrière */}
      <div className="pt-2 border-t border-[#E6E1D8] flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleImportZip()}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#EFECE5] hover:bg-[#E6E1D8] disabled:opacity-50 text-xs font-medium text-[#1A2230] flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <FolderArchive className="w-3.5 h-3.5 text-[#535E70]" />
          <span>Importer un pack (.zip)</span>
        </button>

        {status?.usingDownloadedBundle && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRollback()}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#FDEEEE] hover:text-[#C23B3B] disabled:opacity-50 text-xs font-medium text-[#535E70] flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Version précédente</span>
          </button>
        )}
      </div>
    </Modal>
  );
}
