(() => {
  'use strict';

  const STORAGE_KEY = 'vibesmena_src';
  const BOT_PREFIX = 'https://t.me/VibechangeBot';

  function sanitize(raw) {
    return String(raw || '')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 64);
  }

  function mapAiSource(val) {
    if (!val) return '';
    if (val.includes('chatgpt') || val.includes('openai')) return 'geo_chatgpt';
    if (val.includes('perplexity')) return 'geo_perplexity';
    if (val.includes('claude')) return 'geo_claude';
    if (val.includes('gemini')) return 'geo_gemini';
    if (val.includes('deepseek')) return 'geo_deepseek';
    if (val.includes('alice') || val.includes('neuro') || val.includes('ya_ai')) return 'geo_yandex_ai';
    return '';
  }

  function detectFromQuery() {
    let params;
    try {
      params = new URLSearchParams(window.location.search || '');
    } catch {
      return '';
    }
    const utmSource = (params.get('utm_source') || '').trim().toLowerCase();
    const utmContent = (params.get('utm_content') || '').trim().toLowerCase();
    const ref = (params.get('ref') || '').trim().toLowerCase();

    if (utmSource) {
      const ai = mapAiSource(utmSource);
      if (ai) return ai;
      if (utmSource === 'yandex' || utmSource === 'yandex_direct') {
        return sanitize(utmContent ? `yd_${utmContent}` : 'utm_yandex');
      }
      return sanitize(utmContent ? `utm_${utmSource}_${utmContent}` : `utm_${utmSource}`);
    }
    if (ref) {
      const ai = mapAiSource(ref);
      if (ai) return ai;
      return sanitize(`ref_${ref}`);
    }
    return '';
  }

  function detectFromReferrer() {
    const rawRef = document.referrer || '';
    if (!rawRef) return '';
    let host = '';
    try {
      host = new URL(rawRef).hostname.toLowerCase().replace(/^www\./, '');
    } catch {
      return '';
    }
    if (!host || host === 'vibesmena.ru' || host.endsWith('.vibesmena.ru')) return '';

    if (host === 'chatgpt.com' || host.endsWith('.chatgpt.com') || host === 'chat.openai.com' || host === 'openai.com' || host.endsWith('.openai.com')) return 'geo_chatgpt';
    if (host === 'perplexity.ai' || host.endsWith('.perplexity.ai')) return 'geo_perplexity';
    if (host === 'claude.ai' || host.endsWith('.claude.ai')) return 'geo_claude';
    if (host === 'gemini.google.com') return 'geo_gemini';
    if (host === 'deepseek.com' || host.endsWith('.deepseek.com')) return 'geo_deepseek';
    if (host === 'copilot.microsoft.com' || host === 'bing.com' || host.endsWith('.bing.com')) return 'geo_bing';
    if (host === 'ya.ru' || host === 'yandex.ru' || host.endsWith('.yandex.ru') || host === 'yandex.com' || host.endsWith('.yandex.com') || /^yandex\./.test(host)) return 'geo_yandex';
    if (host === 'google.com' || host.endsWith('.google.com') || /^google\./.test(host)) return 'geo_google';
    if (host === 'habr.com' || host.endsWith('.habr.com')) return 'ref_habr';
    if (host === 'vc.ru' || host.endsWith('.vc.ru')) return 'ref_vc';
    if (host === 'dtf.ru' || host.endsWith('.dtf.ru')) return 'ref_dtf';
    if (host === 'pikabu.ru' || host.endsWith('.pikabu.ru')) return 'ref_pikabu';
    if (host === 'github.com' || host.endsWith('.github.com')) return 'ref_github';
    if (host === 'youtube.com' || host.endsWith('.youtube.com') || host === 'youtu.be') return 'ref_youtube';
    if (host === 't.me' || host.endsWith('.t.me')) return 'ref_tg';
    if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'ref_tiktok';
    if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'ref_inst';
    return '';
  }

  function detectFromPath() {
    const path = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    if (path === '/') return 'site_home';
    if (path === '/guides') return 'site_guides';
    const m = path.match(/^\/guides\/([^/]+)$/);
    if (m && m[1]) return sanitize(`guide_${m[1]}`);
    return 'site_home';
  }

  function resolveSource() {
    let external = detectFromQuery() || detectFromReferrer();
    try {
      if (external) {
        window.sessionStorage.setItem(STORAGE_KEY, external);
      } else {
        external = window.sessionStorage.getItem(STORAGE_KEY) || '';
      }
    } catch {
      // sessionStorage may be unavailable in strict privacy contexts
    }
    return sanitize(external || detectFromPath()) || 'site_home';
  }

  function rewriteBotLinks() {
    const src = resolveSource();
    const links = document.querySelectorAll(`a[href^="${BOT_PREFIX}"]`);
    for (const a of links) {
      const href = a.getAttribute('href') || '';
      try {
        const u = new URL(href);
        if (u.hostname.toLowerCase() !== 't.me') continue;
        if (u.pathname.replace(/\/+$/, '') !== '/VibechangeBot') continue;
        if (u.searchParams.has('start')) continue;
        u.searchParams.set('start', src);
        a.setAttribute('href', u.toString());
      } catch {
        if (!href.includes('start=')) {
          a.setAttribute('href', `${BOT_PREFIX}?start=${encodeURIComponent(src)}`);
        }
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', rewriteBotLinks, { once: true });
  } else {
    rewriteBotLinks();
  }
})();
