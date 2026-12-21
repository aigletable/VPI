import { createId } from '../data/defaultWorkspace';
import type { StudentProfile, SupportTag } from '../types/workspace';

export interface OndeParseResult {
  students: StudentProfile[];
  detectedHeaders: string[];
  delimiter: string;
  warnings: string[];
}

function normalizeHeader(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function detectDelimiter(firstLine: string): string {
  const candidates = [';', ',', '\t'];
  let best = ';';
  let bestCount = 0;

  for (const sep of candidates) {
    const count = firstLine.split(sep).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = sep;
    }
  }
  return best;
}

function parseCsvMatrix(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      // Ignore CR, LF handles row end
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }

  return rows;
}

function isTruthyCell(val: string): boolean {
  const n = normalizeHeader(val);
  return n === 'oui' || n === 'o' || n === '1' || n === 'x' || n === 'true' || n === 'vrai';
}

export function parseOndeCsv(csvText: string): OndeParseResult {
  const trimmed = csvText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return {
      students: [],
      detectedHeaders: [],
      delimiter: ';',
      warnings: ['Le fichier est vide.'],
    };
  }

  const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
  const delimiter = detectDelimiter(firstLine);
  const matrix = parseCsvMatrix(trimmed, delimiter);

  if (matrix.length === 0) {
    return {
      students: [],
      detectedHeaders: [],
      delimiter,
      warnings: ['Aucune ligne exploitable trouvée.'],
    };
  }

  const rawHeaders = matrix[0];
  const normHeaders = rawHeaders.map(normalizeHeader);

  const findCol = (matchers: string[]): number => {
    for (const m of matchers) {
      const exact = normHeaders.findIndex((h) => h === m);
      if (exact >= 0) return exact;
    }
    for (const m of matchers) {
      const partial = normHeaders.findIndex((h) => h.includes(m));
      if (partial >= 0) return partial;
    }
    return -1;
  };

  let lastNameIdx = findCol([
    'nom eleve',
    'nom de famille',
    'nom d usage',
    'nom usage',
    'nom',
  ]);
  let firstNameIdx = findCol(['prenom eleve', 'prenom 1', 'prenom']);
  const birthIdx = findCol(['date de naissance', 'date naissance', 'ne le', 'nee le']);
  const levelIdx = findCol(['niveau', 'classe', 'division', 'cycle']);
  const genderIdx = findCol(['sexe', 'civilite', 'genre']);
  const ineIdx = findCol(['ine', 'identifiant national']);

  const contactCols: number[] = [];
  normHeaders.forEach((h, idx) => {
    if (
      h.includes('responsable') ||
      h.includes('telephone') ||
      h.includes('tel ') ||
      h === 'tel' ||
      h.includes('courriel') ||
      h.includes('email') ||
      h.includes('mail')
    ) {
      contactCols.push(idx);
    }
  });

  const tagCols: { idx: number; tag: SupportTag }[] = [];
  normHeaders.forEach((h, idx) => {
    if (h.includes('pai')) tagCols.push({ idx, tag: 'PAI' });
    else if (h.includes('ppre')) tagCols.push({ idx, tag: 'PPRE' });
    else if (h.includes('pap')) tagCols.push({ idx, tag: 'PAP' });
    else if (h.includes('pps')) tagCols.push({ idx, tag: 'PPS' });
    else if (h.includes('allophone') || h.includes('upe2a')) tagCols.push({ idx, tag: 'Allophone' });
  });

  const warnings: string[] = [];
  let startRow = 1;

  if (lastNameIdx === -1 && firstNameIdx === -1) {
    // Repli si le fichier n'a pas d'en-tête standard ONDE
    lastNameIdx = 0;
    firstNameIdx = rawHeaders.length > 1 ? 1 : -1;
    startRow = 0;
    warnings.push(
      'En-têtes ONDE non reconnus : lecture automatique en colonne 1 = Nom, colonne 2 = Prénom.'
    );
  }

  const students: StudentProfile[] = [];

  for (let r = startRow; r < matrix.length; r += 1) {
    const cols = matrix[r];
    const rawLast = lastNameIdx >= 0 ? (cols[lastNameIdx] ?? '').trim() : '';
    const rawFirst = firstNameIdx >= 0 ? (cols[firstNameIdx] ?? '').trim() : '';

    if (!rawLast && !rawFirst) continue;

    // Éviter d'importer une ligne d'en-tête si repli sans en-tête
    if (
      startRow === 0 &&
      normalizeHeader(rawLast) === 'nom' &&
      normalizeHeader(rawFirst) === 'prenom'
    ) {
      continue;
    }

    const tags = new Set<SupportTag>();
    for (const tc of tagCols) {
      const cell = cols[tc.idx] ?? '';
      if (isTruthyCell(cell)) {
        tags.add(tc.tag);
      }
    }

    const contactParts = contactCols
      .map((idx) => (cols[idx] ?? '').trim())
      .filter((v) => v.length > 0);

    students.push({
      id: createId('stu'),
      lastName: rawLast.toUpperCase(),
      firstName: rawFirst || 'Élève',
      birthDate: birthIdx >= 0 && cols[birthIdx] ? cols[birthIdx] : undefined,
      level: levelIdx >= 0 && cols[levelIdx] ? cols[levelIdx] : undefined,
      gender: genderIdx >= 0 && cols[genderIdx] ? cols[genderIdx] : undefined,
      ine: ineIdx >= 0 && cols[ineIdx] ? cols[ineIdx] : undefined,
      contactInfo: contactParts.length > 0 ? contactParts.join(' · ') : undefined,
      tags: Array.from(tags),
      difficultiesSummary: '',
      notes: [],
      evaluations: [],
    });
  }

  return {
    students,
    detectedHeaders: startRow === 1 ? rawHeaders : [],
    delimiter,
    warnings,
  };
}
