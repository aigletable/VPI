import { useState, type CSSProperties } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpenText,
  Calendar,
  FileDown,
  LayoutGrid,
  NotebookPen,
  Plus,
  Printer,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  createId,
  FONT_STYLE_OPTIONS,
  SESSION_COLORS,
} from '../data/defaultWorkspace';
import type {
  HomeworkData,
  HomeworkEntry,
  SessionColor,
  TextFontStyle,
} from '../types/workspace';

interface HomeworkStudioProps {
  data: HomeworkData;
  isClassMode: boolean;
  onChangeData: (data: HomeworkData) => void;
  onExportPdf?: () => void;
}

const FONT_CLASS_MAP: Record<TextFontStyle, string> = {
  cursive: 'font-classroom-cursive',
  script: 'font-classroom-script',
  uppercase: 'font-classroom-uppercase',
};

const SUBJECT_PRESETS: { label: string; color: SessionColor }[] = [
  { label: 'Français', color: 'indigo' },
  { label: 'Mathématiques', color: 'sky' },
  { label: 'Lecture', color: 'emerald' },
  { label: 'Poésie', color: 'violet' },
  { label: 'Histoire-Géo', color: 'amber' },
  { label: 'Sciences', color: 'emerald' },
  { label: 'Anglais', color: 'rose' },
  { label: 'Mot aux parents', color: 'slate' },
];

const COLOR_KEYS: SessionColor[] = [
  'indigo',
  'sky',
  'emerald',
  'amber',
  'rose',
  'violet',
  'slate',
];

export function HomeworkStudio({
  data,
  isClassMode,
  onChangeData,
  onExportPdf,
}: HomeworkStudioProps) {
  const [presetMenuOpen, setPresetMenuOpen] = useState(false);
  const [classBarCollapsed, setClassBarCollapsed] = useState(false);

  const fontClass = FONT_CLASS_MAP[data.fontStyle];
  const isCursive = data.fontStyle === 'cursive';

  const updateData = (patch: Partial<HomeworkData>) => {
    onChangeData({ ...data, ...patch });
  };

  const handleAddEntry = (subject = 'Devoir', subjectColor: SessionColor = 'indigo') => {
    const nextEntry: HomeworkEntry = {
      id: createId('hw'),
      subject,
      subjectColor,
      dueDate: 'Pour demain',
      content: '',
    };
    updateData({ entries: [...data.entries, nextEntry] });
    setPresetMenuOpen(false);
  };

  const handleUpdateEntry = (id: string, patch: Partial<HomeworkEntry>) => {
    updateData({
      entries: data.entries.map((entry) =>
        entry.id === id ? { ...entry, ...patch } : entry
      ),
    });
  };

  const handleDeleteEntry = (id: string) => {
    updateData({
      entries: data.entries.filter((entry) => entry.id !== id),
    });
  };

  const handleMoveEntry = (id: string, direction: 'up' | 'down') => {
    const idx = data.entries.findIndex((e) => e.id === id);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= data.entries.length) return;
    const next = [...data.entries];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    updateData({ entries: next });
  };

  const seyesVarStyle = {
    '--seyes-unit': '72px',
  } as CSSProperties;

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-white">
      {/* En-tête du Cahier de texte */}
      <div className="shrink-0 px-5 py-3 bg-violet-50 border-b border-violet-200 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            {isClassMode ? (
              <h2 className={`text-xl font-bold text-violet-950 truncate ${fontClass}`}>
                Cahier de texte — {data.dateLabel}
              </h2>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold uppercase tracking-wider text-violet-700">
                  Cahier de texte :
                </span>
                <input
                  type="text"
                  value={data.dateLabel}
                  onChange={(e) => updateData({ dateLabel: e.target.value })}
                  placeholder="Date du jour…"
                  className="px-2.5 py-1 rounded-lg bg-white border border-violet-200 text-sm font-bold text-violet-950 focus:outline-none focus:border-violet-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* Contrôles complets en Mode Préparation */}
        {!isClassMode && (
          <div className="no-print flex items-center gap-2 flex-wrap">
            {/* Police */}
            <div className="flex items-center gap-1 bg-white border border-violet-200 rounded-xl p-1">
              {FONT_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateData({ fontStyle: opt.id })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    data.fontStyle === opt.id
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Vue Cartes vs Vue Seyès */}
            <div className="flex items-center gap-1 bg-white border border-violet-200 rounded-xl p-1">
              <button
                type="button"
                onClick={() => updateData({ viewMode: 'cards' })}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  data.viewMode === 'cards'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cartes</span>
              </button>
              <button
                type="button"
                onClick={() => updateData({ viewMode: 'seyes' })}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  data.viewMode === 'seyes'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <NotebookPen className="w-3.5 h-3.5" />
                <span>Vue Seyès</span>
              </button>
            </div>

            {/* Ajouter un devoir (avec menu matières) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setPresetMenuOpen((prev) => !prev)}
                className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter un devoir</span>
              </button>

              {presetMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setPresetMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-30">
                    {SUBJECT_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleAddEntry(preset.label, preset.color)}
                        className="w-full text-left px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-violet-50 hover:text-violet-800 flex items-center gap-2 cursor-pointer"
                      >
                        <span
                          className={`w-3 h-3 rounded-full ${SESSION_COLORS[preset.color].swatch}`}
                        />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {onExportPdf && (
              <button
                type="button"
                onClick={onExportPdf}
                title="Enregistrer le cahier de texte en PDF (pour la maison)"
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              title="Imprimer le cahier de texte"
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer</span>
            </button>
          </div>
        )}
      </div>

      {/* Corps du Cahier de texte : Vue Cartes ou Vue Cahier Seyès */}
      {data.viewMode === 'seyes' ? (
        <div
          style={seyesVarStyle}
          className="flex-1 min-h-0 overflow-y-auto paper-seyes pl-24 pr-8 py-6"
        >
          {data.entries.length === 0 ? (
            <EmptyHomeworkState
              isClassMode={isClassMode}
              onAdd={() => handleAddEntry('Français', 'indigo')}
            />
          ) : (
            <div className="max-w-4xl space-y-6 pb-16">
              {data.entries.map((entry) => {
                const theme = SESSION_COLORS[entry.subjectColor];
                return (
                  <div key={entry.id} className="space-y-1">
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span
                        className={`px-3 py-0.5 rounded-lg text-sm font-extrabold ${theme.badgeBg} ${theme.badgeText}`}
                      >
                        {entry.subject}
                      </span>
                      {entry.dueDate && (
                        <span className="text-sm font-bold text-rose-600 underline underline-offset-4">
                          {entry.dueDate} :
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={Math.max(2, entry.content.split('\n').length)}
                      value={entry.content}
                      onChange={(e) => handleUpdateEntry(entry.id, { content: e.target.value })}
                      placeholder="Taper les devoirs ici…"
                      spellCheck={false}
                      style={{ lineHeight: isCursive ? '2.1' : '1.65' }}
                      className={`w-full bg-transparent resize-none focus:outline-none text-2xl sm:text-3xl text-blue-800 placeholder:text-slate-400 ${fontClass}`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 bg-slate-50/70 pb-20">
          {data.entries.length === 0 ? (
            <EmptyHomeworkState
              isClassMode={isClassMode}
              onAdd={() => handleAddEntry('Français', 'indigo')}
            />
          ) : (
            <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4">
              {data.entries.map((entry, index) => {
                const theme = SESSION_COLORS[entry.subjectColor];
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-white border-2 border-slate-200 p-5 shadow-xs flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        {isClassMode ? (
                          <span
                            className={`px-3 py-1 rounded-xl text-sm font-extrabold ${theme.badgeBg} ${theme.badgeText}`}
                          >
                            {entry.subject}
                          </span>
                        ) : (
                          <input
                            type="text"
                            value={entry.subject}
                            onChange={(e) =>
                              handleUpdateEntry(entry.id, { subject: e.target.value })
                            }
                            className={`px-2.5 py-1 rounded-xl text-xs font-extrabold w-36 focus:outline-none focus:ring-2 focus:ring-violet-300 ${theme.badgeBg} ${theme.badgeText}`}
                          />
                        )}

                        {isClassMode ? (
                          entry.dueDate && (
                            <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs sm:text-sm font-bold">
                              {entry.dueDate}
                            </span>
                          )
                        ) : (
                          <input
                            type="text"
                            value={entry.dueDate}
                            onChange={(e) =>
                              handleUpdateEntry(entry.id, { dueDate: e.target.value })
                            }
                            placeholder="Pour quand…"
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold w-32 focus:outline-none focus:ring-2 focus:ring-rose-200"
                          />
                        )}
                      </div>

                      {!isClassMode && (
                        <div className="no-print flex items-center gap-1">
                          <div className="flex items-center gap-1 mr-1">
                            {COLOR_KEYS.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => handleUpdateEntry(entry.id, { subjectColor: c })}
                                className={`w-3.5 h-3.5 rounded-full ${SESSION_COLORS[c].swatch} cursor-pointer ${
                                  entry.subjectColor === c ? 'ring-2 ring-slate-900 ring-offset-1' : 'opacity-65 hover:opacity-100'
                                }`}
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => handleMoveEntry(entry.id, 'up')}
                            title="Monter"
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === data.entries.length - 1}
                            onClick={() => handleMoveEntry(entry.id, 'down')}
                            title="Descendre"
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 disabled:opacity-30 cursor-pointer disabled:cursor-default"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(entry.id)}
                            title="Supprimer ce devoir"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <textarea
                      rows={3}
                      value={entry.content}
                      onChange={(e) => handleUpdateEntry(entry.id, { content: e.target.value })}
                      placeholder="Taper les consignes du devoir…"
                      spellCheck={false}
                      style={{ lineHeight: isCursive ? '1.9' : '1.5' }}
                      className={`w-full bg-transparent resize-y focus:outline-none text-slate-900 placeholder:text-slate-400 ${
                        isClassMode ? 'text-2xl sm:text-[26px]' : 'text-xl'
                      } ${fontClass}`}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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
                    ? 'bg-violet-500 text-white'
                    : 'hover:bg-white/15'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 pr-2 border-r border-white/20 shrink-0">
            <button
              type="button"
              onClick={() => updateData({ viewMode: 'cards' })}
              className={`px-2 py-1 rounded-full text-xs font-bold cursor-pointer ${
                data.viewMode === 'cards' ? 'bg-white text-slate-900' : 'hover:bg-white/15'
              }`}
            >
              Cartes
            </button>
            <button
              type="button"
              onClick={() => updateData({ viewMode: 'seyes' })}
              className={`px-2 py-1 rounded-full text-xs font-bold cursor-pointer ${
                data.viewMode === 'seyes' ? 'bg-white text-slate-900' : 'hover:bg-white/15'
              }`}
            >
              Seyès
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleAddEntry('Devoir', 'indigo')}
            className="px-2.5 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Devoir</span>
          </button>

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
          title="Afficher les outils du cahier de texte"
          className="no-print absolute bottom-3 right-3 z-30 p-2 rounded-full bg-slate-900/45 hover:bg-slate-900/85 text-white backdrop-blur-xs shadow-md opacity-60 hover:opacity-100 transition-opacity cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function EmptyHomeworkState({
  isClassMode,
  onAdd,
}: {
  isClassMode: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="max-w-md mx-auto mt-10 rounded-3xl border-2 border-dashed border-slate-300 bg-white p-8 text-center">
      <BookOpenText className="w-10 h-10 text-violet-600 mx-auto mb-3" />
      <p className="text-base font-bold text-slate-900">Aucun devoir inscrit pour le moment</p>
      <p className="text-sm text-slate-600 mt-1">
        Ajoutez une matière pour afficher les devoirs au tableau en écriture cursive ou script.
      </p>
      {!isClassMode && (
        <button
          type="button"
          onClick={onAdd}
          className="mt-4 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold cursor-pointer"
        >
          + Ajouter un devoir
        </button>
      )}
    </div>
  );
}
