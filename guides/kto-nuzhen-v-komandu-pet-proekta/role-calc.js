// Pure client-side pet-project role & gap calculator. Never sends or stores user selections.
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

  /** @type {Record<string, {title: string, shortHave: string, shortNeed: string, task: string}>} */
  const ROLES = {
    logic: {
      title: 'Логика и сборка с ИИ',
      shortHave: 'логику и сборку с ИИ',
      shortNeed: 'сборку логики с ИИ',
      task: 'Собрать рабочий прототип и крайние случаи (`src/`).',
    },
    ui: {
      title: 'Экран, макет и тексты',
      shortHave: 'экран и тексты',
      shortNeed: 'экран и тексты',
      task: 'Сделать понятные подписи, порядок блоков и адаптивность 320 px (`styles/`).',
    },
    qa: {
      title: 'Проверка на телефоне и тесты',
      shortHave: 'проверку и тесты',
      shortNeed: 'проверку на телефоне',
      task: 'Прогнать пустой ввод, длинный текст и баги (`test/`).',
    },
    demo: {
      title: 'Сценарий, примеры и демо',
      shortHave: 'сценарий и демо',
      shortNeed: 'сценарий и демо',
      task: 'Подготовить 3 вымышленных примера, README и 60-сек показ (`demo/`).',
    },
  };

  /** @type {Record<string, {label: string, invitePrefix: string}>} */
  const PROJECTS = {
    web: { label: 'Веб-сервис на выходные', invitePrefix: 'Делаю с ИИ небольшой веб-сервис на выходные.' },
    bot: { label: 'Telegram-бот', invitePrefix: 'Собираю с ИИ полезного Telegram-бота.' },
    game: { label: 'Мини-игра в браузере', invitePrefix: 'Собираю с ИИ мини-игру в браузере.' },
    hackathon: { label: 'Проект на онлайн-хакатон', invitePrefix: 'Собираю команду на онлайн-хакатон с ИИ.' },
  };

  /** @type {Record<string, {label: string, inviteSeek: string}>} */
  const SIZES = {
    pair: { label: 'Пара (2 человека)', inviteSeek: 'Ищу напарника 1-на-1 на' },
    team: { label: 'Мини-команда (3–5 человек)', inviteSeek: 'Ищу компанию 3–5 человек на' },
  };

  const ROLE_ORDER = ['logic', 'ui', 'qa', 'demo'];

  /**
   * @param {{project: string, size: string, have: string[]}} state
   */
  function analyzeRoles(state) {
    const project = PROJECTS[state.project] || PROJECTS.web;
    const size = SIZES[state.size] || SIZES.pair;
    const haveSet = new Set(Array.isArray(state.have) ? state.have.filter(k => k in ROLES) : []);
    const covered = ROLE_ORDER.filter(k => haveSet.has(k));
    const missing = ROLE_ORDER.filter(k => !haveSet.has(k));

    let summary = '';
    let invite = '';

    if (covered.length === 0) {
      summary = 'Вы пока не выбрали свою роль — отличный старт без опыта кода: возьмите проверку на телефоне и сценарий, а напарника ищите на сборку с ИИ и экран.';
      invite = `${project.invitePrefix} Без опыта кода, возьму проверку на телефоне и примеры. ${size.inviteSeek} сборку с ИИ и экран. Удобно в выходные МСК.`;
    } else if (missing.length === 0) {
      summary = 'Вы готовы закрыть все 4 роли, но в одиночку легко пропустить ошибки в своих допущениях. Отдайте напарнику проверку на телефоне и независимое демо — так первая версия выйдет быстрее.';
      invite = `${project.invitePrefix} Могу собрать прототип целиком, но ищу живой второй взгляд. ${size.inviteSeek} проверку на телефоне и демо. Удобно в выходные МСК.`;
    } else {
      const missingNames = missing.map(k => ROLES[k].title.toLowerCase()).join(', ');
      summary = `Для формата «${size.label}» в первую очередь не хватает: ${missingNames}. Закрепите за каждым отдельные папки, чтобы не мешать друг другу.`;
      const haveText = covered.map(k => ROLES[k].shortHave).join(' и ');
      const needText = missing.slice(0, 2).map(k => ROLES[k].shortNeed).join(' и ');
      invite = `${project.invitePrefix} Беру ${haveText}. ${size.inviteSeek} ${needText}. Удобно в выходные МСК.`;
    }

    const tableRows = ROLE_ORDER.map(k => {
      const owner = haveSet.has(k) ? 'Вы' : (missing.length === 0 ? 'Напарник (второй взгляд)' : 'Ищем напарника');
      return `| ${ROLES[k].title} | ${owner} | ${ROLES[k].task} |`;
    });

    const markdownTable = [
      `# Роли в проекте: ${project.label} (${size.label})`,
      '',
      '| Роль | Кто отвечает | Задача первого часа |',
      '| --- | --- | --- |',
      ...tableRows,
      '',
      'Подобрать недостающие роли бесплатно (нужна подписка на https://t.me/vibesmena): https://t.me/VibechangeBot?start=tpl_roles',
    ].join('\n');

    return { covered, missing, summary, markdownTable, invite };
  }

  if (typeof globalThis === 'object') {
    /** @type {Record<string, unknown>} */ (globalThis).__vibesmenaRoleCalc = {
      analyzeRoles,
      graphemeCount,
      MAX_INVITE_LEN,
      KEYS: {
        projects: Object.keys(PROJECTS),
        sizes: Object.keys(SIZES),
        roles: ROLE_ORDER,
      },
    };
  }

  if (typeof document === 'undefined') return;
  const rootEl = document.getElementById('role-calc');
  if (!(rootEl instanceof HTMLElement)) return;
  const sumEl = document.getElementById('rc-summary');
  const invEl = document.getElementById('rc-invite');
  const cntEl = document.getElementById('rc-count');
  const mdEl = document.getElementById('rc-md');
  const stEl = document.getElementById('rc-status');
  const copyInvEl = document.getElementById('rc-copy-invite');
  const copyMdEl = document.getElementById('rc-copy-md');
  const resetEl = document.getElementById('rc-reset');

  if (
    !(sumEl instanceof HTMLElement) ||
    !(invEl instanceof HTMLElement) ||
    !(cntEl instanceof HTMLElement) ||
    !(mdEl instanceof HTMLElement) ||
    !(stEl instanceof HTMLElement) ||
    !(copyInvEl instanceof HTMLButtonElement) ||
    !(copyMdEl instanceof HTMLButtonElement) ||
    !(resetEl instanceof HTMLButtonElement)
  ) {
    return;
  }

  /** @type {HTMLElement} */
  const root = rootEl;
  /** @type {HTMLElement} */
  const summaryOut = sumEl;
  /** @type {HTMLElement} */
  const inviteOut = invEl;
  /** @type {HTMLElement} */
  const counter = cntEl;
  /** @type {HTMLElement} */
  const mdOut = mdEl;
  /** @type {HTMLElement} */
  const status = stEl;
  /** @type {HTMLButtonElement} */
  const copyInvBtn = copyInvEl;
  /** @type {HTMLButtonElement} */
  const copyMdBtn = copyMdEl;
  /** @type {HTMLButtonElement} */
  const resetBtn = resetEl;

  root.hidden = false;

  /** @param {string} name */
  function checkedValue(name) {
    const el = root.querySelector(`input[name="${name}"]:checked`);
    return el instanceof HTMLInputElement ? el.value : '';
  }

  function render() {
    const have = [...root.querySelectorAll('input[name="rc_have"]:checked')]
      .filter(el => el instanceof HTMLInputElement)
      .map(el => /** @type {HTMLInputElement} */ (el).value);
    const res = analyzeRoles({
      project: checkedValue('rc_project'),
      size: checkedValue('rc_size'),
      have,
    });
    const len = graphemeCount(res.invite);
    summaryOut.textContent = res.summary;
    inviteOut.textContent = res.invite;
    mdOut.textContent = res.markdownTable;
    counter.textContent = `${len} / ${MAX_INVITE_LEN} знаков`;
    counter.dataset.over = len > MAX_INVITE_LEN ? 'true' : 'false';
    copyInvBtn.disabled = len > MAX_INVITE_LEN;
  }

  root.addEventListener('change', () => {
    status.textContent = '';
    render();
  });

  copyInvBtn.addEventListener('click', async () => {
    const text = inviteOut.textContent || '';
    if (!text || graphemeCount(text) > MAX_INVITE_LEN) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Анкета скопирована — откройте @VibechangeBot и вставьте в поле «О себе».';
    } catch {
      const sel = window.getSelection();
      if (sel) sel.selectAllChildren(inviteOut);
      status.textContent = 'Выделили анкету выше — скопируйте вручную.';
    }
  });

  copyMdBtn.addEventListener('click', async () => {
    const text = mdOut.textContent || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Таблица ролей в Markdown скопирована — отправьте её в общий чат.';
    } catch {
      const sel = window.getSelection();
      if (sel) sel.selectAllChildren(mdOut);
      status.textContent = 'Выделили таблицу выше — скопируйте вручную.';
    }
  });

  resetBtn.addEventListener('click', () => {
    for (const [name, def] of [
      ['rc_project', 'web'],
      ['rc_size', 'pair'],
    ]) {
      const r = root.querySelector(`input[name="${name}"][value="${def}"]`);
      if (r instanceof HTMLInputElement) r.checked = true;
    }
    for (const box of root.querySelectorAll('input[name="rc_have"]')) {
      if (box instanceof HTMLInputElement) box.checked = box.value === 'logic';
    }
    status.textContent = '';
    render();
  });

  render();
})();
