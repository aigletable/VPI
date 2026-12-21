import {
  BookOpen,
  FileText,
  GraduationCap,
  Headphones,
  MessageCircle,
  MessagesSquare,
  NotebookPen,
  Palette,
  PenTool,
  Pin,
  Ruler,
  Scissors,
  Square,
  User,
  Users,
  UsersRound,
  Volume1,
  VolumeX,
} from 'lucide-react';
import type { MaterialKey, NoiseLevel, WorkMode } from '../../types/workspace';

export function NoiseGlyph({
  level,
  className = 'w-5 h-5',
}: {
  level: NoiseLevel;
  className?: string;
}) {
  switch (level) {
    case 'silence':
      return <VolumeX className={className} />;
    case 'whisper':
      return <Volume1 className={className} />;
    case 'group':
      return <MessageCircle className={className} />;
    case 'class':
      return <MessagesSquare className={className} />;
  }
}

export function WorkModeGlyph({
  workMode,
  className = 'w-5 h-5',
}: {
  workMode: WorkMode;
  className?: string;
}) {
  switch (workMode) {
    case 'individual':
      return <User className={className} />;
    case 'pair':
      return <Users className={className} />;
    case 'group':
      return <UsersRound className={className} />;
    case 'teacher':
      return <GraduationCap className={className} />;
  }
}

export function MaterialGlyph({
  material,
  className = 'w-4 h-4',
}: {
  material: MaterialKey;
  className?: string;
}) {
  switch (material) {
    case 'notebook':
      return <NotebookPen className={className} />;
    case 'pencil':
      return <PenTool className={className} />;
    case 'slate':
      return <Square className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'sheet':
      return <FileText className={className} />;
    case 'ruler':
      return <Ruler className={className} />;
    case 'scissors':
      return <Scissors className={className} />;
    case 'glue':
      return <Pin className={className} />;
    case 'colored_pencils':
      return <Palette className={className} />;
    case 'headphones':
      return <Headphones className={className} />;
  }
}
