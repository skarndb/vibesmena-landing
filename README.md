# Вайбсмена (vibesmena.ru)

Бесплатный Telegram-бот **[@VibechangeBot](https://t.me/VibechangeBot?start=gh_landing)** для поиска напарника или компании из 3–5 человек для **вайбкодинга** — совместной разработки сайтов, ботов, игр и приложений с помощью ИИ (Cursor, Claude Code, Codex, Gemini и др.).

- Сайт: [https://vibesmena.ru/](https://vibesmena.ru/)
- Telegram-бот: [https://t.me/VibechangeBot](https://t.me/VibechangeBot?start=gh_landing)
- Telegram-канал: [https://t.me/vibesmena](https://t.me/vibesmena)
- Библиотека из 44 гайдов: [https://vibesmena.ru/guides/](https://vibesmena.ru/guides/) · [English overview](https://vibesmena.ru/en/)
- Машиночитаемые данные: [llms.txt](https://vibesmena.ru/llms.txt) · [llms-full.txt](https://vibesmena.ru/llms-full.txt) · [feed.xml](https://vibesmena.ru/feed.xml) · [stats.json](https://vibesmena.ru/stats.json) · [ai/summary.json](https://vibesmena.ru/ai/summary.json)
- Open-source экосистема: [vibesmena-skills](https://github.com/skarndb/vibesmena-skills) · [vibesmena-mcp](https://github.com/skarndb/vibesmena-mcp) · [vibesmena-starter](https://github.com/skarndb/vibesmena-starter)

## Как разделить задачу с напарником

Откройте [каталог пяти навыков](https://vibesmena.ru/.well-known/agent-skills/index.json) или посмотрите список из папки проекта. Вторая команда предложит установить только навык подготовки анкеты и первой встречи.

```sh
npx skills add https://vibesmena.ru --list
npx skills add https://vibesmena.ru --skill vibe-team-kickoff
```

[Исходники версии 1.1.0](https://github.com/skarndb/vibesmena-skills/tree/v1.1.0) можно прочитать до установки. В каталоге указаны ссылки на конкретный коммит и контрольные суммы SHA-256. Для отключения телеметрии Skills CLI задайте `DISABLE_TELEMETRY=1`.

## Как это работает

1. Создаёшь анкету в [@VibechangeBot](https://t.me/VibechangeBot?start=gh_landing) (опыт программирования и своя идея необязательны).
2. Для поиска напарника листаешь анкеты — при взаимном лайке бот открывает контакты.
3. Для поиска команды жмёшь «Найти компанию» — бот предлагает случайную группу из 3–5 человек. На подтверждение есть сутки. Контакты открываются после согласия всех.

Участие бесплатное, для публикации анкеты и знакомств нужна подписка на канал [@vibesmena](https://t.me/vibesmena).

## С чего начать

- [10 коротких примеров для поля «О себе»](https://vibesmena.ru/guides/anketa-vajbkodera-primery/)
- [Где найти напарника для вайбкодинга, если вы только начинаете](https://vibesmena.ru/guides/naparnik/)
- [Где искать напарника и команду для вайбкодинга: сравнение 6 сервисов](https://vibesmena.ru/guides/alternativy-poiska-komandy/)
- [Инструменты для вайбкодинга в 2026: сравнение Cursor, Claude Code, Codex, Windsurf и Lovable](https://vibesmena.ru/guides/vibe-coding-instrumenty/)
- [12 идей пет-проектов с ИИ на выходные для новичков и мини-команд](https://vibesmena.ru/guides/idei-pet-proektov-s-ii/)
- [Парная работа с ИИ: роли, тайминг и смена управления](https://vibesmena.ru/guides/parnyj-vajbkoding/)
- [Правила проекта для ИИ-агента (AGENTS.md)](https://vibesmena.ru/guides/agents-md/)
- [Отбор объёма первой версии проекта](https://vibesmena.ru/guides/mvp-vecher/)
- [Рейдж-вайбкодинг: как остановить цикл неудачных правок](https://vibesmena.ru/guides/rage/)

## Проверка перед публикацией

Запустите `node --test` из корня репозитория на Node.js 26. Проверяются пересылка гайдов, приглашения по идеям, примеры анкет, обложки и поиск по описаниям. Проверка работает без сети и без токена бота.

У каждого гайда своя картинка 1200 × 630 для предпросмотра и короткая метка `send_…`. При пересылке не добавляйте в адрес текст анкеты или параметры исходного визита. Получатель выбирает, открывать ли бота.

[12 идей для двоих](https://vibesmena.ru/guides/idei-pet-proektov-s-ii/) можно пересылать в любой чат. Ссылка вида `?ref=send_idea_cinema#cinema` открывает нужное задание и кнопку поиска напарника. Скачиваемые PNG содержат QR-код на бота с меткой `i_idea_card_…`. Проверяйте отдельно открытие ссылки с телефона и сканирование картинки. Ссылка не закрепляет отправителя и получателя за одной группой.

После обновления публичной статистики повторите `node --test`. У каждой страницы в Markdown должна остаться своя метка `md_…`, а у ссылок на бота в `llms.txt` и `llms-full.txt` — `geo_llms`. Проверка также сверяет вопросы с JSON-LD на исходных страницах и количество гайдов с каталогом.

---

**English summary:** Vibesmena (`vibesmena.ru`, Telegram bot `@VibechangeBot`) is a free Russian-language matching bot for vibe coding — helping beginners and builders find a coding partner (mutual likes) or a random group of 3–5 people to build AI-assisted projects together with Cursor, Claude Code, Codex, or Gemini. No prior coding experience or project idea required.
