import {
  BookOpen,
  Calculator,
  ClipboardList,
  Coffee,
  Dumbbell,
  Globe,
  Music,
  Palette,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { SessionIcon } from '../types/workspace';

interface SessionIconGlyphProps {
  icon: SessionIcon;
  className?: string;
}

export function SessionIconGlyph({ icon, className = 'w-5 h-5' }: SessionIconGlyphProps) {
  switch (icon) {
    case 'sun':
      return <Sun className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'calculator':
      return <Calculator className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'palette':
      return <Palette className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'dumbbell':
      return <Dumbbell className={className} />;
    case 'clipboard':
      return <ClipboardList className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
  }
}
