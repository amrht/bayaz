# bayaz · بیاض

**Markdown for verse and quotation in more than one language.**

bayaz adds what poetry needs to ordinary Markdown: right-to-left text, lines that stay lines, translations you can switch between (Urdu · Roman · English, French · Latin · English, Persian · anything), and a *sharah*, a commentary, under any stanza you like.

A *bayāz* is a poet's notebook: the book a shāʿir keeps for their own verse and the verse of others worth keeping.

```sh
npm install bayaz
```

- [Why bayaz](#why-bayaz)
- [Quick start](#quick-start)
- [The syntax](#the-syntax)
  - [Quotes with versions](#quotes-with-versions)
  - [Blocks](#blocks)
  - [Inline](#inline)
  - [Verse files](#verse-files)
  - [Sharah files](#sharah-files)
- [API](#api)
- [In the browser](#in-the-browser)
- [Styling](#styling)
- [Options](#options)
- [Roadmap](#roadmap)
- [License](#license)

## Why bayaz

Plain Markdown treats a poem as prose. It joins your lines into a paragraph, it knows nothing of right to left, and it has no way to say that *this* stanza in Roman is *that* stanza in Urdu.

bayaz fixes that without leaving Markdown:

- **Every bayaz file is valid Markdown.** GitHub, Obsidian, VS Code or any other viewer still shows it readably. The verse-file markers are HTML comments, so viewers that don't know bayaz simply hide them.
- **Right to left just works.** Urdu, Persian, Arabic and Hebrew are detected and given the right direction and language.
- **Translations line up, stanza by stanza,** and the reader switches between them with a button.
- **Mistakes are reported, not hidden.** If a translation has one stanza fewer than the original, bayaz tells you, with the line number.
- **Plain data out.** Parse a poem and you get stanzas, versions and commentary as JSON-friendly objects, to render with bayaz or in React, Svelte, a PDF, anything.

## Quick start

```js
import { renderMarkdown } from 'bayaz';

const html = await renderMarkdown(`
:::quote{by="Mirza Ghalib"}
دلِ ناداں تجھے ہوا کیا ہے
آخر اس درد کی دوا کیا ہے

dil-e-nādāñ tujhe huā kyā hai
āḳhir is dard kī davā kyā hai

O foolish heart, what has happened to you?
What, after all, is the cure for this pain?
:::
`);
```

That is one quote, set right to left in Urdu, with buttons to switch to Roman or English. Add the [browser script](#in-the-browser) to make the buttons work and, if you like, the [default styles](#styling).

## The syntax

The full format is written down in [SPEC.md](./SPEC.md), precisely enough to build your own reader in any language. Here is everything in brief.

### Quotes with versions

```md
:::quote{by="René Descartes" versions="French, Latin, English" default="Latin"}
Je pense, donc je suis.

Cogito, ergo sum.

I think, therefore I am.
:::
```

| Attribute | Meaning |
|---|---|
| `by` | Who said or wrote it |
| `source` | The work; linked when there is an `href` |
| `href` | A link for the source |
| `versions` | Names for the paragraphs, in order: the first paragraph is the first version, and so on. Leftover paragraphs belong to the last |
| `default` | The version shown first (otherwise the first one) |
| `lang` | The language of a quote with a single version |

Without `versions`, a quote that starts in a right-to-left script and continues in Latin letters is read as **Urdu · Roman · English** automatically, as in the Ghalib example above. A quote with one version is just a quote with a caption.

Version names are free text. Known languages (Urdu, Roman, English, Arabic, Persian/Farsi, Hebrew, Hindi, Punjabi, Bengali, Sanskrit, Pashto, Sindhi, French, German, Spanish, Italian, Latin, Russian, Turkish, and their codes such as `ur`, `fa`, `en`) get a language code and the right direction. Any other name works too; its direction is guessed from its text.

### Blocks

```md
:::urdu
یہ نہ تھی ہماری قسمت کہ وصالِ یار ہوتا
اگر اور جیتے رہتے یہی انتظار ہوتا
:::
```

| Block | What it is |
|---|---|
| `:::urdu` | Urdu, right to left, every line kept |
| `:::rtl{lang=fa}` | Right to left in any language, every line kept |
| `:::poem` | Verse in a left-to-right language, every line kept |
| `:::cursive` | Large script lettering, every line kept |
| `:::pull` | A pull quote |
| `:::aside` | A quiet side note |

A plain `>` blockquote written mostly in a right-to-left script also turns right to left on its own, with its lines kept.

### Inline

| Write | Get |
|---|---|
| `==highlighted words==` | `<mark>highlighted words</mark>` |
| `:ur[دل]` | A word of Urdu inside an English sentence |
| `:rtl[دل]{lang=fa}` | Right-to-left text in any language |
| `:cur[words]` | Cursive |

Text that only looks like a directive, such as `re:invent`, `10:30` or `a:b`, stays exactly as you wrote it.

### Verse files

A poem in a file of its own: the poem first, then its versions, then commentary.

```md
---
form: ghazal
---
دلِ ناداں تجھے ہوا کیا ہے
آخر اس درد کی دوا کیا ہے

ہم ہیں مشتاق اور وہ بیزار
یا الٰہی یہ ماجرا کیا ہے

<!-- roman -->

dil-e-nādāñ tujhe huā kyā hai
āḳhir is dard kī davā kyā hai

ham haiñ mushtāq aur vo bezār
yā ilāhī ye mājrā kyā hai

<!-- english -->

O foolish heart, what has happened to you?
What, after all, is the cure for this pain?

I long for her, and she is weary of me;
O God, what is this affair?

<!-- sharah 2 -->

**mushtāq**, longing; **bezār**, weary of. The lover can't make sense of it,
so he turns the question to God.

<!-- sharah -->

A ghazal of questions.
```

- A **blank line** separates stanzas. In a ghazal a stanza is one sher; in a nazm, one band of any length.
- **`<!-- name -->`** opens a version of the poem in that language or script: `roman`, `english`, `french`, anything. Its stanzas line up with the original's, in order.
- **`<!-- sharah N -->`** is commentary on stanza N, in Markdown. **`<!-- sharah -->`** is commentary on the whole poem.

Front matter (all optional):

| Key | Meaning |
|---|---|
| `form` | `ghazal`, `nazm`, `rubai`, `sonnet`… free text; renderers can style by it |
| `title` | The poem's title. A ghazal, by custom, is known by its first line |
| `lang` | The original's language. Default: Urdu for Arabic script, otherwise "Original" |
| `default` | The version to show first |

Any other keys (`by`, `date`, `tags`, …) are kept and passed through to you.

### Sharah files

An essay around a poem, or around anything: a word, an idea.

```md
---
title: A sharah of Ghalib's "Dil-e-nadan"
poemTitle: Dil-e-nadan
form: ghazal
---
An introduction, in Markdown.

<!-- poem -->

The poem, with its <!-- roman -->, <!-- english --> and <!-- sharah N --> sections as above.

<!-- after -->

The rest of the essay, in Markdown.
```

Without `<!-- poem -->`, a sharah file is simply bayaz Markdown.

## API

```js
import {
  renderMarkdown, remarkBayaz,          // Markdown
  parsePoem, renderPoem,                // verse files
  parseSharah, renderSharah,            // sharah files
} from 'bayaz';
```

### `renderMarkdown(markdown, options?) → Promise<string>`

bayaz Markdown (GitHub-flavoured Markdown plus everything above) to HTML. See [Options](#options).

### `remarkBayaz(options?)`

The same extensions as a [remark](https://github.com/remarkjs/remark) plugin, for your own [unified](https://unifiedjs.com) pipeline. It includes `remark-directive`, so don't add that separately.

```js
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import { remarkBayaz } from 'bayaz';

const file = await unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkBayaz)
  .use(remarkRehype)
  .use(rehypeStringify)
  .process(markdown);
```

Works with anything built on unified: Astro, Next.js MDX, Docusaurus, Eleventy plugins and so on.

### `parsePoem(source, options?) → Poem`

Reads a verse file into plain data. It never throws on content; problems are listed instead.

```ts
type Poem = {
  meta: Record<string, unknown>;   // the whole front matter
  form?: string;                   // "ghazal", "nazm", …
  title?: string;
  versions: Version[];             // the original first: { key, label, lang?, rtl }
  stanzas: Stanza[];
  sharah?: string;                 // whole-poem commentary, Markdown
  problems: { line: number; message: string }[];
};

type Stanza = {
  lines: string[];                       // in the original
  versions: Record<string, string[]>;    // by key: versions.roman, versions.english…
  sharah?: string;                       // commentary on this stanza, Markdown
};
```

```js
const poem = parsePoem(fs.readFileSync('dil-e-nadan.md', 'utf8'));

poem.versions.map((v) => v.label);   // ['Urdu', 'Roman', 'English']
poem.stanzas[1].versions.english;    // ['I long for her, and she is weary of me;', 'O God, what is this affair?']
poem.problems;                       // [] — or, for example:
// [{ line: 18, message: '<!-- english --> has 1 stanzas; the poem has 2.' }]
```

`options.lang` sets the original's language when the front matter has none.

### `renderPoem(poem, options?) → Promise<string>`

A parsed poem to HTML: every stanza in every version (all but one hidden), a row of buttons to switch, and the commentary rendered as Markdown. Verse text is escaped.

Extra options: `view` (the version to show first, e.g. `'Roman'`) and `sharah: false` (leave the commentary out).

### `parseSharah(source, options?) → Sharah` and `renderSharah(sharah, options?)`

The same for sharah files. `Sharah` is `{ meta, title?, intro?, poem?, after?, problems }`, with `intro` and `after` in Markdown.

### Helpers

`frontMatter`, `sections`, `stanzasOf`, `version`, `keyOf`, `labelsOf`, `pickView`, `versionKeys` and `linesIn` are exported too, if you want to build your own reader on the same rules. All functions and types are typed (TypeScript declarations included).

## In the browser

Versions are switched with one small script (about 1 KB, no dependencies):

```js
import { enhance } from 'bayaz/client';

const stop = enhance();   // listens for clicks on version buttons; call stop() to remove
```

When a reader switches, a `bayaz:view` event bubbles from the quote or poem with `{ view }` in its `detail`, so you can remember their choice. `show(element, 'english')` switches one programmatically.

Without the script, the HTML still shows the default version, so nothing is lost when JavaScript is off.

## Styling

```js
import 'bayaz/style.css';
```

The default styles are optional and small. Every class bayaz adds starts with `bz-` (`bz-quote`, `bz-urdu`, `bz-switch`, `bz-stanza`, `bz-sharah`, …), so you can also write your own from scratch. To adjust the defaults, override these:

```css
:root {
  --bz-rtl-font: "Noto Nastaliq Urdu", serif;  /* load the font yourself */
  --bz-script-font: "Dancing Script", cursive;
  --bz-rule: currentColor;
  --bz-soft: #666;
  --bz-highlight: #fde68a;
}
```

bayaz doesn't load fonts. For Nastaliq, [Noto Nastaliq Urdu](https://fonts.google.com/noto/specimen/Noto+Nastaliq+Urdu) on Google Fonts is a good start.

## Options

`renderMarkdown`, `remarkBayaz`, `renderPoem` and `renderSharah` take:

| Option | Default | |
|---|---|---|
| `prefix` | `'bz'` | Class-name prefix |
| `highlight` | `true` | Turn `==text==` into `<mark>` |
| `rtlBlockquotes` | `true` | Make `>` blockquotes in a right-to-left script right to left |
| `rtlLang` | `'ur'` | Language for detected Arabic-script text; set `'fa'` or `'ar'` for Persian or Arabic |
| `fallback` | `true` | Keep unknown directives (`re:invent`) as plain text |
| `allowHtml` | `false` | Pass raw HTML in the Markdown through. Only for Markdown you trust (not for `remarkBayaz`, which leaves that to your pipeline) |

## Roadmap

- **Kashīda for Nastaliq.** Making both misras of a sher the same width, as a printed diwan does. Naskh can stretch a joint with a tatweel (ـ); Nastaliq can't, because its words slope, so bayaz will stretch letters the way a calligrapher does (*kashish*). First step: equal-width misras with spacing.
- A live editor: bayaz on one side, the poem on the other.
- Highlighting and preview for bayaz files in VS Code.

Ideas and bug reports are welcome on [GitHub](https://github.com/amrht/bayaz/issues).

## License

MIT
