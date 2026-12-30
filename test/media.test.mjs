import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = path => readFileSync(path, 'utf8');
const site = 'https://vibesmena.ru/';
const path = 'guides/idei-pet-proektov-s-ii/';

test('Each idea has a visible image, a matching full-size link and a discoverable image sitemap entry', () => {
  const robots = read('robots.txt').split(/\r?\n/);
  for (const file of ['sitemap.xml', 'sitemap-media.xml']) {
    assert.equal(robots.filter(line => line === 'Sitemap: ' + site + file).length, 1);
  }
  const sitemap = read('sitemap-media.xml');
  assert.ok(sitemap.includes('xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'));
  const sections = [...read(path + 'index.html').matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
  const entries = sitemap.match(/<url>[^]*?<\/url>/g).filter(row => row.includes('<loc>' + site + path + '</loc>'));
  assert.equal(entries.length, 1);
  const images = [...entries[0].matchAll(/<image:image>\s*<image:loc>([^<]+)<\/image:loc>\s*<\/image:image>/g)].map(m => m[1]);
  assert.equal(sections.length, 12);
  const descriptions = new Set();
  for (const [, id, body] of sections) {
    const file = 'cards/' + id + '.png';
    const preview = body.match(/<a class="card-preview" href="([^"]+)"[^>]*>\s*(<img [^>]+>)\s*<\/a>/);
    assert.ok(preview, id);
    assert.equal(preview[1], file);
    const attrs = Object.fromEntries([...preview[2].matchAll(/(\w+)="([^"]+)"/g)].map(([, k, v]) => [k, v]));
    assert.equal(attrs.src, file);
    assert.equal(attrs.width, '1080');
    assert.equal(attrs.height, '1080');
    assert.equal(attrs.loading, 'lazy');
    assert.ok(attrs.alt?.trim(), id);
    descriptions.add(attrs.alt);
  }
  assert.equal(descriptions.size, sections.length);
  assert.deepEqual(images.sort(), sections.map(([, id]) => site + path + 'cards/' + id + '.png').sort());
});

const partner = 'guides/naparnik/';
const kit = partner + 'komanda-dlya-pet-proekta.pdf';
const bot = 'https://t.me/VibechangeBot';

test('The two-page handout has distinct entry points and is linked from all three guides', () => {
  const pdf = readFileSync(kit).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-'));
  assert.equal((pdf.match(/\/Type\s*\/Page\b/g) ?? []).length, 2);
  assert.ok(pdf.includes('/ToUnicode'));
  const destinations = new Set([...pdf.matchAll(/\/URI\s*\(([^)]+)\)/g)].map(m => m[1]));
  assert.deepEqual(destinations, new Set([
    bot + '?start=pdf_team',
    bot + '?start=pdf_hour',
    'https://t.me/vibesmena',
    site + 'guides/anketa-vajbkodera-primery/?ref=pdf_bios',
    site + path + '?ref=pdf_ideas',
  ]));
  assert.ok(read('sitemap-media.xml').includes('<loc>' + site + kit + '</loc>'));
  for (const dir of [partner, path, 'guides/anketa-vajbkodera-primery/']) {
    const html = read(dir + 'index.html');
    const pdfLinks = [...html.matchAll(/<a [^>]*type="application\/pdf"[^>]*href="([^"]+)"/g)];
    assert.equal(pdfLinks.length, 1, dir);
    assert.equal(new URL(pdfLinks[0][1], site + dir).href, site + kit);
    assert.ok(read(dir + 'index.md').includes('](' + site + kit + ')'), dir);
  }
  assert.ok(read('llms-full.txt').includes('](' + site + kit + ')'));
});

test('The team guide explains consent and connects each usable introduction to the bot', () => {
  const guide = read(partner + 'index.html');
  const lead = guide.match(/<div class="team-start">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(lead?.includes('href="' + bot + '"') && lead.includes('3–5'));
  assert.ok(lead.includes('подписка') && lead.includes('https://t.me/vibesmena'));
  assert.ok(!guide.includes('Discord'), 'og:description and body must not mention removed Discord row');
  assert.ok(guide.includes('взаимном выборе') && guide.includes('все подтвердят состав'));
  assert.ok(guide.includes('src="../copy.js"'));
  const samples = [...guide.matchAll(/<section class="proposal"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.equal(samples.length, 2);
  for (const [, body] of samples) {
    const bio = body.match(/<p class="bio">([^<]+)<\/p>/)?.[1];
    assert.ok(bio && bio.length <= 240);
    assert.ok(read(partner + 'index.md').includes('> ' + bio));
    assert.ok(body.includes('class="copy"') && body.includes('class="copy-status"'));
    assert.ok(body.includes('class="after-copy" href="' + bot + '"'));
  }
  const questions = [...guide.matchAll(/<summary>([^<]+)<\/summary>\s*<p>([^<]+)<\/p>/g)];
  const data = JSON.parse(read('ai/faq.json')).faqs;
  assert.ok(questions.length >= 4);
  for (const [, question, answer] of questions) {
    const row = data.find(q => q.question === question);
    assert.equal(row?.answer, answer);
    assert.equal(row?.source_url, site + partner);
  }
});
