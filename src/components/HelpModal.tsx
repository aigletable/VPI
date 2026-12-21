import { HelpCircle, Keyboard, Laptop } from 'lucide-react';
import { Modal } from './ui/Modal';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: 'F', label: 'Activer / quitter le Plein écran VPI' },
  { keys: '←  /  →', label: 'Page précédente / suivante (enchaîne automatiquement PDF & séances)' },
  { keys: 'T', label: 'Écrire au clavier par-dessus un PDF ou une image' },
  { keys: 'Espace + glisser', label: 'Déplacer le document zoomé à la main' },
  { keys: 'Cmd / Ctrl + molette', label: 'Zoomer / dézoomer sous le curseur' },
  { keys: '+  /  -  /  0', label: 'Zoomer, dézoomer, ou revenir à la page entière' },
  { keys: 'Suppr', label: 'Supprimer le cache ou le texte sélectionné' },
  { keys: 'Échap', label: 'Fermer une fenêtre, le rideau, le projecteur ou quitter la saisie' },
];

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Aide rapide & Raccourcis VPI"
      subtitle="Pilotage quotidien, navigation clavier et transfert Maison ↔ Classe"
      icon={
        <div className="w-9 h-9 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center">
          <HelpCircle className="w-5 h-5" />
        </div>
      }
      maxWidthClass="max-w-xl"
      bodyClassName="p-5 sm:p-6 space-y-5 overflow-y-auto"
    >
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#7C8799] flex items-center gap-1.5 mb-3">
          <Keyboard className="w-4 h-4 text-[#2451B2]" />
          <span>Raccourcis clavier</span>
        </h3>
        <div className="divide-y divide-[#E6E1D8] rounded-xl border border-[#E6E1D8] bg-[#FBF9F5]">
          {SHORTCUTS.map((item) => (
            <div
              key={item.keys}
              className="px-4 py-2.5 flex items-center justify-between gap-4 text-sm"
            >
              <span className="text-[#1A2230]">{item.label}</span>
              <kbd className="px-2.5 py-1 rounded-lg bg-white border border-[#D1C9BC] text-xs font-semibold text-[#1A2230] shrink-0 whitespace-nowrap">
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-[#FBF9F5] border border-[#E6E1D8] p-4 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1A2230]">
          Écran d’attente &amp; outil « Ma Classe »
        </h3>
        <p className="text-xs sm:text-sm text-[#535E70] leading-relaxed">
          La classe interactive en mode calme sert à la fois d’écran d’attente sur le VPI et de
          plan de classe unique dans <strong className="text-[#1A2230]">Ma Classe</strong> :
          visualisation des Maisons, pastilles de comportement, points individuels/équipes et
          placement par simple clic.
        </p>
      </div>

      <div className="rounded-xl bg-[#EDF2FC] border border-[#C5D6F7] p-4 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1D4294] flex items-center gap-1.5">
          <Laptop className="w-4 h-4 text-[#2451B2]" />
          <span>Travailler à la maison → Projeter en classe</span>
        </h3>
        <ol className="text-xs sm:text-sm text-[#1A2230] space-y-1.5 list-decimal list-inside leading-relaxed">
          <li>
            Préparez votre journée ou séance chez vous (glisser-déposer des PDF, caches
            graphiques, pages Seyès, cahier de texte).
          </li>
          <li>
            Ouvrez <span className="font-semibold">Données &amp; Packs</span> →{' '}
            <span className="font-semibold">Exporter</span> pour créer un fichier portable{' '}
            <code className="px-1.5 py-0.5 rounded bg-white text-[#2451B2] font-semibold">
              .classe.zip
            </code>
            .
          </li>
          <li>
            En classe, cliquez sur <span className="font-semibold">Importer un pack</span> (ou
            pointez directement sur un dossier synchronisé OneDrive / Drive / clé USB).
          </li>
          <li>
            Sur le <span className="font-semibold">Cahier de texte</span> ou une{' '}
            <span className="font-semibold">Page de cahier</span>, cliquez sur{' '}
            <span className="font-semibold">PDF</span> pour générer une fiche propre lisible sur
            téléphone ou tablette.
          </li>
        </ol>
      </div>
    </Modal>
  );
}
