import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

/** @param {string} path */
const read = path => readFileSync(path, 'utf8');
const index = '.well-known/agent-skills/index.json';
const site = 'https://vibesmena.ru/';
/** @type {{links: {agent_skills: string}, guides: {slug: string, topics?: string}[]}} */
const summary = JSON.parse(read('ai/summary.json'));

test('The skill index pins all five Markdown files to a single GitHub revision', () => {
  /** @type {{$schema: string, skills: {name: string, type: string, digest: string, description: string, url: string}[]}} */
  const { $schema, skills } = JSON.parse(read(index));
  assert.equal($schema, 'https://schemas.agentskills.io/discovery/0.2.0/schema.json');
  assert.deepEqual(skills.map(s => s.name).sort(), [
    'vibe-agents-md', 'vibe-mvp-scope', 'vibe-pair-handoff', 'vibe-stop-rage', 'vibe-team-kickoff',
  ]);
  const revisions = new Set();
  for (const skill of skills) {
    assert.equal(skill.type, 'skill-md');
    assert.match(skill.digest, /^sha256:[0-9a-f]{64}$/);
    assert.ok(skill.description.trim().length > 0 && skill.description.length <= 1024);
    const rev = new URL(skill.url).pathname.split('/')[3];
    assert.match(rev, /^[0-9a-f]{40}$/);
    revisions.add(rev);
    assert.equal(skill.url, `https://raw.githubusercontent.com/skarndb/vibesmena-skills/${rev}/${skill.name}/SKILL.md`);
  }
  assert.equal(revisions.size, 1);
});

test('Website, Markdown and discovery files link to the same skill index', () => {
  assert.equal(summary.links.agent_skills, site + index);
  for (const file of ['llms.txt', 'llms-full.txt', '.well-known/ai.txt', 'README.md']) {
    assert.ok(read(file).includes(site + index), file);
  }
  for (const page of ['en', 'about']) {
    for (const ext of ['html', 'md']) {
      const content = read(`${page}/index.${ext}`);
      assert.ok(content.includes('/' + index));
      assert.ok(content.includes('npx skills add https://vibesmena.ru --list'));
      assert.ok(content.includes('DISABLE_TELEMETRY=1'));
    }
  }
});

test('Directory keywords are also available to readers of summary.json', () => {
  const directory = read('guides/index.html');
  for (const [, slug, topics] of directory.matchAll(/href="([a-z0-9-]+)\/" data-topics="([^"]+)"/g)) {
    assert.equal(summary.guides.find(g => g.slug === slug)?.topics, topics, slug);
  }
  for (const ext of ['html', 'md']) {
    const study = read('guides/naparnik-dlya-obucheniya/index.' + ext);
    assert.ok(study.includes('assert split_bill(600, 0)'));
    assert.ok(study.includes('assert split_bill(600, 3) == 200'));
  }
});

for (const api of ['modelContext', 'toolManager']) {
  test(api + ' finds a study partner or hackathon team and explains the group size', async () => {
    const tools = new Map();
    const manager = {
      /** @param {{name: string}} tool */
      registerTool: tool => tools.set(tool.name, tool),
    };
    runInNewContext(read('webmcp.js'), {
      navigator: api === 'modelContext' ? { modelContext: manager } : {},
      window: api === 'toolManager' ? { toolManager: manager } : {},
      /** @param {string} path */
      fetch: async path => {
        assert.equal(path, '/ai/summary.json');
        return { ok: true, json: async () => summary };
      },
    });
    const search = tools.get('search_vibesmena_guides');
    for (const [query, slug] of [
      ['HACKATHON team', 'komanda-na-hakaton'],
      ['ищу команду на хакатон', 'komanda-na-hakaton'],
      ['study buddy', 'naparnik-dlya-obucheniya'],
      ['учу Python', 'naparnik-dlya-obucheniya'],
      ['ищу напарника для учёбы', 'naparnik-dlya-obucheniya'],
      ['learn programming', 'naparnik-dlya-obucheniya'],
      ['profile', 'anketa-vajbkodera-primery'],
      ['project ideas', 'idei-pet-proektov-s-ii'],
    ]) {
      const { matches } = await search.execute({ query });
      assert.equal(matches[0]?.slug, slug, query);
    }
    assert.equal((await search.execute({ query: '  ' })).matches.length, 8);
    assert.equal((await search.execute({ query: 'machine learning' })).matches.length, 0);
    assert.equal((await search.execute({ query: '---' })).matches.length, 0);
    /** @type {{bot_url: string, requirements: string, modes: string[], hackathon_url: string, study_url: string, templates_pdf_url: string}} */
    const bot = await tools.get('get_vibesmena_bot_link').execute();
    assert.equal(bot.bot_url, 'https://t.me/VibechangeBot?start=geo_webmcp');
    assert.ok(bot.requirements.includes('@vibesmena'));
    assert.ok(bot.modes.filter(mode => mode.includes('3–5')).length === 2);
    assert.equal(bot.hackathon_url, site + 'guides/komanda-na-hakaton/?ref=webmcp');
    assert.equal(bot.study_url, site + 'guides/naparnik-dlya-obucheniya/?ref=webmcp');
    assert.equal(bot.templates_pdf_url, site + 'guides/naparnik/komanda-dlya-pet-proekta.pdf');
  });
}

test('WebMCP tolerates missing support, preserves the registry context and falls back when necessary', () => {
  const script = read('webmcp.js');
  runInNewContext(script, {});
  runInNewContext(script, { window: {}, navigator: {} });
  const names = new Set();
  const registry = {
    /** @param {{name: string}} tool */
    registerTool(tool) {
      assert.equal(this, registry);
      names.add(tool.name);
    },
  };
  runInNewContext(script, { window: { toolManager: {} }, navigator: { modelContext: registry } });
  assert.equal(names.size, 3);
  names.clear();
  let duplicates = 0;
  runInNewContext(script, {
    window: { toolManager: registry },
    navigator: { modelContext: { registerTool() { duplicates++; } } },
  });
  assert.equal(names.size, 3);
  assert.equal(duplicates, 0);
});
