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

const plannerSlug = 'plan-pervogo-chasa';
const hackIdeasSlug = 'idei-dlya-hakatona-s-ii';

test('Shift planner JS generates disjoint 60-min plans and <=240-char invites across all combinations without network or storage', () => {
  const js = read(`guides/${plannerSlug}/planner.js`);
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie/.test(js), 'planner.js must stay pure client-side');

  /**
   * @type {{
   *   Intl: typeof Intl,
   *   globalThis?: unknown,
   *   __vibesmenaShiftPlanner?: {
   *     composePlan: (s: {format: string, size: string, comm: string, topic?: string}) => string,
   *     composeInvite: (s: {format: string, size: string, comm: string, topic?: string}) => string,
   *     graphemeCount: (s: string) => number,
   *     MAX_INVITE_LEN: number,
   *     KEYS: {formats: string[], sizes: string[], comms: string[]}
   *   }
   * }}
   */
  const sandbox = { Intl };
  sandbox.globalThis = sandbox;
  runInNewContext(js, sandbox);
  const api = sandbox.__vibesmenaShiftPlanner;
  assert.ok(api, 'planner API exported');
  assert.equal(api.MAX_INVITE_LEN, 240);

  const html = read(`guides/${plannerSlug}/index.html`);
  const chips = [...html.matchAll(/data-topic="([^"]+)"/g)].map(m => m[1]);
  assert.equal(chips.length, 4);

  const topics = ['', ...chips];
  let checked = 0;
  for (const format of api.KEYS.formats) {
    for (const size of api.KEYS.sizes) {
      for (const comm of api.KEYS.comms) {
        for (const topic of topics) {
          const plan = api.composePlan({ format, size, comm, topic });
          assert.ok(plan.includes('## 0–10 мин'), format);
          assert.ok(plan.includes('## 10–25 мин'), format);
          assert.ok(plan.includes('## 25–50 мин'), format);
          assert.ok(plan.includes('## 50–60 мин'), format);
          assert.ok(plan.includes(`${bot}?start=tpl_hourplan`), 'plan footer bot link');
          assert.ok(plan.includes(`https://vibesmena.ru/guides/${plannerSlug}/?ref=tpl_hourplan`), 'plan footer site link');
          assert.ok(plan.includes('https://t.me/vibesmena'), 'plan footer subscription');

          const trackBlock = plan.split('## 25–50 мин')[1]?.split('## 50–60 мин')[0] || '';
          const trackLines = trackBlock.split('\n').filter(l => l.startsWith('- [ ] Участник '));
          assert.equal(trackLines.length, size === 'trio' ? 3 : 2, `${format}/${size} track count`);

          // Verify file paths assigned to participants are pairwise disjoint
          const seenPaths = new Set();
          for (const line of trackLines) {
            const paths = [...line.matchAll(/`([^`]+)`/g)].map(m => m[1]);
            assert.ok(paths.length >= 1, `Track missing file path: ${line}`);
            for (const p of paths) {
              assert.ok(!seenPaths.has(p), `Overlapping path ${p} in ${format}/${size}`);
              seenPaths.add(p);
            }
          }

          const invite = api.composeInvite({ format, size, comm, topic });
          const len = graphemeLen(invite);
          assert.equal(api.graphemeCount(invite), len);
          assert.ok(len >= 90 && len <= 225, `Invite ${format}/${size}/${comm}/${topic} len=${len}: ${invite}`);
          assert.ok(!invite.includes('undefined') && !invite.includes('null'));
          checked++;
        }
      }
    }
  }
  assert.equal(checked, 80);

  const longInvite = api.composeInvite({ format: 'pet', size: 'trio', comm: 'text', topic: 'а'.repeat(120) });
  assert.ok(api.graphemeCount(longInvite) > 240);
});

test('First-hour planner and hackathon ideas guides have valid <=240-char static bios, direct invites, FAQ sync, and clean Markdown mirrors', () => {
  /** @type {{question: string, answer: string, source_url: string}[]} */
  const faq = JSON.parse(read('ai/faq.json')).faqs;
  const sources = new Set();

  /** @type {[string, number, string, string][]} */
  const specs = [
    [plannerSlug, 3, 'send_hourplan', 'first-hour-plan.md'],
    [hackIdeasSlug, 4, 'send_hackideas', 'не заменяет регистрацию'],
  ];

  for (const [slug, expectedCount, sendRef, requiredPhrase] of specs) {
    const html = read(`guides/${slug}/index.html`);
    const md = read(`guides/${slug}/index.md`);
    assert.ok(!html.includes('<form'), `${slug} should not use <form>`);
    assert.ok(html.includes(requiredPhrase), `${slug} missing ${requiredPhrase}`);
    assert.ok(html.includes(`href="${bot}"`), slug);
    assert.ok(html.includes('https://t.me/vibesmena') && html.includes('подписка'), slug);
    assert.ok(html.includes(encodeURIComponent(`https://vibesmena.ru/guides/${slug}/?ref=${sendRef}`)), slug);

    if (slug === plannerSlug) {
      assert.ok(html.includes('<aside class="shift-planner" id="planner" hidden'), 'planner aside must stay hidden without JS');
      assert.ok(!md.includes('Формат смены'), 'interactive planner form controls leaked into Markdown');
      assert.ok(!md.includes('Скопировать план (Markdown)'), 'copy button text leaked into Markdown');
      assert.ok(!md.includes('Скачать shift-plan.md'), 'interactive download button leaked into Markdown');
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
  assert.equal(sources.size, 7);
});

test('Static Markdown templates are downloadable with distinct bot/site tags, and WebMCP finds both new guides', async () => {
  for (const [slug, file, tag] of [
    [plannerSlug, 'first-hour-plan.md', 'hourplan'],
    [hackIdeasSlug, 'hackathon-pitch.md', 'hackpitch'],
  ]) {
    const html = read(`guides/${slug}/index.html`);
    const md = read(`guides/${slug}/index.md`);
    const tpl = read(`guides/${slug}/${file}`);
    assert.ok(html.includes(`href="${file}" download`), slug);
    assert.ok(md.includes(`https://vibesmena.ru/guides/${slug}/${file}`), slug);
    assert.ok(tpl.includes(`${bot}?start=tpl_${tag}`), slug);
    assert.ok(tpl.includes(`https://vibesmena.ru/guides/${slug}/?ref=tpl_${tag}`), slug);
    assert.ok(tpl.includes('подписка') && tpl.includes('https://t.me/vibesmena'), slug);
  }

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
  assert.equal(linkInfo.planner_url, `https://vibesmena.ru/guides/${plannerSlug}/?ref=webmcp`);
  assert.equal(linkInfo.hackathon_ideas_url, `https://vibesmena.ru/guides/${hackIdeasSlug}/?ref=webmcp`);
  for (const [query, slug] of [
    ['план первого часа', plannerSlug],
    ['shift planner', plannerSlug],
    ['60 минут', plannerSlug],
    ['идеи для хакатона', hackIdeasSlug],
    ['hackathon ideas', hackIdeasSlug],
    ['питч жюри', hackIdeasSlug],
  ]) {
    /** @type {{matches: {slug: string}[]}} */
    const res = await search.execute({ query });
    assert.ok(res.matches.some(g => g.slug === slug), `WebMCP search missed ${slug} for "${query}"`);
  }
});
