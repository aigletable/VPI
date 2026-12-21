import { useState, type CSSProperties } from 'react';
import { Calendar, FileDown, Printer, SlidersHorizontal, Trash2, X } from 'lucide-react';
import {
  FONT_STYLE_OPTIONS,
  INK_COLORS,
  PAPER_STYLE_OPTIONS,
} from '../data/defaultWorkspace';
import type {
  InkColor,
  NotebookPageData,
  NotebookScale,
  PaperStyle,
  TextFontStyle,
} from '../types/workspace';

interface NotebookStudioProps {
  title: string;
  paperStyle: PaperStyle;
  data: NotebookPageData;
  isClassMode: boolean;
  onChangePaperStyle: (style: PaperStyle) => void;
  onChangeData: (data: NotebookPageData) => void;
  onExportPdf?: () => void;
}

const PAPER_CLASS_MAP: Record<PaperStyle, string> = {
  seyes: 'paper-seyes',
  grid: 'paper-grid',
  lined: 'paper-lined',
  blank: 'paper-blank',
  chalkboard: 'paper-chalkboard',
};

const FONT_CLASS_MAP: Record<TextFontStyle, string> = {
  cursive: 'font-classroom-cursive',
  script: 'font-classroom-script',
  uppercase: 'font-classroom-uppercase',
};

const SCALE_PRESETS: Record<
  NotebookScale,
  {
    label: string;
    unitPx: number;
    cursiveFontPx: number;
    scriptFontPx: number;
    paddingTopPx: number;
  }
> = {
  normal: {
    label: 'Normal',
    unitPx: 64,
    cursiveFontPx: 27,
    scriptFontPx: 24,
    paddingTopPx: 22,
  },
  large: {
    label: 'Grand',
    unitPx: 80,
    cursiveFontPx: 34,
    scriptFontPx: 30,
    paddingTopPx: 28,
  },
  xlarge: {
    label: 'Très grand',
    unitPx: 96,
    cursiveFontPx: 42,
    scriptFontPx: 36,
    paddingTopPx: 34,
  },
};

const SCALE_KEYS: NotebookScale[] = ['normal', 'large', 'xlarge'];
const INK_KEYS: InkColor[] = ['blue', 'black', 'red', 'green', 'violet', 'white'];

export function NotebookStudio({
  paperStyle,
  data,
  isClassMode,
  onChangePaperStyle,
  onChangeData,
  onExportPdf,
}: NotebookStudioProps) {
  const [classBarCollapsed, setClassBarCollapsed] = useState(false);

  const isChalkboard = paperStyle === 'chalkboard';
  const hasMargin = paperStyle === 'seyes' || paperStyle === 'grid' || paperStyle === 'lined';
  const preset = SCALE_PRESETS[data.scale];
  const fontClass = FONT_CLASS_MAP[data.fontStyle];
  const ink = INK_COLORS[data.color];

  const fontSizePx =
    data.fontStyle === 'cursive' ? preset.cursiveFontPx : preset.scriptFontPx;

  const updateData = (patch: Partial<NotebookPageData>) => {
    onChangeData({ ...data, ...patch });
  };

  const handlePaperSelect = (nextStyle: PaperStyle) => {
    onChangePaperStyle(nextStyle);
    if (nextStyle === 'chalkboard' && data.color !== 'white' && data.color !== 'red') {
      updateData({ color: 'white' });
    } else if (nextStyle !== 'chalkboard' && data.color === 'white') {
      updateData({ color: 'blue' });
    }
  };

  const paperVarStyle = {
    '--seyes-unit': `${preset.unitPx}px`,
  } as CSSProperties;

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden">
      {/* Barre d'outils en Mode Préparation */}
      {!isClassMode && (
        <div className="no-print shrink-0 bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
          {/* Réglure du papier */}
          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
            {PAPER_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handlePaperSelect(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  paperStyle === opt.id
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>

          {/* Police + Couleur */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
              {FONT_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateData({ fontStyle: opt.id })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    data.fontStyle === opt.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl px-2.5 py-1.5">
              {INK_KEYS.map((colorKey) => (
                <button
                  key={colorKey}
                  type="button"
                  title={INK_COLORS[colorKey].label}
                  onClick={() => updateData({ color: colorKey })}
                  className={`w-5 h-5 rounded-full ${INK_COLORS[colorKey].swatchClass} cursor-pointer transition-transform ${
                    data.color === colorKey
                      ? 'ring-2 ring-indigo-600 ring-offset-1 scale-110'
                      : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Taille VPI, En-tête Date/Titre, Effacer, Imprimer */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
              {SCALE_KEYS.map((scaleKey) => (
                <button
                  key={scaleKey}
                  type="button"
                  onClick={() => updateData({ scale: scaleKey })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    data.scale === scaleKey
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {SCALE_PRESETS[scaleKey].label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => updateData({ showHeader: !data.showHeader })}
              title="Afficher ou masquer la ligne Date & Titre"
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                data.showHeader
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Date & Titre</span>
            </button>

            {data.content.length > 0 && (
              <button
                type="button"
                onClick={() => updateData({ content: '' })}
                title="Effacer le texte de la page"
                className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Effacer</span>
              </button>
            )}

            {onExportPdf && (
              <button
                type="button"
                onClick={onExportPdf}
                title="Enregistrer cette page en fichier PDF"
                className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              title="Imprimer"
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer</span>
            </button>
          </div>
        </div>
      )}

      {/* Feuille de cahier plein écran */}
      <div
        style={paperVarStyle}
        className={`flex-1 min-h-0 flex flex-col overflow-hidden relative ${PAPER_CLASS_MAP[paperStyle]}`}
      >
        {/* Bandeau Date & Titre en haut de la feuille */}
        {data.showHeader && (
          <div
            className={`shrink-0 pt-3 pb-2 border-b ${
              hasMargin ? 'pl-24 pr-8' : 'px-10'
            } ${
              isChalkboard ? 'border-white/20' : 'border-slate-300/60'
            } flex flex-wrap items-baseline justify-between gap-4`}
          >
            <input
              type="text"
              value={data.dateText}
              onChange={(e) => updateData({ dateText: e.target.value })}
              placeholder="Date du jour…"
              className={`bg-transparent focus:outline-none text-lg sm:text-xl font-normal min-w-44 ${fontClass} ${
                isChalkboard ? 'text-amber-200 placeholder:text-white/40' : 'text-blue-700 placeholder:text-slate-400'
              }`}
            />
            <input
              type="text"
              value={data.titleText}
              onChange={(e) => updateData({ titleText: e.target.value })}
              placeholder="Titre de la séance…"
              className={`bg-transparent focus:outline-none text-lg sm:text-xl underline underline-offset-4 text-right flex-1 min-w-48 ${fontClass} ${
                isChalkboard ? 'text-white placeholder:text-white/40' : 'text-rose-600 placeholder:text-slate-400'
              }`}
            />
          </div>
        )}

        {/* Zone d'écriture clavier calibrée sur le lignage */}
        <textarea
          value={data.content}
          onChange={(e) => updateData({ content: e.target.value })}
          placeholder="Commencez à taper au clavier… (écriture cursive, script ou majuscules)"
          spellCheck={false}
          style={{
            fontSize: `${fontSizePx}px`,
            lineHeight: `${preset.unitPx}px`,
            paddingTop: `${preset.paddingTopPx}px`,
          }}
          className={`flex-1 w-full min-h-0 bg-transparent resize-none focus:outline-none overflow-y-auto ${
            hasMargin ? 'pl-24 pr-8' : 'px-10'
          } pb-20 ${PAPER_CLASS_MAP[paperStyle]} ${fontClass} ${ink.textClass} ${ink.caretClass} ${
            isChalkboard ? 'placeholder:text-white/35' : 'placeholder:text-slate-400/75'
          }`}
        />

        {/* Pilule flottante compacte en Mode Classe */}
        {isClassMode && !classBarCollapsed && (
          <div className="no-print absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/75 hover:bg-slate-900/95 text-white backdrop-blur-xs shadow-xl opacity-80 hover:opacity-100 transition-opacity max-w-[94vw] overflow-x-auto">
            <div className="flex items-center gap-0.5 pr-2 border-r border-white/20 shrink-0">
              {FONT_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateData({ fontStyle: opt.id })}
                  className={`px-2 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    data.fontStyle === opt.id
                      ? 'bg-indigo-500 text-white'
                      : 'hover:bg-white/15'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 pr-2 border-r border-white/20 shrink-0">
              {INK_KEYS.map((colorKey) => (
                <button
                  key={colorKey}
                  type="button"
                  title={INK_COLORS[colorKey].label}
                  onClick={() => updateData({ color: colorKey })}
                  className={`w-4 h-4 rounded-full ${INK_COLORS[colorKey].swatchClass} cursor-pointer ${
                    data.color === colorKey
                      ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-900'
                      : ''
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-0.5 pr-2 border-r border-white/20 shrink-0">
              {SCALE_KEYS.map((scaleKey) => (
                <button
                  key={scaleKey}
                  type="button"
                  onClick={() => updateData({ scale: scaleKey })}
                  className={`px-2 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    data.scale === scaleKey
                      ? 'bg-white text-slate-900'
                      : 'hover:bg-white/15'
                  }`}
                >
                  {SCALE_PRESETS[scaleKey].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-0.5 pr-1.5 border-r border-white/20 shrink-0">
              {PAPER_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePaperSelect(opt.id)}
                  className={`px-2 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    paperStyle === opt.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'hover:bg-white/15'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setClassBarCollapsed(true)}
              title="Masquer cette barre d'outils"
              className="p-1 rounded-full hover:bg-white/15 text-white/75 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {isClassMode && classBarCollapsed && (
          <button
            type="button"
            onClick={() => setClassBarCollapsed(false)}
            title="Afficher les outils d'écriture"
            className="no-print absolute bottom-3 right-3 z-30 p-2 rounded-full bg-slate-900/45 hover:bg-slate-900/85 text-white backdrop-blur-xs shadow-md opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
