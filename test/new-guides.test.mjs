import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

/** @param {string} path */
const read = path => readFileSync(path, 'utf8');
const seg = new Intl.Segmenter('ru', { granularity: 'grapheme' });
/** @param {string} s */
const graphemeLen = s => [...seg.segment(s)].length;
const bot = 'https://t.me/VibechangeBot';

const portfolio = 'pet-proekt-dlya-portfolio-vdvoem';
const call = 'pervyj-sozvon-s-naparnikom';

test('Hackathon, study, portfolio and first meeting guides have valid <=240-char bios, consent rules, and FAQ sync', () => {
  /** @type {{question: string, answer: string, source_url: string}[]} */
  const faq = JSON.parse(read('ai/faq.json')).faqs;
  /** @type {[string, number, string][]} */
  const examples = [
    ['komanda-na-hakaton', 4, 'не заменяет регистрацию'],
    ['naparnik-dlya-obucheniya', 3, 'подписка на'],
    [portfolio, 3, 'README-template.md'],
    [call, 2, 'first-meeting.md'],
  ];
  for (const [slug, expectedCount, requiredPhrase] of examples) {
    const html = read(`guides/${slug}/index.html`);
    const md = read(`guides/${slug}/index.md`);
    assert.ok(html.includes(requiredPhrase), `${slug} missing required phrase`);
    assert.ok(html.includes('https://t.me/vibesmena') && html.includes('подписка'), slug);
    assert.ok(html.includes(`href="${bot}"`), slug);
    const sections = [...html.matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
    assert.equal(sections.length, expectedCount, slug);
    for (const [, id, body] of sections) {
      const bio = body.match(/<p class="bio">([^<]+)<\/p>/)?.[1]?.trim();
      assert.ok(bio && graphemeLen(bio) <= 240, `${slug}#${id} bio length ${bio ? graphemeLen(bio) : 0}`);
      assert.ok(md.includes('> ' + bio), `${slug}#${id} missing in Markdown`);
      assert.ok(body.includes('class="copy"') && body.includes('class="after-copy"'), `${slug}#${id}`);
    }
    const questions = [...html.matchAll(/<summary>([^<]+)<\/summary>\s*<p>([^<]+)<\/p>/g)];
    assert.equal(questions.length, 4, slug);
    for (const [, q, a] of questions) {
      const row = faq.find(item => item.question === q);
      assert.equal(row?.answer, a, q);
      assert.equal(row?.source_url, `https://vibesmena.ru/guides/${slug}/`, q);
    }
  }
});

test('Site catalog and WebMCP search find team and portfolio guides', async () => {
  const { guides } = JSON.parse(read('ai/summary.json'));
  assert.equal(guides.length, 46);
  const tools = new Map();
  runInNewContext(read('webmcp.js'), {
    window: {}, navigator: { modelContext: { registerTool: /** @param {{name: string}} t */ t => tools.set(t.name, t) } },
    fetch: async () => ({ ok: true, json: async () => ({ guides }) }),
  });
  const search = tools.get('search_vibesmena_guides');
  for (const [query, slug] of [
    ['хакатон', 'komanda-na-hakaton'],
    ['команду на хакатон', 'komanda-na-hakaton'],
    ['изучения программирования', 'naparnik-dlya-obucheniya'],
    ['учёбы', 'naparnik-dlya-obucheniya'],
    ['пет-проект для портфолио', portfolio],
    ['portfolio project', portfolio],
    ['первый созвон с напарником', call],
    ['meeting agenda', call],
  ]) {
    /** @type {{matches: {slug: string}[]}} */
    const result = await search.execute({ query });
    assert.ok(result.matches.some(g => g.slug === slug), `WebMCP search missed ${slug} for "${query}"`);
  }
});

test('Each pair template can be downloaded and each example has a unique direct invitation', () => {
  const sources = new Set();
  for (const [slug, file, tag] of [
    [portfolio, 'README-template.md', 'portfolio'],
    [call, 'first-meeting.md', 'call'],
  ]) {
    const html = read(`guides/${slug}/index.html`);
    const template = read(`guides/${slug}/${file}`);
    const url = `https://vibesmena.ru/guides/${slug}/`;
    assert.ok(html.includes(`href="${file}" download`));
    assert.ok(read(`guides/${slug}/index.md`).includes(url + file));
    assert.ok(template.includes(bot + '?start=tpl_' + tag));
    assert.ok(template.includes(url + '?ref=tpl_' + tag));
    assert.ok(template.includes('подписка') && template.includes('https://t.me/vibesmena'));
    assert.ok(html.includes(encodeURIComponent(url + '?ref=send_' + tag)));
    for (const [, id, body] of html.matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)) {
      assert.match(id, /^[a-z0-9-]{1,24}$/);
      const href = body.match(/class="send-idea"[^>]*href="([^"]+)"/)?.[1];
      assert.ok(href, id);
      const link = new URL(href.replaceAll('&amp;', '&'));
      assert.equal(link.origin + link.pathname, 'https://t.me/share/url');
      const target = bot + '?start=i_idea_' + id;
      assert.equal(link.searchParams.get('url'), target);
      assert.ok(link.searchParams.get('text')?.trim());
      assert.ok(!sources.has(target));
      assert.ok(body.includes('class="idea-start"') && body.includes('подписка'));
      sources.add(target);
    }
  }
  assert.equal(sources.size, 5);
});

test('The first meeting checklist covers 15 minutes and works without form submission', () => {
  const html = read(`guides/${call}/index.html`);
  const template = read(`guides/${call}/first-meeting.md`);
  const blocks = [...html.matchAll(/<label><input type="checkbox"[^>]*><span><strong>(\d+–\d+) минут/g)];
  const slots = ['0–3', '3–6', '6–9', '9–12', '12–15'];
  assert.deepEqual(blocks.map(m => m[1]), slots);
  assert.deepEqual([...template.matchAll(/^- \[ \] (\d+–\d+)\./gm)].map(m => m[1]), slots);
  assert.ok(!html.includes('<form'));
  const example = html.match(/<pre><code>([\s\S]+?)<\/code><\/pre>/)?.[1];
  assert.ok(example);
  assert.deepEqual(JSON.parse(example), [{ box: 2, item: 'Зарядка' }, { box: 5, item: 'Зарядка' }]);
});
