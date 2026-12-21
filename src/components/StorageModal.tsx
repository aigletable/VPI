import {
  Archive,
  CheckCircle2,
  ExternalLink,
  FolderOpen,
  HardDrive,
  PackageOpen,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { formatBytes, revealPath } from '../services/storageClient';
import type { PackKind } from '../types/electron';
import type { StorageInfo, WorkspaceData } from '../types/workspace';
import { Modal } from './ui/Modal';

interface StorageModalProps {
  isOpen: boolean;
  info: StorageInfo | null;
  activeDayLabel: string;
  activeSessionTitle: string | null;
  busy: boolean;
  lastExportSummary: {
    filePath: string;
    assetCount: number;
    sizeBytes: number;
  } | null;
  pendingWorkspaceImport: {
    label: string;
    importedAssets: number;
    workspace: WorkspaceData;
  } | null;
  onClose: () => void;
  onOpenFolder: () => void;
  onChooseFolder: () => void;
  onExportPack: (kind: PackKind) => void;
  onImportPack: () => void;
  onResolvePendingWorkspaceImport: (strategy: 'merge' | 'replace' | 'cancel') => void;
}

export function StorageModal({
  isOpen,
  info,
  activeDayLabel,
  activeSessionTitle,
  busy,
  lastExportSummary,
  pendingWorkspaceImport,
  onClose,
  onOpenFolder,
  onChooseFolder,
  onExportPack,
  onImportPack,
  onResolvePendingWorkspaceImport,
}: StorageModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Dossier local & Transfert Maison ↔ Classe"
      subtitle="Vos fichiers restent sur votre disque dur et sont exportables en .classe.zip"
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center shrink-0">
          <HardDrive className="w-5 h-5" />
        </div>
      }
      maxWidthClass="max-w-2xl"
      bodyClassName="p-5 sm:p-6 space-y-5 overflow-y-auto"
    >
          {/* Section 1 : Transfert portable .classe.zip */}
          <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-indigo-950 flex items-center gap-2">
                  <Archive className="w-4 h-4 text-indigo-600" />
                  <span>Préparer à la maison & Transférer (.classe.zip)</span>
                </h3>
                <p className="text-xs text-indigo-900/80 mt-0.5">
                  Regroupe vos séances, PDF, images, caches graphiques, textes cursifs et réglages
                  dans un seul fichier portable (clé USB, mail, Drive).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => onExportPack('workspace')}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5 text-indigo-600" />
                <span>Exporter toute la semaine</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => onExportPack('day')}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5 text-indigo-600" />
                <span>Exporter « {activeDayLabel} »</span>
              </button>

              <button
                type="button"
                disabled={busy || !activeSessionTitle}
                onClick={() => onExportPack('session')}
                className="px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-900 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <Archive className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  {activeSessionTitle
                    ? `Séance « ${
                        activeSessionTitle.length > 22
                          ? `${activeSessionTitle.slice(0, 22)}…`
                          : activeSessionTitle
                      } »`
                    : 'Séance active'}
                </span>
              </button>
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={onImportPack}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2451B2] hover:bg-[#1D4294] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <PackageOpen className="w-4 h-4" />
                <span>{busy ? 'Traitement en cours…' : 'Importer un pack (.classe.zip)'}</span>
              </button>
            </div>

            {lastExportSummary && (
              <div className="rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-xs text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Pack enregistré ({lastExportSummary.assetCount} fichier
                    {lastExportSummary.assetCount > 1 ? 's' : ''},{' '}
                    {formatBytes(lastExportSummary.sizeBytes)})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void revealPath(lastExportSummary.filePath)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Voir dans le Finder</span>
                </button>
              </div>
            )}

            {pendingWorkspaceImport && (
              <div className="rounded-xl bg-amber-50 border border-amber-300 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-amber-950">
                  Le pack « {pendingWorkspaceImport.label} » contient une semaine complète (
                  {pendingWorkspaceImport.workspace.days.length} jour
                  {pendingWorkspaceImport.workspace.days.length > 1 ? 's' : ''},{' '}
                  {pendingWorkspaceImport.importedAssets} fichier
                  {pendingWorkspaceImport.importedAssets > 1 ? 's' : ''}). Comment l&apos;importer ?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onResolvePendingWorkspaceImport('merge')}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Ajouter les jours à ma semaine
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolvePendingWorkspaceImport('replace')}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Remplacer toute ma semaine
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolvePendingWorkspaceImport('cancel')}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Section 2 : Dossier local sur le disque */}
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-sm text-emerald-950">
              <p className="font-bold">Stockage direct sur votre disque dur</p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Vos 200–300 PDF restent de vrais fichiers dans ce dossier, jamais effacés par un
                vidage de cache navigateur.
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Dossier actif
              </div>
              <div className="mt-1 text-xs sm:text-sm font-mono font-semibold text-slate-900 break-all bg-white px-3 py-2 rounded-xl border border-slate-200">
                {info ? info.dataDir : 'Chargement…'}
              </div>
            </div>

            {info && (
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-white border border-slate-200 p-3">
                  <div className="text-xs font-semibold text-slate-500">Fichiers stockés</div>
                  <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {info.assetCount}
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-3">
                  <div className="text-xs font-semibold text-slate-500">Espace utilisé</div>
                  <div className="text-xl font-extrabold text-slate-900 mt-0.5">
                    {formatBytes(info.totalBytes)}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenFolder}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Ouvrir dans le Finder</span>
            </button>

            <button
              type="button"
              onClick={onChooseFolder}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EFECE5] hover:bg-[#E6E1D8] text-[#1A2230] text-sm font-medium flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Changer de dossier…</span>
            </button>
          </div>
    </Modal>
  );
}
