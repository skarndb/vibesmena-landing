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

const builderSlug = 'konstruktor-ankety';
const nocodeSlug = 'pet-proekt-bez-koda-s-ii';

test('Bio builder JS generates <=240-grapheme Russian text across all 320 preset combinations without network or storage', () => {
  const js = read(`guides/${builderSlug}/builder.js`);
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie/.test(js), 'builder.js must stay pure client-side with zero network or storage');

  /** @type {{Intl: typeof Intl, globalThis?: unknown, __vibesmenaBioBuilder?: {composeBio: (s: {goal: string, role: string, format: string, time: string, topic?: string}) => string, graphemeCount: (s: string) => number, MAX_LEN: number, KEYS: {goals: string[], roles: string[], formats: string[], times: string[]}}}} */
  const sandbox = { Intl };
  sandbox.globalThis = sandbox;
  runInNewContext(js, sandbox);
  const api = sandbox.__vibesmenaBioBuilder;
  assert.ok(api, 'builder API exported');
  assert.equal(api.MAX_LEN, 240);

  let count = 0;
  let maxLen = 0;
  for (const goal of api.KEYS.goals) {
    for (const role of api.KEYS.roles) {
      for (const format of api.KEYS.formats) {
        for (const time of api.KEYS.times) {
          const text = api.composeBio({ goal, role, format, time });
          const len = graphemeLen(text);
          assert.equal(api.graphemeCount(text), len);
          assert.ok(len >= 80 && len <= 220, `Preset ${goal}/${role}/${format}/${time} length=${len}: ${text}`);
          assert.ok(!text.includes('undefined') && !text.includes('null'), text);
          maxLen = Math.max(maxLen, len);
          count++;
        }
      }
    }
  }
  assert.equal(count, 320);

  // Chips fit within 240 graphemes even with longest preset
  const html = read(`guides/${builderSlug}/index.html`);
  const chips = [...html.matchAll(/data-topic="([^"]+)"/g)].map(m => m[1]);
  assert.equal(chips.length, 4);
  for (const chip of chips) {
    for (const goal of api.KEYS.goals) {
      const text = api.composeBio({ goal, role: 'plan', format: 'chat', time: 'sun', topic: chip });
      assert.ok(graphemeLen(text) <= 240, `Chip "${chip}" with ${goal} exceeded 240: ${graphemeLen(text)}`);
    }
  }

  // Long custom topic triggers >240 detection cleanly
  const longText = api.composeBio({ goal: 'weekend', role: 'plan', format: 'chat', time: 'sun', topic: 'а'.repeat(120) });
  assert.ok(api.graphemeCount(longText) > 240);
});

test('Bio builder and no-code guides have valid <=240-char static bios, direct invites, FAQ sync, and clean Markdown mirrors', () => {
  /** @type {{question: string, answer: string, source_url: string}[]} */
  const faq = JSON.parse(read('ai/faq.json')).faqs;
  const sources = new Set();

  /** @type {[string, number, string, string][]} */
  const specs = [
    [builderSlug, 5, 'send_builder', 'ограничение 240 знаков'],
    [nocodeSlug, 3, 'send_nocode', 'nocode-check.md'],
  ];
  for (const [slug, expectedCount, sendRef, requiredPhrase] of specs) {
    const html = read(`guides/${slug}/index.html`);
    const md = read(`guides/${slug}/index.md`);
    assert.ok(!html.includes('<form'), `${slug} should not use <form>`);
    assert.ok(html.includes(requiredPhrase), `${slug} missing ${requiredPhrase}`);
    assert.ok(html.includes(`href="${bot}"`), slug);
    assert.ok(html.includes('https://t.me/vibesmena') && html.includes('подписка'), slug);
    assert.ok(html.includes(encodeURIComponent(`https://vibesmena.ru/guides/${slug}/?ref=${sendRef}`)), slug);

    // Interactive aside must stay hidden without JS and omitted from Markdown mirror
    if (slug === builderSlug) {
      assert.ok(html.includes('<aside class="bio-builder" id="builder" hidden'), 'builder aside must be hidden by default');
      assert.ok(!md.includes('Соберите свою анкету за 30 секунд'), 'interactive builder leaked into Markdown');
      assert.ok(!md.includes('Скопировать анкету'), 'button text leaked into Markdown');
    }

    const sections = [...html.matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
    assert.equal(sections.length, expectedCount, slug);
    for (const [, id, body] of sections) {
      assert.match(id, /^[a-z0-9-]{1,24}$/);
      const bio = body.match(/<p class="bio">([^<]+)<\/p>/)?.[1]?.trim();
      assert.ok(bio && graphemeLen(bio) <= 240, `${slug}#${id} length ${bio ? graphemeLen(bio) : 0}`);
      assert.ok(md.includes('> ' + bio), `${slug}#${id} missing in Markdown`);
      const href = body.match(/class="send-idea"[^>]*href="([^"]+)"/)?.[1];
      assert.ok(href, id);
      const share = new URL(href.replaceAll('&amp;', '&'));
      assert.equal(share.origin + share.pathname, 'https://t.me/share/url');
      const target = bot + '?start=i_idea_' + id;
      assert.equal(share.searchParams.get('url'), target);
      assert.ok(!sources.has(target));
      sources.add(target);
    }

    const questions = [...html.matchAll(/<summary>([^<]+)<\/summary>\s*<p>([^<]+)<\/p>/g)];
    assert.equal(questions.length, 4, slug);
    for (const [, q, a] of questions) {
      const row = faq.find(item => item.question === q);
      assert.equal(row?.answer, a, q);
      assert.equal(row?.source_url, `https://vibesmena.ru/guides/${slug}/`, q);
    }
  }
  assert.equal(sources.size, 8);
});

test('No-code checklist template is downloadable with distinct bot and site tags, and WebMCP finds both new guides', async () => {
  const html = read(`guides/${nocodeSlug}/index.html`);
  const md = read(`guides/${nocodeSlug}/index.md`);
  const tpl = read(`guides/${nocodeSlug}/nocode-check.md`);
  assert.ok(html.includes('href="nocode-check.md" download'));
  assert.ok(md.includes(`https://vibesmena.ru/guides/${nocodeSlug}/nocode-check.md`));
  assert.ok(tpl.includes(`${bot}?start=tpl_nocode`));
  assert.ok(tpl.includes(`https://vibesmena.ru/guides/${nocodeSlug}/?ref=tpl_nocode`));
  assert.ok(tpl.includes(`https://vibesmena.ru/guides/${builderSlug}/?ref=tpl_nocode`));
  assert.ok(tpl.includes('подписка') && tpl.includes('https://t.me/vibesmena'));

  const { guides } = JSON.parse(read('ai/summary.json'));
  assert.equal(guides.length, 48);
  const tools = new Map();
  runInNewContext(read('webmcp.js'), {
    window: {},
    navigator: { modelContext: { registerTool: /** @param {{name: string}} t */ t => tools.set(t.name, t) } },
    fetch: async () => ({ ok: true, json: async () => ({ guides }) }),
  });
  const search = tools.get('search_vibesmena_guides');
  const botLink = tools.get('get_vibesmena_bot_link');
  const linkInfo = await botLink.execute({});
  assert.equal(linkInfo.builder_url, `https://vibesmena.ru/guides/${builderSlug}/?ref=webmcp`);
  for (const [query, slug] of [
    ['конструктор анкеты', builderSlug],
    ['profile builder', builderSlug],
    ['шаблон объявления 240', builderSlug],
    ['без программирования', nocodeSlug],
    ['no code', nocodeSlug],
    ['без кода', nocodeSlug],
  ]) {
    /** @type {{matches: {slug: string}[]}} */
    const res = await search.execute({ query });
    assert.ok(res.matches.some(g => g.slug === slug), `WebMCP search missed ${slug} for "${query}"`);
  }
});
