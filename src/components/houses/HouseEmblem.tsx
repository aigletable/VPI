import {
  Award,
  Crown,
  Feather,
  Flame,
  Leaf,
  Moon,
  Rocket,
  Shield,
  Sparkles,
  Star,
} from 'lucide-react';
import { getVpiStudentDisplayName } from '../../data/studentsData';
import * as storageClient from '../../services/storageClient';
import type { ClassHouse, StudentProfile } from '../../types/workspace';

export const HOUSE_EMBLEM_OPTIONS: {
  id: string;
  label: string;
}[] = [
  { id: 'lion', label: 'Lion' },
  { id: 'eagle', label: 'Aigle' },
  { id: 'fox', label: 'Renard' },
  { id: 'owl', label: 'Hibou' },
  { id: 'crown', label: 'Couronne' },
  { id: 'star', label: 'Étoile' },
  { id: 'flame', label: 'Flamme' },
  { id: 'leaf', label: 'Feuille' },
  { id: 'rocket', label: 'Fusée' },
  { id: 'shield', label: 'Blason' },
];

export const HOUSE_COLOR_SWATCHES = [
  '#d97706', // Or / Ambre
  '#0284c7', // Azur
  '#059669', // Émeraude
  '#e11d48', // Rubis
  '#7c3aed', // Améthyste
  '#4f46e5', // Indigo
  '#0d9488', // Turquoise
  '#ea580c', // Corail
];

export function HouseEmblem({
  emblem,
  colorHex,
  imageFileName,
  alt,
  size = 'md',
}: {
  emblem: string;
  colorHex: string;
  imageFileName?: string;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const iconCls =
    size === 'sm'
      ? 'w-4 h-4'
      : size === 'xl'
        ? 'w-8 h-8'
        : size === 'lg'
          ? 'w-7 h-7'
          : 'w-5 h-5';
  const boxCls =
    size === 'sm'
      ? 'w-7 h-7 rounded-xl'
      : size === 'xl'
        ? 'w-16 h-16 rounded-2xl'
        : size === 'lg'
          ? 'w-14 h-14 rounded-2xl'
          : 'w-10 h-10 rounded-xl';

  if (imageFileName) {
    return (
      <img
        src={storageClient.getAssetUrl(imageFileName)}
        alt={alt ?? 'Blason de la Maison'}
        style={{ borderColor: colorHex }}
        className={`${boxCls} object-cover border-2 bg-white shadow-sm shrink-0`}
      />
    );
  }

  const renderGlyph = () => {
    switch (emblem) {
      case 'lion':
        return <Crown className={iconCls} />;
      case 'eagle':
        return <Feather className={iconCls} />;
      case 'fox':
        return <Flame className={iconCls} />;
      case 'owl':
        return <Moon className={iconCls} />;
      case 'crown':
        return <Award className={iconCls} />;
      case 'star':
        return <Star className={iconCls} />;
      case 'flame':
        return <Sparkles className={iconCls} />;
      case 'leaf':
        return <Leaf className={iconCls} />;
      case 'rocket':
        return <Rocket className={iconCls} />;
      default:
        return <Shield className={iconCls} />;
    }
  };

  return (
    <span
      style={{ backgroundColor: colorHex }}
      className={`${boxCls} inline-flex items-center justify-center text-white shadow-sm shrink-0`}
    >
      {renderGlyph()}
    </span>
  );
}

export function StudentAvatar({
  student,
  allStudents,
  house,
  size = 'md',
  showHouseRing = true,
}: {
  student: StudentProfile;
  allStudents: StudentProfile[];
  house?: ClassHouse;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showHouseRing?: boolean;
}) {
  const sizeCls =
    size === 'xs'
      ? 'w-6 h-6 text-[10px]'
      : size === 'sm'
        ? 'w-8 h-8 text-[11px]'
        : size === 'lg'
          ? 'w-12 h-12 text-sm'
          : 'w-9 h-9 text-xs';

  const initials = `${student.firstName.trim()[0] ?? ''}${
    student.lastName.trim()[0] ?? ''
  }`.toUpperCase();
  const displayName = getVpiStudentDisplayName(student, allStudents);

  if (student.photoFileName) {
    return (
      <img
        src={storageClient.getAssetUrl(student.photoFileName)}
        alt={displayName}
        style={showHouseRing && house ? { borderColor: house.colorHex } : undefined}
        className={`${sizeCls} rounded-full object-cover border-2 shrink-0 bg-white ${
          showHouseRing && house ? '' : 'border-slate-200'
        }`}
      />
    );
  }

  return (
    <span
      style={{ backgroundColor: house?.colorHex ?? '#64748b' }}
      className={`${sizeCls} rounded-full text-white font-black inline-flex items-center justify-center shrink-0 border-2 border-white shadow-2xs`}
    >
      {initials || '?'}
    </span>
  );
}
