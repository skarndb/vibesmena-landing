import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(path, 'utf8');
const seg = new Intl.Segmenter('ru', { granularity: 'grapheme' });
const graphemeLen = s => [...seg.segment(s)].length;
const bot = 'https://t.me/VibechangeBot';

test('Hackathon and study-buddy guides have valid <=240-char bios, consent rules, and FAQ sync', () => {
  const faq = JSON.parse(read('ai/faq.json')).faqs;
  for (const [slug, expectedCount, requiredPhrase] of [
    ['komanda-na-hakaton', 4, 'не заменяет регистрацию'],
    ['naparnik-dlya-obucheniya', 3, 'подписка на'],
  ]) {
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

test('Site catalog and WebMCP search find both new guides', async () => {
  const { guides } = JSON.parse(read('ai/summary.json'));
  assert.equal(guides.length, 42);
  const tools = new Map();
  runInNewContext(read('webmcp.js'), {
    window: {}, navigator: { modelContext: { registerTool: t => tools.set(t.name, t) } },
    fetch: async () => ({ ok: true, json: async () => ({ guides }) }),
  });
  const search = tools.get('search_vibesmena_guides');
  for (const [query, slug] of [
    ['хакатон', 'komanda-na-hakaton'],
    ['команду на хакатон', 'komanda-na-hakaton'],
    ['изучения программирования', 'naparnik-dlya-obucheniya'],
    ['учёбы', 'naparnik-dlya-obucheniya'],
  ]) {
    const result = await search.execute({ query });
    assert.ok(result.matches.some(g => g.slug === slug), `WebMCP search missed ${slug} for "${query}"`);
  }
});
