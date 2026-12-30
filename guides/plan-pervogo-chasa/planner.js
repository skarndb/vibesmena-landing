// Pure client-side 60-minute first-hour shift planner. Never sends or stores user text.
(() => {
  const MAX_INVITE_LEN = 240;

  /** @param {string} text */
  function graphemeCount(text) {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const seg = new Intl.Segmenter('ru', { granularity: 'grapheme' });
      return [...seg.segment(text)].length;
    }
    return [...text].length;
  }

  /**
   * @typedef {{
   *   label: string,
   *   defaultTopic: string,
   *   question: (t: string) => string,
   *   cases: string[],
   *   tracks: {pair: [string, string], trio: [string, string, string]},
   *   demo: string,
   *   inviteHead: (t: string, hasTopic: boolean) => string,
   *   inviteRole: string
   * }} FormatSpec
   */

  /** @type {Record<string, FormatSpec>} */
  const FORMATS = {
    pet: {
      label: 'Пет-проект на вечер или выходные',
      defaultTopic: 'мини-сервис на один вечер',
      question: t => `Может ли человек за 30 секунд пройти главный сценарий «${t}» с телефона без подсказок?`,
      cases: [
        'Пустой ввод: кнопка не отправляет пустую форму и показывает понятную подсказку.',
        'Длинный текст (120+ знаков): экран на ширине 320 px не разъезжается вбок.',
        'Повторный клик или обновление страницы: состояние не задваивается.',
      ],
      tracks: {
        pair: [
          'Участник А (`src/app.js`, `index.html`): минимальный рабочий сценарий с ИИ без лишних экранов.',
          'Участник Б (`test/cases.test.js`, `README.md`): проверка 3 крайних случаев на 320 px и короткий запуск.',
        ],
        trio: [
          'Участник А (`src/core.js`): логика главного сценария и обработка ошибок.',
          'Участник Б (`index.html`, `styles/ui.css`): экран, подписи кнопок и мобильная вёрстка 320 px.',
          'Участник В (`test/cases.test.js`, `demo/check.md`): прогон 3 крайних случаев и 30-секундное демо.',
        ],
      },
      demo: 'Меняемся ролями, прогоняем 3 крайних случая без подсказок и решаем, нужна ли вторая смена.',
      inviteHead: (t, has) => has
        ? `Хочу за 60 минут собрать с ИИ: ${t}.`
        : 'Хочу за 60 минут собрать с ИИ небольшой пет-проект.',
      inviteRole: 'Поделим файлы без конфликтов и проверим демо в конце часа.',
    },
    hackathon: {
      label: 'Быстрый старт хакатона (24–48 часов)',
      defaultTopic: 'прототип для демо жюри',
      question: t => `Что именно покажем жюри за 60 секунд по задаче «${t}» на вымышленных данных?`,
      cases: [
        'Один реальный путь от входа до результата без регистрации и внешней базы.',
        'Спорный пример входа (пустой или нестандартный) — вместо падения виден понятный ответ.',
        'Запасной скриншот или локальный JSON на случай обрыва сети во время защиты.',
      ],
      tracks: {
        pair: [
          'Участник А (`src/demo.js`, `index.html`): сквозной рабочий прототип на 3 вымышленных примерах.',
          'Участник Б (`pitch/script.md`, `test/smoke.md`): план 60-секундного демо, проверка на телефоне и проверка правил организаторов.',
        ],
        trio: [
          'Участник А (`src/logic.js`): ядро решения и обработка входных данных.',
          'Участник Б (`index.html`, `styles/app.css`): понятный интерфейс для показа жюри.',
          'Участник В (`pitch/script.md`, `test/smoke.md`): прогон 3 примеров, текст защиты и регистрация команды у организаторов.',
        ],
      },
      demo: 'Делаем пробный прогон 60-секундного демо без подсказок и сверяем дедлайн сдачи у организаторов хакатона.',
      inviteHead: (t, has) => has
        ? `Иду на хакатон с ИИ, идея — ${t}.`
        : 'Собираю команду на хакатон с ИИ.',
      inviteRole: 'В первый час зафиксируем 1 сценарий демо и поделим файлы без конфликтов.',
    },
    study: {
      label: 'Учебная пара (разбор темы на практике)',
      defaultTopic: 'небольшая задача на Python или JS',
      question: t => `Смогут ли оба участника своими словами объяснить решение по теме «${t}»?`,
      cases: [
        'Простой базовый пример, где ответ очевиден вручную до запуска кода.',
        'Граничный случай (ноль, пустой список или неверный формат ввода).',
        'Намеренная маленькая поломка: проверяем, что тест действительно ловит ошибку.',
      ],
      tracks: {
        pair: [
          'Участник А (`src/solution.*`): собирает минимальное решение с ИИ по шагам без «магии».',
          'Участник Б (`test/checks.*`, `notes.md`): пишет 3 проверки, включая граничный случай и заметку с вопросами.',
        ],
        trio: [
          'Участник А (`src/solution.*`): минимальное рабочее решение.',
          'Участник Б (`test/checks.*`): 3 теста, включая поломку на граничном вводе.',
          'Участник В (`notes.md`): разбор непонятных строк и конспект на 5 пунктов.',
        ],
      },
      demo: 'Меняемся ролями: каждый объясняет решение своими словами, ломает одну строку и проверяет, что тест это поймал.',
      inviteHead: (t, has) => has
        ? `Учусь с ИИ, хочу за час разобрать: ${t}.`
        : 'Ищу напарника для учебной смены с ИИ на 60 минут.',
      inviteRole: 'Напишем решение и 3 теста, в конце объясним друг другу без подсказок.',
    },
    nocode: {
      label: 'Прототип с ИИ без опыта кода',
      defaultTopic: 'простая страница с чек-листом',
      question: t => `Понятна ли первая версия «${t}» с экрана телефона человеку без технического опыта?`,
      cases: [
        'Главный заголовок и кнопка видны сразу на экране 320 px без прокрутки вбок.',
        'Нажатие главной кнопки без заполненного поля показывает понятную подсказку.',
        'Все подписи кнопок написаны по-русски и без лишних терминов.',
      ],
      tracks: {
        pair: [
          'Участник А (`app/`): собирает первую версию экрана по промптам в ИИ.',
          'Участник Б (`copy/texts.md`, `qa/mobile-check.md`): готовит 3 вымышленных примера, правит тексты и проверяет на телефоне.',
        ],
        trio: [
          'Участник А (`app/`): сборка рабочего прототипа с ИИ.',
          'Участник Б (`copy/texts.md`): сценарий, заголовки и короткие подписи кнопок.',
          'Участник В (`qa/mobile-check.md`): проверка на телефоне и список из 3–5 конкретных правок.',
        ],
      },
      demo: 'Открываем ссылку на телефоне без подсказок, сверяем 3 проверки и записываем, что чинить дальше.',
      inviteHead: (t, has) => has
        ? `Хочу собрать с ИИ без опыта кода: ${t}.`
        : 'Хочу собрать первый прототип с ИИ без опыта кода.',
      inviteRole: 'За час сделаем 1 экран, пройдём проверку на телефоне и решим про второй шаг.',
    },
  };

  /** @type {Record<string, {label: string, invite: string}>} */
  const SIZES = {
    pair: { label: 'Вдвоём (2 роли)', invite: 'Ищу напарника 1-на-1.' },
    trio: { label: 'Втроём (3 роли)', invite: 'Ищу команду 3–5 человек.' },
  };

  /** @type {Record<string, {label: string, invite: string, syncNote: string}>} */
  const COMMS = {
    call: {
      label: 'Созвон 15 минут в начале + переписка',
      invite: 'Начнём с созвона 15 мин.',
      syncNote: 'Первые 15 минут проговорите голосом, дальше работайте в тишине и сверьтесь в 50-ю минуту.',
    },
    text: {
      label: 'Только переписка в Telegram (без звонков)',
      invite: 'Удобно без звонков в чате.',
      syncNote: 'Договоритесь в 3 коротких сообщениях в чате и скидывайте скриншоты на 25-й и 50-й минуте.',
    },
  };

  /** @param {string} raw */
  function cleanTopic(raw) {
    return String(raw || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[.!?\s]+$/g, '');
  }

  /**
   * @param {{format: string, size: string, comm: string, topic?: string}} state
   */
  function composePlan(state) {
    const fmt = FORMATS[state.format] || FORMATS.pet;
    const sizeKey = state.size === 'trio' ? 'trio' : 'pair';
    const size = SIZES[sizeKey];
    const comm = COMMS[state.comm] || COMMS.call;
    const custom = cleanTopic(state.topic || '');
    const topic = custom || fmt.defaultTopic;
    const tracks = fmt.tracks[sizeKey];

    return [
      `# План первого часа (60 минут): ${topic}`,
      '',
      `- Формат: ${fmt.label}`,
      `- Состав: ${size.label}`,
      `- Связь: ${comm.label}`,
      '',
      '## 0–10 мин · Один проверяемый вопрос',
      `- [ ] Главный вопрос смены: ${fmt.question(topic)}`,
      `- [ ] ${comm.syncNote}`,
      '',
      '## 10–25 мин · Три крайних случая до кода',
      ...fmt.cases.map(c => `- [ ] ${c}`),
      '',
      '## 25–50 мин · Параллельная работа (непересекающиеся файлы)',
      ...tracks.map(t => `- [ ] ${t}`),
      '',
      '## 50–60 мин · Смена ролей и приёмка',
      `- [ ] ${fmt.demo}`,
      '',
      '---',
      'Собрано в генераторе плана: https://vibesmena.ru/guides/plan-pervogo-chasa/?ref=tpl_hourplan',
      'Найти напарника или команду 3–5 человек (бесплатно, нужна подписка на https://t.me/vibesmena): https://t.me/VibechangeBot?start=tpl_hourplan',
    ].join('\n');
  }

  /**
   * @param {{format: string, size: string, comm: string, topic?: string}} state
   */
  function composeInvite(state) {
    const fmt = FORMATS[state.format] || FORMATS.pet;
    const sizeKey = state.size === 'trio' ? 'trio' : 'pair';
    const size = SIZES[sizeKey];
    const comm = COMMS[state.comm] || COMMS.call;
    const custom = cleanTopic(state.topic || '');
    return [
      fmt.inviteHead(custom, Boolean(custom)),
      fmt.inviteRole,
      size.invite,
      comm.invite,
    ].join(' ');
  }

  if (typeof globalThis === 'object') {
    /** @type {Record<string, unknown>} */ (globalThis).__vibesmenaShiftPlanner = {
      composePlan,
      composeInvite,
      graphemeCount,
      MAX_INVITE_LEN,
      KEYS: {
        formats: Object.keys(FORMATS),
        sizes: Object.keys(SIZES),
        comms: Object.keys(COMMS),
      },
    };
  }

  if (typeof document === 'undefined') return;
  const rootEl = document.getElementById('planner');
  if (!(rootEl instanceof HTMLElement)) return;
  const mdEl = document.getElementById('planner-md');
  const inviteEl = document.getElementById('planner-invite');
  const countEl = document.getElementById('planner-count');
  const statusEl = document.getElementById('planner-status');
  const topicEl = document.getElementById('planner-topic');
  const copyMdEl = document.getElementById('planner-copy-md');
  const downloadMdEl = document.getElementById('planner-download-md');
  const copyInviteEl = document.getElementById('planner-copy-invite');
  const resetEl = document.getElementById('planner-reset');

  if (
    !(mdEl instanceof HTMLElement) ||
    !(inviteEl instanceof HTMLElement) ||
    !(countEl instanceof HTMLElement) ||
    !(statusEl instanceof HTMLElement) ||
    !(topicEl instanceof HTMLInputElement) ||
    !(copyMdEl instanceof HTMLButtonElement) ||
    !(downloadMdEl instanceof HTMLButtonElement) ||
    !(copyInviteEl instanceof HTMLButtonElement) ||
    !(resetEl instanceof HTMLButtonElement)
  ) {
    return;
  }

  /** @type {HTMLElement} */
  const root = rootEl;
  /** @type {HTMLElement} */
  const mdOut = mdEl;
  /** @type {HTMLElement} */
  const inviteOut = inviteEl;
  /** @type {HTMLElement} */
  const counter = countEl;
  /** @type {HTMLElement} */
  const status = statusEl;
  /** @type {HTMLInputElement} */
  const topicInput = topicEl;
  /** @type {HTMLButtonElement} */
  const copyMdBtn = copyMdEl;
  /** @type {HTMLButtonElement} */
  const downloadMdBtn = downloadMdEl;
  /** @type {HTMLButtonElement} */
  const copyInviteBtn = copyInviteEl;
  /** @type {HTMLButtonElement} */
  const resetBtn = resetEl;

  root.hidden = false;

  /** @param {string} name */
  function checkedValue(name) {
    const el = root.querySelector(`input[name="${name}"]:checked`);
    return el instanceof HTMLInputElement ? el.value : '';
  }

  function currentState() {
    return {
      format: checkedValue('p_format'),
      size: checkedValue('p_size'),
      comm: checkedValue('p_comm'),
      topic: topicInput.value,
    };
  }

  function render() {
    const state = currentState();
    const plan = composePlan(state);
    const invite = composeInvite(state);
    const len = graphemeCount(invite);
    const over = len > MAX_INVITE_LEN;

    mdOut.textContent = plan;
    inviteOut.textContent = invite;
    counter.textContent = over
      ? `${len} / ${MAX_INVITE_LEN} · сократите на ${len - MAX_INVITE_LEN}`
      : `${len} / ${MAX_INVITE_LEN} знаков`;
    counter.dataset.over = over ? 'true' : 'false';
    copyInviteBtn.disabled = over;
    if (over) {
      status.textContent = 'Сократите поле темы, чтобы приглашение поместилось в 240 знаков.';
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

  copyMdBtn.addEventListener('click', async () => {
    const text = mdOut.textContent || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'План в Markdown скопирован — отправьте его в общий чат перед стартом.';
    } catch {
      const sel = window.getSelection();
      if (sel) sel.selectAllChildren(mdOut);
      status.textContent = 'Выделили план выше — скопируйте вручную и отправьте напарнику.';
    }
  });

  downloadMdBtn.addEventListener('click', () => {
    const text = mdOut.textContent || '';
    if (!text) return;
    const blob = new Blob([text + '\n'], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'shift-plan.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = 'Файл shift-plan.md сохранён локально из вашего браузера.';
  });

  copyInviteBtn.addEventListener('click', async () => {
    const text = inviteOut.textContent || '';
    if (!text || graphemeCount(text) > MAX_INVITE_LEN) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Приглашение скопировано — вставьте его в @VibechangeBot или отправьте в чат.';
    } catch {
      const sel = window.getSelection();
      if (sel) sel.selectAllChildren(inviteOut);
      status.textContent = 'Выделили приглашение выше — скопируйте вручную.';
    }
  });

  resetBtn.addEventListener('click', () => {
    for (const [name, def] of [
      ['p_format', 'pet'],
      ['p_size', 'pair'],
      ['p_comm', 'call'],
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
