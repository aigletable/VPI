import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// ---------------------------------------------------------------------------
// 1. Résolution du dossier de stockage actif (identique à electron/storage.ts)
// ---------------------------------------------------------------------------
function resolveActiveDataDir() {
  const settingsCandidates = [
    path.join(os.homedir(), 'Library', 'Application Support', 'poste-de-pilotage-classe', 'app-settings.json'),
    path.join(os.homedir(), '.config', 'poste-de-pilotage-classe', 'app-settings.json'),
    path.join(process.env.APPDATA || '', 'poste-de-pilotage-classe', 'app-settings.json'),
  ].filter(Boolean);

  for (const cfgPath of settingsCandidates) {
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
        if (parsed && typeof parsed.dataDir === 'string' && parsed.dataDir.trim()) {
          return path.resolve(parsed.dataDir);
        }
      }
    } catch {
      // Fallback
    }
  }
  return path.join(os.homedir(), 'Documents', 'PosteDePilotageClasse');
}

const DATA_DIR = resolveActiveDataDir();
const ASSETS_DIR = path.join(DATA_DIR, 'assets');
fs.mkdirSync(ASSETS_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// 2. Mini moteur PDF A4 1.4 propre avec encodage WinAnsi français complet
// ---------------------------------------------------------------------------
const WINANSI_MAP = new Map([
  [0x20ac, 0x80], // €
  [0x201a, 0x82],
  [0x0192, 0x83],
  [0x201e, 0x84],
  [0x2026, 0x85], // …
  [0x2020, 0x86],
  [0x2021, 0x87],
  [0x02c6, 0x88],
  [0x2030, 0x89],
  [0x0160, 0x8a],
  [0x2039, 0x8b],
  [0x0152, 0x8c], // Œ
  [0x017d, 0x8e],
  [0x2018, 0x91],
  [0x2019, 0x92], // ’
  [0x201c, 0x93],
  [0x201d, 0x94],
  [0x2022, 0x95], // •
  [0x2013, 0x96], // –
  [0x2014, 0x97], // —
  [0x02dc, 0x98],
  [0x2122, 0x99],
  [0x0161, 0x9a],
  [0x203a, 0x9b],
  [0x0153, 0x9c], // œ
  [0x017e, 0x9e],
  [0x0178, 0x9f],
  [0x2192, 0x2d], // → fallback '-'
]);

function encodePdfString(str) {
  let out = '(';
  for (const ch of str) {
    const code = ch.codePointAt(0) ?? 32;
    if (ch === '\\') {
      out += '\\\\';
    } else if (ch === '(') {
      out += '\\(';
    } else if (ch === ')') {
      out += '\\)';
    } else if (code >= 0x20 && code <= 0x7e) {
      out += ch;
    } else if (code >= 0xa0 && code <= 0xff) {
      out += `\\${code.toString(8).padStart(3, '0')}`;
    } else if (WINANSI_MAP.has(code)) {
      const b = WINANSI_MAP.get(code);
      out += `\\${b.toString(8).padStart(3, '0')}`;
    } else {
      // Décomposer les caractères non-WinAnsi éventuels (flèches, symboles…)
      out += '?';
    }
  }
  out += ')';
  return out;
}

function wrapText(text, maxChars) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ` ${w}`;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function rgbFill([r, g, b]) {
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`;
}

function rgbStroke([r, g, b]) {
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`;
}

const PAGE_W = 595;
const PAGE_H = 842;

/**
 * Construit un PDF multi-pages A4 lisible par pdfjs-dist et retourne ses métadonnées
 * + la liste exacte des caches normalisés générés pour les zones "answerBox".
 */
function createCe2PdfFile(storedFileName, originalName, spec) {
  const streams = [];
  const answerMasks = [];

  spec.pages.forEach((pageSpec, idx) => {
    const pageNum = idx + 1;
    const cmds = [];
    const accent = pageSpec.accentRgb ?? spec.accentRgb ?? [0.31, 0.27, 0.9];
    const lightTint = pageSpec.lightTintRgb ?? [0.94, 0.95, 1.0];

    // Fond blanc propre
    cmds.push('1 1 1 rg 0 0 595 842 re f');

    // Bandeau supérieur
    cmds.push(`${rgbFill(accent)} 0 762 595 80 re f`);
    cmds.push('1 1 1 rg BT /F2 10 Tf 36 814 Td ' + encodePdfString(spec.subjectTag || 'CE2 — CYCLE 2') + ' Tj ET');
    cmds.push('1 1 1 rg BT /F2 20 Tf 36 786 Td ' + encodePdfString(pageSpec.title) + ' Tj ET');
    cmds.push(
      '0.90 0.93 1.00 rg BT /F1 10 Tf 490 814 Td ' +
        encodePdfString(`Page ${pageNum}/${spec.pages.length}`) +
        ' Tj ET'
    );

    if (pageSpec.subtitle) {
      cmds.push(
        '0.32 0.36 0.44 rg BT /F1 11 Tf 36 742 Td ' +
          encodePdfString(pageSpec.subtitle) +
          ' Tj ET'
      );
    }

    let cursorY = pageSpec.subtitle ? 718 : 736;

    for (const block of pageSpec.blocks) {
      if (block.type === 'lesson') {
        const lines = block.lines.flatMap((l) => wrapText(l, 76));
        const boxH = 34 + lines.length * 16 + 10;
        const boxY = cursorY - boxH;
        cmds.push(`${rgbFill(lightTint)} 36 ${boxY} 523 ${boxH} re f`);
        cmds.push(`${rgbStroke(accent)} 1.5 w 36 ${boxY} 523 ${boxH} re S`);
        cmds.push(
          `${rgbFill(accent)} BT /F2 12 Tf 48 ${cursorY - 22} Td ` +
            encodePdfString(block.heading || 'Je retiens') +
            ' Tj ET'
        );
        let ly = cursorY - 42;
        for (const l of lines) {
          cmds.push(`0.10 0.14 0.22 rg BT /F1 11 Tf 48 ${ly} Td ${encodePdfString(l)} Tj ET`);
          ly -= 16;
        }
        cursorY = boxY - 16;
      } else if (block.type === 'exercise') {
        const qLines = block.lines.flatMap((l) => wrapText(l, 78));
        const extraWriteLines = block.writeLines ?? 0;
        const boxH = 32 + qLines.length * 16 + extraWriteLines * 20 + 10;
        const boxY = cursorY - boxH;
        cmds.push('0.98 0.99 1.00 rg ' + `36 ${boxY} 523 ${boxH} re f`);
        cmds.push('0.82 0.85 0.90 RG 1 w ' + `36 ${boxY} 523 ${boxH} re S`);
        cmds.push(
          `${rgbFill(accent)} BT /F2 12 Tf 48 ${cursorY - 22} Td ` +
            encodePdfString(block.heading) +
            ' Tj ET'
        );
        let ly = cursorY - 42;
        for (const l of qLines) {
          cmds.push(`0.12 0.16 0.24 rg BT /F1 11 Tf 48 ${ly} Td ${encodePdfString(l)} Tj ET`);
          ly -= 16;
        }
        for (let i = 0; i < extraWriteLines; i += 1) {
          const lineY = ly - i * 20 - 4;
          cmds.push(`0.72 0.78 0.88 RG 0.8 w 48 ${lineY} m 542 ${lineY} l S`);
        }
        cursorY = boxY - 14;
      } else if (block.type === 'answerBox') {
        // Zone corrigée prête à être masquée par un GraphicMask cliquable au VPI !
        const aLines = block.lines.flatMap((l) => wrapText(l, 74));
        const boxH = 28 + aLines.length * 16 + 10;
        const boxY = cursorY - boxH;

        cmds.push('0.93 0.99 0.96 rg ' + `36 ${boxY} 523 ${boxH} re f`);
        cmds.push('0.10 0.65 0.45 RG 1.2 w ' + `36 ${boxY} 523 ${boxH} re S`);
        cmds.push(
          '0.04 0.47 0.32 rg BT /F2 11 Tf 48 ' +
            (cursorY - 20) +
            ' Td ' +
            encodePdfString(block.heading) +
            ' Tj ET'
        );
        let ly = cursorY - 38;
        for (const l of aLines) {
          cmds.push(`0.06 0.22 0.16 rg BT /F2 11 Tf 52 ${ly} Td ${encodePdfString(l)} Tj ET`);
          ly -= 16;
        }

        // Coordonnées normalisées (origine en haut à gauche [0..1]) pour MaskLayer
        const maskTopPt = PAGE_H - (cursorY - 24);
        const maskHeightPt = boxH - 26;
        answerMasks.push({
          page: pageNum,
          x: Number((42 / PAGE_W).toFixed(4)),
          y: Number((maskTopPt / PAGE_H).toFixed(4)),
          width: Number((510 / PAGE_W).toFixed(4)),
          height: Number((Math.max(24, maskHeightPt) / PAGE_H).toFixed(4)),
          color: block.maskColor || 'indigo',
          label: block.maskLabel || 'Cliquer pour révéler la réponse',
          revealed: false,
        });

        cursorY = boxY - 14;
      } else if (block.type === 'columns') {
        const rows = block.rows ?? [];
        const boxH = 30 + rows.length * 18 + 10;
        const boxY = cursorY - boxH;
        cmds.push('0.99 0.98 0.94 rg ' + `36 ${boxY} 523 ${boxH} re f`);
        cmds.push('0.92 0.78 0.45 RG 1 w ' + `36 ${boxY} 523 ${boxH} re S`);
        cmds.push(
          '0.68 0.38 0.04 rg BT /F2 11 Tf 48 ' +
            (cursorY - 20) +
            ' Td ' +
            encodePdfString(block.heading) +
            ' Tj ET'
        );
        let ly = cursorY - 38;
        for (const [colL, colR] of rows) {
          cmds.push(`0.14 0.16 0.22 rg BT /F1 11 Tf 52 ${ly} Td ${encodePdfString(colL)} Tj ET`);
          cmds.push(`0.14 0.16 0.22 rg BT /F2 11 Tf 305 ${ly} Td ${encodePdfString(colR)} Tj ET`);
          ly -= 18;
        }
        cursorY = boxY - 14;
      }
    }

    // Pied de page discret
    cmds.push('0.86 0.88 0.92 RG 0.8 w 36 42 m 559 42 l S');
    cmds.push(
      '0.45 0.50 0.58 rg BT /F1 9 Tf 36 26 Td ' +
        encodePdfString('Classe de CE2 — Poste de pilotage pédagogique') +
        ' Tj ET'
    );
    cmds.push(
      '0.45 0.50 0.58 rg BT /F1 9 Tf 450 26 Td ' +
        encodePdfString('Année 2026–2027 · Cycle 2') +
        ' Tj ET'
    );

    streams.push(cmds.join('\n'));
  });

  // Assemblage PDF 1.4 exact avec offsets binaires calculés
  const objects = [];
  // 1: Catalog, 2: Pages, 3: Font Helvetica, 4: Font Helvetica-Bold
  const pageObjStart = 5;
  const kidsRefs = streams.map((_, i) => `${pageObjStart + i * 2} 0 R`).join(' ');

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [ ${kidsRefs} ] /Count ${streams.length} >>\nendobj\n`);
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

  streams.forEach((streamText, i) => {
    const pageObjId = pageObjStart + i * 2;
    const contentObjId = pageObjId + 1;
    const streamLen = Buffer.byteLength(streamText, 'latin1');
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamText}\nendstream\nendobj\n`
    );
  });

  const chunks = ['%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'];
  let byteOffset = Buffer.byteLength(chunks[0], 'latin1');
  const offsets = [0];

  for (const objStr of objects) {
    offsets.push(byteOffset);
    chunks.push(objStr);
    byteOffset += Buffer.byteLength(objStr, 'latin1');
  }

  const xrefOffset = byteOffset;
  let xref = `xref\n0 ${offsets.length}\n`;
  xref += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(xref, trailer);

  const fullPdfBuffer = Buffer.concat(chunks.map((c) => Buffer.from(c, 'latin1')));
  const targetPath = path.join(ASSETS_DIR, storedFileName);
  fs.writeFileSync(targetPath, fullPdfBuffer);

  return {
    meta: {
      storedFileName,
      originalName,
      mimeType: 'application/pdf',
      sizeBytes: fullPdfBuffer.length,
    },
    answerMasks,
  };
}

// ---------------------------------------------------------------------------
// 3. Génération des 12 PDF CE2 dans assets/
// ---------------------------------------------------------------------------
console.log(`Génération des PDF de démonstration dans ${ASSETS_DIR}...`);

const pdfSynonymesLecon = createCe2PdfFile(
  'demo_fr_synonymes_lecon_exos.pdf',
  'Français_Vocabulaire_Synonymes_Lecon_Exos.pdf',
  {
    subjectTag: 'FRANÇAIS — VOCABULAIRE (CE2 · P2)',
    accentRgb: [0.31, 0.27, 0.9],
    pages: [
      {
        title: 'Les synonymes — Séance 2',
        subtitle: 'Objectif : Reconnaître et utiliser des mots de sens proche (même classe grammaticale)',
        blocks: [
          {
            type: 'lesson',
            heading: 'Je retiens — Qu’est-ce qu’un synonyme ?',
            lines: [
              'Des synonymes sont des mots qui ont le même sens ou un sens très voisin.',
              'Exemples : joyeux = content ; rapide = véloce ; une demeure = une maison.',
              'Règle importante : deux synonymes ont toujours la même nature grammaticale (nom avec nom, verbe avec verbe, adjectif avec adjectif).',
              'Dans le dictionnaire, l’abréviation « syn. » indique les synonymes du mot.',
            ],
          },
          {
            type: 'exercise',
            heading: 'Exercice 1 — Relie chaque mot de la liste A à son synonyme (collectif VPI)',
            lines: [
              '1) minuscule    2) observer    3) fatigué    4) un récipient',
              'Liste B :  regarder  •  un bol  •  minuscule / tout petit  •  épuisé',
              'Écris sur ton ardoise la paire qui réunit deux adjectifs de sens proche.',
            ],
            writeLines: 2,
          },
          {
            type: 'exercise',
            heading: 'Exercice 2 — Évite les répétitions avec le verbe « faire »',
            lines: [
              'Remplace le verbe « faire » par un verbe plus précis (construire, préparer, réaliser) :',
              'a) Le menuisier fait une étagère en chêne pour la classe.',
              'b) Léo fait un gâteau au chocolat avec sa maman.',
            ],
            writeLines: 2,
          },
        ],
      },
      {
        title: 'Les synonymes — Entraînement différencié',
        subtitle: 'Cahier du jour — Parcours Maisons (étoile 1 : phrases 1–2 / étoile 2 : phrases 1–4)',
        blocks: [
          {
            type: 'exercise',
            heading: 'Exercice 3 — Trouve l’intrus dans chaque liste de synonymes',
            lines: [
              'a) immense  •  gigantesque  •  énorme  •  minuscule  •  colossal',
              'b) murmurer  •  chuchoter  •  hurler  •  souffler',
              'c) courageux  •  vaillant  •  peureux  •  intrépide',
            ],
            writeLines: 3,
          },
          {
            type: 'exercise',
            heading: 'Exercice 4 — Réécriture enrichie (Bonus autonomie)',
            lines: [
              'Réécris ce petit texte en remplaçant les mots soulignés par un synonyme :',
              '« Ce matin, le vent fort souffle sur le grand jardin. L’enfant joyeux marche vite vers l’école. »',
            ],
            writeLines: 4,
          },
        ],
      },
    ],
  }
);

const pdfSynonymesCorrection = createCe2PdfFile(
  'demo_fr_synonymes_correction.pdf',
  'Français_Vocabulaire_Synonymes_Corrigé_VPI.pdf',
  {
    subjectTag: 'CORRIGÉ COLLECTIF VPI — VOCABULAIRE CE2',
    accentRgb: [0.02, 0.59, 0.41],
    pages: [
      {
        title: 'Corrigé — Les synonymes (Séance 2)',
        subtitle: 'Cliquer sur chaque cache bleu au VPI pour révéler la réponse étape par étape',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Corrigé Exercice 1 — Associer les synonymes de même nature',
            lines: [
              'minuscule (adj.) = tout petit   •   observer (verbe) = regarder',
              'fatigué (adj.) = épuisé   •   un récipient (nom) = un bol / un vase',
            ],
            maskColor: 'indigo',
            maskLabel: 'Réponse Ex. 1',
          },
          {
            type: 'answerBox',
            heading: 'Corrigé Exercice 2 — Remplacer le verbe « faire »',
            lines: [
              'a) Le menuisier fabrique / construit une étagère en chêne pour la classe.',
              'b) Léo prépare / cuisine un gâteau au chocolat avec sa maman.',
            ],
            maskColor: 'indigo',
            maskLabel: 'Réponse Ex. 2',
          },
          {
            type: 'answerBox',
            heading: 'Corrigé Exercice 3 — Les intrus (antonymes)',
            lines: [
              'a) Intrus : minuscule (sens contraire)   •   b) Intrus : hurler   •   c) Intrus : peureux',
            ],
            maskColor: 'emerald',
            maskLabel: 'Réponse Ex. 3',
          },
          {
            type: 'answerBox',
            heading: 'Corrigé Exercice 4 — Exemple de texte enrichi',
            lines: [
              '« Ce matin, le vent violent souffle sur l’immense jardin. L’enfant ravi se dirige rapidement vers l’école. »',
            ],
            maskColor: 'amber',
            maskLabel: 'Proposition Ex. 4',
          },
        ],
      },
    ],
  }
);

const pdfMathsMult = createCe2PdfFile(
  'demo_math_multiplication_posee.pdf',
  'Maths_Calcul_Multiplication_Posee_CE2.pdf',
  {
    subjectTag: 'MATHÉMATIQUES — CALCUL POSÉ (CE2 · P2)',
    accentRgb: [0.01, 0.52, 0.78],
    pages: [
      {
        title: 'La multiplication posée à 1 chiffre',
        subtitle: 'Séance 3 : Comprendre et maîtriser la retenue avec les dizaines et centaines',
        blocks: [
          {
            type: 'lesson',
            heading: 'Méthode — Comment poser 146 x 3 ?',
            lines: [
              '1. On aligne bien les unités sous les unités (le plus grand nombre en haut).',
              '2. On commence par les unités : 3 x 6 = 18. On pose 8 et on retient 1 dans la boîte à retenues des dizaines.',
              '3. Puis les dizaines : 3 x 4 = 12, plus la retenue 1 = 13. On pose 3 et on retient 1.',
              '4. Enfin les centaines : 3 x 1 = 3, plus la retenue 1 = 4. Résultat : 438.',
            ],
          },
          {
            type: 'columns',
            heading: 'Entraînement sur l’ardoise puis sur le cahier du jour',
            rows: [
              ['A)  42 x 4  =  .......', 'D)  135 x 3  =  .......'],
              ['B)  56 x 3  =  .......', 'E)  248 x 4  =  .......'],
              ['C)  84 x 5  =  .......', 'F)  379 x 6  =  .......'],
            ],
          },
        ],
      },
      {
        title: 'Corrigé — La multiplication posée',
        subtitle: 'Mise en commun au VPI : vérifie d’abord les retenues !',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Corrigé Niveau 1 (A, B, C)',
            lines: [
              'A) 42 x 4 = 168     •     B) 56 x 3 = 168 (ret. 1)     •     C) 84 x 5 = 420 (ret. 2)',
            ],
            maskColor: 'indigo',
            maskLabel: 'Résultats A-B-C',
          },
          {
            type: 'answerBox',
            heading: 'Corrigé Niveau 2 (D, E, F)',
            lines: [
              'D) 135 x 3 = 405     •     E) 248 x 4 = 992     •     F) 379 x 6 = 2 274',
            ],
            maskColor: 'emerald',
            maskLabel: 'Résultats D-E-F',
          },
        ],
      },
    ],
  }
);

const pdfLecture = createCe2PdfFile(
  'demo_fr_lecture_traineau_or.pdf',
  'Français_Lecture_Le_Mystere_du_Traineau_d_Or.pdf',
  {
    subjectTag: 'FRANÇAIS — LECTURE & COMPRÉHENSION (CE2)',
    accentRgb: [0.31, 0.27, 0.9],
    pages: [
      {
        title: 'Le Mystère du Traîneau d’Or (Chapitre 1)',
        subtitle: 'Fluence et repérage des indices d’espace et de temps',
        blocks: [
          {
            type: 'lesson',
            heading: 'Texte à lire (1 minute de fluence par binôme puis lecture magistrale)',
            lines: [
              'Ce matin-là, une épaisse couche de neige recouvrait les toits du village de Val-d’Argent. Dès sept heures, Maël ouvrit les volets en bois et aperçut d’étranges traces dorées dans la cour de l’école.',
              'Elles semblaient glisser depuis le vieux préau jusqu’au grand sapin du fond du parc. Au pied de l’arbre brillait une petite clé en laiton gravée des initiales « C.E.2 ».',
              '« Regarde, Camille ! s’écria Maël en ajustant son écharpe rouge. Quelqu’un a laissé un message secret sous la branche la plus basse ! »',
            ],
          },
          {
            type: 'exercise',
            heading: 'Questions de compréhension rapide',
            lines: [
              '1. À quelle saison se déroule cette histoire ? Relève deux indices dans le texte.',
              '2. Quels sont les deux personnages présents dès le premier chapitre ?',
            ],
            writeLines: 2,
          },
        ],
      },
      {
        title: 'Le Mystère du Traîneau d’Or (Chapitre 2)',
        subtitle: 'Comprendre l’implicite et les substituts du nom',
        blocks: [
          {
            type: 'lesson',
            heading: 'Suite du récit',
            lines: [
              'Camille déplia le parchemin humide avec précaution. On y lisait quatre énigmes mathématiques entourées de flocons dessinés à l’encre bleue.',
              '« Si tu veux ouvrir le coffre du préau avant midi, retrouve le nombre caché dans la pendule de la mairie ! » murmura-t-elle à son camarade.',
              'Sans perdre une seconde, les deux détectives enfilèrent leurs bottes et coururent vers la place centrale.',
            ],
          },
        ],
      },
      {
        title: 'Corrigé collectif — Indices et compréhension',
        subtitle: 'À révéler après la recherche en îlots',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Indices relevés (Chapitres 1 et 2)',
            lines: [
              'Saison : l’hiver (« épaisse couche de neige », « écharpe rouge », « flocons », « bottes »).',
              'Que désigne « elle » dans « murmura-t-elle » ? Il remplace Camille.',
            ],
            maskColor: 'indigo',
            maskLabel: 'Indices & Substituts',
          },
        ],
      },
    ],
  }
);

const pdfQlmEau = createCe2PdfFile(
  'demo_qlm_etats_eau.pdf',
  'QLM_Sciences_Etats_de_l_Eau_CE2.pdf',
  {
    subjectTag: 'QUESTIONNER LE MONDE — MATIÈRE & VIVANT (CE2)',
    accentRgb: [0.05, 0.58, 0.53],
    pages: [
      {
        title: 'Les trois états de l’eau — Séance 2',
        subtitle: 'Expérimenter la fusion et la solidification (0 °C)',
        blocks: [
          {
            type: 'lesson',
            heading: 'Je retiens — Solide, liquide ou gaz',
            lines: [
              'Dans la nature, l’eau existe sous trois états différents :',
              '• État solide : la glace, le givre, la grêle, la neige (on peut la tenir dans la main).',
              '• État liquide : l’eau du robinet, la pluie, les rivières (elle coule et prend la forme du récipient).',
              '• État gazeux : la vapeur d’eau (invisible dans l’air !). À 0 °C, l’eau liquide devient glace.',
            ],
          },
          {
            type: 'exercise',
            heading: 'Expérience de la classe — Relevé du thermomètre',
            lines: [
              'Nous avons sorti un bac de glaçons du congélateur (-12 °C) à 14 h 20.',
              'Note tes observations au bout de 15 minutes et entoure le bon changement d’état : fusion ou solidification.',
            ],
            writeLines: 3,
          },
        ],
      },
      {
        title: 'Bilan schématique — Les changements d’état',
        subtitle: 'Trace écrite à compléter et révéler',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Synthèse scientifique CE2',
            lines: [
              'Solide -> Liquide : c’est la FUSION (quand la température monte au-dessus de 0 °C).',
              'Liquide -> Solide : c’est la SOLIDIFICATION (à 0 °C).',
              'Liquide -> Gaz : c’est l’ÉVAPORATION (ou l’ébullition à 100 °C).',
            ],
            maskColor: 'emerald',
            maskLabel: 'Changements d’état',
          },
        ],
      },
    ],
  }
);

const pdfEmcConseil = createCe2PdfFile(
  'demo_emc_conseil_classe.pdf',
  'EMC_Conseil_de_Classe_Maisons_CE2.pdf',
  {
    subjectTag: 'EMC — VIVRE ENSEMBLE & CONSEIL DE CLASSE (CE2)',
    accentRgb: [0.85, 0.47, 0.02],
    pages: [
      {
        title: 'Conseil de classe de la semaine',
        subtitle: 'Écouter autrui, argumenter et décider ensemble des actions de solidarité',
        blocks: [
          {
            type: 'lesson',
            heading: 'Les 4 règles d’or du Conseil',
            lines: [
              '1. On lève la main et on attend que le bâton de parole arrive.',
              '2. On critique une situation ou une idée, jamais une personne.',
              '3. On utilise « Je propose… », « Je félicite… » ou « J’ai besoin d’aide pour… ».',
              '4. Les décisions votées à la majorité s’appliquent à toute la classe.',
            ],
          },
          {
            type: 'exercise',
            heading: 'Ordre du jour de ce lundi',
            lines: [
              '• Point 1 : Bilan du calme dans les couloirs (félicitations aux Renards d’Émeraude !).',
              '• Point 2 : Organisation du tutorat lecture entre pairs pour la semaine.',
              '• Point 3 : Préparation de la carte de vœux collective de la classe.',
            ],
            writeLines: 3,
          },
        ],
      },
    ],
  }
);

const pdfGnAccords = createCe2PdfFile(
  'demo_fr_gn_accords_seance.pdf',
  'Français_Grammaire_Groupe_Nominal_Accords.pdf',
  {
    subjectTag: 'FRANÇAIS — GRAMMAIRE & ACCORDS (CE2 · P2)',
    accentRgb: [0.31, 0.27, 0.9],
    pages: [
      {
        title: 'Le groupe nominal et la chaîne d’accords',
        subtitle: 'Séance 4 : Accorder le déterminant, le nom et l’adjectif en genre et en nombre',
        blocks: [
          {
            type: 'lesson',
            heading: 'La chaîne d’accords dans le Groupe Nominal (D + N + Adj)',
            lines: [
              'Dans un groupe nominal, le nom noyau est le chef : il donne son genre (masculin/féminin) et son nombre (singulier/pluriel) au déterminant et à l’adjectif.',
              'Exemple : des chapeaux pointus (masculin pluriel)   •   une grande forêt silencieuse (féminin singulier).',
            ],
          },
          {
            type: 'exercise',
            heading: 'Transforme ces groupes nominaux au féminin puis au pluriel',
            lines: [
              '1. un petit renard rusé     ->     ....................................................',
              '2. un vieux château fort   ->     ....................................................',
              '3. un élève attentif       ->     ....................................................',
            ],
            writeLines: 2,
          },
        ],
      },
      {
        title: 'Corrigé Grammaire — Les accords dans le GN',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Vérification des accords',
            lines: [
              '1. une petite renarde rusée  /  des petits renards rusés',
              '2. de vieux châteaux forts  •  3. une élève attentive / des élèves attentives',
            ],
            maskColor: 'indigo',
            maskLabel: 'Corrigé GN',
          },
        ],
      },
    ],
  }
);

const pdfNombres = createCe2PdfFile(
  'demo_math_nombres_10000.pdf',
  'Maths_Numeration_Nombres_jusqu_a_10000.pdf',
  {
    subjectTag: 'MATHÉMATIQUES — NUMÉRATION (CE2)',
    accentRgb: [0.01, 0.52, 0.78],
    pages: [
      {
        title: 'Les nombres jusqu’à 10 000',
        subtitle: 'Décomposer, comparer et placer sur la droite graduée',
        blocks: [
          {
            type: 'lesson',
            heading: 'Rappel — Tableau des rangs (M · C · D · U)',
            lines: [
              '1 millier = 10 centaines = 100 dizaines = 1 000 unités.',
              'Exemple : 4 628 = (4 x 1 000) + (6 x 100) + (2 x 10) + 8 = 4 000 + 600 + 20 + 8.',
              'Dans 4 628 : le chiffre des centaines est 6, mais le nombre de centaines est 46 !',
            ],
          },
          {
            type: 'exercise',
            heading: 'À toi de jouer : compare avec < ou > puis range dans l’ordre croissant',
            lines: [
              '3 490 ..... 3 940     •     6 080 ..... 6 008     •     9 999 ..... 10 000',
              'Range : 4 502  •  4 052  •  5 420  •  4 520',
            ],
            writeLines: 2,
          },
        ],
      },
      {
        title: 'Corrigé Numération',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Correction des comparaisons et du rangement',
            lines: [
              '3 490 < 3 940     •     6 080 > 6 008     •     9 999 < 10 000',
              'Ordre croissant : 4 052 < 4 502 < 4 520 < 5 420',
            ],
            maskColor: 'indigo',
            maskLabel: 'Corrigé Numération',
          },
        ],
      },
    ],
  }
);

const pdfDictee = createCe2PdfFile(
  'demo_fr_dictee_preparee_n12.pdf',
  'Français_Dictee_Preparee_n12_Homophones.pdf',
  {
    subjectTag: 'FRANÇAIS — ORTHOGRAPHE & DICTÉE N°12 (CE2)',
    accentRgb: [0.31, 0.27, 0.9],
    pages: [
      {
        title: 'Dictée préparée n°12 — Les homophones a/à et et/est',
        subtitle: 'Séance de préparation puis dictée bilan du vendredi',
        blocks: [
          {
            type: 'lesson',
            heading: 'Les astuces pour ne plus confondre',
            lines: [
              '• a (sans accent) = verbe avoir : on peut remplacer par « avait ». Ex. : Il a froid -> Il avait froid.',
              '• à (avec accent) = préposition invariable : impossible de dire « avait ».',
              '• est = verbe être (remplacer par « était »)   •   et = mot de liaison (remplacer par « et puis »).',
            ],
          },
          {
            type: 'exercise',
            heading: 'Mots à mémoriser pour vendredi',
            lines: [
              'Noms : l’hiver • une écharpe • le chemin • un flocon',
              'Verbes : briller • patiner • protéger (au présent)   •   Mots invariables : soudain, devant, toujours',
            ],
          },
        ],
      },
      {
        title: 'Texte de la dictée bilan (caché pendant la dictée !)',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Texte officiel à révéler pour l’autocorrection au stylo vert',
            lines: [
              'Soudain, la neige tombe devant l’école et recouvre le chemin. Camille a mis son écharpe chaude et elle regarde toujours les flocons qui brillent à la fenêtre. L’hiver est déjà là !',
            ],
            maskColor: 'rose',
            maskLabel: 'Texte Dictée n°12',
          },
        ],
      },
    ],
  }
);

const pdfProblemes = createCe2PdfFile(
  'demo_math_problemes_lutins.pdf',
  'Maths_Problemes_a_Etapes_CE2.pdf',
  {
    subjectTag: 'MATHÉMATIQUES — RÉSOLUTION DE PROBLÈMES (CE2)',
    accentRgb: [0.01, 0.52, 0.78],
    pages: [
      {
        title: 'Problèmes à étapes — Les préparatifs de fin de période',
        subtitle: 'Modéliser avec un schéma en barre avant de poser le calcul',
        blocks: [
          {
            type: 'exercise',
            heading: 'Problème 1 — La bibliothèque de classe',
            lines: [
              'L’école a commandé 4 cartons de 28 albums chacun pour la classe de CE2. On a déjà rangé 65 albums sur les étagères. Combien d’albums reste-t-il à ranger ?',
            ],
            writeLines: 2,
          },
          {
            type: 'exercise',
            heading: 'Problème 2 — La sortie patinoire',
            lines: [
              'Les 22 élèves de CE2 et 3 accompagnateurs prennent le car. Chaque place coûte 6 euros. Quel est le prix total pour tout le groupe ?',
            ],
            writeLines: 2,
          },
        ],
      },
      {
        title: 'Corrigé Schémas & Calculs',
        blocks: [
          {
            type: 'answerBox',
            heading: 'Correction Problème 1',
            lines: [
              'Étape 1 : 4 x 28 = 112 albums au total.   Étape 2 : 112 - 65 = 47 albums restants.',
            ],
            maskColor: 'indigo',
            maskLabel: 'Corrigé Pb 1',
          },
          {
            type: 'answerBox',
            heading: 'Correction Problème 2',
            lines: [
              'Étape 1 : 22 + 3 = 25 personnes.   Étape 2 : 25 x 6 = 150 euros au total.',
            ],
            maskColor: 'emerald',
            maskLabel: 'Corrigé Pb 2',
          },
        ],
      },
    ],
  }
);

const pdfAnglais = createCe2PdfFile(
  'demo_lve_winter_christmas.pdf',
  'Anglais_LVE_Winter_Dialogue_CE2.pdf',
  {
    subjectTag: 'LANGUES VIVANTES — ANGLAIS (CE2 · P2)',
    accentRgb: [0.49, 0.23, 0.93],
    pages: [
      {
        title: 'Winter & Feelings — Listen and Speak!',
        subtitle: 'Comprendre des questions simples et exprimer ses préférences',
        blocks: [
          {
            type: 'lesson',
            heading: 'Key Vocabulary & Dialogue',
            lines: [
              'Teacher: "Hello class! What’s the weather like today?"',
              'Students: "It’s cold and snowy! Put on your coat and your scarf!"',
              'Pair work: "Do you like winter?" -> "Yes, I do! / No, I don’t, I prefer sunny days."',
            ],
          },
          {
            type: 'columns',
            heading: 'Flashcards de la séance (répéter à voix haute)',
            rows: [
              ['Snowman  =  le bonhomme de neige', 'Coat  =  le manteau'],
              ['Gloves  =  les gants', 'Scarf  =  l’écharpe'],
              ['Cold  =  froid', 'Happy  =  joyeux'],
            ],
          },
        ],
      },
    ],
  }
);

const pdfPrepVocab = createCe2PdfFile(
  'demo_prep_vocab_synonymes.pdf',
  'Fiche_Preparation_CE2_Vocabulaire_Synonymes.pdf',
  {
    subjectTag: 'FICHE DE PRÉPARATION CE2 — VOCABULAIRE',
    accentRgb: [0.31, 0.27, 0.9],
    pages: [
      {
        title: 'Séquence Vocabulaire P2 — Les synonymes (Séance 2)',
        subtitle: 'Niveau CE2 · Cycle 2 · Durée 70 min · Socle commun Domaine 1',
        blocks: [
          {
            type: 'lesson',
            heading: 'Compétence & Objectif opérationnel',
            lines: [
              'Compétence CE2 : Structurer le lexique (familles de mots, préfixes/suffixes, synonymes, antonymes).',
              'Objectif : Identifier des synonymes en respectant la classe grammaticale et éviter les répétitions du verbe « faire ».',
              'Différenciation : Groupe Soutien (étiquettes illustrées + 2 phrases) / Autonomie (texte enrichi Ex. 4).',
            ],
          },
          {
            type: 'columns',
            heading: 'Déroulement minuté de la séance',
            rows: [
              ['10 min — Rappel & tri collectif VPI', 'Manipulation paires nom/verbe/adjectif'],
              ['15 min — Leçon & Ex. 1 sur ardoise', 'Repérer la même nature grammaticale'],
              ['30 min — Entraînement différencié', 'Cahier du jour + atelier dirigé PPRE/PAP'],
              ['15 min — Mise en commun au VPI', 'Corrigé interactif avec caches cliquables'],
            ],
          },
        ],
      },
    ],
  }
);

// ---------------------------------------------------------------------------
// 4. Classe de 22 élèves CE2, 4 Maisons, Responsables légaux, Réunions, Notes
// ---------------------------------------------------------------------------
const HOUSES = [
  {
    id: 'house_lions',
    name: 'Les Lions d’Or',
    colorHex: '#d97706',
    emblem: 'lion',
    points: 188,
    motto: 'Courage, entraide et persévérance',
    goalPoints: 250,
  },
  {
    id: 'house_aigles',
    name: 'Les Aigles d’Azur',
    colorHex: '#0284c7',
    emblem: 'eagle',
    points: 194,
    motto: 'Curiosité, écoute et hauteur de vue',
    goalPoints: 250,
  },
  {
    id: 'house_renards',
    name: 'Les Renards d’Émeraude',
    colorHex: '#059669',
    emblem: 'fox',
    points: 179,
    motto: 'Astuce, esprit d’équipe et calme',
    goalPoints: 250,
  },
  {
    id: 'house_hiboux',
    name: 'Les Hiboux de Rubis',
    colorHex: '#e11d48',
    emblem: 'owl',
    points: 184,
    motto: 'Sagesse, créativité et respect',
    goalPoints: 250,
  },
];

// Profil pédagogique par élève : 0 = solide (A), 1 = homogène bon (A/PA), 2 = fragile/PPRE/PAP, 3 = très en difficulté
const STUDENT_SPECS = [
  {
    id: 'stu_01', firstName: 'Lina', lastName: 'Benali', gender: 'F', birthDate: '2018-03-14', ine: '26091001A',
    houseId: 'house_lions', address: '14 rue des Lilas, 69003 Lyon',
    guardians: [{ id: 'g_01a', firstName: 'Nadia', lastName: 'Benali', relation: 'Mère', phone: '06 12 45 78 10', email: 'nadia.benali@exemple.fr' }, { id: 'g_01b', firstName: 'Karim', lastName: 'Benali', relation: 'Père', phone: '06 12 45 78 11' }],
    tags: [], tier: 0,
    keyFollowUpPoints: 'Très bonne lectrice ; motiver à prendre la parole en grand groupe sans timidité.',
    notes: [{ id: 'n_01a', date: '2026-10-12', category: 'progres', text: 'A animé la lecture dialoguée avec beaucoup d’assurance.' }],
    meetings: [{ id: 'pm_01a', date: '2026-11-19', attendees: 'Mme Benali (mère)', summary: 'Bilan P1 très satisfaisant, fluence à 105 mots/min.', decisions: 'Proposer des romans longs de la bibliothèque.', followUp: 'Suivi oral en P2', pinned: true }],
  },
  {
    id: 'stu_02', firstName: 'Noah', lastName: 'Morel', gender: 'M', birthDate: '2018-06-22', ine: '26091002B',
    houseId: 'house_lions', address: '8 avenue Jean Jaurès, 69007 Lyon',
    guardians: [{ id: 'g_02a', firstName: 'Sophie', lastName: 'Morel', relation: 'Mère', phone: '06 34 19 82 40', email: 's.morel@exemple.fr' }],
    tags: ['PPRE', 'Dys'], tier: 2,
    difficultiesSummary: 'Dysorthographie légère ; lenteur en copie et mémorisation des tables.',
    keyFollowUpPoints: 'Donner supports photocopiés en police aérée + 1/3 temps sur les dictées ; suivi orthophoniste le mardi soir.',
    notes: [
      { id: 'n_02a', date: '2026-09-21', category: 'amenagement', text: 'Mise en place de la fiche mémo homophones sur le bureau.' },
      { id: 'n_02b', date: '2026-12-03', category: 'progres', text: 'Très belle progression en calcul posé avec le code couleur M-C-D-U.' },
    ],
    meetings: [
      { id: 'pm_02a', date: '2026-09-24', attendees: 'Mme Morel, enseignant', summary: 'Signature du PPRE période 1-2 pour la lecture-écriture.', decisions: 'Dictées à trous adaptées (10 mots cibles) + APC jeudi matin.', followUp: 'Point d’étape avant Noël', pinned: true },
      { id: 'pm_02b', date: '2026-12-04', attendees: 'M. et Mme Morel', summary: 'Progrès nets en fluence (+18 mots/min) et confiance retrouvée.', decisions: 'Poursuivre les dictées aménagées en P3.', pinned: false },
    ],
  },
  {
    id: 'stu_03', firstName: 'Camille', lastName: 'Laurent', gender: 'F', birthDate: '2018-01-09', ine: '26091003C',
    houseId: 'house_aigles', address: '27 rue Garibaldi, 69006 Lyon',
    guardians: [{ id: 'g_03a', firstName: 'Claire', lastName: 'Laurent', relation: 'Mère', phone: '06 77 12 30 98' }, { id: 'g_03b', firstName: 'Julien', lastName: 'Laurent', relation: 'Père', phone: '06 77 12 30 99' }],
    tags: [], tier: 0,
    keyFollowUpPoints: 'Excellente compréhension de problèmes ; tutrice désignée en binôme maths.',
    notes: [{ id: 'n_03a', date: '2026-11-10', category: 'progres', text: 'Aide volontiers ses camarades d’îlot en vérifiant ses calculs.' }],
    meetings: [{ id: 'pm_03a', date: '2026-11-16', attendees: 'M. Laurent', summary: 'Résultats P1 acquis dans tous les domaines.', decisions: 'Proposer les problèmes étoiles bonus.', pinned: false }],
  },
  {
    id: 'stu_04', firstName: 'Léo', lastName: 'Dupont', gender: 'M', birthDate: '2018-09-02', ine: '26091004D',
    houseId: 'house_aigles', address: '5 impasse des Mimosas, 69008 Lyon',
    guardians: [{ id: 'g_04a', firstName: 'Élodie', lastName: 'Dupont', relation: 'Mère', phone: '06 55 28 91 04' }],
    tags: ['PAP', 'TDAH'], tier: 2,
    difficultiesSummary: 'Besoin de séquencer les consignes une par une ; impulsivité à l’oral.',
    keyFollowUpPoints: 'Placé au premier rang près du bureau ; timer sablier très efficace ; fractionner les fiches en 2 parties.',
    notes: [{ id: 'n_04a', date: '2026-10-08', category: 'amenagement', text: 'Utilisation du casque antibruit lors des temps individuels : très bénéfique.' }],
    meetings: [{ id: 'pm_04a', date: '2026-10-13', attendees: 'Mme Dupont, médecin scolaire (PAP)', summary: 'Actualisation du PAP CE2.', decisions: 'Consignes surlignées + droit à une pause courte entre deux exercices.', pinned: true }],
  },
  {
    id: 'stu_05', firstName: 'Emma', lastName: 'Roux', gender: 'F', birthDate: '2018-04-18', ine: '26091005E',
    houseId: 'house_renards', address: '31 cours Gambetta, 69007 Lyon',
    guardians: [{ id: 'g_05a', firstName: 'Marc', lastName: 'Roux', relation: 'Père', phone: '06 41 09 22 66' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Sérieuse ; consolider les retenues en soustraction et multiplication.',
    notes: [],
    meetings: [{ id: 'pm_05a', date: '2026-11-23', attendees: 'M. Roux', summary: 'Bonne rentrée en CE2, travail régulier à la maison.', decisions: 'Revoir les tables de 3 et 4 en jeu flash.', pinned: false }],
  },
  {
    id: 'stu_06', firstName: 'Gabriel', lastName: 'Petit', gender: 'M', birthDate: '2018-11-11', ine: '26091006F',
    houseId: 'house_renards', address: '19 rue Pasteur, 69007 Lyon',
    guardians: [{ id: 'g_06a', firstName: 'Céline', lastName: 'Petit', relation: 'Mère', phone: '06 88 71 04 32' }],
    tags: ['PAI'], tier: 1,
    difficultiesSummary: 'PAI allergie arachide (trousse d’urgence en classe et au restaurant scolaire).',
    keyFollowUpPoints: 'Vérifier la trousse PAI à chaque sortie scolaire ; très bon esprit logique.',
    notes: [{ id: 'n_06a', date: '2026-09-07', category: 'amenagement', text: 'PAI vérifié et signé pour l’année 2026-2027.' }],
    meetings: [],
  },
  {
    id: 'stu_07', firstName: 'Chloé', lastName: 'Mercier', gender: 'F', birthDate: '2018-02-27', ine: '26091007G',
    houseId: 'house_hiboux', address: '42 rue Duguesclin, 69006 Lyon',
    guardians: [{ id: 'g_07a', firstName: 'Anne', lastName: 'Mercier', relation: 'Mère', phone: '06 23 94 11 55' }],
    tags: [], tier: 0,
    keyFollowUpPoints: 'Excellente en production d’écrits et arts plastiques.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_08', firstName: 'Adam', lastName: 'Khelifi', gender: 'M', birthDate: '2018-05-05', ine: '26091008H',
    houseId: 'house_hiboux', address: '3 square des Platanes, 69008 Lyon',
    guardians: [{ id: 'g_08a', firstName: 'Samira', lastName: 'Khelifi', relation: 'Mère', phone: '06 90 44 12 73' }],
    tags: ['PPRE', 'RASED', 'APC'], tier: 3,
    difficultiesSummary: 'Fragilités importantes en décodage/fluence (52 mots/min) et numération > 1000.',
    keyFollowUpPoints: 'Suivi RASED (maître E) mardi et jeudi matin + APC fluence ; manipuler les cubes de numération avant tout calcul.',
    notes: [
      { id: 'n_08a', date: '2026-09-18', category: 'difficulte', text: 'Évaluations nationales début CE2 : besoin d’un étayage renforcé en lecture.' },
      { id: 'n_08b', date: '2026-12-01', category: 'progres', text: 'Commence à automatiser les compléments à 100 sur l’ardoise.' },
    ],
    meetings: [
      { id: 'pm_08a', date: '2026-09-29', attendees: 'Mme Khelifi, maître E RASED', summary: 'Présentation des bilans nationaux et lancement PPRE + RASED.', decisions: 'Lecture quotidienne guidée de 10 min à la maison avec fiches fluences adaptées.', followUp: 'Réunion mi-janvier', pinned: true },
    ],
  },
  {
    id: 'stu_09', firstName: 'Jade', lastName: 'Faure', gender: 'F', birthDate: '2018-07-19', ine: '26091009I',
    houseId: 'house_lions', address: '11 rue Montesquieu, 69007 Lyon',
    guardians: [{ id: 'g_09a', firstName: 'Thomas', lastName: 'Faure', relation: 'Père', phone: '06 14 63 87 20' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Très volontaire, soigner la présentation du cahier du jour.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_10', firstName: 'Lucas', lastName: 'Garnier', gender: 'M', birthDate: '2018-08-14', ine: '26091010J',
    houseId: 'house_aigles', address: '65 rue de Marseille, 69007 Lyon',
    guardians: [{ id: 'g_10a', firstName: 'Hélène', lastName: 'Garnier', relation: 'Mère', phone: '06 62 39 50 18' }],
    tags: ['PPS'], tier: 3,
    difficultiesSummary: 'Notification MDPH — accompagnement AESH mutualisé 12 h/semaine ; fatigabilité en fin d’après-midi.',
    keyFollowUpPoints: 'Prévoir manipulations concrètes en géométrie (règle antidérapante) et double jeu de manuels maison/école.',
    notes: [{ id: 'n_10a', date: '2026-11-25', category: 'amenagement', text: 'ESS réalisée : aménagements validés, très bonne intégration dans l’îlot Aigles.' }],
    meetings: [{ id: 'pm_10a', date: '2026-11-25', attendees: 'Parents, AESH, enseignante référente MDPH', summary: 'Équipe de Suivi de Scolarisation (ESS) T1.', decisions: 'Maintien AESH + utilisation grille de relecture simplifiée.', pinned: true }],
  },
  {
    id: 'stu_11', firstName: 'Manon', lastName: 'Chevalier', gender: 'F', birthDate: '2018-03-30', ine: '26091011K',
    houseId: 'house_renards', address: '9 rue Bechevelin, 69007 Lyon',
    guardians: [{ id: 'g_11a', firstName: 'Paul', lastName: 'Chevalier', relation: 'Père', phone: '06 71 82 34 09' }],
    tags: [], tier: 0,
    keyFollowUpPoints: 'Maîtrise solide en grammaire et orthographe.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_12', firstName: 'Hugo', lastName: 'Bernard', gender: 'M', birthDate: '2018-10-03', ine: '26091012L',
    houseId: 'house_hiboux', address: '18 avenue Berthelot, 69007 Lyon',
    guardians: [{ id: 'g_12a', firstName: 'Julie', lastName: 'Bernard', relation: 'Mère', phone: '06 48 25 60 77' }],
    tags: ['APC'], tier: 2,
    difficultiesSummary: 'Confusions ponctuelles d’homophones et retenues en soustraction.',
    keyFollowUpPoints: 'APC du jeudi 8h00 sur la résolution de problèmes à deux étapes.',
    notes: [],
    meetings: [{ id: 'pm_12a', date: '2026-11-12', attendees: 'Mme Bernard', summary: 'Point mi-période positif sur l’attitude de travail.', decisions: 'Rejoindre le groupe 2 en remédiation maths.', pinned: false }],
  },
  {
    id: 'stu_13', firstName: 'Inès', lastName: 'Mansouri', gender: 'F', birthDate: '2018-05-24', ine: '26091013M',
    houseId: 'house_lions', address: '22 rue Rachais, 69003 Lyon',
    guardians: [{ id: 'g_13a', firstName: 'Leila', lastName: 'Mansouri', relation: 'Mère', phone: '06 39 10 47 85' }],
    tags: ['Allophone'], tier: 2,
    difficultiesSummary: 'Enrichissement du lexique abstrait et temps du passé en français.',
    keyFollowUpPoints: 'Très vive en mathématiques ; soutenir la compréhension des énoncés complexes grâce aux schémas.',
    notes: [{ id: 'n_13a', date: '2026-10-16', category: 'progres', text: 'Fait de gros progrès à l’oral pendant les débats EMC.' }],
    meetings: [],
  },
  {
    id: 'stu_14', firstName: 'Raphaël', lastName: 'Vidal', gender: 'M', birthDate: '2018-02-12', ine: '26091014N',
    houseId: 'house_aigles', address: '7 rue Creuzet, 69007 Lyon',
    guardians: [{ id: 'g_14a', firstName: 'Benoît', lastName: 'Vidal', relation: 'Père', phone: '06 50 93 17 41' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Bon lecteur, encourager à se relire avant de rendre son cahier.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_15', firstName: 'Zoé', lastName: 'Perrin', gender: 'F', birthDate: '2018-04-04', ine: '26091015O',
    houseId: 'house_renards', address: '16 rue Jaboulay, 69007 Lyon',
    guardians: [{ id: 'g_15a', firstName: 'Marion', lastName: 'Perrin', relation: 'Mère', phone: '06 83 22 71 90' }],
    tags: [], tier: 0,
    keyFollowUpPoints: 'Excellente en vocabulaire et grande rigueur en géométrie.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_16', firstName: 'Maël', lastName: 'Blanc', gender: 'M', birthDate: '2018-12-01', ine: '26091016P',
    houseId: 'house_hiboux', address: '4 rue Thibaudière, 69007 Lyon',
    guardians: [{ id: 'g_16a', firstName: 'Aurélie', lastName: 'Blanc', relation: 'Mère', phone: '06 19 88 03 64' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Curieux en sciences QLM, doit rester attentif pendant les dictées.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_17', firstName: 'Sarah', lastName: 'Gauthier', gender: 'F', birthDate: '2018-06-08', ine: '26091017Q',
    houseId: 'house_lions', address: '29 rue Mazenod, 69003 Lyon',
    guardians: [{ id: 'g_17a', firstName: 'David', lastName: 'Gauthier', relation: 'Père', phone: '06 74 51 29 03' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Écriture cursive très soignée.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_18', firstName: 'Tom', lastName: 'Marchand', gender: 'M', birthDate: '2018-08-29', ine: '26091018R',
    houseId: 'house_aigles', address: '12 rue Domer, 69007 Lyon',
    guardians: [{ id: 'g_18a', firstName: 'Laure', lastName: 'Marchand', relation: 'Mère', phone: '06 31 67 45 12' }],
    tags: ['PPRE'], tier: 2,
    difficultiesSummary: 'Hésitations en calcul mental et mémorisation des tables de multiplication.',
    keyFollowUpPoints: 'Cartes flash tables à la maison 5 min/jour.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_19', firstName: 'Léna', lastName: 'Fontaine', gender: 'F', birthDate: '2018-01-25', ine: '26091019S',
    houseId: 'house_renards', address: '33 rue Renan, 69007 Lyon',
    guardians: [{ id: 'g_19a', firstName: 'Nicolas', lastName: 'Fontaine', relation: 'Père', phone: '06 45 70 88 15' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Élève motrice dans la Maison des Renards d’Émeraude.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_20', firstName: 'Enzo', lastName: 'Robin', gender: 'M', birthDate: '2018-09-16', ine: '26091020T',
    houseId: 'house_hiboux', address: '50 grande rue de la Guillotière, 69007 Lyon',
    guardians: [{ id: 'g_20a', firstName: 'Sandrine', lastName: 'Robin', relation: 'Mère', phone: '06 27 95 42 81' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Très actif en EPS et mathématiques.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_21', firstName: 'Clara', lastName: 'Morin', gender: 'F', birthDate: '2018-07-07', ine: '26091021U',
    houseId: 'house_lions', address: '15 rue Villeroy, 69003 Lyon',
    guardians: [{ id: 'g_21a', firstName: 'Stéphane', lastName: 'Morin', relation: 'Père', phone: '06 99 13 54 67' }],
    tags: [], tier: 0,
    keyFollowUpPoints: 'Acquis très solides en lecture, grammaire et calcul.',
    notes: [],
    meetings: [],
  },
  {
    id: 'stu_22', firstName: 'Yanis', lastName: 'Haddad', gender: 'M', birthDate: '2018-10-21', ine: '26091022V',
    houseId: 'house_hiboux', address: '21 rue Saint-Michel, 69007 Lyon',
    guardians: [{ id: 'g_22a', firstName: 'Meriem', lastName: 'Haddad', relation: 'Mère', phone: '06 60 84 19 37' }],
    tags: [], tier: 1,
    keyFollowUpPoints: 'Très belle progression en lecture à voix haute depuis octobre.',
    notes: [],
    meetings: [],
  },
];

// ---------------------------------------------------------------------------
// 5. Évaluations de Septembre à Décembre (P1 + P2) & résultats synchronisés
// ---------------------------------------------------------------------------
const CLASS_EVALUATIONS_SPEC = [
  // PÉRIODE 1 (Septembre – Octobre)
  { id: 'ev_p1_nat_lec', title: 'Éval. nationale début CE2 — Lecture', notion: 'Fluence et compréhension de phrases', subjectId: 'fr_lecture', competencyId: 'ce2_fr_lec_1', period: 'P1', date: '2026-09-17', gradingMode: 'percent', isMajorAssessment: true },
  { id: 'ev_p1_nat_num', title: 'Éval. nationale début CE2 — Nombres', notion: 'Nombres jusqu’à 1 000 & droite graduée', subjectId: 'math_nombres', competencyId: 'ce2_m_nb_1', period: 'P1', date: '2026-09-18', gradingMode: 'percent', isMajorAssessment: true },
  { id: 'ev_p1_gram1', title: 'Repérer le verbe et son sujet', notion: 'Le verbe conjugué dans la phrase', subjectId: 'fr_grammaire', competencyId: 'ce2_fr_gram_1', period: 'P1', date: '2026-10-02', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p1_cal1', title: 'Calcul mental & additions posées', notion: 'Tables d’addition & retenues', subjectId: 'math_calcul', competencyId: 'ce2_m_cal_2', period: 'P1', date: '2026-10-09', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p1_qlm_t', title: 'Se repérer dans le temps long', notion: 'Calendrier, générations et frise', subjectId: 'qlm_temps', competencyId: 'ce2_qlm_tps_1', period: 'P1', date: '2026-10-13', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p1_ecr1', title: 'Copie soignée & Récit court', notion: 'Copier 8 lignes sans erreur', subjectId: 'fr_ecrit', competencyId: 'ce2_fr_ecr_1', period: 'P1', date: '2026-10-15', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p1_eps', title: 'Parcours athlétique & endurance', notion: 'Courir longtemps régulièrement', subjectId: 'eps', competencyId: 'ce2_eps_1', period: 'P1', date: '2026-10-16', gradingMode: 'levels', isMajorAssessment: false },

  // PÉRIODE 2 (Novembre – Décembre)
  { id: 'ev_p2_lec2', title: 'Compréhension implicite — Contes d’hiver', notion: 'Identifier substituts et implicite', subjectId: 'fr_lecture', competencyId: 'ce2_fr_lec_2', period: 'P2', date: '2026-11-13', gradingMode: 'levels', isMajorAssessment: true },
  { id: 'ev_p2_ort', title: 'Dictée bilan n°10 — Accords & homophones', notion: 'Accords GN + a/à, et/est', subjectId: 'fr_ortho', competencyId: 'ce2_fr_ort_3', period: 'P2', date: '2026-11-20', gradingMode: 'percent', isMajorAssessment: true },
  { id: 'ev_p2_voc', title: 'Ordre alphabétique & familles de mots', notion: 'Dictionnaire et préfixes', subjectId: 'fr_vocab', competencyId: 'ce2_fr_voc_1', period: 'P2', date: '2026-11-27', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p2_ora', title: 'Récitation expressive de poésie', notion: 'Prendre la parole devant la classe', subjectId: 'fr_oral', competencyId: 'ce2_fr_ora_2', period: 'P2', date: '2026-12-01', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p2_prb', title: 'Problèmes à étapes (additifs/multiplicatifs)', notion: 'Schéma en barre & phrase réponse', subjectId: 'math_prob', competencyId: 'ce2_m_prb_1', period: 'P2', date: '2026-12-04', gradingMode: 'percent', isMajorAssessment: true },
  { id: 'ev_p2_mes', title: 'Longueurs (mm, cm, m, km) & Heure', notion: 'Conversions simples & durées', subjectId: 'math_mesures', competencyId: 'ce2_m_mes_1', period: 'P2', date: '2026-12-07', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p2_geo', title: 'Angle droit, carré & rectangle', notion: 'Tracer à l’équerre et à la règle', subjectId: 'math_geom', competencyId: 'ce2_m_geo_1', period: 'P2', date: '2026-12-08', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p2_qlm_v', title: 'Le vivant & états de la matière (P2)', notion: 'Besoins des plantes et fusion', subjectId: 'qlm_vivant', competencyId: 'ce2_qlm_viv_1', period: 'P2', date: '2026-12-10', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p2_emc_art_lve', title: 'Anglais — Salutations & Couleurs', notion: 'Comprendre des consignes simples', subjectId: 'anglais', competencyId: 'ce2_lve_1', period: 'P2', date: '2026-12-10', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p2_emc', title: 'EMC — Règles collectives & débat', notion: 'Respecter autrui au conseil', subjectId: 'emc', competencyId: 'ce2_emc_1', period: 'P2', date: '2026-12-11', gradingMode: 'levels', isMajorAssessment: false },
  { id: 'ev_p2_arts', title: 'Arts plastiques — Paysages géométriques', notion: 'Composition & contraste de couleurs', subjectId: 'arts', competencyId: 'ce2_art_1', period: 'P2', date: '2026-12-11', gradingMode: 'levels', isMajorAssessment: false },
];

function scoreToLevel(pct) {
  if (pct >= 75) return 'A';
  if (pct >= 45) return 'PA';
  return 'NA';
}

function deterministicPercent(studentIdx, tier, evalIdx, period, subjectId) {
  const baseByTier = [88, 72, 52, 36][tier] ?? 70;
  // Montrer une vraie progression de P1 vers P2 + variation réaliste par discipline
  const periodBoost = period === 'P2' ? 6 : 0;
  const specialtyBonus =
    subjectId === 'eps' || subjectId === 'arts'
      ? 12
      : subjectId === 'emc'
      ? 10
      : 0;
  const jitter = ((studentIdx * 17 + evalIdx * 29) % 19) - 9; // -9..+9
  return Math.max(18, Math.min(98, baseByTier + periodBoost + specialtyBonus + jitter));
}

const classEvaluations = [];
const studentEvalsById = new Map(STUDENT_SPECS.map((s) => [s.id, []]));

CLASS_EVALUATIONS_SPEC.forEach((evSpec, evalIdx) => {
  const results = {};
  STUDENT_SPECS.forEach((stu, sIdx) => {
    // Simuler 1 élève absent (NE) sur deux petites évaluations pour montrer le statut NE
    const isNe = (evalIdx === 4 && sIdx === 9) || (evalIdx === 12 && sIdx === 17);
    if (isNe) {
      results[stu.id] = { level: 'NE' };
      studentEvalsById.get(stu.id).push({
        id: `se_${evSpec.id}_${stu.id}`,
        evaluationId: evSpec.id,
        subjectId: evSpec.subjectId,
        competencyId: evSpec.competencyId,
        notion: evSpec.notion,
        period: evSpec.period,
        title: evSpec.title,
        date: evSpec.date,
        level: 'NE',
        gradingMode: evSpec.gradingMode,
        isMajorAssessment: evSpec.isMajorAssessment,
      });
      return;
    }

    const pct = deterministicPercent(sIdx, stu.tier, evalIdx, evSpec.period, evSpec.subjectId);
    const level = scoreToLevel(pct);
    results[stu.id] =
      evSpec.gradingMode === 'percent' ? { level, percentage: pct } : { level };

    studentEvalsById.get(stu.id).push({
      id: `se_${evSpec.id}_${stu.id}`,
      evaluationId: evSpec.id,
      subjectId: evSpec.subjectId,
      competencyId: evSpec.competencyId,
      notion: evSpec.notion,
      period: evSpec.period,
      title: evSpec.title,
      date: evSpec.date,
      level,
      percentage: evSpec.gradingMode === 'percent' ? pct : undefined,
      gradingMode: evSpec.gradingMode,
      isMajorAssessment: evSpec.isMajorAssessment,
    });
  });

  classEvaluations.push({
    ...evSpec,
    results,
  });
});

const students = STUDENT_SPECS.map((s) => ({
  id: s.id,
  firstName: s.firstName,
  lastName: s.lastName,
  birthDate: s.birthDate,
  level: 'CE2',
  gender: s.gender,
  ine: s.ine,
  houseId: s.houseId,
  legalGuardians: s.guardians,
  guardians: s.guardians.map((g) => `${g.firstName} ${g.lastName}`).join(' / '),
  contactInfo: `${s.guardians[0]?.phone ?? ''} — ${s.address}`,
  tags: s.tags,
  difficultiesSummary: s.difficultiesSummary,
  keyFollowUpPoints: s.keyFollowUpPoints,
  parentMeetings: s.meetings,
  notes: s.notes,
  evaluations: studentEvalsById.get(s.id) ?? [],
}));

// Plan de classe en 4 îlots Maisons + 1 table d'étayage proche du tableau
const seatingPlan = {
  layoutName: 'Classe CE2 — 4 Maisons + Îlot Coup de pouce',
  boardPosition: 'top',
  updatedAt: new Date().toISOString(),
  desks: [
    {
      id: 'desk_lions',
      label: 'Îlot Lions d’Or',
      x: 10,
      y: 16,
      capacity: 6,
      houseId: 'house_lions',
      studentIds: students.filter((s) => s.houseId === 'house_lions').map((s) => s.id),
    },
    {
      id: 'desk_aigles',
      label: 'Îlot Aigles d’Azur',
      x: 56,
      y: 16,
      capacity: 6,
      houseId: 'house_aigles',
      studentIds: students.filter((s) => s.houseId === 'house_aigles').map((s) => s.id),
    },
    {
      id: 'desk_renards',
      label: 'Îlot Renards d’Émeraude',
      x: 10,
      y: 56,
      capacity: 6,
      houseId: 'house_renards',
      studentIds: students.filter((s) => s.houseId === 'house_renards').map((s) => s.id),
    },
    {
      id: 'desk_hiboux',
      label: 'Îlot Hiboux de Rubis',
      x: 56,
      y: 56,
      capacity: 6,
      houseId: 'house_hiboux',
      studentIds: students.filter((s) => s.houseId === 'house_hiboux').map((s) => s.id),
    },
  ],
};

// Deux jeux de Groupes de besoin réalistes
const needsGroupSets = [
  {
    id: 'ngs_fr_dec',
    title: 'Ateliers Lecture & Étude de la langue (P2)',
    strategy: 'needs_thresholds',
    sourceLabel: 'Français (P1 + P2 pondéré)',
    summaryNote: 'Groupe 1 en atelier dirigé avec l’enseignante sur la fluence et les chaînes d’accords.',
    createdAt: '2026-12-09T16:30:00.000Z',
    groups: [
      {
        id: 'ng_fr_1',
        name: 'Atelier dirigé — Consolidation (PPRE/PAP)',
        colorHex: '#f43f5e',
        note: 'Manipulation d’étiquettes + fluence guidée',
        studentIds: ['stu_08', 'stu_10', 'stu_02', 'stu_04', 'stu_12', 'stu_13'],
      },
      {
        id: 'ng_fr_2',
        name: 'Groupe Entraînement accompagné',
        colorHex: '#f59e0b',
        note: 'Exercices progressifs avec fiche repère',
        studentIds: ['stu_05', 'stu_06', 'stu_09', 'stu_14', 'stu_16', 'stu_17', 'stu_18', 'stu_19', 'stu_20', 'stu_22'],
      },
      {
        id: 'ng_fr_3',
        name: 'Groupe Autonomie & Défis lecture',
        colorHex: '#10b981',
        note: 'Réécriture enrichie et tutorat',
        studentIds: ['stu_01', 'stu_03', 'stu_07', 'stu_11', 'stu_15', 'stu_21'],
      },
    ],
  },
  {
    id: 'ngs_math_dec',
    title: 'Îlots hétérogènes — Problèmes & Multiplication',
    strategy: 'heterogeneous',
    sourceLabel: 'Mathématiques (P1 + P2)',
    summaryNote: 'Équipes mixtes avec tuteur par îlot pour la recherche à plusieurs étapes.',
    createdAt: '2026-12-10T17:00:00.000Z',
    groups: [
      { id: 'ng_m_1', name: 'Équipe Étoile 1', colorHex: '#4f46e5', studentIds: ['stu_01', 'stu_05', 'stu_14', 'stu_02', 'stu_08'] },
      { id: 'ng_m_2', name: 'Équipe Étoile 2', colorHex: '#0284c7', studentIds: ['stu_03', 'stu_06', 'stu_16', 'stu_04', 'stu_10'] },
      { id: 'ng_m_3', name: 'Équipe Étoile 3', colorHex: '#059669', studentIds: ['stu_07', 'stu_09', 'stu_17', 'stu_12', 'stu_18', 'stu_22'] },
      { id: 'ng_m_4', name: 'Équipe Étoile 4', colorHex: '#d97706', studentIds: ['stu_11', 'stu_15', 'stu_21', 'stu_13', 'stu_19', 'stu_20'] },
    ],
  },
];

// ---------------------------------------------------------------------------
// 6. Emploi du temps type 24h CE2 (P1 & P2)
// ---------------------------------------------------------------------------
function makeTimetable(periodId) {
  const s = (dayIndex, startTime, endTime, disciplineId, title, color, icon, notes) => ({
    id: `tt_${periodId}_${dayIndex}_${startTime.replace(':', '')}`,
    dayIndex,
    startTime,
    endTime,
    disciplineId,
    title,
    color,
    icon,
    notes,
  });

  return {
    periodId,
    stepMinutes: 15,
    includeWednesday: false,
    updatedAt: '2026-11-02T08:00:00.000Z',
    slots: [
      // Lundi (6h)
      s(0, '08:30', '08:50', 'rituels', 'Rituels du matin & Maisons', 'amber', 'sun'),
      s(0, '08:50', '10:00', 'francais', 'Français — Vocabulaire / Grammaire', 'indigo', 'book'),
      s(0, '10:15', '11:30', 'maths', 'Mathématiques — Calcul & Numération', 'sky', 'calculator'),
      s(0, '13:30', '14:20', 'francais', 'Français — Lecture & Compréhension', 'indigo', 'book'),
      s(0, '14:20', '15:10', 'qlm', 'Questionner le monde', 'emerald', 'globe'),
      s(0, '15:25', '16:15', 'emc', 'EMC — Conseil de classe & Devoirs', 'amber', 'sparkles'),
      // Mardi (6h)
      s(1, '08:30', '08:50', 'rituels', 'Rituels & Calcul flash', 'amber', 'sun'),
      s(1, '08:50', '10:05', 'francais', 'Français — Grammaire & Accords', 'indigo', 'book'),
      s(1, '10:20', '11:30', 'maths', 'Mathématiques — Numération', 'sky', 'calculator'),
      s(1, '13:30', '14:15', 'lve', 'Anglais — Oral & Culture', 'violet', 'music'),
      s(1, '14:15', '15:15', 'arts', 'Arts plastiques', 'rose', 'palette'),
      s(1, '15:30', '16:30', 'eps', 'EPS — Jeux collectifs', 'emerald', 'dumbbell'),
      // Jeudi (6h)
      s(3, '08:30', '08:50', 'rituels', 'Rituels & Phrase du jour', 'amber', 'sun'),
      s(3, '08:50', '10:05', 'francais', 'Français — Dictée préparée & Orthographe', 'indigo', 'book'),
      s(3, '10:20', '11:30', 'maths', 'Mathématiques — Problèmes à étapes', 'sky', 'calculator'),
      s(3, '13:30', '14:15', 'lve', 'Anglais — Jeux & Dialogue', 'violet', 'music'),
      s(3, '14:15', '15:15', 'qlm', 'Questionner le monde — Expériences', 'emerald', 'globe'),
      s(3, '15:30', '16:30', 'eps', 'EPS — Parcours athlétique', 'emerald', 'dumbbell'),
      // Vendredi (6h)
      s(4, '08:30', '08:50', 'rituels', 'Rituels & Bilan des Maisons', 'amber', 'sun'),
      s(4, '08:50', '10:05', 'francais', 'Français — Dictée bilan & Production d’écrits', 'indigo', 'book'),
      s(4, '10:20', '11:30', 'maths', 'Mathématiques — Géométrie & Mesures', 'sky', 'calculator'),
      s(4, '13:30', '14:30', 'francais', 'Français — Atelier lecture & Oral', 'indigo', 'book'),
      s(4, '14:30', '15:25', 'arts', 'Éducation musicale & Chant', 'rose', 'palette'),
      s(4, '15:30', '16:30', 'eps', 'EPS — Coopération', 'emerald', 'dumbbell'),
    ],
  };
}

// ---------------------------------------------------------------------------
// 7. Séquences & Fiches de préparation (P1 terminées + P2 liées à cette semaine)
// ---------------------------------------------------------------------------
const SEQUENCES = [
  // P1 (terminées)
  {
    id: 'seq_p1_verbe',
    title: 'Français — Le verbe conjugué et son sujet',
    disciplineId: 'francais',
    periodId: 'P1',
    competencyIds: ['ce2_fr_gram_1', 'ce2_fr_gram_3'],
    description: 'Séquence de rentrée P1 : identifier le verbe à l’aide de la négation et retrouver son sujet.',
    createdAt: '2026-09-14T08:00:00.000Z',
    updatedAt: '2026-10-15T17:00:00.000Z',
    sessions: [
      {
        id: 'ss_p1_v1', order: 1, title: 'Trouver le verbe avec ne… pas', durationMin: 45,
        objective: 'Encadrer le verbe conjugué avec les lunettes de la négation.', scheduledDateKey: '2026-09-21', linkedSessionId: 'sess_hist_0921_fr', status: 'done',
        prepSheet: { mode: 'auto', objectives: 'Identifier le verbe conjugué dans des phrases simples.', assessment: 'Acquis par 19/22 élèves dès la séance 1.', updatedAt: '2026-09-21T16:30:00.000Z' },
      },
      {
        id: 'ss_p1_v2', order: 2, title: 'Qui fait l’action ? Le groupe sujet', durationMin: 45,
        objective: 'Poser la question « C’est… qui » pour isoler le sujet.', scheduledDateKey: '2026-10-02', linkedSessionId: 'sess_hist_1002_fr', status: 'done',
        prepSheet: { mode: 'auto', objectives: 'Relier sujet et verbe conjugué.', assessment: 'Évaluation P1 réalisée avec succès.', updatedAt: '2026-10-02T16:30:00.000Z' },
      },
    ],
  },
  {
    id: 'seq_p1_nb1000',
    title: 'Maths — Réviser et consolider les nombres jusqu’à 1 000',
    disciplineId: 'maths',
    periodId: 'P1',
    competencyIds: ['ce2_m_nb_1', 'ce2_m_nb_2'],
    description: 'Passage du CE1 au CE2 : groupements par 100, tableau C-D-U et comparaisons.',
    createdAt: '2026-09-10T08:00:00.000Z',
    updatedAt: '2026-10-09T17:00:00.000Z',
    sessions: [
      {
        id: 'ss_p1_n1', order: 1, title: 'Décomposer en centaines, dizaines, unités', durationMin: 50,
        objective: 'Manipuler le matériel base 10 et écrire les décompositions.', scheduledDateKey: '2026-09-18', linkedSessionId: 'sess_hist_0918_math', status: 'done',
        prepSheet: { mode: 'auto', assessment: 'Bon démarrage, Noah et Adam accompagnés avec cubes.', updatedAt: '2026-09-18T16:30:00.000Z' },
      },
    ],
  },
  // P2 (en cours, liées directement à la semaine du 14–18 déc. !)
  {
    id: 'seq_p2_synonymes',
    title: 'Français — Les synonymes et le sens des mots',
    disciplineId: 'francais',
    periodId: 'P2',
    competencyIds: ['ce2_fr_voc_1', 'ce2_fr_voc_2'],
    description: 'Repérer la nature grammaticale des synonymes et enrichir ses productions d’écrits.',
    createdAt: '2026-12-04T17:00:00.000Z',
    updatedAt: '2026-12-14T08:00:00.000Z',
    pdfAsset: pdfPrepVocab.meta,
    sessions: [
      {
        id: 'ss_p2_syn1', order: 1, title: 'Séance 1 sur les synonymes : tri de mots et intuition', durationMin: 50,
        objective: 'Classer des cartes-mots de sens proche par famille de nature grammaticale.', scheduledDateKey: '2026-12-07', linkedSessionId: 'sess_hist_1207_fr', status: 'done',
        prepSheet: { mode: 'auto', objectives: 'Découvrir que deux mots synonymes ont la même nature.', assessment: 'Très bonne adhésion des îlots, à ancrer sur les verbes dès lundi 14.', attachedPdfs: [pdfPrepVocab.meta], pdfAsset: pdfPrepVocab.meta, updatedAt: '2026-12-07T16:30:00.000Z' },
      },
      {
        id: 'ss_p2_syn2', order: 2, title: 'Français — Séance 2 sur les synonymes', durationMin: 70,
        objective: 'Identifier des synonymes de même nature et remplacer le verbe « faire ».', scheduledDateKey: '2026-12-14', linkedSessionId: 'sess_mon_fr_syn', status: 'scheduled',
        prepSheet: {
          mode: 'auto',
          objectives: 'Identifier des synonymes en respectant la classe grammaticale et éviter les répétitions.',
          material: 'PDF Leçon & Exos 2 p. + Tableau Seyès VPI + PDF Corrigé interactif (4 caches)',
          differentiation: 'PPRE/PAP (Noah, Adam, Léo, Lucas) : Ex. 1 et 2 guidés au bureau ; Autonomie : réécriture Ex. 4.',
          pdfAsset: pdfPrepVocab.meta,
          attachedPdfs: [pdfSynonymesLecon.meta, pdfSynonymesCorrection.meta, pdfPrepVocab.meta],
          phases: [
            { id: 'ph_syn_1', durationMin: 15, title: 'Rappel & Découverte Ex. 1 au VPI', modality: 'collectif', teacherRole: 'Projette la leçon et fait repérer les natures grammaticales.', studentActivity: 'Classent les paires sur leur ardoise.' },
            { id: 'ph_syn_2', durationMin: 15, title: 'Manipulation verbe « faire » (Ex. 2)', modality: 'binome', teacherRole: 'Note les propositions au Tableau Seyès en cursive.', studentActivity: 'Proposent des verbes précis à deux.' },
            { id: 'ph_syn_3', durationMin: 25, title: 'Entraînement différencié cahier du jour', modality: 'individuel', teacherRole: 'Accompagne l’atelier coup de pouce (6 élèves).', studentActivity: 'Complètent les exercices 3 et 4 selon leur parcours.' },
            { id: 'ph_syn_4', durationMin: 15, title: 'Corrigé interactif avec caches VPI', modality: 'collectif', teacherRole: 'Clique sur chaque cache du corrigé pour valider.', studentActivity: 'Corrigent au stylo vert et verbalisent.' },
          ],
          updatedAt: '2026-12-14T08:00:00.000Z',
        },
      },
    ],
  },
  {
    id: 'seq_p2_mult',
    title: 'Maths — La multiplication posée à 1 chiffre',
    disciplineId: 'maths',
    periodId: 'P2',
    competencyIds: ['ce2_m_cal_1', 'ce2_m_cal_2', 'ce2_m_cal_3'],
    description: 'De la décomposition en arbre vers la technique opératoire posée avec retenues.',
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-14T08:00:00.000Z',
    sessions: [
      {
        id: 'ss_p2_m1', order: 1, title: 'Séance 1 : Multiplier par un nombre à 1 chiffre sans retenue', durationMin: 60,
        objective: 'Comprendre la distributivité (123 x 3 = 100x3 + 20x3 + 3x3).', scheduledDateKey: '2026-12-03', linkedSessionId: 'sess_hist_1203_math', status: 'done',
        prepSheet: { mode: 'auto', assessment: 'Passage réussi pour toute la classe sans retenue.', updatedAt: '2026-12-03T16:30:00.000Z' },
      },
      {
        id: 'ss_p2_m2', order: 2, title: 'Séance 2 : Découverte de la boîte à retenues', durationMin: 60,
        objective: 'Poser une multiplication avec une retenue sur les dizaines.', scheduledDateKey: '2026-12-10', linkedSessionId: 'sess_hist_1210_math', status: 'done',
        prepSheet: { mode: 'auto', assessment: 'Bien compris avec le code couleur dizaines/unités ; à consolider lundi.', updatedAt: '2026-12-10T16:30:00.000Z' },
      },
      {
        id: 'ss_p2_m3', order: 3, title: 'Mathématiques — Séance 3 : La multiplication posée', durationMin: 75,
        objective: 'Maîtriser la retenue sur les dizaines et les centaines (jusqu’à 3 chiffres x 1 chiffre).', scheduledDateKey: '2026-12-14', linkedSessionId: 'sess_mon_math_mult', status: 'scheduled',
        prepSheet: {
          mode: 'auto',
          objectives: 'Poser et calculer sans erreur des multiplications à retenues.',
          material: 'PDF Méthode & Corrigé VPI + Cahier Seyès',
          attachedPdfs: [pdfMathsMult.meta],
          pdfAsset: pdfMathsMult.meta,
          updatedAt: '2026-12-14T08:00:00.000Z',
        },
      },
    ],
  },
  {
    id: 'seq_p2_gn',
    title: 'Français — Le groupe nominal et les accords',
    disciplineId: 'francais',
    periodId: 'P2',
    competencyIds: ['ce2_fr_gram_2', 'ce2_fr_ort_1'],
    description: 'Identifier nom noyau, déterminant et adjectif qualificatif, et réaliser la chaîne d’accords.',
    createdAt: '2026-11-24T08:00:00.000Z',
    updatedAt: '2026-12-14T08:00:00.000Z',
    sessions: [
      {
        id: 'ss_p2_gn4', order: 4, title: 'Français — Séance 4 sur le groupe nominal et les accords', durationMin: 75,
        objective: 'Transformer des groupes nominaux au féminin et au pluriel sans oublier d’accords.', scheduledDateKey: '2026-12-15', linkedSessionId: 'sess_tue_fr_gn', status: 'scheduled',
        prepSheet: { mode: 'auto', attachedPdfs: [pdfGnAccords.meta], pdfAsset: pdfGnAccords.meta, updatedAt: '2026-12-14T08:00:00.000Z' },
      },
    ],
  },
  {
    id: 'seq_p2_eau',
    title: 'QLM — Les trois états de l’eau et les changements d’état',
    disciplineId: 'qlm',
    periodId: 'P2',
    competencyIds: ['ce2_qlm_viv_1'],
    description: 'Observer fusion, solidification et évaporation par la démarche scientifique.',
    createdAt: '2026-12-03T08:00:00.000Z',
    updatedAt: '2026-12-14T08:00:00.000Z',
    sessions: [
      {
        id: 'ss_p2_eau2', order: 2, title: 'QLM — Séance 2 sur les états de l’eau', durationMin: 50,
        objective: 'Relever la température de fusion de la glace (0 °C) et schématiser.', scheduledDateKey: '2026-12-14', linkedSessionId: 'sess_mon_qlm', status: 'scheduled',
        prepSheet: { mode: 'auto', attachedPdfs: [pdfQlmEau.meta], pdfAsset: pdfQlmEau.meta, updatedAt: '2026-12-14T08:00:00.000Z' },
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// 8. Journées de Septembre → Début Décembre + Semaine en cours (14–18 déc.)
// ---------------------------------------------------------------------------
function dayLabelFr(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const raw = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function makeSupportPdf(id, title, assetMeta, masks = [], textAnnotations = []) {
  return {
    id,
    title,
    kind: 'pdf',
    asset: assetMeta,
    masks,
    textAnnotations,
    createdAt: '2026-12-14T08:00:00.000Z',
  };
}

function makeSupportNotebook(id, title, titleText, dateText, content, paperStyle = 'seyes', color = 'blue') {
  return {
    id,
    title,
    kind: 'notebook',
    paperStyle,
    notebookData: {
      content,
      fontStyle: 'cursive',
      color,
      scale: 'normal',
      showHeader: true,
      dateText,
      titleText,
    },
    createdAt: '2026-12-14T08:00:00.000Z',
  };
}

function makeSupportRituals(id, title, morningMessage, problemContent, weather = 'snowy', temp = '4°C') {
  return {
    id,
    title,
    kind: 'rituals',
    ritualsData: {
      dateOffsetDays: 0,
      dateFontStyle: 'cursive',
      weather,
      temperature: temp,
      seasonOverride: 'hiver',
      attendance: {},
      morningMessage,
      canteenMenu: '',
      blocks: [
        { id: 'blk_date', kind: 'date', title: 'Date du jour', visible: true, fullWidth: false },
        { id: 'blk_weather', kind: 'weather', title: 'Météo & Saison', visible: true, fullWidth: false },
        { id: 'blk_houses', kind: 'houses', title: 'Coupe des Maisons CE2', visible: true, fullWidth: true },
        {
          id: 'blk_writing',
          kind: 'writing',
          title: 'Problème flash du matin (à résoudre sur l’ardoise)',
          visible: true,
          fullWidth: true,
          paperStyle: 'seyes',
          fontStyle: 'cursive',
          content: problemContent,
        },
        { id: 'blk_message', kind: 'message', title: 'Message de l’enseignante', visible: true, fullWidth: true, content: morningMessage },
      ],
      updatedAt: '2026-12-14T08:00:00.000Z',
    },
    createdAt: '2026-12-14T08:00:00.000Z',
  };
}

function makeSupportHomework(id, title, dateLabel, entries) {
  return {
    id,
    title,
    kind: 'homework',
    homeworkData: {
      dateLabel,
      fontStyle: 'cursive',
      viewMode: 'cards',
      entries,
    },
    createdAt: '2026-12-14T08:00:00.000Z',
  };
}

// Journées historiques représentatives (Sept -> Début Déc) pour nourrir P1/P2 dans l'Agenda & Cahier Journal
const HISTORICAL_DAYS_SPEC = [
  { dateKey: '2026-09-07', summary: 'Rentrée des classes ! Installation des 4 Maisons, découverte des cahiers et premier rituel de bienvenue.', sessions: [
    { id: 'sess_hist_0907_rit', title: 'Accueil Rentrée & Rituels des Maisons', startTime: '08:30', endTime: '09:15', color: 'amber', icon: 'sun', disciplineId: 'rituels', journalStatus: 'done', journalLog: 'Tirage au sort des blasons et explication des points collectifs.' },
    { id: 'sess_hist_0907_fr', title: 'Lecture offerte & Présentations', startTime: '09:15', endTime: '10:15', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_ora_1'], journalStatus: 'done' },
  ]},
  { dateKey: '2026-09-14', summary: 'Lancement des évaluations nationales début CE2 dans le calme.', sessions: [
    { id: 'sess_hist_0914_fr', title: 'Évaluations nationales — Séance 1 Français', startTime: '08:50', endTime: '10:00', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_lec_1'], journalStatus: 'done', journalLog: 'Passation fluide, Noah et Léo avec aménagement temps.' },
  ]},
  { dateKey: '2026-09-18', summary: 'Fin des évaluations nationales Maths + calcul sur les centaines.', sessions: [
    { id: 'sess_hist_0918_math', title: 'Maths — Séance 1 sur les nombres jusqu’à 1 000', startTime: '10:15', endTime: '11:30', color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_nb_1', 'ce2_m_nb_2'], sequenceId: 'seq_p1_nb1000', sequenceSessionId: 'ss_p1_n1', journalStatus: 'done', journalLog: 'Cubes base 10 très parlants pour le passage à la centaine.' },
  ]},
  { dateKey: '2026-09-21', summary: 'Début de la séquence sur le verbe et le sujet.', sessions: [
    { id: 'sess_hist_0921_fr', title: 'Français — Séance 1 : Trouver le verbe', startTime: '08:50', endTime: '10:00', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_gram_1'], sequenceId: 'seq_p1_verbe', sequenceSessionId: 'ss_p1_v1', journalStatus: 'done', journalLog: 'Astuce de la forme négative maîtrisée.' },
  ]},
  { dateKey: '2026-10-02', summary: 'Bonne semaine P1, conseils d’îlots efficaces.', sessions: [
    { id: 'sess_hist_1002_fr', title: 'Français — Séance 2 : Le groupe sujet', startTime: '08:50', endTime: '10:00', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_gram_1'], sequenceId: 'seq_p1_verbe', sequenceSessionId: 'ss_p1_v2', journalStatus: 'done' },
  ]},
  { dateKey: '2026-10-09', summary: 'Calcul mental et additions posées à retenues.', sessions: [
    { id: 'sess_hist_1009_math', title: 'Mathématiques — Additions et soustractions posées', startTime: '10:15', endTime: '11:30', color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_cal_2'], journalStatus: 'done' },
  ]},
  { dateKey: '2026-10-16', summary: 'Dernier jour de la Période 1 ! Coupe des Maisons P1 remise aux Aigles d’Azur.', sessions: [
    { id: 'sess_hist_1016_eps', title: 'EPS — Relais des 4 Maisons (clôture P1)', startTime: '15:15', endTime: '16:30', color: 'emerald', icon: 'dumbbell', disciplineId: 'eps', competencyIds: ['ce2_eps_2'], journalStatus: 'done', journalLog: 'Magnifique esprit d’équipe avant les vacances d’automne.' },
  ]},
  { dateKey: '2026-11-02', summary: 'Reprise Période 2 : nouveau tableau d’îlots et lancement dictées homophones.', sessions: [
    { id: 'sess_hist_1102_fr', title: 'Français — Découverte P2 & Lecture d’hiver', startTime: '08:50', endTime: '10:05', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_lec_2'], journalStatus: 'done' },
  ]},
  { dateKey: '2026-11-13', summary: 'Évaluation compréhension P2 + bilan positif avec les familles.', sessions: [
    { id: 'sess_hist_1113_fr', title: 'Français — Compréhension contes d’hiver', startTime: '08:50', endTime: '10:05', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_lec_2'], journalStatus: 'done' },
  ]},
  { dateKey: '2026-11-20', summary: 'Dictée bilan n°10 + arts plastiques.', sessions: [
    { id: 'sess_hist_1120_fr', title: 'Français — Dictée bilan n°10', startTime: '08:50', endTime: '09:50', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_ort_3'], journalStatus: 'done' },
  ]},
  { dateKey: '2026-11-27', summary: 'Ordre alphabétique et dictionnaire chronométré par binômes.', sessions: [
    { id: 'sess_hist_1127_fr', title: 'Français — Dictionnaire et familles de mots', startTime: '08:50', endTime: '10:00', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_voc_2'], journalStatus: 'done' },
  ]},
  { dateKey: '2026-12-03', summary: 'Lancement multiplication posée sans retenue.', sessions: [
    { id: 'sess_hist_1203_math', title: 'Maths — Séance 1 : Multiplier sans retenue', startTime: '10:20', endTime: '11:20', color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_cal_2'], sequenceId: 'seq_p2_mult', sequenceSessionId: 'ss_p2_m1', journalStatus: 'done' },
  ]},
  { dateKey: '2026-12-07', summary: 'Début séquence synonymes + mesures de longueurs.', sessions: [
    { id: 'sess_hist_1207_fr', title: 'Français — Séance 1 sur les synonymes', startTime: '08:50', endTime: '10:00', color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_voc_1'], sequenceId: 'seq_p2_synonymes', sequenceSessionId: 'ss_p2_syn1', journalStatus: 'done', journalLog: 'Tri réussi en îlots.' },
    { id: 'sess_hist_1207_math', title: 'Maths — Mesurer en cm et mm', startTime: '10:15', endTime: '11:30', color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_mes_1'], journalStatus: 'done' },
  ]},
  { dateKey: '2026-12-10', summary: 'Boîte à retenues en multiplication + sciences sur les besoins des plantes.', sessions: [
    { id: 'sess_hist_1210_math', title: 'Maths — Séance 2 : Boîte à retenues', startTime: '10:20', endTime: '11:20', color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_cal_2'], sequenceId: 'seq_p2_mult', sequenceSessionId: 'ss_p2_m2', journalStatus: 'done' },
  ]},
  { dateKey: '2026-12-11', summary: 'Bilan semaine dernière : révision angle droit et conseil des Maisons.', sessions: [
    { id: 'sess_hist_1211_emc', title: 'EMC — Préparation Conseil & Règles collectives', startTime: '14:30', endTime: '15:25', color: 'amber', icon: 'sparkles', disciplineId: 'emc', competencyIds: ['ce2_emc_1'], journalStatus: 'done' },
  ]},
];

const historicalDays = HISTORICAL_DAYS_SPEC.map((hd) => ({
  id: `day_${hd.dateKey.replace(/-/g, '')}`,
  label: dayLabelFr(hd.dateKey),
  dateKey: hd.dateKey,
  dailySummary: hd.summary,
  sessions: hd.sessions.map((s) => ({
    ...s,
    supports: [],
    climate: { noiseLevel: 'whisper', workMode: 'individual', materials: ['notebook', 'pencil'] },
  })),
}));

// ---------------------------------------------------------------------------
// 9. SEMAINE EN COURS COMPLÈTE : Lundi 14 → Vendredi 18 décembre 2026
//    24 h CE2 découpées en blocs, multi-PDF enchaînés au clavier + caches !
// ---------------------------------------------------------------------------
const dayLundi = {
  id: 'day_20261214',
  label: 'Lundi 14 déc.',
  dateKey: '2026-12-14',
  dailySummary:
    'Journée de démonstration prête : Rituels + Synonymes (leçon, tableau Seyès, corrigé avec 4 caches) + Multiplication posée + Lecture 3 pages + QLM Eau + EMC/Devoirs.',
  sessions: [
    {
      id: 'sess_mon_rituels',
      title: 'Rituels du matin & Maisons',
      startTime: '08:30',
      endTime: '08:50',
      color: 'amber',
      icon: 'sun',
      disciplineId: 'rituels',
      objective: 'Installer le calme, mettre à jour les points des Maisons et résoudre le problème flash.',
      journalStatus: 'planned',
      climate: { noiseLevel: 'whisper', workMode: 'individual', materials: ['slate'] },
      steps: [
        { id: 'st_m1_1', title: 'Date, météo & point Maisons', durationMin: 5, modality: 'collectif', done: false },
        { id: 'st_m1_2', title: 'Problème flash sur l’ardoise', durationMin: 10, modality: 'individuel', done: false, notes: '24 billes partagées en 4 sachets' },
        { id: 'st_m1_3', title: 'Correction rapide & lancement', durationMin: 5, modality: 'collectif', done: false },
      ],
      supports: [
        makeSupportRituals(
          'sup_mon_rit',
          'Rituels & Problème flash',
          'Bonjour les CE2 ! Sortez votre ardoise et résolvez le problème flash dans le calme.',
          'Problème flash : Léo a 3 paquets de 15 images de Noël. Il en donne 9 à son voisin. Combien lui en reste-t-il ?',
          'snowy',
          '3°C'
        ),
      ],
    },
    {
      id: 'sess_mon_fr_syn',
      title: 'Français — Séance 2 sur les synonymes',
      startTime: '08:50',
      endTime: '10:00',
      color: 'indigo',
      icon: 'book',
      disciplineId: 'francais',
      sequenceId: 'seq_p2_synonymes',
      sequenceSessionId: 'ss_p2_syn2',
      competencyIds: ['ce2_fr_voc_1', 'ce2_fr_voc_2'],
      objective: 'Identifier des synonymes de même classe grammaticale et remplacer le verbe « faire ».',
      journalStatus: 'planned',
      climate: { noiseLevel: 'whisper', workMode: 'individual', materials: ['notebook', 'pencil', 'slate'] },
      steps: [
        { id: 'st_m2_1', title: 'Rappel & Découverte Ex. 1 au VPI', durationMin: 15, modality: 'collectif', done: false, notes: 'Bien insister sur nature identique' },
        { id: 'st_m2_2', title: 'Manipulation Ex. 2 (verbe faire)', durationMin: 15, modality: 'binome', done: false, notes: 'Écrire les verbes trouvés au Seyès' },
        { id: 'st_m2_3', title: 'Exercices 3 & 4 différenciés', durationMin: 25, modality: 'individuel', done: false, notes: 'Atelier coup de pouce avec Noah/Adam/Léo' },
        { id: 'st_m2_4', title: 'Corrigé interactif (4 caches VPI)', durationMin: 15, modality: 'collectif', done: false, notes: 'Cliquer sur les caches après chaque réponse' },
      ],
      supports: [
        makeSupportPdf(
          'sup_mon_fr_pdf1',
          '1. Leçon & Exos Synonymes (2 p.)',
          pdfSynonymesLecon.meta,
          [],
          [
            {
              id: 'txt_syn_demo',
              page: 1,
              x: 0.56,
              y: 0.545,
              text: 'minuscule = tout petit',
              fontStyle: 'cursive',
              color: 'blue',
              fontSizePct: 2.1,
              hasBackground: true,
            },
          ]
        ),
        makeSupportNotebook(
          'sup_mon_fr_seyes',
          '2. Tableau Seyès — Verbes précis',
          'Vocabulaire : Les synonymes',
          'Lundi 14 décembre',
          'Pour remplacer « faire », on choisit un verbe précis :\n• faire une étagère -> fabriquer / construire\n• faire un gâteau -> préparer / cuisiner\n• faire un dessin -> tracer / peindre',
          'seyes',
          'blue'
        ),
        makeSupportPdf(
          'sup_mon_fr_corr',
          '3. Corrigé à révéler (4 caches)',
          pdfSynonymesCorrection.meta,
          pdfSynonymesCorrection.answerMasks.map((m, idx) => ({ id: `mask_syn_${idx + 1}`, ...m }))
        ),
      ],
    },
    {
      id: 'sess_mon_math_mult',
      title: 'Mathématiques — Séance 3 : La multiplication posée',
      startTime: '10:15',
      endTime: '11:30',
      color: 'sky',
      icon: 'calculator',
      disciplineId: 'maths',
      sequenceId: 'seq_p2_mult',
      sequenceSessionId: 'ss_p2_m3',
      competencyIds: ['ce2_m_cal_1', 'ce2_m_cal_2', 'ce2_m_cal_3'],
      objective: 'Poser et calculer une multiplication à 1 chiffre avec retenues.',
      journalStatus: 'planned',
      climate: { noiseLevel: 'silence', workMode: 'individual', materials: ['slate', 'notebook', 'pencil'] },
      steps: [
        { id: 'st_m3_1', title: 'Calcul mental tables x3 et x4', durationMin: 15, modality: 'collectif', done: false },
        { id: 'st_m3_2', title: 'Méthode 146 x 3 au VPI', durationMin: 15, modality: 'collectif', done: false },
        { id: 'st_m3_3', title: 'Calculs A à F sur le cahier', durationMin: 30, modality: 'individuel', done: false },
        { id: 'st_m3_4', title: 'Corrigé page 2 (2 caches)', durationMin: 15, modality: 'collectif', done: false },
      ],
      supports: [
        makeSupportPdf(
          'sup_mon_math_pdf',
          '1. Méthode & Corrigé Multiplication (2 p.)',
          pdfMathsMult.meta,
          pdfMathsMult.answerMasks.map((m, idx) => ({ id: `mask_mult_${idx + 1}`, ...m }))
        ),
        makeSupportNotebook(
          'sup_mon_math_grid',
          '2. Quadrillage — Poser ensemble',
          'Calcul posé : 248 x 4',
          'Lundi 14 décembre',
          '    2 4 8\n  x     4\n  -------\n    9 9 2   (retenues : +3 dizaines, +1 centaine)',
          'grid',
          'blue'
        ),
      ],
    },
    {
      id: 'sess_mon_lecture',
      title: 'Français — Lecture suivie : Le Mystère du Traîneau d’Or',
      startTime: '13:30',
      endTime: '14:20',
      color: 'indigo',
      icon: 'book',
      disciplineId: 'francais',
      competencyIds: ['ce2_fr_lec_1', 'ce2_fr_lec_2'],
      objective: 'Lire à voix haute avec fluidité (Ch. 1 & 2) et repérer les substituts.',
      journalStatus: 'planned',
      climate: { noiseLevel: 'whisper', workMode: 'pair', materials: ['sheet', 'pencil'] },
      steps: [
        { id: 'st_m4_1', title: 'Chrono-fluence 1 min par deux', durationMin: 15, modality: 'binome', done: false },
        { id: 'st_m4_2', title: 'Lecture dialoguée Ch. 1 & 2', durationMin: 20, modality: 'collectif', done: false },
        { id: 'st_m4_3', title: 'Indices & corrigé page 3', durationMin: 15, modality: 'collectif', done: false },
      ],
      supports: [
        makeSupportPdf(
          'sup_mon_lec_pdf',
          'Récit 3 pages + Corrigé caché',
          pdfLecture.meta,
          pdfLecture.answerMasks.map((m, idx) => ({ id: `mask_lec_${idx + 1}`, ...m }))
        ),
      ],
    },
    {
      id: 'sess_mon_qlm',
      title: 'QLM — Séance 2 sur les états de l’eau',
      startTime: '14:20',
      endTime: '15:10',
      color: 'emerald',
      icon: 'globe',
      disciplineId: 'qlm',
      sequenceId: 'seq_p2_eau',
      sequenceSessionId: 'ss_p2_eau2',
      competencyIds: ['ce2_qlm_viv_1'],
      objective: 'Observer la fusion à 0 °C et distinguer les 3 états de l’eau.',
      journalStatus: 'planned',
      climate: { noiseLevel: 'group', workMode: 'group', materials: ['sheet', 'pencil'] },
      steps: [
        { id: 'st_m5_1', title: 'Hypothèses des îlots sur les glaçons', durationMin: 15, modality: 'groupes', done: false },
        { id: 'st_m5_2', title: 'Observation & relevé température', durationMin: 20, modality: 'groupes', done: false },
        { id: 'st_m5_3', title: 'Synthèse scientifique (page 2)', durationMin: 15, modality: 'collectif', done: false },
      ],
      supports: [
        makeSupportPdf(
          'sup_mon_qlm_pdf',
          'Fiche Expérience & Synthèse Eau (2 p.)',
          pdfQlmEau.meta,
          pdfQlmEau.answerMasks.map((m, idx) => ({ id: `mask_eau_${idx + 1}`, ...m }))
        ),
      ],
    },
    {
      id: 'sess_mon_emc',
      title: 'EMC — Conseil de classe & Cahier de texte',
      startTime: '15:25',
      endTime: '16:15',
      color: 'amber',
      icon: 'clipboard',
      disciplineId: 'emc',
      competencyIds: ['ce2_emc_1'],
      objective: 'Participer au débat hebdomadaire et copier les devoirs de la semaine.',
      journalStatus: 'planned',
      climate: { noiseLevel: 'class', workMode: 'teacher', materials: ['notebook', 'pencil'] },
      steps: [
        { id: 'st_m6_1', title: 'Conseil des Maisons & propositions', durationMin: 30, modality: 'collectif', done: false },
        { id: 'st_m6_2', title: 'Copie du cahier de texte', durationMin: 20, modality: 'individuel', done: false },
      ],
      supports: [
        makeSupportPdf('sup_mon_emc_pdf', '1. Ordre du jour Conseil EMC', pdfEmcConseil.meta),
        makeSupportHomework('sup_mon_hw', '2. Cahier de texte de la semaine', 'Lundi 14 décembre', [
          { id: 'hw_m1', subject: 'Français', subjectColor: 'indigo', dueDate: 'Pour mardi 15', content: 'Relire le chapitre 2 du Mystère du Traîneau d’Or à voix haute.' },
          { id: 'hw_m2', subject: 'Orthographe', subjectColor: 'indigo', dueDate: 'Pour vendredi 18', content: 'Apprendre les 8 mots de la dictée préparée n°12 (a/à, et/est).' },
          { id: 'hw_m3', subject: 'Mathématiques', subjectColor: 'sky', dueDate: 'Pour jeudi 17', content: 'Revoir les tables de multiplication de 3, 4 et 6 (jeu rapide 5 min).' },
        ]),
      ],
    },
  ],
};

const dayMardi = {
  id: 'day_20261215',
  label: 'Mardi 15 déc.',
  dateKey: '2026-12-15',
  dailySummary: '',
  sessions: [
    {
      id: 'sess_tue_rit', title: 'Rituels du matin & Calcul flash', startTime: '08:30', endTime: '08:50',
      color: 'amber', icon: 'sun', disciplineId: 'rituels', journalStatus: 'planned',
      steps: [{ id: 'st_t1', title: 'Date, météo & tables x4', durationMin: 20, modality: 'collectif', done: false }],
      supports: [makeSupportRituals('sup_tue_rit', 'Rituels Mardi', 'Bonjour ! Préparez votre règle et votre ardoise.', 'Calcul flash : 100 - 37 = ?   •   6 x 4 = ?   •   Double de 45 = ?', 'partly_cloudy', '5°C')],
    },
    {
      id: 'sess_tue_fr_gn', title: 'Français — Séance 4 sur le groupe nominal et les accords', startTime: '08:50', endTime: '10:05',
      color: 'indigo', icon: 'book', disciplineId: 'francais', sequenceId: 'seq_p2_gn', sequenceSessionId: 'ss_p2_gn4',
      competencyIds: ['ce2_fr_gram_2', 'ce2_fr_ort_1'], journalStatus: 'planned',
      objective: 'Maîtriser les accords D + N + Adj au féminin et au pluriel.',
      steps: [
        { id: 'st_t2_1', title: 'Rappel chaîne d’accords', durationMin: 15, modality: 'collectif', done: false },
        { id: 'st_t2_2', title: 'Transformations au cahier', durationMin: 40, modality: 'individuel', done: false },
        { id: 'st_t2_3', title: 'Correction interactive VPI', durationMin: 20, modality: 'collectif', done: false },
      ],
      supports: [makeSupportPdf('sup_tue_gn_pdf', 'Fiche Grammaire GN & Corrigé (2 p.)', pdfGnAccords.meta, pdfGnAccords.answerMasks.map((m, i) => ({ id: `mask_gn_${i}`, ...m })))],
    },
    {
      id: 'sess_tue_math_nb', title: 'Mathématiques — Nombres jusqu’à 10 000', startTime: '10:20', endTime: '11:30',
      color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_nb_1', 'ce2_m_nb_2'], journalStatus: 'planned',
      objective: 'Comparer, encadrer et ranger des nombres à 4 chiffres.',
      steps: [
        { id: 'st_t3_1', title: 'Rappel tableau M-C-D-U', durationMin: 15, modality: 'collectif', done: false },
        { id: 'st_t3_2', title: 'Comparaisons & droite graduée', durationMin: 40, modality: 'individuel', done: false },
        { id: 'st_t3_3', title: 'Mise en commun VPI', durationMin: 15, modality: 'collectif', done: false },
      ],
      supports: [makeSupportPdf('sup_tue_nb_pdf', 'Numération 10 000 & Corrigé (2 p.)', pdfNombres.meta, pdfNombres.answerMasks.map((m, i) => ({ id: `mask_nb_${i}`, ...m })))],
    },
    {
      id: 'sess_tue_lve', title: 'Anglais — Winter & Feelings', startTime: '13:30', endTime: '14:15',
      color: 'violet', icon: 'music', disciplineId: 'lve', competencyIds: ['ce2_lve_1', 'ce2_lve_2'], journalStatus: 'planned',
      objective: 'Mémoriser le lexique de l’hiver et dialoguer en binômes.',
      supports: [makeSupportPdf('sup_tue_ang_pdf', 'Flashcards & Dialogue Winter', pdfAnglais.meta)],
    },
    {
      id: 'sess_tue_arts', title: 'Arts plastiques — Paysages d’hiver contrastés', startTime: '14:15', endTime: '15:15',
      color: 'rose', icon: 'palette', disciplineId: 'arts', competencyIds: ['ce2_art_1'], journalStatus: 'planned',
      supports: [makeSupportNotebook('sup_tue_art_consigne', 'Consignes Arts plastiques', 'Arts : Paysage d’hiver', 'Mardi 15 décembre', '1. Tracer la ligne d’horizon au crayon gris.\n2. Peindre le ciel en teintes froides (bleu, violet).\n3. Coller les sapins découpés en papier noir.', 'blank', 'black')],
    },
    {
      id: 'sess_tue_eps', title: 'EPS — Jeux collectifs & Arbitrage', startTime: '15:30', endTime: '16:30',
      color: 'emerald', icon: 'dumbbell', disciplineId: 'eps', competencyIds: ['ce2_eps_2'], journalStatus: 'planned',
      supports: [],
    },
  ],
};

const dayJeudi = {
  id: 'day_20261217',
  label: 'Jeudi 17 déc.',
  dateKey: '2026-12-17',
  dailySummary: '',
  sessions: [
    {
      id: 'sess_thu_rit', title: 'Rituels & Phrase du jour', startTime: '08:30', endTime: '08:50',
      color: 'amber', icon: 'sun', disciplineId: 'rituels', journalStatus: 'planned',
      supports: [makeSupportRituals('sup_thu_rit', 'Rituels Jeudi', 'Bon jeudi à tous ! Observons la phrase du jour.', 'Phrase du jour : « Les petits écureuils agiles ramassent des noisettes dorées. » (Souligne verbe, sujet et GN)', 'cloudy', '4°C')],
    },
    {
      id: 'sess_thu_fr_dict', title: 'Français — Dictée préparée n°12 (homophones)', startTime: '08:50', endTime: '10:05',
      color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_ort_3', 'ce2_fr_ort_1'], journalStatus: 'planned',
      objective: 'Savoir choisir entre a/à et et/est avant la dictée bilan.',
      steps: [
        { id: 'st_j2_1', title: 'Rappel astuces a/à et et/est', durationMin: 15, modality: 'collectif', done: false },
        { id: 'st_j2_2', title: 'Mots mêlés & phrase flash', durationMin: 40, modality: 'binome', done: false },
        { id: 'st_j2_3', title: 'Trace écrite cahier de leçons', durationMin: 20, modality: 'individuel', done: false },
      ],
      supports: [makeSupportPdf('sup_thu_dic_pdf', 'Dictée préparée n°12 (2 p.)', pdfDictee.meta, pdfDictee.answerMasks.map((m, i) => ({ id: `mask_dic_${i}`, ...m })))],
    },
    {
      id: 'sess_thu_math_prb', title: 'Mathématiques — Problèmes à étapes', startTime: '10:20', endTime: '11:30',
      color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_prb_1', 'ce2_m_cal_2'], journalStatus: 'planned',
      objective: 'Résoudre des problèmes à 2 étapes en s’aidant d’un schéma en barre.',
      steps: [
        { id: 'st_j3_1', title: 'Lecture collective Pb 1', durationMin: 15, modality: 'collectif', done: false },
        { id: 'st_j3_2', title: 'Recherche en îlots hétérogènes', durationMin: 35, modality: 'groupes', done: false },
        { id: 'st_j3_3', title: 'Correction schémas au VPI', durationMin: 20, modality: 'collectif', done: false },
      ],
      supports: [makeSupportPdf('sup_thu_prb_pdf', 'Problèmes à étapes & Corrigés (2 p.)', pdfProblemes.meta, pdfProblemes.answerMasks.map((m, i) => ({ id: `mask_prb_${i}`, ...m })))],
    },
    {
      id: 'sess_thu_lve', title: 'Anglais — Christmas Song & Pair Dialogue', startTime: '13:30', endTime: '14:15',
      color: 'violet', icon: 'music', disciplineId: 'lve', competencyIds: ['ce2_lve_2'], journalStatus: 'planned',
      supports: [makeSupportPdf('sup_thu_ang_pdf', 'Dialogue Winter & Christmas', pdfAnglais.meta)],
    },
    {
      id: 'sess_thu_qlm', title: 'QLM — Cycle de l’eau & expériences', startTime: '14:15', endTime: '15:15',
      color: 'emerald', icon: 'globe', disciplineId: 'qlm', competencyIds: ['ce2_qlm_viv_1'], journalStatus: 'planned',
      supports: [makeSupportPdf('sup_thu_qlm_pdf', 'États de l’eau & Synthèse', pdfQlmEau.meta)],
    },
    {
      id: 'sess_thu_eps', title: 'EPS — Parcours athlétique', startTime: '15:30', endTime: '16:30',
      color: 'emerald', icon: 'dumbbell', disciplineId: 'eps', competencyIds: ['ce2_eps_1'], journalStatus: 'planned',
      supports: [],
    },
  ],
};

const dayVendredi = {
  id: 'day_20261218',
  label: 'Vendredi 18 déc.',
  dateKey: '2026-12-18',
  dailySummary: '',
  sessions: [
    {
      id: 'sess_fri_rit', title: 'Rituels & Bilan de la Coupe des Maisons P2', startTime: '08:30', endTime: '08:50',
      color: 'amber', icon: 'sun', disciplineId: 'rituels', journalStatus: 'planned',
      supports: [makeSupportRituals('sup_fri_rit', 'Rituels Vendredi', 'Dernier jour de la période 2 ! Félicitations à toutes les Maisons pour vos efforts.', 'Défi du vendredi : Trouve 3 synonymes du mot « magnifique » !', 'sunny', '6°C')],
    },
    {
      id: 'sess_fri_dictee', title: 'Français — Dictée bilan n°12 & Production d’écrits', startTime: '08:50', endTime: '10:05',
      color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_ort_3', 'ce2_fr_ecr_2'], journalStatus: 'planned',
      objective: 'Réussir la dictée bilan avec relecture guidée et auto-correction au VPI.',
      supports: [makeSupportPdf('sup_fri_dic_pdf', 'Dictée n°12 — Texte caché pour correction', pdfDictee.meta, pdfDictee.answerMasks.map((m, i) => ({ id: `mask_fric_${i}`, ...m })))],
    },
    {
      id: 'sess_fri_math_geo', title: 'Mathématiques — Géométrie & Mesures ludiques', startTime: '10:20', endTime: '11:30',
      color: 'sky', icon: 'calculator', disciplineId: 'maths', competencyIds: ['ce2_m_geo_1', 'ce2_m_geo_2'], journalStatus: 'planned',
      supports: [makeSupportNotebook('sup_fri_geo_tb', 'Programme de construction VPI', 'Géométrie : Étoile géométrique', 'Vendredi 18 décembre', '1. Trace un carré ABCD de 8 cm de côté avec ton équerre.\n2. Trace ses deux diagonales pour trouver le centre O.\n3. Colorie les 4 triangles en alternant 2 couleurs de ta Maison !', 'grid', 'blue')],
    },
    {
      id: 'sess_fri_lec_oral', title: 'Français — Lecture finale & Oral', startTime: '13:30', endTime: '14:30',
      color: 'indigo', icon: 'book', disciplineId: 'francais', competencyIds: ['ce2_fr_lec_3', 'ce2_fr_ora_2'], journalStatus: 'planned',
      supports: [makeSupportPdf('sup_fri_lec_pdf', 'Le Mystère du Traîneau d’Or (3 p.)', pdfLecture.meta)],
    },
    {
      id: 'sess_fri_arts', title: 'Éducation musicale & Chant de fin de période', startTime: '14:30', endTime: '15:25',
      color: 'rose', icon: 'palette', disciplineId: 'arts', competencyIds: ['ce2_art_2'], journalStatus: 'planned',
      supports: [],
    },
    {
      id: 'sess_fri_eps', title: 'EPS — Grands jeux coopératifs des Maisons', startTime: '15:30', endTime: '16:30',
      color: 'emerald', icon: 'dumbbell', disciplineId: 'eps', competencyIds: ['ce2_eps_2'], journalStatus: 'planned',
      supports: [],
    },
  ],
};

// ---------------------------------------------------------------------------
// 10. Assemblage final du workspace.json + sauvegarde de l'ancien fichier
// ---------------------------------------------------------------------------
const fullDemoWorkspace = {
  version: 2,
  activeDayId: dayLundi.id,
  days: [...historicalDays, dayLundi, dayMardi, dayJeudi, dayVendredi],
  students,
  evaluations: classEvaluations,
  houses: HOUSES,
  seatingPlan,
  needsGroupSets,
  evaluationSettings: {
    activePeriod: 'P2',
    displayMode: 'levels',
    levels: {
      A: { code: 'A', label: 'Acquis', shortLabel: 'Acquis', minPercent: 75, hex: '#10b981', lsuPeriodic: 'atteints', lsuCycle2: 'satisfaisante' },
      PA: { code: 'PA', label: 'Partiellement Acquis', shortLabel: 'Part. Acquis', minPercent: 45, hex: '#f59e0b', lsuPeriodic: 'partiellement_atteints', lsuCycle2: 'fragile' },
      NA: { code: 'NA', label: 'Non Acquis', shortLabel: 'Non Acquis', minPercent: 0, hex: '#f43f5e', lsuPeriodic: 'non_atteints', lsuCycle2: 'insuffisante' },
      NE: { code: 'NE', label: 'Non Évalué', shortLabel: 'Non Évalué', minPercent: -1, hex: '#94a3b8', lsuPeriodic: 'partiellement_atteints', lsuCycle2: 'fragile' },
    },
    radarPresets: [
      { id: 'global', label: 'Vue globale CE2 (Matières)', subjectIds: ['disc_francais', 'disc_maths', 'disc_qlm', 'disc_emc', 'disc_lve', 'disc_eps', 'disc_arts'], strokeHex: '#4f46e5', compareStrokeHex: '#f97316' },
      { id: 'francais', label: 'Français', subjectIds: ['fr_lecture', 'fr_ecrit', 'fr_grammaire', 'fr_ortho', 'fr_vocab', 'fr_oral'], strokeHex: '#4f46e5', compareStrokeHex: '#ec4899' },
      { id: 'maths', label: 'Mathématiques', subjectIds: ['math_nombres', 'math_calcul', 'math_prob', 'math_mesures', 'math_geom'], strokeHex: '#0284c7', compareStrokeHex: '#f59e0b' },
      { id: 'autres', label: 'QLM, EMC, Arts & EPS', subjectIds: ['qlm_vivant', 'qlm_temps', 'emc', 'anglais', 'eps', 'arts'], strokeHex: '#0d9488', compareStrokeHex: '#8b5cf6' },
    ],
  },
  timetables: {
    P1: makeTimetable('P1'),
    P2: makeTimetable('P2'),
  },
  sequences: SEQUENCES,
  quickNotes:
    'Pense-bête classe CE2 :\n• Noah (PPRE) : dictée aménagée 10 mots.\n• Léo (PAP) : séquencer Ex. 1 puis Ex. 2.\n• Vérifier les enveloppes de sortie patinoire vendredi.\n• Remettre le trophée de la Coupe des Maisons P2 vendredi à 8h45.',
  updatedAt: new Date().toISOString(),
};

const workspacePath = path.join(DATA_DIR, 'workspace.json');
if (fs.existsSync(workspacePath)) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupPath = path.join(DATA_DIR, `workspace.backup-${stamp}.json`);
  fs.copyFileSync(workspacePath, backupPath);
  console.log(`Sauvegarde effectuée : ${backupPath}`);
}

const tmpPath = `${workspacePath}.tmp`;
fs.writeFileSync(tmpPath, JSON.stringify(fullDemoWorkspace, null, 2), 'utf-8');
fs.renameSync(tmpPath, workspacePath);

console.log('✅ Jeu de test complet généré avec succès !');
console.log(`   Dossier : ${DATA_DIR}`);
console.log(`   Élèves : ${students.length} (4 Maisons, responsables, réunions parents, tags PPRE/PAP/PPS/PAI/RASED)`);
console.log(`   Évaluations : ${classEvaluations.length} (P1 Sept–Oct + P2 Nov–Déc, A/PA/NA/NE + %)`);
console.log(`   Journées : ${fullDemoWorkspace.days.length} (historique depuis le 7 sept. + semaine complète 14–18 déc.)`);
console.log(`   Séquences & Fiches de prép : ${SEQUENCES.length}`);
console.log(`   PDF générés : 12 vrais PDF multi-pages dans ${ASSETS_DIR}`);
