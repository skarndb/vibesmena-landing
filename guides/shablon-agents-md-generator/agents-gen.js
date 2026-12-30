// Pure client-side AGENTS.md / CLAUDE.md generator for AI coding teams. Never sends or stores user text.
(() => {
  /** @type {Record<string, {filename: string, headingNote: string}>} */
  const TARGETS = {
    agents: {
      filename: 'AGENTS.md',
      headingNote: 'Общий файл инструкций для Codex, Cursor, Windsurf и Gemini.',
    },
    claude: {
      filename: 'CLAUDE.md',
      headingNote: 'Файл инструкций для Claude Code в корне репозитория.',
    },
    both: {
      filename: 'AGENTS.md',
      headingNote: 'Единый `AGENTS.md` (в `CLAUDE.md` добавьте одну строку `@AGENTS.md`, чтобы не дублировать правила).',
    },
  };

  /** @type {Record<string, {label: string, checks: string[], pair: [string, string], trio: [string, string, string]}>} */
  const STACKS = {
    web: {
      label: 'Статический сайт / веб-инструмент (HTML, CSS, JS)',
      checks: [
        'node --check src/*.js',
        'node --test',
        'git diff --check',
      ],
      pair: [
        'Участник А (`index.html`, `src/app.js`): основной сценарий и логика.',
        'Участник Б (`styles/app.css`, `test/app.test.mjs`, `README.md`): вёрстка, тесты и инструкция запуска.',
      ],
      trio: [
        'Участник А (`src/core.js`): чистая логика без привязки к DOM.',
        'Участник Б (`index.html`, `styles/app.css`): интерфейс и адаптивность 320 px.',
        'Участник В (`test/app.test.mjs`, `README.md`): тесты 3 крайних случаев и демо.',
      ],
    },
    node: {
      label: 'Node.js / TypeScript сервис',
      checks: [
        'npm run typecheck',
        'npm test',
        'git diff --check',
      ],
      pair: [
        'Участник А (`src/service.ts`, `src/cli.ts`): бизнес-логика и входная точка.',
        'Участник Б (`test/*.test.mjs`, `README.md`): регрессионные тесты и примеры запуска.',
      ],
      trio: [
        'Участник А (`src/core.ts`): ядро расчётов и модели данных.',
        'Участник Б (`src/api.ts`): обработчики и проверка входных параметров.',
        'Участник В (`test/*.test.mjs`, `README.md`): интеграционные тесты и документация.',
      ],
    },
    python: {
      label: 'Python-скрипт / мини-утилита',
      checks: [
        'python3 -m py_compile src/*.py',
        'pytest -q',
        'git diff --check',
      ],
      pair: [
        'Участник А (`src/main.py`): основная логика и CLI-интерфейс.',
        'Участник Б (`tests/test_main.py`, `README.md`): автотесты на вымышленных данных и описание.',
      ],
      trio: [
        'Участник А (`src/core.py`): чистые функции и обработка ошибок.',
        'Участник Б (`src/io_layer.py`): загрузка/экспорт файлов и CLI.',
        'Участник В (`tests/test_main.py`, `README.md`): фикстуры, крайние случаи и запуск.',
      ],
    },
    bot: {
      label: 'Telegram-бот (с имитацией API в тестах)',
      checks: [
        'npm run typecheck',
        'npm test',
        'git diff --check',
      ],
      pair: [
        'Участник А (`src/bot.ts`, `src/store.ts`): сценарии сообщений и временное хранилище.',
        'Участник Б (`test/bot.test.mjs`, `README.md`): тесты на вымышленных анкетах без боевого токена.',
      ],
      trio: [
        'Участник А (`src/bot.ts`): обработчики команд и кнопок.',
        'Участник Б (`src/store.ts`): хранение и очистка временных данных.',
        'Участник В (`test/bot.test.mjs`, `README.md`): имитация Telegram API и документация.',
      ],
    },
  };

  /** @param {string} raw */
  function cleanName(raw) {
    return String(raw || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * @param {{target: string, stack: string, team: string, secrets: boolean, diff: boolean, mobile: boolean, project?: string}} state
   */
  function composeFilename(state) {
    return (TARGETS[state.target] || TARGETS.agents).filename;
  }

  /**
   * @param {{target: string, stack: string, team: string, secrets: boolean, diff: boolean, mobile: boolean, project?: string}} state
   */
  function composeRules(state) {
    const target = TARGETS[state.target] || TARGETS.agents;
    const stack = STACKS[state.stack] || STACKS.web;
    const teamKey = state.team === 'trio' ? 'trio' : 'pair';
    const name = cleanName(state.project || '') || 'Наш пет-проект с ИИ';
    const tracks = stack[teamKey];

    const rules = [
      '- Перед началом кода проговорить 1 проверяемый сценарий и 3 крайних случая.',
      '- После двух неудачных попыток починки остановиться, откатить лишнее и переформулировать задачу.',
    ];
    if (state.diff) {
      rules.push('- Менять только файлы своей зоны; перед коммитом читать весь `git diff`.');
    }
    if (state.secrets) {
      rules.push('- Не хранить токены, ключи, `.env`, боевые базы и личные данные в репозитории; тестировать только на вымышленных данных.');
    }
    if (state.mobile) {
      rules.push('- Проверять экран на ширине 320 px (без горизонтальной прокрутки) и пустой ввод.');
    }

    return [
      `# ${target.filename} — ${name}`,
      '',
      target.headingNote,
      '',
      '## Стек и команды проверки',
      `- Стек: ${stack.label}`,
      '- Перед сдачей ветки обязательно запустить:',
      '```sh',
      ...stack.checks,
      '```',
      '',
      `## Зоны ответственности (${teamKey === 'trio' ? 'команда 3–5 человек' : 'пара 2 человека'})`,
      'Не редактируйте чужие файлы без договорённости в чате:',
      ...tracks.map(t => `- ${t}`),
      '',
      '## Ограничения для ИИ-агентов',
      ...rules,
      '',
      '## Приёмка в конце смены',
      '- Поменяться ролями и проверить главный сценарий без подсказок голосом.',
      '- Зафиксировать в PR или чате: что сделано, какими командами проверено и что осталось за рамками смены.',
      '',
      '---',
      'Шаблон собран в генераторе Вайбсмены: https://vibesmena.ru/guides/shablon-agents-md-generator/?ref=tpl_agentsgen',
      'Найти напарника или мини-команду 3–5 человек (бесплатно, нужна подписка на https://t.me/vibesmena): https://t.me/VibechangeBot?start=tpl_agentsgen',
    ].join('\n');
  }

  if (typeof globalThis === 'object') {
    /** @type {Record<string, unknown>} */ (globalThis).__vibesmenaAgentsGen = {
      composeRules,
      composeFilename,
      KEYS: {
        targets: Object.keys(TARGETS),
        stacks: Object.keys(STACKS),
        teams: ['pair', 'trio'],
      },
    };
  }

  if (typeof document === 'undefined') return;
  const rootEl = document.getElementById('agents-gen');
  if (!(rootEl instanceof HTMLElement)) return;
  const outEl = document.getElementById('ag-output');
  const fileEl = document.getElementById('ag-filename');
  const statusEl = document.getElementById('ag-status');
  const projectEl = document.getElementById('ag-project');
  const copyEl = document.getElementById('ag-copy');
  const downloadEl = document.getElementById('ag-download');
  const resetEl = document.getElementById('ag-reset');
  const secEl = document.getElementById('ag-secrets');
  const diffEl = document.getElementById('ag-diff');
  const mobEl = document.getElementById('ag-mobile');

  if (
    !(outEl instanceof HTMLElement) ||
    !(fileEl instanceof HTMLElement) ||
    !(statusEl instanceof HTMLElement) ||
    !(projectEl instanceof HTMLInputElement) ||
    !(copyEl instanceof HTMLButtonElement) ||
    !(downloadEl instanceof HTMLButtonElement) ||
    !(resetEl instanceof HTMLButtonElement) ||
    !(secEl instanceof HTMLInputElement) ||
    !(diffEl instanceof HTMLInputElement) ||
    !(mobEl instanceof HTMLInputElement)
  ) {
    return;
  }

  /** @type {HTMLElement} */
  const root = rootEl;
  /** @type {HTMLElement} */
  const out = outEl;
  /** @type {HTMLElement} */
  const fileBadge = fileEl;
  /** @type {HTMLElement} */
  const status = statusEl;
  /** @type {HTMLInputElement} */
  const projectInput = projectEl;
  /** @type {HTMLButtonElement} */
  const copyBtn = copyEl;
  /** @type {HTMLButtonElement} */
  const downloadBtn = downloadEl;
  /** @type {HTMLButtonElement} */
  const resetBtn = resetEl;
  /** @type {HTMLInputElement} */
  const secretsBox = secEl;
  /** @type {HTMLInputElement} */
  const diffBox = diffEl;
  /** @type {HTMLInputElement} */
  const mobileBox = mobEl;

  root.hidden = false;

  /** @param {string} name */
  function checkedValue(name) {
    const el = root.querySelector(`input[name="${name}"]:checked`);
    return el instanceof HTMLInputElement ? el.value : '';
  }

  function currentState() {
    return {
      target: checkedValue('ag_target'),
      stack: checkedValue('ag_stack'),
      team: checkedValue('ag_team'),
      secrets: secretsBox.checked,
      diff: diffBox.checked,
      mobile: mobileBox.checked,
      project: projectInput.value,
    };
  }

  function render() {
    const state = currentState();
    const filename = composeFilename(state);
    out.textContent = composeRules(state);
    fileBadge.textContent = filename;
    downloadBtn.textContent = `Скачать ${filename}`;
  }

  root.addEventListener('change', () => {
    status.textContent = '';
    render();
  });
  projectInput.addEventListener('input', () => {
    status.textContent = '';
    render();
  });

  for (const chip of root.querySelectorAll('.chip[data-project]')) {
    chip.addEventListener('click', () => {
      projectInput.value = chip.getAttribute('data-project') || '';
      status.textContent = '';
      render();
    });
  }

  copyBtn.addEventListener('click', async () => {
    const text = out.textContent || '';
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = `Файл ${fileBadge.textContent} скопирован — положите его в корень репозитория.`;
    } catch {
      const sel = window.getSelection();
      if (sel) sel.selectAllChildren(out);
      status.textContent = 'Выделили текст выше — скопируйте его вручную в корень репозитория.';
    }
  });

  downloadBtn.addEventListener('click', () => {
    const text = out.textContent || '';
    if (!text) return;
    const filename = fileBadge.textContent || 'AGENTS.md';
    const blob = new Blob([text + '\n'], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = `Файл ${filename} сохранён локально из вашего браузера.`;
  });

  resetBtn.addEventListener('click', () => {
    for (const [name, def] of [
      ['ag_target', 'agents'],
      ['ag_stack', 'web'],
      ['ag_team', 'pair'],
    ]) {
      const radio = root.querySelector(`input[name="${name}"][value="${def}"]`);
      if (radio instanceof HTMLInputElement) radio.checked = true;
    }
    secretsBox.checked = true;
    diffBox.checked = true;
    mobileBox.checked = true;
    projectInput.value = '';
    status.textContent = '';
    render();
  });

  render();
})();
