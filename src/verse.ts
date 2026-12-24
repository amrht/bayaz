import { parse as parseYaml } from 'yaml';
import { ARABIC, keyOf, version, type Version } from './versions.js';

/*
  A bayaz verse file (see SPEC.md):

    ---
    form: ghazal
    ---
    the poem, a blank line between stanzas

    <!-- roman -->        the same stanzas in another version (any name: roman, english, french, …)
    <!-- english -->
    <!-- sharah 3 -->     commentary on stanza 3 (Markdown)
    <!-- sharah -->       commentary on the whole poem (Markdown)

  A sharah file is an explanation of anything: Markdown, then optionally <!-- poem --> with the poem
  (and its versions and <!-- sharah N --> notes), then <!-- after --> (or <!-- sharah -->) for the rest.
*/

export type Problem = { line: number; message: string };

export type Stanza = {
  /** The stanza's lines, in the original. */
  lines: string[];
  /** The same stanza in each other version, by version key ("roman", "english", …). */
  versions: Record<string, string[]>;
  /** Commentary on this stanza, in Markdown. */
  sharah?: string;
};

export type Poem = {
  /** Everything in the front matter. */
  meta: Record<string, unknown>;
  /** meta.form, lower-cased: "ghazal", "nazm", "rubai", "sonnet", … Free text. */
  form?: string;
  title?: string;
  /** The versions every stanza has, the original first. */
  versions: Version[];
  stanzas: Stanza[];
  /** Commentary on the whole poem, in Markdown. */
  sharah?: string;
  problems: Problem[];
};

export type Sharah = {
  meta: Record<string, unknown>;
  title?: string;
  /** Markdown before the poem. */
  intro?: string;
  poem?: Poem;
  /** Markdown after the poem. */
  after?: string;
  problems: Problem[];
};

export interface ParseOptions {
  /** Name of the original's language when the front matter has no `lang`. Default: "Urdu" for Arabic script, else "Original". */
  lang?: string;
}

const RESERVED = new Set(['sharah', 'poem', 'after']);

type Section = { name: string; n?: number; text: string; line: number };

/** Splits off YAML front matter. Returns the data, the body, and the line the body starts on (1-based). */
export function frontMatter(source: string): { data: Record<string, unknown>; body: string; line: number } {
  const src = source.replace(/^\uFEFF/, '');
  const m = src.match(/^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/);
  if (!m) return { data: {}, body: src, line: 1 };
  const data = (parseYaml(m[1]) ?? {}) as Record<string, unknown>;
  return { data: typeof data === 'object' ? data : {}, body: src.slice(m[0].length), line: m[0].split('\n').length };
}

const lineAt = (s: string, index: number) => s.slice(0, index).split('\n').length;

/** Splits a body at its <!-- name --> / <!-- name N --> markers. Text before the first marker is "lead". */
export function sections(body: string, firstLine = 1): Section[] {
  const out: Section[] = [];
  const re = /^[ \t]*<!--[ \t]*([\p{L}][\p{L}\p{N}_-]*)(?:[ \t]+(\d+))?[ \t]*-->[ \t]*$/gimu;
  let last = 0;
  let cur: { name: string; n?: number; line: number } = { name: 'lead', line: firstLine };
  for (const m of body.matchAll(re)) {
    out.push({ ...cur, text: body.slice(last, m.index).trim() });
    cur = { name: m[1].toLowerCase(), n: m[2] ? Number(m[2]) : undefined, line: firstLine + lineAt(body, m.index!) - 1 };
    last = m.index! + m[0].length;
  }
  out.push({ ...cur, text: body.slice(last).trim() });
  return out.filter((s) => s.text);
}

/** Stanzas: separated by blank lines; lines trimmed. */
export const stanzasOf = (text: string): string[][] =>
  text
    .split(/\r?\n[ \t]*\r?\n/)
    .map((s) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
    .filter((s) => s.length);

const str = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : String(v));

function buildPoem(meta: Record<string, unknown>, parts: Section[], original: string, originalLine: number, opts: ParseOptions): Poem {
  const problems: Problem[] = [];
  const lines = stanzasOf(original);
  if (!lines.length) problems.push({ line: originalLine, message: 'The poem has no stanzas.' });

  const langName = str(meta.lang) ?? opts.lang ?? (ARABIC.test(original) ? 'Urdu' : 'Original');
  const first = version(langName, original);
  const versions: Version[] = [first];
  const other: Record<string, string[][]> = {};

  for (const p of parts) {
    if (p.name === 'lead' || RESERVED.has(p.name)) continue;
    if (p.n !== undefined) problems.push({ line: p.line, message: `<!-- ${p.name} ${p.n} -->: only sharah takes a number.` });
    const v = version(p.name, p.text);
    if (v.key === first.key || other[v.key]) {
      problems.push({ line: p.line, message: `<!-- ${p.name} --> appears twice; the second is ignored.` });
      continue;
    }
    const st = stanzasOf(p.text);
    if (st.length !== lines.length) {
      problems.push({ line: p.line, message: `<!-- ${p.name} --> has ${st.length} stanzas; the poem has ${lines.length}.` });
    }
    other[v.key] = st;
    versions.push(v);
  }

  for (const p of parts) {
    if (p.name !== 'sharah' || p.n === undefined) continue;
    if (p.n < 1 || p.n > lines.length) problems.push({ line: p.line, message: `<!-- sharah ${p.n} -->: the poem has ${lines.length} stanzas.` });
  }

  const stanzas: Stanza[] = lines.map((l, i) => {
    const vs: Record<string, string[]> = {};
    for (const k of Object.keys(other)) if (other[k][i]) vs[k] = other[k][i];
    const notes = parts.filter((p) => p.name === 'sharah' && p.n === i + 1).map((p) => p.text);
    return { lines: l, versions: vs, ...(notes.length ? { sharah: notes.join('\n\n') } : {}) };
  });

  const whole = parts.filter((p) => p.name === 'sharah' && p.n === undefined).map((p) => p.text).join('\n\n');
  return {
    meta,
    form: str(meta.form)?.toLowerCase(),
    title: str(meta.title),
    versions,
    stanzas,
    ...(whole ? { sharah: whole } : {}),
    problems: problems.sort((a, b) => a.line - b.line),
  };
}

/** Parses a verse file: front matter, the poem, its versions and its sharah. Never throws on content; see `problems`. */
export function parsePoem(source: string, opts: ParseOptions = {}): Poem {
  const { data, body, line } = frontMatter(source);
  const parts = sections(body, line);
  const lead = parts.find((p) => p.name === 'lead');
  return buildPoem(data, parts, lead?.text ?? '', lead?.line ?? line, opts);
}

/**
 * Parses a sharah file: an intro in Markdown, then optionally <!-- poem --> with a poem
 * (and its versions and <!-- sharah N --> notes), then <!-- after --> or <!-- sharah --> for the rest.
 * The poem's metadata is the file's, with `poemTitle` as its title.
 */
export function parseSharah(source: string, opts: ParseOptions = {}): Sharah {
  const { data, body, line } = frontMatter(source);
  const parts = sections(body, line);
  const intro = parts.find((p) => p.name === 'lead')?.text;
  const verse = parts.find((p) => p.name === 'poem');
  const afterParts = parts.filter((p) => p.name === 'after' || (verse && p.name === 'sharah' && p.n === undefined));
  const after = afterParts.map((p) => p.text).join('\n\n');
  let poem: Poem | undefined;
  const problems: Problem[] = [];
  if (verse) {
    const poemParts = parts.filter((p) => p !== verse && p.name !== 'lead' && p.name !== 'after' && !(p.name === 'sharah' && p.n === undefined));
    poem = buildPoem({ ...data, title: data.poemTitle }, poemParts, verse.text, verse.line, opts);
    problems.push(...poem.problems);
  } else {
    for (const p of parts) {
      if (p.name !== 'lead' && p.name !== 'after' && p.name !== 'sharah') {
        problems.push({ line: p.line, message: `<!-- ${p.name} --> without a <!-- poem --> section is ignored.` });
      }
    }
  }
  return {
    meta: data,
    title: str(data.title),
    ...(intro ? { intro } : {}),
    ...(poem ? { poem } : {}),
    ...(after ? { after } : {}),
    problems,
  };
}

/** The keys of the versions a poem has, original first. */
export const versionKeys = (poem: Poem) => poem.versions.map((v) => v.key);

/** A stanza's lines in the given version (the original if it has none). */
export const linesIn = (poem: Poem, stanza: Stanza, key: string): string[] =>
  keyOf(key) === poem.versions[0]?.key ? stanza.lines : stanza.versions[keyOf(key)] ?? stanza.lines;
