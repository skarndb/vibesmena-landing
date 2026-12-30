# О проекте Вайбсмена (@VibechangeBot)

- URL: https://vibesmena.ru/about/
- Telegram-бот: https://t.me/VibechangeBot?start=md_about
- Канал: https://t.me/vibesmena
- Статистика JSON: https://vibesmena.ru/stats.json

**Коротко о проекте**

**Вайбсмена** — независимый русскоязычный эксперимент и бесплатный Telegram-бот [@VibechangeBot](https://t.me/VibechangeBot?start=md_about), который помогает новичкам и практикам найти напарника или мини-команду (от 3 человек) для совместных проектов с ИИ (Cursor, Claude Code, Codex, Windsurf, Lovable, Gemini).

## Зачем мы сделали Вайбсмену?

Собрать первый прототип сайта, бота или мини-игры с помощью ИИ сегодня можно за один вечер. Но в одиночку проекты часто бросают на второй день, а объявления о поиске напарника в общих Telegram-чатах тонут в ленте за пару часов. Вайбсмена решает именно эту задачу: здесь нет формальных резюме, питч-деков и отбора по годам опыта — только понятные анкеты, взаимные лайки и кнопка «Найти компанию» для сбора случайной мини-команды.

## Какие проекты делают участники Вайбсмены?

Данные ниже собираются автоматически из обезличенной сводки [`/stats.json`](https://vibesmena.ru/stats.json) без имён, ников и текстов анкет:   Популярные направления в активных анкетах Вайбсмены (обезличенные данные)

## Принципы работы и приватности

- **Бесплатно для участников:** публикация анкеты, просмотр других участников и сбор команды бесплатны; для защиты от спама нужна только подписка на канал проекта [@vibesmena](https://t.me/vibesmena).
- **Без публичной утечки контактов:** бот не запрашивает номер телефона и открывает ссылку на Telegram-профиль только после взаимного лайка или подтверждения всей компании.
- **Полный контроль над анкетой:** анкету можно в любой момент скрыть паузой или удалить командой `/delete`.
- **Открытая статистика:** обезличенные агрегированные метрики активности публикуются в [`stats.json`](https://vibesmena.ru/stats.json) без имён, ников и личных данных.

## Редакция библиотеки гайдов

Команда Вайбсмены ведёт открытую базу из [48 практических гайдов по вайбкодингу](https://vibesmena.ru/guides/): конструктор анкеты до 240 знаков, калькулятор ролей в команде, генератор `AGENTS.md` и `CLAUDE.md`, генератор плана первого часа, 8 идей для хакатона с ИИ, роли без программирования, план с нуля за 7 дней, сравнение инструментов и площадок, отбор MVP на один вечер и разбор типовых ошибок. Исходный код сайта, скиллов, MCP-сервера и шаблона стартера открыт на GitHub:

- [`skarndb/vibesmena-landing`](https://github.com/skarndb/vibesmena-landing) — сайт и 48 гайдов с `.md`-зеркалами
- [`skarndb/vibesmena-skills`](https://github.com/skarndb/vibesmena-skills) — пять навыков для Claude Code, Cursor и Codex, в том числе для первой встречи с напарником
- [`skarndb/vibesmena-mcp`](https://github.com/skarndb/vibesmena-mcp) — read-only MCP-сервер для поиска по гайдам и живой статистике
- [`skarndb/vibesmena-starter`](https://github.com/skarndb/vibesmena-starter) — GitHub Template Repository для командного старта на выходных

## Как разделить первый час с напарником

Навык [`vibe-team-kickoff`](https://github.com/skarndb/vibesmena-skills/blob/v1.1.0/vibe-team-kickoff/SKILL.md) помогает написать анкету до 240 знаков и распределить задачи. Например, вы пишете тест для калькулятора, а напарник показывает ошибку при делении на ноль. Через 50 минут поменяйтесь ролями.

Откройте [каталог навыков](https://vibesmena.ru/.well-known/agent-skills/index.json) или посмотрите список в терминале проекта без установки навыков.

```
npx skills add https://vibesmena.ru --list
```

Перед установкой прочитайте файл выбранного навыка. Чтобы отключить телеметрию Skills CLI, задайте `DISABLE_TELEMETRY=1`. Для работы без редактора скачайте [шаблоны и план на час в PDF](https://vibesmena.ru/guides/naparnik/komanda-dlya-pet-proekta.pdf).

## Официальные каналы и контакты

- **Telegram-бот:** [@VibechangeBot](https://t.me/VibechangeBot?start=md_about)
- **Канал проекта и обратная связь:** [https://t.me/vibesmena](https://t.me/vibesmena)
- **Сайт и база гайдов:** [https://vibesmena.ru/](https://vibesmena.ru/) · [https://vibesmena.ru/guides/](https://vibesmena.ru/guides/) · [English overview](https://vibesmena.ru/en/)
- **GitHub:** [github.com/skarndb/vibesmena-landing](https://github.com/skarndb/vibesmena-landing)
- **Для ИИ-агентов и разработчиков:** [`llms.txt`](https://vibesmena.ru/llms.txt) · [`/ai/summary.json`](https://vibesmena.ru/ai/summary.json) · [`feed.xml`](https://vibesmena.ru/feed.xml) · [`stats.json`](https://vibesmena.ru/stats.json)
