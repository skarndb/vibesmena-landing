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

const agentsSlug = 'shablon-agents-md-generator';
const rolesSlug = 'kto-nuzhen-v-komandu-pet-proekta';

test('AGENTS.md generator produces disjoint file zones and clean Markdown across all 192 combinations without network or storage', () => {
  const js = read(`guides/${agentsSlug}/agents-gen.js`);
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie/.test(js), 'agents-gen.js must stay pure client-side');

  /**
   * @type {{
   *   globalThis?: unknown,
   *   __vibesmenaAgentsGen?: {
   *     composeRules: (s: {target: string, stack: string, team: string, secrets: boolean, diff: boolean, mobile: boolean, project?: string}) => string,
   *     composeFilename: (s: {target: string, stack: string, team: string, secrets: boolean, diff: boolean, mobile: boolean, project?: string}) => string,
   *     KEYS: {targets: string[], stacks: string[], teams: string[]}
   *   }
   * }}
   */
  const sandbox = {};
  sandbox.globalThis = sandbox;
  runInNewContext(js, sandbox);
  const api = sandbox.__vibesmenaAgentsGen;
  assert.ok(api, 'agents-gen API exported');

  let count = 0;
  for (const target of api.KEYS.targets) {
    for (const stack of api.KEYS.stacks) {
      for (const team of api.KEYS.teams) {
        for (const secrets of [false, true]) {
          for (const diff of [false, true]) {
            for (const mobile of [false, true]) {
              const state = { target, stack, team, secrets, diff, mobile, project: 'Тест-проект' };
              const fn = api.composeFilename(state);
              assert.equal(fn, target === 'claude' ? 'CLAUDE.md' : 'AGENTS.md');
              const md = api.composeRules(state);
              assert.ok(md.startsWith(`# ${fn} — Тест-проект`), md.slice(0, 60));
              assert.ok(md.includes(`${bot}?start=tpl_agentsgen`));
              assert.ok(md.includes(`https://vibesmena.ru/guides/${agentsSlug}/?ref=tpl_agentsgen`));
              assert.ok(md.includes('https://t.me/vibesmena'));

              const zoneBlock = md.split('## Зоны ответственности')[1]?.split('## Ограничения')[0] || '';
              const lines = zoneBlock.split('\n').filter(l => l.startsWith('- Участник '));
              assert.equal(lines.length, team === 'trio' ? 3 : 2, `${stack}/${team}`);
              const paths = new Set();
              for (const line of lines) {
                const found = [...line.matchAll(/`([^`]+)`/g)].map(m => m[1]);
                assert.ok(found.length >= 1, line);
                for (const p of found) {
                  assert.ok(!paths.has(p), `Overlapping path ${p} in ${stack}/${team}`);
                  paths.add(p);
                }
              }
              assert.equal(md.includes('Не хранить токены, ключи, `.env`'), secrets);
              assert.equal(md.includes('читать весь `git diff`'), diff);
              assert.equal(md.includes('Проверять экран на ширине 320 px'), mobile);
              count++;
            }
          }
        }
      }
    }
  }
  assert.equal(count, 192);
});

test('Role gap calculator covers all 128 subsets with <=240-char invites and clean Markdown without network or storage', () => {
  const js = read(`guides/${rolesSlug}/role-calc.js`);
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|document\.cookie/.test(js), 'role-calc.js must stay pure client-side');

  /**
   * @type {{
   *   Intl: typeof Intl,
   *   globalThis?: unknown,
   *   __vibesmenaRoleCalc?: {
   *     analyzeRoles: (s: {project: string, size: string, have: string[]}) => {covered: string[], missing: string[], summary: string, markdownTable: string, invite: string},
   *     graphemeCount: (s: string) => number,
   *     MAX_INVITE_LEN: number,
   *     KEYS: {projects: string[], sizes: string[], roles: string[]}
   *   }
   * }}
   */
  const sandbox = { Intl };
  sandbox.globalThis = sandbox;
  runInNewContext(js, sandbox);
  const api = sandbox.__vibesmenaRoleCalc;
  assert.ok(api, 'role-calc API exported');
  assert.equal(api.MAX_INVITE_LEN, 240);

  let count = 0;
  const roles = api.KEYS.roles;
  for (const project of api.KEYS.projects) {
    for (const size of api.KEYS.sizes) {
      for (let mask = 0; mask < 16; mask++) {
        const have = roles.filter((_, idx) => Boolean(mask & (1 << idx)));
        const res = api.analyzeRoles({ project, size, have });
        assert.equal(res.covered.length + res.missing.length, 4);
        assert.equal(res.covered.length, have.length);
        assert.ok(res.summary.length >= 40);
        assert.ok(res.markdownTable.includes(`${bot}?start=tpl_roles`));
        assert.ok(res.markdownTable.includes('https://t.me/vibesmena'));
        const len = graphemeLen(res.invite);
        assert.equal(api.graphemeCount(res.invite), len);
        assert.ok(len >= 85 && len <= 220, `Role invite ${project}/${size}/${have.join(',')} len=${len}: ${res.invite}`);
        assert.ok(!res.invite.includes('undefined') && !res.invite.includes('null'));
        count++;
      }
    }
  }
  assert.equal(count, 128);
});

test('AGENTS.md generator and role calculator guides have valid <=240-char bios, downloadable templates, FAQ sync, clean mirrors, and WebMCP discovery', async () => {
  /** @type {{question: string, answer: string, source_url: string}[]} */
  const faq = JSON.parse(read('ai/faq.json')).faqs;
  const sources = new Set();

  /** @type {[string, number, string, string, string, string, string][]} */
  const specs = [
    [agentsSlug, 3, 'send_agentsgen', 'AGENTS-team.md', 'tpl_agentsgen', '<aside class="agents-gen" id="agents-gen" hidden', 'Соберите AGENTS.md / CLAUDE.md'],
    [rolesSlug, 3, 'send_rolecalc', 'team-roles.md', 'tpl_roles', '<aside class="role-calc" id="role-calc" hidden', 'Проверьте, кого не хватает в команде'],
  ];

  for (const [slug, expectedCount, sendRef, tplFile, tplTag, asideMarker, hiddenHeading] of specs) {
    const html = read(`guides/${slug}/index.html`);
    const md = read(`guides/${slug}/index.md`);
    const tpl = read(`guides/${slug}/${tplFile}`);

    assert.ok(!html.includes('<form'), `${slug} should not use <form>`);
    assert.ok(html.includes(asideMarker), `${slug} missing hidden aside`);
    assert.ok(!md.includes(hiddenHeading), `${slug} interactive heading leaked into Markdown`);
    assert.ok(html.includes(`href="${tplFile}" download`), slug);
    assert.ok(md.includes(`https://vibesmena.ru/guides/${slug}/${tplFile}`), slug);
    assert.ok(tpl.includes(`${bot}?start=${tplTag}`), slug);
    assert.ok(tpl.includes(`https://vibesmena.ru/guides/${slug}/?ref=${tplTag}`), slug);
    assert.ok(tpl.includes('подписка') && tpl.includes('https://t.me/vibesmena'), slug);
    assert.ok(html.includes(encodeURIComponent(`https://vibesmena.ru/guides/${slug}/?ref=${sendRef}`)), slug);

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
  assert.equal(sources.size, 6);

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
  assert.equal(linkInfo.agents_generator_url, `https://vibesmena.ru/guides/${agentsSlug}/?ref=webmcp`);
  assert.equal(linkInfo.role_calculator_url, `https://vibesmena.ru/guides/${rolesSlug}/?ref=webmcp`);
  for (const [query, slug] of [
    ['генератор agents.md', agentsSlug],
    ['claude.md', agentsSlug],
    ['agents md generator', agentsSlug],
    ['кто нужен в команду', rolesSlug],
    ['калькулятор ролей', rolesSlug],
    ['role calculator', rolesSlug],
  ]) {
    /** @type {{matches: {slug: string}[]}} */
    const res = await search.execute({ query });
    assert.ok(res.matches.some(g => g.slug === slug), `WebMCP search missed ${slug} for "${query}"`);
  }
});
