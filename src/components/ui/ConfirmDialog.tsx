import { AlertTriangle, HelpCircle, Trash2 } from 'lucide-react';
import { Modal } from './Modal';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'default';
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'Supprimer',
  cancelLabel = 'Annuler',
  tone = 'danger',
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const iconNode =
    tone === 'danger' ? (
      <div className="w-9 h-9 rounded-xl bg-[#FDEEEE] text-[#C23B3B] flex items-center justify-center">
        <Trash2 className="w-4 h-4" />
      </div>
    ) : tone === 'warning' ? (
      <div className="w-9 h-9 rounded-xl bg-[#FDF4E6] text-[#B86B11] flex items-center justify-center">
        <AlertTriangle className="w-4 h-4" />
      </div>
    ) : (
      <div className="w-9 h-9 rounded-xl bg-[#EDF2FC] text-[#2451B2] flex items-center justify-center">
        <HelpCircle className="w-4 h-4" />
      </div>
    );

  const confirmClass =
    tone === 'danger'
      ? 'bg-[#C23B3B] hover:bg-[#A62F2F] text-white'
      : tone === 'warning'
      ? 'bg-[#B86B11] hover:bg-[#9B5A0E] text-white'
      : 'bg-[#2451B2] hover:bg-[#1D4294] text-white';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title={title}
      icon={iconNode}
      maxWidthClass="max-w-md"
      bodyClassName="px-5 py-4"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] px-4 py-2 rounded-xl border border-[#D1C9BC] bg-white hover:bg-[#EFECE5] text-sm font-medium text-[#1A2230] cursor-pointer transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onCancel();
            }}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium cursor-pointer transition-colors ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-[#535E70] leading-relaxed">{description}</p>
    </Modal>
  );
}
