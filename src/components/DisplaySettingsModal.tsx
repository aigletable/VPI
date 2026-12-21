import {
  ArrowLeftRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Monitor,
  MonitorPlay,
  RefreshCw,
  ScanEye,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { DisplayMode, DisplaysSnapshot } from '../types/workspace';
import { Modal } from './ui/Modal';

interface DisplaySettingsModalProps {
  isOpen: boolean;
  displayMode: DisplayMode;
  snapshot: DisplaysSnapshot | null;
  vpiBlackout: boolean;
  busy?: boolean;
  onClose: () => void;
  onChangeMode: (mode: DisplayMode) => void;
  onAssignTeacherDisplay: (displayId: number) => void;
  onAssignStudentDisplay: (displayId: number) => void;
  onSwapDisplays: () => void;
  onIdentifyDisplays: () => void;
  onToggleVpiWindow: () => void;
  onToggleVpiBlackout: () => void;
  onOpenSystemDisplaySettings: () => void;
  onRefreshDisplays: () => void;
}

export function DisplaySettingsModal({
  isOpen,
  displayMode,
  snapshot,
  vpiBlackout,
  busy = false,
  onClose,
  onChangeMode,
  onAssignTeacherDisplay,
  onAssignStudentDisplay,
  onSwapDisplays,
  onIdentifyDisplays,
  onToggleVpiWindow,
  onToggleVpiBlackout,
  onOpenSystemDisplaySettings,
  onRefreshDisplays,
}: DisplaySettingsModalProps) {
  const displays = snapshot?.displays ?? [];
  const hasMultipleScreens = displays.length >= 2;
  const vpiOpen = Boolean(snapshot?.vpiOpen);
  const isMac = snapshot?.platform === 'darwin';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Écrans & Projection VPI"
      subtitle="Choisissez entre Double écran séparé (recommandé) ou Recopiage d’écran"
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#2451B2] text-white flex items-center justify-center shrink-0">
          <MonitorPlay className="w-5 h-5" />
        </div>
      }
      maxWidthClass="max-w-3xl"
      bodyClassName="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6"
    >
          {/* 1. Sélecteur de mode */}
          <section className="space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              1. Mode d&apos;affichage
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Double écran */}
              <button
                type="button"
                disabled={busy}
                onClick={() => onChangeMode('dual')}
                className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col gap-2 ${
                  displayMode === 'dual'
                    ? 'border-indigo-600 bg-indigo-50/70 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MonitorPlay
                      className={`w-5 h-5 ${
                        displayMode === 'dual' ? 'text-indigo-600' : 'text-slate-500'
                      }`}
                    />
                    <span className="font-extrabold text-sm text-slate-900">
                      Double écran (Étendu)
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-extrabold">
                    Recommandé
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Votre ordinateur reste votre{' '}
                  <strong className="text-slate-800">poste de pilotage privé</strong> (cahier
                  journal, élèves confidentiels…). Le VPI n&apos;affiche{' '}
                  <strong className="text-slate-800">que</strong> les supports pour la classe.
                </p>
                {displayMode === 'dual' && (
                  <div className="mt-auto pt-1 flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mode actif</span>
                  </div>
                )}
              </button>

              {/* Recopiage d'écran */}
              <button
                type="button"
                disabled={busy}
                onClick={() => onChangeMode('mirror')}
                className={`text-left p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col gap-2 ${
                  displayMode === 'mirror'
                    ? 'border-amber-500 bg-amber-50/70 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Monitor
                      className={`w-5 h-5 ${
                        displayMode === 'mirror' ? 'text-amber-600' : 'text-slate-500'
                      }`}
                    />
                    <span className="font-extrabold text-sm text-slate-900">
                      Recopiage d&apos;écran
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-extrabold">
                    Dépannage
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  La même image s&apos;affiche sur votre PC et sur le VPI. Utile en secours :
                  pensez à activer le mode{' '}
                  <strong className="text-slate-800">Classe (VPI)</strong> pour masquer les fiches
                  élèves.
                </p>
                {displayMode === 'mirror' && (
                  <div className="mt-auto pt-1 flex items-center gap-1.5 text-xs font-bold text-amber-700">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mode actif</span>
                  </div>
                )}
              </button>
            </div>
          </section>

          {/* 2. Attribution Écran Prof / Écran Élèves */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                2. Écrans détectés ({displays.length})
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onRefreshDisplays}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Actualiser</span>
                </button>

                <button
                  type="button"
                  onClick={onIdentifyDisplays}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="Affiche un grand numéro sur chaque écran pendant 2 secondes"
                >
                  <ScanEye className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Identifier les écrans</span>
                </button>

                {hasMultipleScreens && displayMode === 'dual' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onSwapDisplays}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Inverser Prof ↔ Élèves</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {displays.map((d) => {
                const isTeacher = d.id === snapshot?.teacherDisplayId;
                const isStudent = hasMultipleScreens && d.id === snapshot?.studentDisplayId;

                return (
                  <div
                    key={d.id}
                    className={`rounded-2xl border-2 p-4 transition-all ${
                      isStudent
                        ? 'border-emerald-500 bg-emerald-50/50'
                        : isTeacher
                        ? 'border-indigo-500 bg-indigo-50/50'
                        : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-slate-900">
                            Écran {d.index}
                          </span>
                          {d.isPrimary && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-bold">
                              Principal
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-slate-600 mt-0.5">
                          {d.label} · {d.bounds.width} × {d.bounds.height}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        {isTeacher && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                            Écran Prof
                          </span>
                        )}
                        {isStudent && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                            Écran Élèves (VPI)
                          </span>
                        )}
                      </div>
                    </div>

                    {hasMultipleScreens && displayMode === 'dual' && (
                      <div className="mt-3 pt-3 border-t border-slate-200/80 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy || isTeacher}
                          onClick={() => onAssignTeacherDisplay(d.id)}
                          className={`flex-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            isTeacher
                              ? 'bg-indigo-100 text-indigo-800 cursor-default'
                              : 'bg-white border border-slate-300 hover:bg-indigo-50 text-slate-800'
                          }`}
                        >
                          {isTeacher ? '✓ Écran Prof' : 'Mettre ici : Prof'}
                        </button>
                        <button
                          type="button"
                          disabled={busy || isStudent}
                          onClick={() => onAssignStudentDisplay(d.id)}
                          className={`flex-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            isStudent
                              ? 'bg-emerald-100 text-emerald-800 cursor-default'
                              : 'bg-white border border-slate-300 hover:bg-emerald-50 text-slate-800'
                          }`}
                        >
                          {isStudent ? '✓ Écran VPI' : 'Mettre ici : VPI'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Contrôles directs de la fenêtre VPI */}
            {displayMode === 'dual' && (
              <div className="p-4 rounded-2xl bg-slate-900 text-white flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-3 h-3 rounded-full shrink-0 ${
                      vpiOpen ? 'bg-emerald-400' : 'bg-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold">
                      {vpiOpen
                        ? hasMultipleScreens
                          ? 'Fenêtre Élèves (VPI) projetée sur le 2e écran'
                          : 'Fenêtre Élèves (VPI) ouverte en mode aperçu'
                        : 'Fenêtre Élèves (VPI) fermée'}
                    </div>
                    <div className="text-xs text-slate-300">
                      {hasMultipleScreens
                        ? 'Vos onglets Élèves et Cahier Journal ne sont jamais visibles côté VPI.'
                        : '1 seul écran détecté : vous pouvez quand même tester la 2e fenêtre en aperçu.'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {vpiOpen && (
                    <button
                      type="button"
                      onClick={onToggleVpiBlackout}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                        vpiBlackout
                          ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          : 'bg-white/15 text-white hover:bg-white/25'
                      }`}
                    >
                      {vpiBlackout ? (
                        <>
                          <Eye className="w-4 h-4" />
                          <span>Reprendre VPI</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-4 h-4" />
                          <span>Écran noir / Pause</span>
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={onToggleVpiWindow}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      vpiOpen
                        ? 'bg-rose-500 hover:bg-rose-600 text-white'
                        : 'bg-emerald-500 hover:bg-emerald-600 text-slate-950'
                    }`}
                  >
                    {vpiOpen ? 'Fermer le VPI' : 'Ouvrir l’écran Élèves (VPI)'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 3. Assistant néophyte pour quitter la recopie d'écran */}
          <section className="rounded-2xl border border-sky-200 bg-sky-50/75 p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {hasMultipleScreens
                      ? 'Réglages rapides du système (Mac / Windows)'
                      : 'Votre VPI recopie votre écran ? Passez en 2 écrans facilement'}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {hasMultipleScreens
                      ? 'Deux écrans sont déjà détectés en mode étendu. Vous pouvez ouvrir les réglages système si besoin.'
                      : 'Si vous voyez la même image sur le PC et le VPI, le système est en « Recopie / Dupliquer ». Ouvrez les réglages ci-dessous pour passer en « Étendu ».'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenSystemDisplaySettings}
                className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {isMac
                    ? 'Ouvrir Réglages Moniteurs (Mac)'
                    : 'Ouvrir Paramètres Affichage (PC)'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              {isMac ? (
                <>
                  <div className="p-3 rounded-xl bg-white/90 border border-sky-200/80 text-xs text-slate-700">
                    <span className="font-extrabold text-sky-800">Étape 1 :</span> Cliquez sur{' '}
                    <strong>Ouvrir Réglages Moniteurs</strong> juste au-dessus.
                  </div>
                  <div className="p-3 rounded-xl bg-white/90 border border-sky-200/80 text-xs text-slate-700">
                    <span className="font-extrabold text-sky-800">Étape 2 :</span> Sélectionnez
                    l&apos;écran du <strong>VPI / Vidéoprojecteur</strong>.
                  </div>
                  <div className="p-3 rounded-xl bg-white/90 border border-sky-200/80 text-xs text-slate-700">
                    <span className="font-extrabold text-sky-800">Étape 3 :</span> Dans « Utiliser
                    comme », choisissez <strong>Écran étendu</strong>.
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3 rounded-xl bg-white/90 border border-sky-200/80 text-xs text-slate-700">
                    <span className="font-extrabold text-sky-800">Étape 1 :</span> Cliquez sur{' '}
                    <strong>Ouvrir Paramètres</strong> (ou appuyez sur <strong>Win + P</strong>).
                  </div>
                  <div className="p-3 rounded-xl bg-white/90 border border-sky-200/80 text-xs text-slate-700">
                    <span className="font-extrabold text-sky-800">Étape 2 :</span> Choisissez{' '}
                    <strong>Étendre ces affichages</strong> (au lieu de Dupliquer).
                  </div>
                  <div className="p-3 rounded-xl bg-white/90 border border-sky-200/80 text-xs text-slate-700">
                    <span className="font-extrabold text-sky-800">Étape 3 :</span> Revenez ici :
                    vos 2 écrans apparaissent tout seuls !
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600 pt-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Confidentialité garantie : en Double écran, la fiche Élèves et vos notes ne
                peuvent jamais apparaître sur le VPI.
              </span>
            </div>
          </section>
    </Modal>
  );
}
