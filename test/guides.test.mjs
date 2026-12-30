// Run from the repository root with node --test. No network or Telegram credentials.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { inflateSync } from 'node:zlib';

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
  for (const [query, slug] of [['анкета', profiles], ['что написать о себе', profiles], ['идеи', ideas], ['проект с ИИ', ideas],
    ['найти команду для пет-проекта', 'naparnik'], ['ищу команду', 'naparnik'], ['шаблон объявления', 'naparnik']]) {
    const result = await search.execute({ query });
    assert.ok(result.matches.some(g => g.slug === slug), query);
  }
});

// Independent minimal PNG reader + ISO/IEC 18004 Version 4-M QR decoder.
function decodePngRgb(buf) {
  assert.deepEqual([...buf.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  let width = 0, height = 0, bitDepth = 0, colorType = 0;
  const idats = [];
  for (let off = 8; off < buf.length; ) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') idats.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  assert.equal(bitDepth, 8);
  assert.ok(colorType === 2 || colorType === 6, 'Expected RGB or RGBA PNG');
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idats));
  const pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const srcOff = y * (stride + 1) + 1;
    const dstOff = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? pixels[dstOff + x - bpp] : 0;
      const b = y > 0 ? pixels[dstOff - stride + x] : 0;
      const c = (x >= bpp && y > 0) ? pixels[dstOff - stride + x - bpp] : 0;
      let recon = raw[srcOff + x];
      if (filter === 1) recon = (recon + a) & 0xff;
      else if (filter === 2) recon = (recon + b) & 0xff;
      else if (filter === 3) recon = (recon + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        recon = (recon + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
      } else assert.equal(filter, 0);
      pixels[dstOff + x] = recon;
    }
  }
  return { width, height, bpp, pixels };
}

function decodeQrV4MFromPng(buf) {
  const { width, height, bpp, pixels } = decodePngRgb(buf);
  const isDark = (x, y) => {
    const i = (y * width + x) * bpp;
    return pixels[i] < 64 && pixels[i + 1] < 64 && pixels[i + 2] < 64;
  };
  // Find bounding box of pure black QR modules in the lower-right panel
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = Math.floor(height * 0.55); y < height; y++) {
    for (let x = Math.floor(width * 0.5); x < width; x++) {
      if (isDark(x, y)) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  const n = 33;
  const spanX = maxX - minX + 1;
  const spanY = maxY - minY + 1;
  assert.equal(spanX, spanY, 'QR symbol must be square');
  assert.equal(spanX % n, 0, 'QR width must divide cleanly into 33 modules');
  const mod = spanX / n;
  const grid = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) =>
      isDark(minX + c * mod + (mod >> 1), minY + r * mod + (mod >> 1)) ? 1 : 0
    )
  );
  // Check 3 finder patterns, alignment (26,26), timing, dark module (25,8)
  for (const [tr, tc] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    for (let dr = 0; dr < 7; dr++) {
      for (let dc = 0; dc < 7; dc++) {
        const exp = (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)) ? 1 : 0;
        assert.equal(grid[tr + dr][tc + dc], exp, `finder ${tr},${tc}`);
      }
    }
  }
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      assert.equal(grid[26 + dr][26 + dc], Math.max(Math.abs(dr), Math.abs(dc)) === 1 ? 0 : 1);
    }
  }
  for (let i = 8; i < n - 8; i++) {
    assert.equal(grid[6][i], i % 2 === 0 ? 1 : 0);
    assert.equal(grid[i][6], i % 2 === 0 ? 1 : 0);
  }
  assert.equal(grid[25][8], 1);

  // Read both copies of 15-bit format info & verify BCH(15,5)
  const tl = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
  const br = [[32,8],[31,8],[30,8],[29,8],[28,8],[27,8],[26,8],[8,25],[8,26],[8,27],[8,28],[8,29],[8,30],[8,31],[8,32]];
  const readFmt = coords => coords.reduce((acc, [r, c]) => (acc << 1) | grid[r][c], 0);
  const f1 = readFmt(tl), f2 = readFmt(br);
  assert.equal(f1, f2, 'Format info copies must match');
  const rawFmt = f1 ^ 0x5412;
  let rem = rawFmt;
  for (let bit = 14; bit >= 10; bit--) if (rem & (1 << bit)) rem ^= 0x537 << (bit - 10);
  assert.equal(rem, 0, 'Format info BCH parity must be zero');
  const ecc = (rawFmt >> 13) & 3;
  const mask = (rawFmt >> 10) & 7;
  assert.equal(ecc, 0, 'Expected ECC Level M (00)');

  const isFunc = (r, c) =>
    (r <= 8 && c <= 8) || (r <= 8 && c >= n - 8) || (r >= n - 8 && c <= 8) ||
    r === 6 || c === 6 || (r >= 24 && r <= 28 && c >= 24 && c <= 28);
  const maskBit = (r, c) => [
    (r + c) % 2 === 0, r % 2 === 0, c % 3 === 0, (r + c) % 3 === 0,
    ((r >> 1) + Math.floor(c / 3)) % 2 === 0, ((r * c) % 2) + ((r * c) % 3) === 0,
    (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ][mask] ? 1 : 0;

  const bits = [];
  for (let col = n - 1, up = true; col > 0; col -= 2, up = !up) {
    if (col === 6) col--;
    for (let i = 0; i < n; i++) {
      const r = up ? n - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (!isFunc(r, c)) bits.push(grid[r][c] ^ maskBit(r, c));
      }
    }
  }
  const cw = [];
  for (let i = 0; i < 100; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    cw.push(v);
  }
  // De-interleave 2 blocks (32 data + 18 EC each) & verify GF(256) RS syndromes == 0
  const exp = new Uint8Array(512), log = new Uint8Array(256);
  for (let x = 1, i = 0; i < 255; i++) {
    exp[i] = x; log[x] = i;
    x <<= 1; if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  const gfMul = (a, b) => (a && b) ? exp[log[a] + log[b]] : 0;
  const blocks = [[], []];
  for (let i = 0; i < 32; i++) { blocks[0].push(cw[2 * i]); blocks[1].push(cw[2 * i + 1]); }
  for (let i = 0; i < 18; i++) { blocks[0].push(cw[64 + 2 * i]); blocks[1].push(cw[64 + 2 * i + 1]); }
  for (const blk of blocks) {
    for (let s = 0; s < 18; s++) {
      let val = 0;
      for (const coef of blk) val = gfMul(val, exp[s]) ^ coef;
      assert.equal(val, 0, `RS syndrome ${s} must be 0`);
    }
  }
  const dataBits = [];
  for (const byte of [...blocks[0].slice(0, 32), ...blocks[1].slice(0, 32)]) {
    for (let s = 7; s >= 0; s--) dataBits.push((byte >> s) & 1);
  }
  const readBits = (pos, len) => dataBits.slice(pos, pos + len).reduce((a, b) => (a << 1) | b, 0);
  assert.equal(readBits(0, 4), 4, 'Expected Byte mode (0100)');
  const byteLen = readBits(4, 8);
  const out = Buffer.alloc(byteLen);
  for (let i = 0; i < byteLen; i++) out[i] = readBits(12 + i * 8, 8);
  return out.toString('utf8');
}

test('Every guide and idea offers a clean copyable link that never leaks visitor parameters', async () => {
  const shareSrc = read('guides/share.js');
  class FakeEl {
    constructor(tag) {
      this.tagName = tag; this.attrs = new Map(); this.children = [];
      this.listeners = new Map(); this.textContent = ''; this.afterNodes = [];
    }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.get(k) ?? null; }
    append(...nodes) { this.children.push(...nodes); }
    after(node) { this.afterNodes.push(node); }
    addEventListener(ev, fn) { this.listeners.set(ev, fn); }
    focus() { this.focused = true; }
    select() { this.selected = true; }
    async click() { await this.listeners.get('click')?.(); }
  }
  class FakeAnchor extends FakeEl { constructor(href) { super('A'); this.href = href; } }
  class FakeLink extends FakeEl { constructor(href) { super('LINK'); this.href = href; } }

  for (const { slug, url } of guides) {
    const html = read('guides/' + slug + '/index.html');
    assert.ok(html.includes('<script src="/guides/share.js" defer></script>'), slug);
    const [guideHref] = [...html.matchAll(/class="send-guide"[^>]*href="([^"]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
    const guideAnchor = new FakeAnchor(guideHref);
    const canonicalLink = new FakeLink(url);
    const proposalEls = [...html.matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)].map(([, id, body]) => {
      const sec = new FakeEl('SECTION');
      sec.setAttribute('id', id);
      const sendMatch = body.match(/class="send-idea"[^>]*href="([^"]+)"/);
      const sendAnchor = sendMatch ? new FakeAnchor(sendMatch[1].replaceAll('&amp;', '&')) : null;
      const h3 = new FakeEl('H3');
      h3.textContent = (body.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] || '').replace(/<[^>]+>/g, '');
      sec.sendAnchor = sendAnchor;
      sec.querySelector = sel => sel === 'a.send-idea' ? sendAnchor : sel === 'h3' ? h3 : null;
      return sec;
    });

    const copied = [];
    let rejectClipboard = false;
    runInNewContext(shareSrc, {
      URL, HTMLAnchorElement: FakeAnchor, HTMLLinkElement: FakeLink,
      window: { location: new URL(url + '?utm_source=leak&secret=1#dirty') },
      navigator: {
        clipboard: {
          writeText: async text => {
            if (rejectClipboard) throw new Error('denied');
            copied.push(text);
          },
        },
      },
      document: {
        createElement: tag => new FakeEl(tag.toUpperCase()),
        querySelector: sel => sel === 'a.send-guide' ? guideAnchor : sel === 'link[rel="canonical"]' ? canonicalLink : null,
        querySelectorAll: sel => sel === 'section.proposal[id]' ? proposalEls : [],
      },
    });

    assert.equal(guideAnchor.afterNodes.length, 1, slug);
    const [guideBtn, guideStatus] = guideAnchor.afterNodes[0].children;
    await guideBtn.click();
    const copiedGuide = new URL(copied.pop());
    assert.equal(copiedGuide.origin + copiedGuide.pathname, url, slug);
    assert.deepEqual([...copiedGuide.searchParams.keys()], ['ref'], slug);
    assert.equal(copiedGuide.hash, '', slug);
    assert.equal(copiedGuide.href, shares(html).find(u => u.origin === site).href, slug);
    assert.equal(guideStatus.textContent, 'Ссылка скопирована');

    if (slug === ideas) {
      assert.equal(proposalEls.length, 12);
      for (const sec of proposalEls) {
        const id = sec.getAttribute('id');
        assert.equal(sec.sendAnchor.afterNodes.length, 1, id);
        const [btn, st] = sec.sendAnchor.afterNodes[0].children;
        await btn.click();
        const copiedIdea = new URL(copied.pop());
        assert.equal(copiedIdea.origin + copiedIdea.pathname, url);
        assert.deepEqual([...copiedIdea.searchParams.keys()], ['ref']);
        assert.equal(copiedIdea.searchParams.get('ref'), 'send_idea_' + id);
        assert.equal(copiedIdea.hash, '#' + id);
        assert.equal(st.textContent, 'Ссылка скопирована');

        // Verify attribution.js converts the shared idea URL into a valid bot start parameter
        let href = bot;
        const cta = { getAttribute: () => href, setAttribute: (_, value) => { href = value; } };
        runInNewContext(read('attribution.js'), {
          URL, URLSearchParams, window: { location: copiedIdea },
          document: { readyState: 'complete', querySelectorAll: () => [cta] },
        });
        assert.equal(href, bot + '?start=ref_send_idea_' + id);
      }

      // Verify fallback readonly input when clipboard access is denied
      rejectClipboard = true;
      const [fallbackBtn, fallbackStatus] = proposalEls[0].sendAnchor.afterNodes[0].children;
      await fallbackBtn.click();
      assert.equal(fallbackStatus.children.length, 1);
      assert.equal(fallbackStatus.children[0].tagName, 'INPUT');
      assert.equal(fallbackStatus.children[0].readOnly, true);
      assert.equal(fallbackStatus.children[0].value, url + '?ref=send_idea_cinema#cinema');
    }
  }
});

test('All 12 idea QR cards exist, are linked, and decode to unique bot sources', () => {
  const html = read('guides/' + ideas + '/index.html');
  const sections = [...html.matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.equal(sections.length, 12);
  const seen = new Set();
  for (const [, id, body] of sections) {
    assert.ok(body.includes(`href="cards/${id}.png"`), id);
    assert.ok(body.includes(`download="vibesmena-idea-${id}.png"`), id);
    const png = readFileSync(`guides/${ideas}/cards/${id}.png`);
    const decoded = decodeQrV4MFromPng(png);
    const expectedSource = `i_idea_card_${id}`;
    assert.match(expectedSource, /^[a-z0-9_-]{1,64}$/);
    assert.equal(decoded, `${bot}?start=${expectedSource}`, id);
    assert.ok(!seen.has(decoded), decoded);
    seen.add(decoded);
  }
});

test('Shared ideas offer a direct bot action before any copy or forward step', () => {
  const page = 'guides/' + ideas + '/';
  const html = read(page + 'index.html');
  const sections = [...html.matchAll(/<section class="proposal" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.equal(sections.length, 12);
  for (const [, id, body] of sections) {
    const start = body.match(/<nav class="idea-start"[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(start && start.index < body.indexOf('class="use-text"'), id);
    const action = start[1].match(/<a class="after-copy"[^>]*>/)?.[0];
    assert.ok(action && action.includes('href="' + bot + '"') && !action.includes('hidden'), id);
    assert.ok(start[1].includes('href="https://t.me/vibesmena"') && start[1].includes('подписка'), id);
    const card = site + '/' + page + 'cards/' + id + '.png';
    for (const path of [page + 'index.md', 'llms-full.txt']) {
      const match = read(path).split('\n').filter(line => line.includes('](' + card + ')'));
      assert.equal(match.length, 1, path + ' ' + id);
      assert.ok(match[0].startsWith('['), 'Card is a link, not an indented code block: ' + id);
    }
  }
});
