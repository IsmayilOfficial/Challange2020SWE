export interface SamplePreset {
  id: string;
  label: string;
  description: string;
  content: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'original',
    label: 'Original file.txt',
    description: 'Exact 5 words from the imported GitHub repository.',
    content: `Dog\nCamel\nChinchilla\nFalcon\nDeer`,
  },
  {
    id: 'overwrite',
    label: 'Strict C Overwrite Demo',
    description: 'Shows main.c overwriting sec[2] when multiple 7 or 8-char pairs match.',
    content: `Cat\nBird\nDog\nCamel\nChinchilla\nFalcon\nDeer`,
  },
  {
    id: 'full-pack',
    label: 'Multi-Row Pack',
    description: '10 animal words showing Strict C limits vs Smart Pack bin-packing.',
    content: `Chinchilla\nFalcon\nDeer\nDog\nCamel\nWolf\nBear\nFox\nSwan\nLynx`,
  },
  {
    id: 'too-long',
    label: 'Word Too Long Error',
    description: 'Includes a 12-char word that triggers the main.c length guard.',
    content: `Dog\nCamel\nHippopotamus\nFalcon\nDeer`,
  },
];

export const DEFAULT_FILE_TXT = SAMPLE_PRESETS[0].content;
