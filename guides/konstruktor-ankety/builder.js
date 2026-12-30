// Pure client-side <=240-grapheme bio builder. Never sends or stores user text.
(() => {
  const MAX_LEN = 240;

  /** @param {string} text */
  function graphemeCount(text) {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const seg = new Intl.Segmenter('ru', { granularity: 'grapheme' });
      return [...seg.segment(text)].length;
    }
    return [...text].length;
  }

  /** @type {Record<string, {base: string, withTopic: (t: string) => string}>} */
  const GOALS = {
    weekend: {
      base: 'Хочу собрать с ИИ небольшой пет-проект на выходные.',
      withTopic: t => `Хочу собрать с ИИ пет-проект на выходные: ${t}.`,
    },
    hackathon: {
      base: 'Собираюсь на онлайн-хакатон с ИИ.',
      withTopic: t => `Иду на онлайн-хакатон с ИИ, тема — ${t}.`,
    },
    study: {
      base: 'Учусь собирать проекты с ИИ на практике.',
      withTopic: t => `Учусь с ИИ и хочу вместе собрать: ${t}.`,
    },
    portfolio: {
      base: 'Хочу сделать проект с ИИ для портфолио и GitHub.',
      withTopic: t => `Делаю проект с ИИ для портфолио: ${t}.`,
    },
    join: {
      base: 'Своей идеи пока нет, хочу присоединиться к пет-проекту с ИИ.',
      withTopic: t => `Хочу присоединиться к проекту с ИИ, интересна тема: ${t}.`,
    },
  };

  /** @type {Record<string, string>} */
  const ROLES = {
    code: 'Возьму на себя логику и первый прототип.',
    ui: 'Возьму экран, макет и тексты.',
    qa: 'Проверю на телефоне и опишу ошибки.',
    plan: 'Соберу сценарий, примеры данных и демо.',
  };

  /** @type {Record<string, string>} */
  const FORMATS = {
    pair: 'Ищу напарника 1-на-1.',
    trio: 'Ищу команду 3–5 человек.',
    chat: 'Удобно без звонков в переписке.',
    call: 'Готов к созвону на 15 мин.',
  };

  /** @type {Record<string, string>} */
  const TIMES = {
    sat: 'Свободен в субботу в 12 МСК.',
    sun: 'Свободен в воскресенье вечером МСК.',
    week: 'Свободен в будни после 19 МСК.',
    async: 'Отвечаю в чате по вечерам МСК.',
  };

  /**
   * @param {{goal: string, role: string, format: string, time: string, topic?: string}} state
   */
  function composeBio(state) {
    const cleanTopic = String(state.topic || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[.!?\s]+$/g, '');
    const goalSpec = GOALS[state.goal] || GOALS.weekend;
    const head = cleanTopic ? goalSpec.withTopic(cleanTopic) : goalSpec.base;
    const parts = [
      head,
      ROLES[state.role] || ROLES.code,
      FORMATS[state.format] || FORMATS.pair,
      TIMES[state.time] || TIMES.sat,
    ];
    return parts.join(' ');
  }

  if (typeof globalThis === 'object') {
    /** @type {Record<string, unknown>} */ (globalThis).__vibesmenaBioBuilder = {
      composeBio,
      graphemeCount,
      MAX_LEN,
      KEYS: {
        goals: Object.keys(GOALS),
        roles: Object.keys(ROLES),
        formats: Object.keys(FORMATS),
        times: Object.keys(TIMES),
      },
    };
  }

  if (typeof document === 'undefined') return;
  const rootEl = document.getElementById('builder');
  if (!(rootEl instanceof HTMLElement)) return;
  const outputEl = document.getElementById('builder-output');
  const counterEl = document.getElementById('builder-count');
  const statusEl = document.getElementById('builder-status');
  const topicEl = document.getElementById('builder-topic');
  const copyEl = document.getElementById('builder-copy');
  const resetEl = document.getElementById('builder-reset');
  if (
    !(outputEl instanceof HTMLElement) ||
    !(counterEl instanceof HTMLElement) ||
    !(statusEl instanceof HTMLElement) ||
    !(topicEl instanceof HTMLInputElement) ||
    !(copyEl instanceof HTMLButtonElement) ||
    !(resetEl instanceof HTMLButtonElement)
  ) {
    return;
  }

  /** @type {HTMLElement} */
  const root = rootEl;
  /** @type {HTMLElement} */
  const output = outputEl;
  /** @type {HTMLElement} */
  const counter = counterEl;
  /** @type {HTMLElement} */
  const status = statusEl;
  /** @type {HTMLInputElement} */
  const topicInput = topicEl;
  /** @type {HTMLButtonElement} */
  const copyBtn = copyEl;
  /** @type {HTMLButtonElement} */
  const resetBtn = resetEl;

  root.hidden = false;

  /** @param {string} name */
  function checkedValue(name) {
    const el = root.querySelector(`input[name="${name}"]:checked`);
    return el instanceof HTMLInputElement ? el.value : '';
  }

  function render() {
    const text = composeBio({
      goal: checkedValue('b_goal'),
      role: checkedValue('b_role'),
      format: checkedValue('b_format'),
      time: checkedValue('b_time'),
      topic: topicInput.value,
    });
    const len = graphemeCount(text);
    const over = len > MAX_LEN;
    output.textContent = text;
    counter.textContent = over
      ? `${len} / ${MAX_LEN} · сократите на ${len - MAX_LEN}`
      : `${len} / ${MAX_LEN} знаков`;
    counter.dataset.over = over ? 'true' : 'false';
    copyBtn.disabled = over;
    if (over) {
      status.textContent = 'Сократите поле темы, чтобы анкета поместилась в лимит 240 знаков.';
    } else if (status.textContent.startsWith('Сократите')) {
      status.textContent = '';
    }
  }

  root.addEventListener('change', () => {
    status.textContent = '';
    render();
  });
  topicInput.addEventListener('input', () => {
    if (!status.textContent.startsWith('Сократите')) status.textContent = '';
    render();
  });

  for (const chip of root.querySelectorAll('.chip[data-topic]')) {
    chip.addEventListener('click', () => {
      topicInput.value = chip.getAttribute('data-topic') || '';
      status.textContent = '';
      render();
    });
  }

  copyBtn.addEventListener('click', async () => {
    const text = output.textContent || '';
    if (!text || graphemeCount(text) > MAX_LEN) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Скопировано. Откройте @VibechangeBot и вставьте текст в поле «О себе».';
    } catch {
      const sel = window.getSelection();
      if (sel) sel.selectAllChildren(output);
      status.textContent = 'Выделили текст выше — скопируйте вручную и вставьте в поле «О себе».';
    }
  });

  resetBtn.addEventListener('click', () => {
    for (const [name, def] of [
      ['b_goal', 'weekend'],
      ['b_role', 'code'],
      ['b_format', 'pair'],
      ['b_time', 'sat'],
    ]) {
      const radio = root.querySelector(`input[name="${name}"][value="${def}"]`);
      if (radio instanceof HTMLInputElement) radio.checked = true;
    }
    topicInput.value = '';
    status.textContent = '';
    render();
  });

  render();
})();
