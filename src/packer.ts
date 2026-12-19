export type PackMode = 'strict' | 'smart';

export interface SmartPackConfig {
  width: number;
  maxRows: number;
  padChar: string;
}

export const DEFAULT_SMART_CONFIG: SmartPackConfig = {
  width: 10,
  maxRows: 10,
  padChar: '+',
};

export type CellKind = 'exact' | 'wordA' | 'wordB' | 'wordExtra' | 'pad';

export interface GridCell {
  char: string;
  kind: CellKind;
  wordLabel?: string;
}

export type TracePhase = 'read' | 'exact10' | 'pair' | 'pad' | 'print';

export interface TraceStep {
  index: number;
  phase: TracePhase;
  title: string;
  detail: string;
  arr: string[];
  sec: string[];
  secCells: GridCell[][];
  highlightArr: number[];
  highlightSec: number[];
}

export interface LineValidation {
  lineNumber: number;
  text: string;
  length: number;
  status: 'ok' | 'empty' | 'too-long' | 'over-limit';
}

export interface PackResult {
  mode: PackMode;
  width: number;
  maxRows: number;
  padChar: string;
  wordsRead: string[];
  packedWordsCount: number;
  lineValidations: LineValidation[];
  rows: string[];
  rowCells: GridCell[][];
  warnings: string[];
  stdout: string;
  steps: TraceStep[];
}

const STRICT_SIZE = 10;

function makePadRow(width: number, padChar: string): GridCell[] {
  return Array.from({ length: width }, () => ({ char: padChar, kind: 'pad' as const }));
}

function makeCellsFromParts(
  parts: { text: string; kind: CellKind }[],
  width: number,
  padChar: string
): GridCell[] {
  const cells: GridCell[] = [];
  for (const part of parts) {
    for (const ch of part.text) {
      if (cells.length < width) {
        cells.push({ char: ch, kind: part.kind, wordLabel: part.text });
      }
    }
  }
  while (cells.length < width) {
    cells.push({ char: padChar, kind: 'pad' });
  }
  return cells;
}

function cloneCells(grid: GridCell[][]): GridCell[][] {
  return grid.map((row) => row.map((cell) => ({ ...cell })));
}

function validateLines(
  fileContent: string,
  width: number,
  maxInputs: number,
  skipEmpty: boolean
): LineValidation[] {
  const rawLines = fileContent.split(/\r?\n/);
  let counted = 0;

  return rawLines.map((text, idx) => {
    if (text.length === 0) {
      if (!skipEmpty) {
        if (counted >= maxInputs) {
          return { lineNumber: idx + 1, text, length: 0, status: 'over-limit' };
        }
        counted++;
      }
      return { lineNumber: idx + 1, text, length: 0, status: 'empty' };
    }
    if (text.length > width) {
      return { lineNumber: idx + 1, text, length: text.length, status: 'too-long' };
    }
    if (counted >= maxInputs) {
      return { lineNumber: idx + 1, text, length: text.length, status: 'over-limit' };
    }
    counted++;
    return { lineNumber: idx + 1, text, length: text.length, status: 'ok' };
  });
}

function runStrictMode(fileContent: string): PackResult {
  const width = STRICT_SIZE;
  const maxRows = STRICT_SIZE;
  const padChar = '+';
  const padRowStr = padChar.repeat(width);

  const arr: string[] = Array(maxRows).fill('');
  const sec: string[] = Array(maxRows).fill('');
  const secCells: GridCell[][] = Array.from({ length: maxRows }, () => []);
  const secWords: string[][] = Array.from({ length: maxRows }, () => []);
  const warnings: string[] = [];
  const steps: TraceStep[] = [];
  const lineValidations = validateLines(fileContent, width, maxRows, false);

  const pushStep = (
    phase: TracePhase,
    title: string,
    detail: string,
    highlightArr: number[] = [],
    highlightSec: number[] = []
  ) => {
    steps.push({
      index: steps.length,
      phase,
      title,
      detail,
      arr: [...arr],
      sec: [...sec],
      secCells: cloneCells(secCells),
      highlightArr,
      highlightSec,
    });
  };

  const rawLines = fileContent.split(/\r?\n/);
  let i = 0;

  for (const rawLine of rawLines) {
    if (i >= maxRows) {
      break;
    }
    if (rawLine.length > width) {
      warnings.push('word too long fix it ');
      pushStep(
        'read',
        `Line ${i + 1} exceeds 10 chars -> break`,
        `"${rawLine}" (${rawLine.length} chars) triggered printf("word too long fix it \\n"); break;`,
        [i]
      );
      break;
    }
    arr[i] = rawLine;
    pushStep(
      'read',
      `Read arr[${i}] = "${rawLine}"`,
      `fgets() stored ${rawLine.length} chars into arr[${i}].`,
      [i]
    );
    i++;
  }

  const total = i;
  const wordsRead = arr.slice(0, total);

  for (let idx = 0; idx < total; ++idx) {
    if (arr[idx].length === width) {
      sec[0] = arr[idx];
      secWords[0] = [arr[idx]];
      secCells[0] = makeCellsFromParts([{ text: arr[idx], kind: 'exact' }], width, padChar);
      pushStep(
        'exact10',
        `Exact 10-char match -> sec[0]`,
        `arr[${idx}] ("${arr[idx]}") has length 10, copied to sec[0].`,
        [idx],
        [0]
      );
    }
  }

  for (let idx = 0; idx < maxRows; ++idx) {
    const next = idx + 1 < maxRows ? arr[idx + 1] : '';
    const firstWord = arr[idx];
    if (firstWord.length + next.length <= width) {
      const combined = firstWord + next;
      arr[idx] = combined;

      if (combined.length === width) {
        sec[1] = combined;
        secWords[1] = [firstWord, next].filter((w) => w.length > 0);
        secCells[1] = makeCellsFromParts(
          [
            { text: firstWord, kind: 'wordA' },
            { text: next, kind: 'wordB' },
          ],
          width,
          padChar
        );
        pushStep(
          'pair',
          `Pair arr[${idx}]+arr[${idx + 1}] (10 chars) -> sec[1]`,
          `"${firstWord}" + "${next}" = "${combined}" (len 10) written to sec[1].`,
          idx + 1 < maxRows ? [idx, idx + 1] : [idx],
          [1]
        );
      } else if (combined.length === 8) {
        sec[2] = combined + '++';
        secWords[2] = [firstWord, next].filter((w) => w.length > 0);
        secCells[2] = makeCellsFromParts(
          [
            { text: firstWord, kind: 'wordA' },
            { text: next, kind: 'wordB' },
          ],
          width,
          padChar
        );
        pushStep(
          'pair',
          `Pair arr[${idx}]+arr[${idx + 1}] (8 chars) -> sec[2]`,
          `"${firstWord}" + "${next}" = "${combined}" (len 8), padded with "++" into sec[2].`,
          idx + 1 < maxRows ? [idx, idx + 1] : [idx],
          [2]
        );
      } else if (combined.length === 7) {
        sec[2] = combined + '+++';
        secWords[2] = [firstWord, next].filter((w) => w.length > 0);
        secCells[2] = makeCellsFromParts(
          [
            { text: firstWord, kind: 'wordA' },
            { text: next, kind: 'wordB' },
          ],
          width,
          padChar
        );
        pushStep(
          'pair',
          `Pair arr[${idx}]+arr[${idx + 1}] (7 chars) -> sec[2]`,
          `"${firstWord}" + "${next}" = "${combined}" (len 7), padded with "+++" into sec[2].`,
          idx + 1 < maxRows ? [idx, idx + 1] : [idx],
          [2]
        );
      }
    }
  }

  const paddedIndices: number[] = [];
  for (let idx = 0; idx < maxRows; ++idx) {
    if (sec[idx].length !== width) {
      sec[idx] = padRowStr;
      secCells[idx] = makePadRow(width, padChar);
      paddedIndices.push(idx);
    }
  }
  if (paddedIndices.length > 0) {
    pushStep(
      'pad',
      `Fill ${paddedIndices.length} empty rows with "+"`,
      `Rows ${paddedIndices.map((n) => `sec[${n}]`).join(', ')} did not reach length 10 -> set to "${padRowStr}".`,
      [],
      paddedIndices
    );
  }

  const rows: string[] = [];
  const rowCells: GridCell[][] = [];
  for (let idx = maxRows - 1; idx >= 0; --idx) {
    rows.push(sec[idx]);
    rowCells.push(secCells[idx]);
  }

  pushStep(
    'print',
    `Print sec[9] down to sec[0]`,
    `Final stdout prints rows in reverse index order from sec[9] to sec[0].`,
    [],
    Array.from({ length: maxRows }, (_, n) => n)
  );

  const packedWordsCount = secWords.reduce((sum, list) => sum + list.length, 0);

  return {
    mode: 'strict',
    width,
    maxRows,
    padChar,
    wordsRead,
    packedWordsCount,
    lineValidations,
    rows,
    rowCells,
    warnings,
    stdout: [...warnings, ...rows].join('\n'),
    steps,
  };
}

function sanitizeSmartConfig(config?: Partial<SmartPackConfig>): SmartPackConfig {
  const rawWidth = Math.round(config?.width ?? DEFAULT_SMART_CONFIG.width);
  const rawRows = Math.round(config?.maxRows ?? DEFAULT_SMART_CONFIG.maxRows);
  const width = Math.max(6, Math.min(20, Number.isFinite(rawWidth) ? rawWidth : 10));
  const maxRows = Math.max(4, Math.min(16, Number.isFinite(rawRows) ? rawRows : 10));
  const rawPad = config?.padChar ?? DEFAULT_SMART_CONFIG.padChar;
  const padChar = rawPad.length > 0 ? rawPad[0] : '+';
  return { width, maxRows, padChar };
}

function runSmartMode(fileContent: string, config?: Partial<SmartPackConfig>): PackResult {
  const { width, maxRows, padChar } = sanitizeSmartConfig(config);
  const padRowStr = padChar.repeat(width);
  const maxInputSlots = maxRows * 2;

  const arr: string[] = Array(maxInputSlots).fill('');
  const sec: string[] = Array(maxRows).fill('');
  const secCells: GridCell[][] = Array.from({ length: maxRows }, () => []);
  const warnings: string[] = [];
  const steps: TraceStep[] = [];
  const lineValidations = validateLines(fileContent, width, maxInputSlots, true);

  const pushStep = (
    phase: TracePhase,
    title: string,
    detail: string,
    highlightArr: number[] = [],
    highlightSec: number[] = []
  ) => {
    steps.push({
      index: steps.length,
      phase,
      title,
      detail,
      arr: arr.slice(0, Math.max(10, validWords.length)),
      sec: [...sec],
      secCells: cloneCells(secCells),
      highlightArr,
      highlightSec,
    });
  };

  const rawLines = fileContent.split(/\r?\n/);
  const validWords: { word: string; slot: number }[] = [];
  let slotIdx = 0;

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const rawLine = rawLines[lineIdx];
    if (rawLine.length === 0) {
      continue;
    }
    if (rawLine.length > width) {
      warnings.push(`Skipped line ${lineIdx + 1}: "${rawLine}" (${rawLine.length} chars > ${width})`);
      pushStep(
        'read',
        `Skipped oversized word on line ${lineIdx + 1}`,
        `"${rawLine}" (${rawLine.length} chars) exceeds ${width} chars; Smart Pack skips it and continues.`
      );
      continue;
    }
    if (slotIdx >= maxInputSlots) {
      warnings.push(`Ignored extra word "${rawLine}" (buffer cap ${maxInputSlots} words)`);
      break;
    }
    arr[slotIdx] = rawLine;
    validWords.push({ word: rawLine, slot: slotIdx });
    pushStep(
      'read',
      `Load arr[${slotIdx}] = "${rawLine}"`,
      `Queued "${rawLine}" (${rawLine.length} chars) for ${width}-char row packing.`,
      [slotIdx]
    );
    slotIdx++;
  }

  const wordsRead = validWords.map((w) => w.word);
  const used = new Set<number>();
  let nextSec = 0;
  let packedWordsCount = 0;

  // 1. Place exact width-character words first
  for (const item of validWords) {
    if (item.word.length === width && nextSec < maxRows) {
      used.add(item.slot);
      sec[nextSec] = item.word;
      secCells[nextSec] = makeCellsFromParts(
        [{ text: item.word, kind: 'exact' }],
        width,
        padChar
      );
      packedWordsCount += 1;
      pushStep(
        'exact10',
        `Exact ${width}-char word -> sec[${nextSec}]`,
        `"${item.word}" fills sec[${nextSec}] without padding.`,
        [item.slot],
        [nextSec]
      );
      nextSec++;
    }
  }

  // 2. Pack remaining words using best-fit into rows of width
  const remaining = validWords.filter((w) => !used.has(w.slot));
  const bins: { items: { word: string; slot: number }[]; len: number }[] = [];

  for (const item of remaining) {
    let bestBinIdx = -1;
    let bestSlack = width + 1;

    for (let b = 0; b < bins.length; b++) {
      const slack = width - (bins[b].len + item.word.length);
      if (slack >= 0 && slack < bestSlack) {
        bestSlack = slack;
        bestBinIdx = b;
      }
    }

    if (bestBinIdx !== -1) {
      bins[bestBinIdx].items.push(item);
      bins[bestBinIdx].len += item.word.length;
    } else if (nextSec + bins.length < maxRows) {
      bins.push({ items: [item], len: item.word.length });
    } else {
      warnings.push(`No free row left for "${item.word}"`);
    }
  }

  for (const bin of bins) {
    if (nextSec >= maxRows) break;
    const kinds: CellKind[] = ['wordA', 'wordB', 'wordExtra'];
    const parts = bin.items.map((it, idx) => ({
      text: it.word,
      kind: kinds[Math.min(idx, kinds.length - 1)],
    }));
    const joined = bin.items.map((it) => it.word).join('');
    const padded = joined.padEnd(width, padChar);

    sec[nextSec] = padded;
    secCells[nextSec] = makeCellsFromParts(parts, width, padChar);
    packedWordsCount += bin.items.length;

    pushStep(
      'pair',
      `Pack ${bin.items.map((it) => `"${it.word}"`).join(' + ')} -> sec[${nextSec}]`,
      `Combined length ${joined.length}/${width} -> "${padded}" assigned to sec[${nextSec}].`,
      bin.items.map((it) => it.slot),
      [nextSec]
    );
    nextSec++;
  }

  // 3. Pad remaining empty rows
  const paddedIndices: number[] = [];
  for (let idx = 0; idx < maxRows; idx++) {
    if (sec[idx].length !== width) {
      sec[idx] = padRowStr;
      secCells[idx] = makePadRow(width, padChar);
      paddedIndices.push(idx);
    }
  }
  if (paddedIndices.length > 0) {
    pushStep(
      'pad',
      `Fill ${paddedIndices.length} unused rows with "${padChar}"`,
      `Rows ${paddedIndices.map((n) => `sec[${n}]`).join(', ')} padded to "${padRowStr}".`,
      [],
      paddedIndices
    );
  }

  const rows: string[] = [];
  const rowCells: GridCell[][] = [];
  for (let idx = maxRows - 1; idx >= 0; --idx) {
    rows.push(sec[idx]);
    rowCells.push(secCells[idx]);
  }

  pushStep(
    'print',
    `Print sec[${maxRows - 1}] down to sec[0]`,
    `Final stdout renders ${maxRows} rows from sec[${maxRows - 1}] down to sec[0].`,
    [],
    Array.from({ length: maxRows }, (_, n) => n)
  );

  return {
    mode: 'smart',
    width,
    maxRows,
    padChar,
    wordsRead,
    packedWordsCount,
    lineValidations,
    rows,
    rowCells,
    warnings,
    stdout: [...warnings, ...rows].join('\n'),
    steps,
  };
}

export function runWordPacker(
  fileContent: string,
  mode: PackMode = 'strict',
  smartConfig?: Partial<SmartPackConfig>
): PackResult {
  return mode === 'strict' ? runStrictMode(fileContent) : runSmartMode(fileContent, smartConfig);
}
