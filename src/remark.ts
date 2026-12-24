/* eslint-disable @typescript-eslint/no-explicit-any */
import remarkDirective from 'remark-directive';
import { visit, SKIP } from 'unist-util-visit';
import { ARABIC, RTL, isLatin, labelsOf, pickView, version } from './versions.js';

/*
  bayaz Markdown extensions, on top of CommonMark / GFM (see SPEC.md):

  :::quote{by="Name" source="Book" href="…" versions="French, English" default="English"}
                 Quote with attribution, optionally in several switchable versions
  :::urdu        Right-to-left block (Nastaliq), line breaks kept
  :::rtl{lang=fa} Right-to-left block in any language, line breaks kept
  :::poem        Verse, line breaks kept
  :::cursive     Large script lettering, line breaks kept
  :::pull        Pull quote
  :::aside       Quiet side note

  ==text==       Highlight (<mark>)
  :ur[اردو]      Inline Urdu inside a left-to-right sentence
  :rtl[…]{lang=fa} Inline right-to-left text in any language
  :cur[words]    Inline cursive

  > A blockquote mostly in Arabic script turns right to left, with its line breaks kept.
*/

export interface BayazOptions {
  /** Prefix for every class name the plugin adds. Default "bz" (so "bz-quote", "bz-urdu", …). */
  prefix?: string;
  /** Turn ==text== into <mark>. Default true. */
  highlight?: boolean;
  /** Make blockquotes written mostly in Arabic script right to left. Default true. */
  rtlBlockquotes?: boolean;
  /** Language code for automatic right-to-left blockquotes and unlabelled RTL quotes. Default "ur". */
  rtlLang?: string;
  /** Write unknown directives (e.g. "re:invent", "10:30") back as the text they were. Default true. */
  fallback?: boolean;
}

const BLOCKS = ['urdu', 'rtl', 'poem', 'cursive', 'pull', 'aside'];
const KEEP_BREAKS = new Set(['urdu', 'rtl', 'poem', 'cursive']);

const textOf = (n: any): string => (n.value ?? '') + (n.children ?? []).map(textOf).join('');

/** Turns soft line breaks inside `node` into hard breaks (<br>). */
export function keepBreaks(node: any) {
  visit(node, 'text', (t: any, i: number | undefined, parent: any) => {
    if (!parent || i === undefined || !t.value.includes('\n')) return;
    const out: any[] = [];
    t.value.split('\n').forEach((part: string, j: number) => {
      if (j) out.push({ type: 'break' });
      if (part) out.push({ type: 'text', value: part });
    });
    parent.children.splice(i, 1, ...out);
    return [SKIP, i + out.length];
  });
}

// More than half the letters are in a right-to-left script.
const mostlyRtl = (text: string) => {
  const letters = text.replace(/[\s\p{P}\p{N}\p{S}]/gu, '');
  const rtl = (letters.match(new RegExp(RTL.source, 'g')) || []).length;
  return letters.length > 0 && rtl > letters.length / 2;
};

function quoteBlock(node: any, o: Required<BayazOptions>) {
  const c = (s: string) => `${o.prefix}-${s}`;
  const a = node.attributes || {};
  keepBreaks(node);
  const caption: any[] = [];
  if (a.by) caption.push({ type: 'strong', children: [{ type: 'text', value: a.by }] });
  if (a.source) {
    if (a.by) caption.push({ type: 'text', value: ', ' });
    const cite = { type: 'emphasis', data: { hName: 'cite' }, children: [{ type: 'text', value: a.source }] };
    caption.push(a.href ? { type: 'link', url: a.href, children: [cite] } : cite);
  }
  const figcaption = caption.length
    ? [{ type: 'paragraph', data: { hName: 'figcaption', hProperties: { dir: 'auto' } }, children: caption }]
    : [];
  const kids: any[] = node.children;
  const isLat = (n: any) => n.type === 'paragraph' && isLatin(textOf(n));
  const main = textOf({ children: kids.filter((k) => !isLat(k)) });
  const rtlText = a.lang ? version(String(a.lang)).rtl : mostlyRtl(main);
  const autoLang = a.lang ? String(a.lang) : rtlText && ARABIC.test(main) ? o.rtlLang : undefined;

  // Versions, shown one at a time with buttons to switch:
  //   versions="French, English": the first paragraph is French, the next English, the rest go to the last.
  //   No names, right-to-left text followed by paragraphs in Latin letters: Urdu · Roman · English.
  const labels = labelsOf(a.versions);
  let groups: { label: string; nodes: any[] }[] | undefined;
  if (labels.length > 1 && kids.length > 1) {
    const n = Math.min(labels.length, kids.length);
    groups = labels.slice(0, n).map((label, i) => ({ label, nodes: i === n - 1 ? kids.slice(i) : [kids[i]] }));
  } else if (rtlText && kids.some(isLat) && kids.some((k) => !isLat(k))) {
    const lat = kids.filter(isLat).slice(0, 2);
    const first = autoLang ? version(autoLang).label : 'Original';
    groups = [{ label: first, nodes: kids.filter((n) => !isLat(n)) }, ...lat.map((n, i) => ({ label: ['Roman', 'English'][i], nodes: [n] }))];
  }

  if (!groups) {
    const lang = autoLang;
    node.data = {
      hName: 'figure',
      hProperties: { className: [c('quote'), ...(rtlText ? [c('quote-rtl')] : [])], ...(lang ? { lang } : {}), ...(rtlText ? { dir: 'rtl' } : {}) },
    };
    node.children = [{ type: 'blockquote', children: kids }, ...figcaption];
    return;
  }

  const vers = groups.map((g) => ({ ...version(g.label, g.nodes.map(textOf).join('\n')), nodes: g.nodes }));
  const view = pickView(vers, a.default);
  const rtl = vers[0].rtl;
  node.data = {
    hName: 'figure',
    hProperties: {
      className: [c('quote'), c('has-versions'), ...(rtl ? [c('quote-rtl')] : [])],
      ...(rtl ? { dir: 'rtl' } : {}),
      ...(vers[0].lang ? { lang: vers[0].lang } : {}),
      dataView: view,
    },
  };
  node.children = [
    ...vers.map((v, i) => ({
      type: 'blockquote',
      data: {
        hName: 'blockquote',
        hProperties: {
          className: [c('version'), ...(i && rtl ? [c('alt')] : [])],
          dataV: v.key,
          dir: v.rtl ? 'rtl' : 'ltr',
          ...(v.lang ? { lang: v.lang } : {}),
          ...(v.key !== view ? { hidden: true } : {}),
        },
      },
      children: v.nodes,
    })),
    ...figcaption,
    {
      type: 'paragraph',
      data: { hName: 'p', hProperties: { className: [c('switch')], dir: 'ltr', role: 'group', ariaLabel: 'Show this in' } },
      children: vers.map((v) => ({
        type: 'text',
        value: '',
        data: { hName: 'button', hProperties: { type: 'button', dataV: v.key, ariaPressed: String(v.key === view) }, hChildren: [{ type: 'text', value: v.label }] },
      })),
    },
  ];
}

/**
 * The bayaz remark plugin. Includes remark-directive, so use it on its own:
 *   unified().use(remarkParse).use(remarkGfm).use(remarkBayaz).use(remarkRehype)…
 */
export default function remarkBayaz(this: any, options: BayazOptions = {}) {
  const o: Required<BayazOptions> = { prefix: 'bz', highlight: true, rtlBlockquotes: true, rtlLang: 'ur', fallback: true, ...options };
  const c = (s: string) => `${o.prefix}-${s}`;
  (remarkDirective as any).call(this);

  return (tree: any) => {
    // Directives
    visit(tree, (node: any, index: number | undefined, parent: any) => {
      if (node.type === 'containerDirective' && node.name === 'quote') {
        quoteBlock(node, o);
        return;
      }
      if (node.type === 'containerDirective' && BLOCKS.includes(node.name)) {
        const a = node.attributes || {};
        const rtl = node.name === 'urdu' || node.name === 'rtl';
        const lang = node.name === 'urdu' ? 'ur' : a.lang;
        node.data = { hName: 'div', hProperties: { className: [c(node.name)], ...(lang ? { lang } : {}), ...(rtl ? { dir: 'rtl' } : {}) } };
        if (KEEP_BREAKS.has(node.name)) keepBreaks(node);
        return;
      }
      if (node.type === 'textDirective' && ['ur', 'rtl', 'cur'].includes(node.name)) {
        const a = node.attributes || {};
        node.data = {
          hName: 'span',
          hProperties: node.name === 'cur'
            ? { className: [c('cursive')] }
            : { className: [c(node.name === 'ur' ? 'urdu' : 'rtl')], lang: node.name === 'ur' ? 'ur' : a.lang, dir: 'rtl' },
        };
        return;
      }
      // Anything else that merely looks like a directive ("re:invent", "10:30") goes back to plain text.
      if (o.fallback && (node.type === 'textDirective' || node.type === 'leafDirective') && parent && index !== undefined) {
        const text = ':' + (node.type === 'leafDirective' ? ':' : '') + node.name;
        const kids = node.children?.length ? [{ type: 'text', value: text + '[' }, ...node.children, { type: 'text', value: ']' }] : [{ type: 'text', value: text }];
        if (node.type === 'leafDirective') {
          parent.children.splice(index, 1, { type: 'paragraph', children: kids });
          return [SKIP, index + 1];
        }
        parent.children.splice(index, 1, ...kids);
        return [SKIP, index + kids.length];
      }
    });

    // ==highlight==
    if (o.highlight) {
      visit(tree, 'text', (t: any, i: number | undefined, parent: any) => {
        if (!parent || i === undefined || !t.value.includes('==')) return;
        const parts = t.value.split(/==([^=\s](?:[^\n]*?[^=\s])?)==/);
        if (parts.length < 3) return;
        const out = parts
          .map((v: string, j: number) => (j % 2 ? { type: 'emphasis', data: { hName: 'mark' }, children: [{ type: 'text', value: v }] } : v && { type: 'text', value: v }))
          .filter(Boolean);
        parent.children.splice(i, 1, ...out);
        return [SKIP, i + out.length];
      });
    }

    // > Right-to-left blockquotes
    if (o.rtlBlockquotes) {
      visit(tree, 'blockquote', (node: any, _i: number | undefined, parent: any) => {
        if (parent?.data?.hName === 'figure') return; // inside a :::quote, already handled
        const text = textOf(node);
        if (!mostlyRtl(text)) return;
        keepBreaks(node);
        const hp = node.data?.hProperties || {};
        const lang = ARABIC.test(text) ? o.rtlLang : undefined;
        node.data = { ...(node.data || {}), hProperties: { ...hp, className: [...(hp.className || []), c('rtl-quote')], ...(lang ? { lang } : {}), dir: 'rtl' } };
      });
    }
  };
}
