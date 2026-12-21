import {
  BookOpenCheck,
  Download,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Home,
  Lock,
  MonitorPlay,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  School,
  Shield,
  Users,
} from 'lucide-react';
import type { AppMode, AppPage, DisplayMode } from '../types/workspace';

interface AppSidebarProps {
  activePage: AppPage;
  mode: AppMode;
  displayMode?: DisplayMode;
  vpiOpen?: boolean;
  collapsed: boolean;
  saveStatus: 'saved' | 'saving' | 'error';
  todaySessionCount: number;
  studentCount: number;
  onToggleCollapse: () => void;
  onChangePage: (page: AppPage) => void;
  onOpenDisplaySettings: () => void;
  onOpenStorageModal: () => void;
  onOpenHelpModal: () => void;
  hasUpdateAvailable?: boolean;
  onOpenUpdateModal?: () => void;
}

interface NavItemConfig {
  id: AppPage;
  label: string;
  hint: string;
  badge?: number;
  confidential?: boolean;
}

export function AppSidebar({
  activePage,
  mode,
  displayMode = 'mirror',
  vpiOpen = false,
  collapsed,
  saveStatus,
  todaySessionCount,
  studentCount,
  onToggleCollapse,
  onChangePage,
  onOpenDisplaySettings,
  onOpenStorageModal,
  onOpenHelpModal,
  hasUpdateAvailable = false,
  onOpenUpdateModal,
}: AppSidebarProps) {
  const hideStudentsForVpi = !vpiOpen && activePage === 'cockpit' && mode === 'classe';

  const dailyItems: NavItemConfig[] = [
    {
      id: 'home',
      label: 'Accueil',
      hint: 'Tableau de bord de la classe CE2',
    },
    {
      id: 'journal',
      label: 'Agenda & Prép',
      hint: 'Périodes, EDT réel 24h, Cahier Journal, Séquences & Fiches de prép',
    },
    {
      id: 'cockpit',
      label: 'Pilotage VPI',
      hint: 'Projection PDF, cahier Seyès, devoirs & rituels',
      badge: todaySessionCount > 0 ? todaySessionCount : undefined,
    },
    {
      id: 'classroom',
      label: 'Ma Classe',
      hint: 'Plan de classe interactif, Maisons, comportement & points',
      badge: studentCount > 0 ? studentCount : undefined,
    },
  ];

  const trackingItems: NavItemConfig[] = [
    {
      id: 'houses',
      label: 'Maisons',
      hint: 'Coupe des Maisons & groupes de besoin',
    },
  ];

  if (!hideStudentsForVpi) {
    trackingItems.push({
      id: 'students',
      label: 'Élèves',
      hint: 'Suivi CE2 A/PA/NA/NE, ONDE, fiches 360° & araignées (confidentiel)',
      badge: studentCount > 0 ? studentCount : undefined,
      confidential: true,
    });
  }

  const renderIcon = (id: AppPage) => {
    switch (id) {
      case 'home':
        return <Home className="w-[18px] h-[18px] shrink-0" />;
      case 'journal':
        return <BookOpenCheck className="w-[18px] h-[18px] shrink-0" />;
      case 'cockpit':
        return <Presentation className="w-[18px] h-[18px] shrink-0" />;
      case 'classroom':
        return <School className="w-[18px] h-[18px] shrink-0" />;
      case 'houses':
        return <Shield className="w-[18px] h-[18px] shrink-0" />;
      case 'students':
        return <Users className="w-[18px] h-[18px] shrink-0" />;
    }
  };

  const renderNavButton = (item: NavItemConfig) => {
    const isActive = activePage === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onChangePage(item.id)}
        aria-current={isActive ? 'page' : undefined}
        title={`${item.label} — ${item.hint}`}
        className={`relative group flex items-center min-h-[40px] ${
          collapsed ? 'justify-center px-2 py-2' : 'justify-between px-3 py-2'
        } rounded-xl text-sm transition-colors cursor-pointer ${
          isActive
            ? 'bg-[#EDF2FC] text-[#2451B2] font-semibold'
            : 'text-[#535E70] font-medium hover:text-[#1A2230] hover:bg-[#EFECE5]/80'
        }`}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#2451B2]"
          />
        )}

        <span className="flex items-center gap-2.5 min-w-0">
          {renderIcon(item.id)}
          {!collapsed && <span className="truncate">{item.label}</span>}
        </span>

        {!collapsed && (
          <span className="flex items-center gap-1.5 shrink-0">
            {item.confidential && (
              <Lock
                className={`w-3 h-3 ${
                  isActive ? 'text-[#2451B2]/70' : 'text-[#7C8799] group-hover:text-[#535E70]'
                }`}
              />
            )}
            {typeof item.badge === 'number' && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${
                  isActive
                    ? 'bg-white text-[#2451B2] border border-[#C5D6F7]'
                    : 'bg-[#EFECE5] text-[#535E70]'
                }`}
              >
                {item.badge}
              </span>
            )}
          </span>
        )}
      </button>
    );
  };

  const saveLabel =
    saveStatus === 'error'
      ? 'Erreur disque'
      : saveStatus === 'saving'
      ? 'Sauvegarde…'
      : 'Enregistré';

  const saveDotClass =
    saveStatus === 'error'
      ? 'bg-[#C23B3B]'
      : saveStatus === 'saving'
      ? 'bg-[#B86B11]'
      : 'bg-[#1D7A52]';

  return (
    <aside
      className={`no-print ${
        collapsed ? 'w-[72px]' : 'w-56'
      } shrink-0 bg-[#FBF9F5] text-[#1A2230] border-r border-[#E6E1D8] flex flex-col justify-between transition-all duration-200 select-none z-20`}
      aria-label="Navigation principale"
    >
      {/* En-tête du rail */}
      <div className="flex flex-col">
        <div
          className={`h-14 border-b border-[#E6E1D8] flex items-center ${
            collapsed ? 'justify-center px-2' : 'justify-between px-3.5'
          } gap-2`}
        >
          <button
            type="button"
            onClick={() => onChangePage('home')}
            title="Poste de pilotage · CE2 Cycle 2"
            className={`flex items-center gap-2.5 min-w-0 cursor-pointer group ${
              collapsed ? 'justify-center' : ''
            }`}
          >
            <div className="w-8 h-8 rounded-lg bg-[#2451B2] group-hover:bg-[#1D4294] text-white flex items-center justify-center shrink-0 transition-colors">
              <GraduationCap className="w-[18px] h-[18px]" />
            </div>
            {!collapsed && (
              <div className="text-left min-w-0 leading-tight">
                <div className="text-sm font-semibold text-[#1A2230] truncate">Poste CE2</div>
                <div className="text-[11px] font-medium text-[#7C8799] truncate">Cycle 2 · VPI</div>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Réduire la barre latérale"
              aria-label="Réduire la barre latérale"
              className="p-1.5 rounded-lg text-[#7C8799] hover:text-[#1A2230] hover:bg-[#EFECE5] transition-colors cursor-pointer shrink-0"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="px-2 pt-2.5 flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Déplier la barre latérale"
              aria-label="Déplier la barre latérale"
              className="w-full min-h-[36px] rounded-xl text-[#7C8799] hover:text-[#1A2230] hover:bg-[#EFECE5] flex items-center justify-center transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Groupe 1 : Quotidien */}
        <nav className={`flex flex-col gap-1 ${collapsed ? 'px-2 pt-3' : 'px-3 pt-4'}`}>
          {!collapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#7C8799]">
              Quotidien
            </div>
          )}
          {dailyItems.map(renderNavButton)}

          <div className="my-2 border-t border-[#E6E1D8]" />

          {!collapsed && (
            <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#7C8799]">
              Suivi de classe
            </div>
          )}
          {trackingItems.map(renderNavButton)}
        </nav>
      </div>

      {/* Pied de rail */}
      <div className={`border-t border-[#E6E1D8] ${collapsed ? 'p-2' : 'p-3'} space-y-1`}>
        <div
          title={`Sauvegarde automatique locale : ${saveLabel}`}
          className={`flex items-center ${
            collapsed ? 'justify-center px-2 py-2' : 'gap-2 px-3 py-1.5'
          } rounded-lg text-xs font-medium ${
            saveStatus === 'error' ? 'bg-[#FDEEEE] text-[#C23B3B]' : 'text-[#535E70]'
          }`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${saveDotClass}`} />
          {!collapsed && <span className="truncate">{saveLabel}</span>}
        </div>

        <button
          type="button"
          onClick={onOpenDisplaySettings}
          title="Réglages Double écran / Recopiage & VPI Élèves"
          className={`w-full min-h-[38px] flex items-center ${
            collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-3 py-1.5'
          } rounded-xl text-xs font-medium transition-colors cursor-pointer ${
            vpiOpen
              ? 'bg-[#EAF6F0] text-[#1D7A52] border border-[#1D7A52]/20 hover:bg-[#DDF0E6]'
              : 'text-[#535E70] hover:text-[#1A2230] hover:bg-[#EFECE5]/80'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <MonitorPlay
              className={`w-4 h-4 shrink-0 ${vpiOpen ? 'text-[#1D7A52]' : 'text-[#7C8799]'}`}
            />
            {!collapsed && <span className="truncate">Écrans / VPI</span>}
          </span>
          {!collapsed && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                vpiOpen
                  ? 'bg-white text-[#1D7A52]'
                  : displayMode === 'dual'
                  ? 'bg-[#EFECE5] text-[#535E70]'
                  : 'bg-[#FDF4E6] text-[#B86B11]'
              }`}
            >
              {vpiOpen ? 'Actif' : displayMode === 'dual' ? '2 écrans' : 'Recopie'}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenStorageModal}
          title="Dossier local & Export / Import Maison-Classe"
          className={`w-full min-h-[38px] flex items-center ${
            collapsed ? 'justify-center px-2 py-2' : 'gap-2.5 px-3 py-1.5'
          } rounded-xl text-xs font-medium text-[#535E70] hover:text-[#1A2230] hover:bg-[#EFECE5]/80 transition-colors cursor-pointer`}
        >
          <FolderOpen className="w-4 h-4 shrink-0 text-[#7C8799]" />
          {!collapsed && <span className="truncate">Données &amp; Packs</span>}
        </button>

        {onOpenUpdateModal && (
          <button
            type="button"
            onClick={onOpenUpdateModal}
            title="Vérifier ou installer une mise à jour de l’application"
            className={`w-full min-h-[38px] flex items-center ${
              collapsed ? 'justify-center px-2 py-2' : 'justify-between gap-2 px-3 py-1.5'
            } rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              hasUpdateAvailable
                ? 'bg-[#EDF2FC] text-[#2451B2] border border-[#C5D6F7] hover:bg-[#DFE8FA]'
                : 'text-[#535E70] hover:text-[#1A2230] hover:bg-[#EFECE5]/80'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Download
                className={`w-4 h-4 shrink-0 ${
                  hasUpdateAvailable ? 'text-[#2451B2]' : 'text-[#7C8799]'
                }`}
              />
              {!collapsed && <span className="truncate">Mises à jour</span>}
            </span>
            {!collapsed && hasUpdateAvailable && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#2451B2] text-white text-[10px] font-semibold shrink-0">
                Nouveau
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenHelpModal}
          title="Aide & raccourcis VPI"
          className={`w-full min-h-[38px] flex items-center ${
            collapsed ? 'justify-center px-2 py-2' : 'gap-2.5 px-3 py-1.5'
          } rounded-xl text-xs font-medium text-[#535E70] hover:text-[#1A2230] hover:bg-[#EFECE5]/80 transition-colors cursor-pointer`}
        >
          <HelpCircle className="w-4 h-4 shrink-0 text-[#7C8799]" />
          {!collapsed && <span className="truncate">Aide &amp; raccourcis</span>}
        </button>
      </div>
    </aside>
  );
}
