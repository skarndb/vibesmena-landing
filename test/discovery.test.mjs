// Check the public files a reader or an assistant gets without running JavaScript.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const site = 'https://vibesmena.ru/';
const overview = json('ai/summary.json');
const faq = json('ai/faq.json');
const stats = json('stats.json');
const short = read('llms.txt');
const full = read('llms-full.txt');
const guides = overview.guides;

test('English overview, search and feed describe the actual catalogue', () => {
  const count = guides.length;
  assert.ok(read('en/index.md').split('\n')[0].includes(count + ' Practical Guides'));
  assert.ok(overview.webmcp.tools.find(t => t.name === 'search_vibesmena_guides')
    .description.includes(count + ' Russian'));
  assert.ok(short.includes(count + ' guides in Russian'));
  assert.equal((read('feed.xml').match(/<item>/g) ?? []).length, count);
  assert.deepEqual(overview.metrics, stats.metrics);
  assert.deepEqual(overview.top_topics, stats.top_topics);
  assert.equal(overview.updated_at, stats.updated_at);
  assert.equal(faq.updated_at, stats.updated_at);
  assert.ok(full.startsWith(short));
});

test('All published questions have a source and match the page that supplies them', () => {
  const expected = new Map();
  for (const url of [site, ...guides.map(g => g.url)]) {
    const html = read(new URL(url).pathname.slice(1) + 'index.html');
    for (const [, raw] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const ld = JSON.parse(raw);
      for (const node of ld['@graph'] ?? [ld]) {
        if (node['@type'] !== 'FAQPage') continue;
        for (const item of node.mainEntity) {
          const question = item.name.trim();
          if (!expected.has(question)) expected.set(question, { question, answer: item.acceptedAnswer.text.trim(), source_url: url });
        }
      }
    }
  }
  assert.equal(faq.count, faq.faqs.length);
  assert.equal(faq.count, expected.size);
  assert.equal(new Set(faq.faqs.map(q => q.question)).size, expected.size);
  for (const q of faq.faqs) assert.deepEqual(q, expected.get(q.question));
});

test('Each Markdown page has its own source and each AI text uses the AI source', () => {
  const sources = new Set();
  for (const path of ['index.md', 'about/index.md', 'en/index.md', 'guides/index.md',
    ...guides.map(g => 'guides/' + g.slug + '/index.md'), 'llms.txt', 'llms-full.txt']) {
    const links = [...read(path).matchAll(/https:\/\/t\.me\/VibechangeBot(?:\?[^)\s]+)?/g)];
    assert.ok(links.length, path);
    const tags = new Set(links.map(([href]) => new URL(href).searchParams.get('start')));
    assert.equal(tags.size, 1, path);
    const [tag] = tags;
    if (path.endsWith('.txt')) assert.equal(tag, 'geo_llms', path);
    else {
      assert.match(tag, /^md_[a-z0-9_-]{1,61}$/, path);
      assert.ok(!sources.has(tag), path);
      sources.add(tag);
    }
  }
});

test('Full text contains the examples and guide links without interactive controls', () => {
  const catalogue = read('guides/index.md');
  for (const g of guides) {
    assert.ok(catalogue.includes('](' + g.url + ')'), g.slug);
    assert.ok(full.includes(g.markdown_url), g.slug);
    const html = read('guides/' + g.slug + '/index.html');
    for (const [, text] of html.matchAll(/<p class="bio">([^<]+)<\/p>/g)) {
      assert.ok(full.includes('> ' + text), g.slug);
    }
  }
  assert.equal(full.includes('Скопировать текст'), false);
  assert.equal(full.includes('https://t.me/share/url'), false);
  assert.equal(full.includes('](../'), false);
});

test('Public summaries explain the subscription and the group size', () => {
  for (const text of [overview.description, json('ai/service.json').capabilities.join(' '), short]) {
    assert.ok(/подписк/i.test(text) && text.includes('@vibesmena'));
    assert.ok(text.includes('3–5'));
  }
});
