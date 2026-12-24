// A text can come in several versions (Urdu · Roman · English, French · English, …), shown one at a time.

export type Version = {
  /** Stable key, e.g. "urdu", "roman", "english", "french". */
  key: string;
  /** The name as written, e.g. "English". */
  label: string;
  /** BCP 47 language code when the name is a known language. */
  lang?: string;
  /** Written right to left. */
  rtl: boolean;
};

// Known names → language code and direction. Any other name still works, without a language code.
const LANGS: Record<string, [string, boolean]> = {
  urdu: ['ur', true], roman: ['ur-Latn', false], english: ['en', false], french: ['fr', false],
  arabic: ['ar', true], persian: ['fa', true], farsi: ['fa', true], hindi: ['hi', false],
  german: ['de', false], spanish: ['es', false], italian: ['it', false], latin: ['la', false],
  russian: ['ru', false], hebrew: ['he', true], punjabi: ['pa', false], bengali: ['bn', false],
  turkish: ['tr', false], sanskrit: ['sa', false], pashto: ['ps', true], sindhi: ['sd', true],
};
const ALIAS: Record<string, string> = {
  ur: 'urdu', en: 'english', fr: 'french', ar: 'arabic', fa: 'persian', hi: 'hindi', de: 'german',
  es: 'spanish', it: 'italian', la: 'latin', ru: 'russian', he: 'hebrew', tr: 'turkish', sa: 'sanskrit',
  'ur-latn': 'roman', transliteration: 'roman',
};

/** Right-to-left scripts: Hebrew, Arabic (Urdu, Persian, …), Syriac, Thaana, N'Ko and their supplements. */
export const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
/** Arabic script only. */
export const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** "English" → "english", "ur" → "urdu", "Old Persian" → "old-persian". */
export const keyOf = (label: string): string => {
  const k = label.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return ALIAS[k] ?? k;
};

const title = (k: string) => k.replace(/(^|-)(\p{L})/gu, (_m, d, c) => (d ? ' ' : '') + c.toUpperCase());

/** A version from its name, guessing direction from `sample` when the name is not a known language. */
export function version(label: string, sample = ''): Version {
  const key = keyOf(label);
  const known = LANGS[key];
  const shown = label.trim() && label.trim() !== label.trim().toLowerCase() ? label.trim() : title(key);
  return { key, label: shown, lang: known?.[0], rtl: known ? known[1] : RTL.test(sample.slice(0, 120)) };
}

/** "French, English" or ["French", "English"] → ["French", "English"]. */
export const labelsOf = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((s) => String(s).trim()).filter(Boolean)
  : typeof v === 'string' && v.trim() ? v.split(',').map((s) => s.trim()).filter(Boolean) : [];

/** The version to open in: the named one if present, else the first. */
export const pickView = (versions: Version[], want?: unknown): string | undefined => {
  const k = want ? keyOf(String(want)) : '';
  return versions.find((v) => v.key === k)?.key ?? versions[0]?.key;
};

/** Text in Latin letters and no right-to-left script. */
export const isLatin = (t: string) => /[a-z]/i.test(t) && !RTL.test(t);
