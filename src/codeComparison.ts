import type { TracePhase } from './packer';

export interface CodeLineRange {
  start: number;
  end: number;
}

export const ORIGINAL_MAIN_C = `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define TOT 10

int main(void) {
    char arr[10][11];
    char sec[10][11];
    FILE *plist = NULL;
    int i = 0;
    int total = 0;

    plist = fopen("file.txt", "r");
    while (fgets(arr[i], 12, plist)) {
        if (strlen(arr[i]) > 11) {
            printf("word too long fix it \\n");
            break;
        } else {
            /* get rid of ending \\n from fgets */
            arr[i][strlen(arr[i]) - 1] = '\\0';
            i++;
        }
    }

    total = i;

    for (i = 0; i < total; ++i) {
        if (strlen(arr[i]) == 10) {
            strcpy(sec[0], arr[i]);
        }
    }

    for (i = 0; i < 10; ++i) {
        if (strlen(arr[i]) + strlen(arr[i + 1]) <= 10) {
            strcat(arr[i], arr[i + 1]);

            if (strlen(arr[i]) == 10) {
                strcpy(sec[1], arr[i]);
            }
            if (strlen(arr[i]) == 8) {
                strcpy(sec[2], arr[i]);
                strcat(sec[2], "++");
            }
            if (strlen(arr[i]) == 7) {
                strcpy(sec[2], arr[i]);
                strcat(sec[2], "+++");
            }
        }
    }

    for (i = 0; i < 10; ++i) {
        if (strlen(sec[i]) != 10) {
            strcpy(sec[i], "++++++++++");
        }
    }

    for (i = 10; i-- > 0;) {
        printf("%s\\n", sec[i]);
    }

    return 0;
}`;

export const PACKER_JS_SOURCE = `const TOT = 10;

export function runWordPacker(fileContent) {
  const arr = Array(TOT).fill('');
  const sec = Array(TOT).fill('');
  const warnings = [];
  const rawLines = fileContent.split(/\\r?\\n/);
  let i = 0;

  for (const rawLine of rawLines) {
    if (i >= TOT) break;
    if (rawLine.length > TOT) {
      warnings.push('word too long fix it ');
      break;
    }
    arr[i] = rawLine;
    i++;
  }

  const total = i;

  for (let idx = 0; idx < total; ++idx) {
    if (arr[idx].length === TOT) {
      sec[0] = arr[idx];
    }
  }

  for (let idx = 0; idx < TOT; ++idx) {
    const next = idx + 1 < TOT ? arr[idx + 1] : '';
    if (arr[idx].length + next.length <= TOT) {
      arr[idx] = arr[idx] + next;

      if (arr[idx].length === TOT) {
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
    if (sec[idx].length !== TOT) {
      sec[idx] = '++++++++++';
    }
  }

  const rows = [];
  for (let idx = TOT - 1; idx >= 0; --idx) {
    rows.push(sec[idx]);
  }

  return { warnings, rows, stdout: [...warnings, ...rows].join('\\n') };
}`;

export const C_PHASE_LINES: Record<TracePhase, CodeLineRange> = {
  read: { start: 14, end: 26 },
  exact10: { start: 28, end: 32 },
  pair: { start: 34, end: 50 },
  pad: { start: 52, end: 56 },
  print: { start: 58, end: 60 },
};

export const JS_PHASE_LINES: Record<TracePhase, CodeLineRange> = {
  read: { start: 10, end: 20 },
  exact10: { start: 22, end: 26 },
  pair: { start: 28, end: 44 },
  pad: { start: 46, end: 50 },
  print: { start: 52, end: 55 },
};
