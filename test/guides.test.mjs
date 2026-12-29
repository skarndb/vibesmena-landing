// Run from the repository root with node --test. No network or Telegram credentials.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const read = path => readFileSync(path, 'utf8');
const site = 'https://vibesmena.ru';
const bot = 'https://t.me/VibechangeBot';
const { guides } = JSON.parse(read('ai/summary.json'));
const ideas = 'idei-pet-proektov-s-ii';
const profiles = 'anketa-vajbkodera-primery';

function shares(html) {
  return [...html.matchAll(/href="(https:\/\/t\.me\/share\/url\?[^"]+)"/g)].map(([, href]) => {
    const params = new URL(href.replaceAll('&amp;', '&')).searchParams;
    assert.deepEqual([...params.keys()].sort(), ['text', 'url']);
    assert.ok(params.get('text').trim());
    return new URL(params.get('url'));
  });
}

test('Each guide can be forwarded without carrying over the sender’s source', () => {
  const sources = new Set();
  const sitemap = [...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  const pages = sitemap.filter(url => url.startsWith(site + '/guides/') && url !== site + '/guides/');
  assert.deepEqual(pages.sort(), guides.map(g => g.url).sort());
  assert.ok(pages.length >= 38);
  for (const { slug, url } of guides) {
    const html = read('guides/' + slug + '/index.html');
    assert.ok(html.includes('href="' + bot + '"'), slug);
    assert.ok(html.includes('href="https://t.me/vibesmena"'), slug);
    const forwarded = shares(html).filter(u => u.origin === site);
    assert.equal(forwarded.length, 1, slug);
    const [target] = forwarded;
    assert.equal(target.origin + target.pathname, url);
    assert.equal(target.hash, '');
    assert.deepEqual([...target.searchParams.keys()], ['ref']);
    const ref = target.searchParams.get('ref');
    assert.match(ref, /^send_[a-z0-9_-]+$/);
    let href = bot;
    const cta = { getAttribute: () => href, setAttribute: (_, value) => { href = value; } };
    runInNewContext(read('attribution.js'), {
      URL, URLSearchParams, window: { location: target },
      document: { readyState: 'complete', querySelectorAll: () => [cta] },
    });
    const source = 'ref_' + ref;
    assert.match(source, /^[a-z0-9_-]{1,64}$/);
    assert.equal(href, bot + '?start=' + source, slug);
    assert.ok(!sources.has(source), source);
    sources.add(source);
  }
});

test('Each idea opens its own invitation, distinct from the main page and bot invitations', () => {
  const home = shares(read('index.html'));
  assert.deepEqual(home.map(u => u.href), [bot + '?start=i_web_home']);
  const html = read('guides/' + ideas + '/index.html');
  const sections = [...html.matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.equal(sections.length, 12);
  assert.equal(new Set(sections.map(m => m[1])).size, sections.length);
  for (const [, id, body] of sections) {
    assert.match('i_idea_' + id, /^[a-z0-9_-]{1,64}$/);
    assert.deepEqual(shares(body).map(u => u.href), [bot + '?start=i_idea_' + id]);
  }
});

test('Copyable introductions fit the 240 character limit and match the Markdown versions', () => {
  for (const [slug, count] of [[ideas, 12], [profiles, 10]]) {
    const html = read('guides/' + slug + '/index.html');
    const md = read('guides/' + slug + '/index.md');
    const texts = [...html.matchAll(/<p class="bio">([^<]+)<\/p>/g)].map(m => m[1].trim());
    assert.equal(texts.length, count);
    assert.equal(new Set(texts).size, count);
    for (const text of texts) {
      assert.ok(text && text.length <= 240, text);
      assert.ok(md.includes('> ' + text), text);
    }
    assert.equal(html.match(/class="copy"/g)?.length, count);
    assert.equal(html.match(/class="after-copy"/g)?.length, count);
  }
});

test('Every preview has a local image, a description and a canonical URL', () => {
  const images = new Set();
  for (const url of [site + '/guides/', ...guides.map(g => g.url)]) {
    const html = read(new URL(url).pathname.slice(1) + 'index.html');
    const meta = new Map([...html.matchAll(/<meta property="og:([^"]+)" content="([^"]+)"/g)]
      .map(([, name, value]) => [name, value]));
    assert.equal(meta.get('url'), url);
    assert.ok(html.includes('rel="canonical" href="' + url + '"'), url);
    const image = meta.get('image');
    assert.ok(image.startsWith(url), url);
    assert.ok(!images.has(image), image);
    images.add(image);
    assert.ok(readFileSync(new URL(image).pathname.slice(1)).length > 0);
    assert.ok(meta.get('image:alt')?.trim(), url);
    assert.equal(meta.get('image:width'), '1200');
    assert.equal(meta.get('image:height'), '630');
  }
});

test('The site search tool can retrieve the matching guides from the published descriptions', async () => {
  const tools = new Map();
  runInNewContext(read('webmcp.js'), {
    window: {}, navigator: { modelContext: { registerTool: t => tools.set(t.name, t) } },
    fetch: async path => {
      assert.equal(path, '/ai/summary.json');
      return { ok: true, json: async () => ({ guides }) };
    },
  });
  const search = tools.get('search_vibesmena_guides');
  for (const [query, slug] of [['анкета', profiles], ['что написать о себе', profiles], ['идеи', ideas], ['проект с ИИ', ideas]]) {
    const result = await search.execute({ query });
    assert.ok(result.matches.some(g => g.slug === slug), query);
  }
});
