export const DEFAULT_FILE_TXT = `Dog
Camel
Chinchilla
Falcon
Deer`;

export interface PackResult {
  wordsRead: string[];
  rows: string[];
  warnings: string[];
  stdout: string;
}

export function runWordPacker(fileContent: string): PackResult {
  const TOT = 10;
  const arr: string[] = Array(TOT).fill('');
  const sec: string[] = Array(TOT).fill('');
  const warnings: string[] = [];

  const rawLines = fileContent.split(/\r?\n/);
  let i = 0;

  for (const rawLine of rawLines) {
    if (i >= TOT) {
      break;
    }
    if (rawLine.length > 10) {
      warnings.push('word too long fix it ');
      break;
    }
    arr[i] = rawLine;
    i++;
  }

  const total = i;
  const wordsRead = arr.slice(0, total);

  for (let idx = 0; idx < total; ++idx) {
    if (arr[idx].length === 10) {
      sec[0] = arr[idx];
    }
  }

  for (let idx = 0; idx < TOT; ++idx) {
    const next = idx + 1 < TOT ? arr[idx + 1] : '';
    if (arr[idx].length + next.length <= 10) {
      arr[idx] = arr[idx] + next;

      if (arr[idx].length === 10) {
        sec[1] = arr[idx];
      }
      if (arr[idx].length === 8) {
        sec[2] = arr[idx] + '++';
      }
      if (arr[idx].length === 7) {
        sec[2] = arr[idx] + '+++';
      }
    }
  }

  for (let idx = 0; idx < TOT; ++idx) {
    if (sec[idx].length !== 10) {
      sec[idx] = '++++++++++';
    }
  }

  const rows: string[] = [];
  for (let idx = TOT - 1; idx >= 0; --idx) {
    rows.push(sec[idx]);
  }

  const stdout = [...warnings, ...rows].join('\n');

  return {
    wordsRead,
    rows,
    warnings,
    stdout,
  };
}
