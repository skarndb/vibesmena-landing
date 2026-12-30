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
