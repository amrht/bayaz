import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import remarkBayaz, { type BayazOptions } from './remark.js';
import type { Poem, Sharah } from './verse.js';

export interface RenderOptions extends BayazOptions {
  /** Pass raw HTML in the Markdown through. Only for Markdown you trust. Default false. */
  allowHtml?: boolean;
}

const cache = new Map<string, ReturnType<typeof makeProcessor>>();
function makeProcessor(o: RenderOptions) {
  return unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkBayaz, o)
    .use(remarkRehype, { allowDangerousHtml: !!o.allowHtml })
    .use(rehypeStringify, { allowDangerousHtml: !!o.allowHtml });
}
const processorFor = (o: RenderOptions) => {
  const k = JSON.stringify(o);
  let p = cache.get(k);
  if (!p) cache.set(k, (p = makeProcessor(o)));
  return p;
};

/** bayaz Markdown → HTML (GFM plus the bayaz extensions). */
export async function renderMarkdown(md: string, options: RenderOptions = {}): Promise<string> {
  return String(await processorFor(options).process(md));
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attrs = (a: Record<string, string | boolean | undefined>) =>
  Object.entries(a)
    .filter(([, v]) => v !== undefined && v !== false)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(String(v))}"`))
    .join('');

export interface PoemRenderOptions extends RenderOptions {
  /** The version to show first. Default: meta.default, else the original. */
  view?: string;
  /** Render stanza and whole-poem commentary. Default true. */
  sharah?: boolean;
}

/**
 * A parsed poem → HTML: every stanza in every version (all but one hidden), a row of buttons to
 * switch versions (wire them up with `enhance` from "bayaz/client"), and the commentary.
 */
export async function renderPoem(poem: Poem, options: PoemRenderOptions = {}): Promise<string> {
  const { view: want, sharah = true, ...md } = options;
  const p = md.prefix ?? 'bz';
  const c = (s: string) => `${p}-${s}`;
  const vs = poem.versions;
  const wanted = String(want ?? poem.meta.default ?? '').toLowerCase();
  const view = vs.find((v) => v.key === wanted || v.label.toLowerCase() === wanted)?.key ?? vs[0]?.key;
  const first = vs[0];

  let html = `<figure${attrs({ class: [c('poem-text'), poem.form ? c(poem.form) : '', first?.rtl ? c('poem-rtl') : ''].filter(Boolean).join(' '), 'data-view': vs.length > 1 ? view : undefined })}>`;
  if (vs.length > 1) {
    html += `<p${attrs({ class: c('switch'), dir: 'ltr', role: 'group', 'aria-label': 'Show this in' })}>`;
    for (const v of vs) html += `<button${attrs({ type: 'button', 'data-v': v.key, 'aria-pressed': String(v.key === view) })}>${esc(v.label)}</button>`;
    html += `</p>`;
  }
  for (const [i, s] of poem.stanzas.entries()) {
    html += `<div${attrs({ class: c('stanza'), id: `${c('s')}${i + 1}` })}>`;
    for (const v of vs) {
      const lines = v === first ? s.lines : s.versions[v.key];
      if (!lines) continue;
      html += `<p${attrs({ class: c('lines'), 'data-v': vs.length > 1 ? v.key : undefined, lang: v.lang, dir: v.rtl ? 'rtl' : 'ltr', hidden: vs.length > 1 && v.key !== view })}>${lines.map(esc).join('<br>')}</p>`;
    }
    if (sharah && s.sharah) html += `<div class="${c('sharah')}">${await renderMarkdown(s.sharah, md)}</div>`;
    html += `</div>`;
  }
  html += `</figure>`;
  if (sharah && poem.sharah) html += `<div class="${c('sharah')} ${c('sharah-whole')}">${await renderMarkdown(poem.sharah, md)}</div>`;
  return html;
}

/** A parsed sharah → HTML: intro, poem, the rest. */
export async function renderSharah(doc: Sharah, options: PoemRenderOptions = {}): Promise<string> {
  let html = '';
  if (doc.intro) html += await renderMarkdown(doc.intro, options);
  if (doc.poem) html += await renderPoem(doc.poem, options);
  if (doc.after) html += await renderMarkdown(doc.after, options);
  return html;
}
