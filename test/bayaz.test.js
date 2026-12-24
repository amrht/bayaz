import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, parsePoem, parseSharah, renderPoem, renderSharah, version } from '../dist/index.js';

// Ghalib (1797–1869), public domain.
const GHAZAL = `---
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

<!-- sharah 1 -->

The *heart* is addressed as a child.

<!-- sharah -->

A ghazal of questions.
`;

test('parsePoem: stanzas, versions, sharah', () => {
  const p = parsePoem(GHAZAL);
  assert.equal(p.form, 'ghazal');
  assert.deepEqual(p.versions.map((v) => v.key), ['urdu', 'roman', 'english']);
  assert.deepEqual(p.versions.map((v) => v.lang), ['ur', 'ur-Latn', 'en']);
  assert.equal(p.versions[0].rtl, true);
  assert.equal(p.stanzas.length, 2);
  assert.equal(p.stanzas[0].lines.length, 2);
  assert.equal(p.stanzas[1].versions.roman[0], 'ham haiñ mushtāq aur vo bezār');
  assert.equal(p.stanzas[0].sharah, 'The *heart* is addressed as a child.');
  assert.equal(p.stanzas[1].sharah, undefined);
  assert.equal(p.sharah, 'A ghazal of questions.');
  assert.deepEqual(p.problems, []);
});

test('parsePoem: problems carry line numbers', () => {
  const p = parsePoem('one\ntwo\n\nthree\nfour\n\n<!-- english -->\n\nonly one\n\n<!-- sharah 5 -->\n\nnote\n');
  assert.equal(p.versions[0].key, 'original');
  assert.deepEqual(p.problems, [
    { line: 7, message: '<!-- english --> has 1 stanzas; the poem has 2.' },
    { line: 11, message: '<!-- sharah 5 -->: the poem has 2 stanzas.' },
  ]);
});

test('parsePoem: any language name, lang from front matter', () => {
  const p = parsePoem('---\nlang: Persian\n---\nبشنو این نی چون شکایت می‌کند\n\n<!-- french -->\n\nÉcoute le roseau\n');
  assert.deepEqual(p.versions.map((v) => [v.key, v.label, v.lang, v.rtl]), [['persian', 'Persian', 'fa', true], ['french', 'French', 'fr', false]]);
});

test('parseSharah: intro, poem, after', () => {
  const s = parseSharah(`---\ntitle: On Ghalib\npoemTitle: Dil-e-nadan\n---\nAn intro.\n\n<!-- poem -->\n\nدلِ ناداں تجھے ہوا کیا ہے\nآخر اس درد کی دوا کیا ہے\n\n<!-- roman -->\n\ndil-e-nādāñ tujhe huā kyā hai\nāḳhir is dard kī davā kyā hai\n\n<!-- sharah 1 -->\n\nNote.\n\n<!-- after -->\n\nThe rest.\n`);
  assert.equal(s.title, 'On Ghalib');
  assert.equal(s.intro, 'An intro.');
  assert.equal(s.poem.title, 'Dil-e-nadan');
  assert.equal(s.poem.stanzas[0].sharah, 'Note.');
  assert.equal(s.after, 'The rest.');
  assert.deepEqual(s.problems, []);
});

test('parseSharah: no poem is just Markdown', () => {
  const s = parseSharah('On the word *dil*.');
  assert.equal(s.poem, undefined);
  assert.equal(s.intro, 'On the word *dil*.');
});

test('renderPoem: versions, buttons, hidden, sharah', async () => {
  const html = await renderPoem(parsePoem(GHAZAL), { view: 'English' });
  assert.match(html, /<figure class="bz-poem-text bz-ghazal bz-poem-rtl" data-view="english">/);
  assert.match(html, /<button type="button" data-v="english" aria-pressed="true">English<\/button>/);
  assert.match(html, /<p class="bz-lines" data-v="urdu" lang="ur" dir="rtl" hidden>دلِ ناداں تجھے ہوا کیا ہے<br>/);
  assert.match(html, /<p class="bz-lines" data-v="english" lang="en" dir="ltr">O foolish heart/);
  assert.match(html, /<div class="bz-sharah"><p>The <em>heart<\/em> is addressed as a child.<\/p><\/div>/);
  assert.match(html, /bz-sharah-whole/);
});

test('renderPoem escapes HTML in verse', async () => {
  const html = await renderPoem(parsePoem('a <b>bold</b> & line'));
  assert.match(html, /a &lt;b&gt;bold&lt;\/b&gt; &amp; line/);
});

test('renderSharah', async () => {
  const html = await renderSharah(parseSharah('Intro\n\n<!-- poem -->\n\nline\n\n<!-- after -->\n\nEnd'));
  assert.match(html, /^<p>Intro<\/p>.*bz-poem-text.*<p>End<\/p>$/s);
});

test('markdown: highlight, inline urdu, cursive, fallback', async () => {
  const html = await renderMarkdown('A ==bright== word, :ur[دل], :cur[ink], re:invent at 10:30 and a == b.');
  assert.match(html, /<mark>bright<\/mark>/);
  assert.match(html, /<span class="bz-urdu" lang="ur" dir="rtl">دل<\/span>/);
  assert.match(html, /<span class="bz-cursive">ink<\/span>/);
  assert.match(html, /re:invent at 10:30 and a == b\./);
});

test('markdown: blocks keep line breaks', async () => {
  const html = await renderMarkdown(':::poem\nline one\nline two\n:::\n\n:::urdu\nایک\nدو\n:::\n\n:::rtl{lang=fa}\nیک\n:::\n\n:::aside\nquiet\n:::');
  assert.match(html, /<div class="bz-poem"><p>line one<br>\nline two<\/p><\/div>/);
  assert.match(html, /<div class="bz-urdu" lang="ur" dir="rtl"><p>ایک<br>\nدو<\/p><\/div>/);
  assert.match(html, /<div class="bz-rtl" lang="fa" dir="rtl">/);
  assert.match(html, /<div class="bz-aside"><p>quiet<\/p><\/div>/);
});

test('markdown: plain quote with attribution', async () => {
  const html = await renderMarkdown(':::quote{by="Seneca" source="Letters" href="https://example.org"}\nWe suffer more in imagination.\n:::');
  assert.match(html, /<figure class="bz-quote"><blockquote>\n<p>We suffer more in imagination.<\/p>\n<\/blockquote><figcaption dir="auto"><strong>Seneca<\/strong>, <a href="https:\/\/example.org"><cite>Letters<\/cite><\/a><\/figcaption><\/figure>/);
});

test('markdown: Urdu quote with Roman and English becomes three versions', async () => {
  const html = await renderMarkdown(':::quote{by="Ghalib"}\nدلِ ناداں تجھے ہوا کیا ہے\nآخر اس درد کی دوا کیا ہے\n\ndil-e-nādāñ tujhe huā kyā hai\n\nO foolish heart\n:::');
  assert.match(html, /<figure class="bz-quote bz-has-versions bz-quote-rtl" dir="rtl" lang="ur" data-view="urdu">/);
  assert.match(html, /data-v="roman" dir="ltr" lang="ur-Latn" hidden/);
  assert.match(html, /<p class="bz-switch" dir="ltr" role="group" aria-label="Show this in"><button type="button" data-v="urdu" aria-pressed="true">Urdu<\/button><button type="button" data-v="roman" aria-pressed="false">Roman<\/button><button type="button" data-v="english" aria-pressed="false">English<\/button><\/p>/);
});

test('markdown: named versions with a default', async () => {
  const html = await renderMarkdown(':::quote{versions="French, English" default="English"}\nJe pense, donc je suis.\n\nI think, therefore I am.\n:::');
  assert.match(html, /data-view="english"/);
  assert.match(html, /data-v="french" dir="ltr" lang="fr" hidden/);
  assert.doesNotMatch(html, /data-v="english"[^>]*hidden/);
});

test('markdown: Urdu blockquote turns right to left; English one does not', async () => {
  const html = await renderMarkdown('> یہ نہ تھی ہماری قسمت\n> کہ وصالِ یار ہوتا\n\n> plain English');
  assert.match(html, /<blockquote class="bz-rtl-quote" lang="ur" dir="rtl">\n<p>یہ نہ تھی ہماری قسمت<br>\nکہ وصالِ یار ہوتا<\/p>/);
  assert.match(html, /<blockquote>\n<p>plain English<\/p>/);
});

test('markdown: options', async () => {
  const html = await renderMarkdown('==x== and :::\n\n:::pull\nBig\n:::', { prefix: 'my', highlight: false });
  assert.match(html, /==x==/);
  assert.match(html, /<div class="my-pull">/);
});

test('markdown: raw HTML is dropped unless allowed', async () => {
  assert.doesNotMatch(await renderMarkdown('<script>x</script>\n\nok'), /<script>/);
  assert.match(await renderMarkdown('<b>x</b>', { allowHtml: true }), /<b>x<\/b>/);
});

test('version()', () => {
  assert.deepEqual(version('ur'), { key: 'urdu', label: 'Urdu', lang: 'ur', rtl: true });
  assert.deepEqual(version('Old Norse', 'Hávamál'), { key: 'old-norse', label: 'Old Norse', lang: undefined, rtl: false });
});
