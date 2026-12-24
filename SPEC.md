# The bayaz format, version 0.1

*Bayāz* (بیاض): a poet's notebook. bayaz is Markdown for verse and quotation in more than one language and script. It has two parts:

1. **Markdown extensions**, usable in any Markdown document (§1).
2. **Verse files**: a poem, its versions in other languages or scripts, and commentary on it, stanza by stanza (§2).

Every bayaz document is valid CommonMark. A renderer that knows nothing of bayaz shows it as readable plain Markdown: the extensions as text, and the verse-file markers (HTML comments) not at all.

## 1. Markdown extensions

Built on [generic directives](https://talk.commonmark.org/t/generic-directives-plugins-syntax/444) and GitHub-flavoured Markdown.

### 1.1 Blocks

```
:::urdu            right to left, lang="ur", line breaks kept
:::rtl{lang=fa}    right to left in any language, line breaks kept
:::poem            verse, line breaks kept
:::cursive         large script lettering, line breaks kept
:::pull            pull quote
:::aside           side note
```

Inside a block that keeps line breaks, a single newline is a line break; a blank line starts a new paragraph.

### 1.2 Quotes

```
:::quote{by="Name" source="Work" href="https://…" lang="ur" versions="A, B" default="B"}
…
:::
```

All attributes are optional. `by` and `source` (linked to `href`) form the caption.

A quote has **versions** when either:

- `versions` names more than one: the first paragraph is the first version, the second the second, and so on; any paragraphs left over belong to the last version; or
- it has no `versions`, its first paragraphs are mostly in a right-to-left script, and paragraphs in Latin letters follow: those are **Roman** (a transliteration) and **English**, in that order.

One version is shown at a time: the one named by `default`, else the first. Readers switch with buttons.

### 1.3 Inline

```
==highlighted==          <mark>
:ur[اردو]                Urdu inside a left-to-right sentence
:rtl[فارسی]{lang=fa}     right-to-left text in any language
:cur[words]              cursive
```

Text that only looks like a directive (`re:invent`, `10:30`, `a:b`) stays as written.

### 1.4 Right-to-left blockquotes

A plain `>` blockquote whose letters are mostly in a right-to-left script is shown right to left with its line breaks kept. When the script is Arabic, its language is the renderer's right-to-left default (`ur` unless configured).

### 1.5 Version names

A version name is free text. These names (and codes) are known and get a language code and direction:

| Name | Also | Code | Direction |
|---|---|---|---|
| Urdu | ur | ur | rtl |
| Roman | ur-Latn, transliteration | ur-Latn | ltr |
| English | en | en | ltr |
| Arabic | ar | ar | rtl |
| Persian, Farsi | fa | fa | rtl |
| Hebrew | he | he | rtl |
| Pashto, Sindhi | | ps, sd | rtl |
| Hindi, Punjabi, Bengali, Sanskrit | hi, sa | hi, pa, bn, sa | ltr |
| French, German, Spanish, Italian, Latin, Russian, Turkish | fr, de, es, it, la, ru, tr | | ltr |

Any other name gets no language code; its direction is guessed from its text. Names are matched without case, and spaces become hyphens in keys (`Old Norse` → `old-norse`).

## 2. Verse files

```
---
form: ghazal
lang: Urdu
title: …
default: Roman
---
First line of stanza one
second line of stanza one

First line of stanza two
second line of stanza two

<!-- roman -->

The same stanzas, in the same order, in another version.

<!-- english -->

And another.

<!-- sharah 2 -->

Commentary on stanza 2, in bayaz Markdown.

<!-- sharah -->

Commentary on the whole poem, in bayaz Markdown.
```

### 2.1 Front matter

Optional YAML between `---` lines. bayaz reads:

| Key | Meaning |
|---|---|
| `form` | Free text, e.g. `ghazal`, `nazm`, `rubai`, `sonnet`. Renderers may style by it. |
| `title` | The poem's title. A poem without one (a ghazal, by custom) is known by its first line. |
| `lang` | The original's version name (§1.5). Default: `Urdu` when the poem is in Arabic script, else `Original`. |
| `default` | The version to show first. Default: the original. |

Every other key is kept and passed through untouched (`by`, `date`, `tags`, `draft`, …).

### 2.2 Stanzas

The text before the first marker is the poem. A blank line separates stanzas; each other line is a line of verse. Leading and trailing spaces on a line are dropped. In a ghazal a stanza is one sher (two lines); in a nazm, one band of any length.

### 2.3 Markers

A marker is an HTML comment alone on its line: `<!-- name -->` or `<!-- name N -->`. It opens a section that runs to the next marker.

| Marker | Section |
|---|---|
| `<!-- sharah N -->` | Commentary on stanza N (from 1), in Markdown. Several for the same N are joined. |
| `<!-- sharah -->` | Commentary on the whole poem, in Markdown. |
| `<!-- any other name -->` | A version of the poem (§1.5): its stanzas, in the same order as the original's. |

*Sharah* (شرح) is the Urdu and Persian word for a line-by-line commentary.

### 2.4 Problems

A parser reports these, with the line they are on, and carries on:

- a version with a different number of stanzas from the original;
- `<!-- sharah N -->` for a stanza that does not exist;
- a number on a marker other than `sharah`;
- the same version twice (the second is ignored);
- a poem with no stanzas.

## 3. Sharah files

An explanation of anything: a poem, a word, an idea.

```
---
title: A sharah of Ghalib's "Dil-e-nadan"
poemTitle: …
form: ghazal
---
An introduction, in Markdown.

<!-- poem -->

The poem, as in §2.2.

<!-- roman -->
<!-- sharah 1 -->
…as in §2.3

<!-- after -->

The rest of the write-up, in Markdown. (`<!-- sharah -->` means the same here.)
```

Without `<!-- poem -->`, a sharah file is plain bayaz Markdown. The poem takes the file's front matter, with `poemTitle` as its title.
