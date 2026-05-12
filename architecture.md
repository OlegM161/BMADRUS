---
stepsCompleted:
  - step-01-init
  - step-02-context
  - step-03-starter
  - step-04-decisions
  - step-05-patterns
  - step-06-structure
  - step-07-validation
  - step-08-complete
inputDocuments:
  - BMADRUS/planning-artifacts/prd.md
  - BMADRUS/planning-artifacts/prd-validation-report.md
  - BMADRUS/planning-artifacts/product-brief-bmad-ru-toolkit-distillate.md
  - BMADRUS/planning-artifacts/product-brief-bmad-ru-toolkit.md
workflowType: 'architecture'
project_name: 'BMADRUS'
user_name: 'Oleg'
date: '2026-05-11'
lastStep: 8
status: 'complete'
completedAt: '2026-05-11'
---

# Архитектурный документ решений

_Документ создаётся совместно пошаговым архитектурным discovery; разделы добавляются по мере фиксации решений._

## Анализ контекста проекта

### Обзор требований

**Функциональные требования**

Проект описывает русскую редакцию BMAD как устанавливаемый toolkit, а не форк методологии. По смыслу требования группируются в четыре зоны:

- **Дистрибуция и установка:** CLI из приватного источника, статический overlay, идемпотентность, откат, сохранение пользовательского `_bmad/custom/`.
- **Локализация и сборка AOT:** заранее подготовленные русские тексты промптов и шаблонов, единый глоссарий, русские имена агентов, локализованный терминальный интерфейс и справка.
- **Исполнение процессов:** локализация MVP-контура жизненного цикла: Product Brief / PRD, архитектура, эпики и истории, Dev Story, ревью кода, статус спринта, Quick Dev.
- **Валидация и сопровождение:** проверки в CI (Markdown, TOML, глоссарий), обнаружение расхождений с upstream, smoke-установка в чистый проект, эталонные артефакты.

Архитектурная задача — отделить upstream BMAD от русского слоя, зафиксировать таблицу соответствия «артефакт upstream → артефакт ru» и дать воспроизводимый путь установки и обновления без ручной правки установленной папки `_bmad` в каждом проекте.

**Нефункциональные требования**

На архитектуру в первую очередь влияют:

- Быстрая и идемпотентная установка overlay.
- В рантайме не тратить токены на перевод: локализация делается на этапе сборки / AOT.
- CI должен укладываться в разумное время для статических проверок репозитория редакции.
- Синхронизация с upstream описана в runbook и блокируется чеклистом перед выпуском.
- Кириллица должна стабильно работать в Markdown, TOML, YAML и выводе CLI на Windows, macOS и Linux.
- Локализованные промпты не добавляют скрытой телеметрии, сбора персональных данных и утечек кода сверх настроенного провайдера LLM.

**Масштаб и сложность**

- Основной домен: инструменты для разработчиков, AI-assisted delivery, toolkit локализации.
- Уровень сложности: средний.
- Оценка числа архитектурных компонентов: семь.

Ожидаемые строительные блоки:

1. Репозиторий-источник истины `BMADRUS`.
2. Таблица соответствия артефактов upstream.
3. Конвейер сборки локализации / AOT.
4. Механизм установки статического overlay и отката.
5. Контроль качества терминологии и глоссария.
6. Набор CI и smoke-проверок.
7. Runbook выпуска / синхронизации с upstream и журнал изменений локализации.

### Технические ограничения и зависимости

Проект опирается на контракты BMAD:

- `--custom-source` и разрешение custom source из Git или локального пути.
- `.claude-plugin/marketplace.json`, `module.yaml`, `module-help.csv`.
- Структура навыков, workflow и шаблонов BMAD.
- Управляемый установщиком `_bmad/config.toml` — не место для долговечных пользовательских правок.
- Устойчивые переопределения в `_bmad/custom/*.toml`.
- Запрет на перезапись пользовательского `_bmad/custom/` при установке редакции.
- Целевые среды MVP: Cursor IDE и Claude Code.

Открытые вопросы из product brief, которые нужно закрыть в архитектуре:

- Каноническая структура репозитория MVP: форк, отдельный custom module, overlay или генерируемая копия.
- Канонический способ установки MVP: `--custom-source`, локальный путь при разработке, теги Git.
- Минимальное определение «локализован весь BMAD» для первого релиза.
- Владелец языкового ревью и утверждения выпуска.
- Обязательные ворота качества перед тегом релиза.
- Политика: английские технические термины в скобках при первом упоминании или только русские метки по глоссарию.

**Дополнения после Party Mode**

- Выпуск должен явно ссылаться на тег или SHA upstream и иметь таблицу mapping с типами артефакта: overlay, generate, запрет правок 1:1 в upstream.
- Модель репозитория выбирается между subtree, submodule, снимком дерева и форком; критерии — управляемость drift, воспроизводимость diff и простота отката.
- Обязательные артефакты решения: runbook установки / обновления / sync, языковая матрица, описание поверхности CLI, навыков и справки и правил сохранения идентификаторов.
- Контракт custom-source: URL, ref, закреплённый коммит, семантика повторной установки и отката.
- Smoke: чистая установка, повторная установка, откат, разбор конфигов и кириллица в содержимом и в сегменте пути на Windows и Linux.

### Сквозные темы

- **Совместимость с upstream:** минимизировать drift и облегчать принятие изменений основного BMAD.
- **Идемпотентность и откат:** установщик не портит пользовательские настройки и безопасен при повторном запуске.
- **Качество локализации:** глоссарий, естественный русский, без «машинного» перевода и смешанных языков в инструкциях.
- **Кодировка и переносимость CLI:** UTF-8 и кириллица как проверяемые инварианты.
- **Трассируемость:** PRD → архитектура → mapping → проверки CI → чеклист релиза.
- **Безопасность и приватность:** нет скрытой телеметрии и секретов в промптах и скриптах.
- **Сопровождаемость:** ручная редактура для качества допустима, но процесс sync / review / release должен быть воспроизводимым.

## Оценка стартовой технической основы

### Основной технологический домен

BMADRUS — CLI/toolkit repository для локализации BMAD, а не web/mobile/backend приложение. Главная техническая зависимость — совместимость с upstream BMAD installer, custom-source, module manifests, skill/workflow/template structure.

### Рассмотренные варианты

**Вариант 1: лёгкая Node.js-основа, согласованная с upstream BMAD**

Использовать ту же техническую линию, что и upstream BMAD: Node.js `>=20`, `commander` для CLI, `@clack/prompts` для интерактивного терминального UX, `glob`, `yaml`/`js-yaml`, `semver` для обработки файлов, манифестов и версий.

Плюс: минимальный drift относительно BMAD, меньше лишних решений, проще понимать maintainers BMAD и BMADRUS.

Минус: часть структуры репозитория и тестовой обвязки нужно явно спроектировать самим.

**Вариант 2: oclif TypeScript CLI starter**

Актуальная линия oclif 4.x поддерживает генерацию TypeScript CLI через `oclif generate`, даёт структуру команд, hooks, help и plugin-модель.

Плюс: сильная основа для большого расширяемого CLI.

Минус: для MVP BMADRUS это избыточно: основной риск проекта — drift локализации и совместимость с BMAD, а не масштабирование CLI-команд.

**Вариант 3: generic TypeScript starter с Commander/Vitest/tsx/tsup**

Современный чистый TypeScript CLI starter даёт строгую типизацию, bundling и Vitest.

Плюс: хорошая инженерная база для независимого CLI.

Минус: добавляет слой сборки и стек, которого нет в upstream BMAD; для MVP это повышает стоимость sync и сопровождения.

### Выбранная основа: лёгкий Node.js toolkit, согласованный с upstream BMAD

**Обоснование**

Для MVP выбран не внешний starter generator, а явная структура репозитория BMADRUS поверх Node.js-экосистемы upstream BMAD. Это сохраняет архитектурный фокус на главных рисках: mapping upstream→ru, AOT-локализация, install/update/rollback, drift detection, smoke-проверки и качество глоссария.

**Команда инициализации**

```bash
npm init -y
```

Зависимости добавляются только по мере реализации первых историй и по возможности совпадают с upstream BMAD.

**Архитектурные решения, задаваемые стартовой основой**

**Язык и runtime:** Node.js `>=20`, без обязательного TypeScript на MVP.

**CLI:** Commander-style routing, совместимый по духу с upstream BMAD installer.

**Интерактивный терминал:** Clack-style prompts для сценариев install/update, если интерактивность нужна.

**Сборка:** без обязательного bundle-шага на MVP; plain Node scripts предпочтительны, пока не появится требование к отдельному публикуемому CLI binary.

**Тестирование:** первый класс тестов — smoke/install/update/rollback. Unit-тесты добавляются для mapping, glossary validation, manifest parsing и path safety.

**Организация кода:** репозиторий разделяет source localization artifacts, generated/installable artifacts, mapping metadata, glossary, scripts/tools, smoke fixtures, release/runbook docs.

**DX:** первая implementation story должна создать skeleton репозитория, package scripts для проверок и smoke fixture, доказывающий чистую и повторную установку.

## Ключевые архитектурные решения

### Анализ приоритетов решений

**Критические решения, блокирующие реализацию**

- Модель репозитория и доступности upstream.
- Модель поставки: online и offline installation.
- Модель артефактов: исходники локализации, installable output, snapshot upstream, lock/manifest.
- Версионирование связи upstream BMAD и BMADRUS.
- Rollback и идемпотентность установки.
- Минимальные quality gates перед release tag.

**Важные решения, формирующие архитектуру**

- Формат таблицы mapping upstream→ru.
- Правила глоссария и языковой матрицы.
- Структура release bundle.
- Политика portable Node.
- Changelog локализации и upstream-sync log.

### Модель репозитория и доступности upstream

**Решение**

BMADRUS ведётся как отдельный toolkit-репозиторий, а не как основной fork BMAD. Источник правды по оригинальному BMAD остаётся upstream по закреплённому тегу/SHA, но BMADRUS обязан иметь воспроизводимый fallback на случай недоступности upstream.

Для MVP принимается модель: `upstreamRef` + lock/manifest с хешами + snapshot/archive upstream в отдельной зоне или release artifact. Snapshot не является рабочей копией для ручного редактирования, не заменяет upstream и обновляется только sync-скриптом.

**Обоснование**

Полная зависимость от внешнего upstream ломает требование self-service и offline availability. При этом хранение редактируемой копии upstream внутри BMADRUS превращает проект во второй upstream и увеличивает drift. Поэтому snapshot нужен как проверяемый fallback, но не как место разработки.

**Правила**

- Любой snapshot связан с конкретным upstream tag/SHA.
- Snapshot сопровождается manifest/lock-файлом с SHA-256 для контролируемых файлов.
- CI проверяет совпадение snapshot с manifest и отсутствие ручных правок.
- Mapping upstream→ru ссылается на upstream paths и ref, а не на произвольные локальные копии.
- При доступной сети сборка сверяет upstream с lock; при недоступности сети допускает offline fallback только при совпадении хешей snapshot.

### Модель поставки и offline availability

**Решение**

BMADRUS поставляется двумя каналами:

- Online-канал: установка через BMAD `--custom-source`.
- Offline-канал: полный release bundle, достаточный для установки без доступа к интернету.

Offline bundle содержит:

- installable BMADRUS artifacts;
- upstream snapshot по закреплённому тегу/SHA;
- lock/manifest с SHA-256;
- локальный установщик и проверки целостности;
- vendor-кэш или архив npm-зависимостей для установки без сети;
- документацию offline installation;
- лицензии и NOTICE для включённых upstream/npm артефактов.

**Обоснование**

Офлайн-установка критична для корпоративных и закрытых контуров, нестабильных каналов, прокси и сред, где пользователь должен иметь возможность установить продукт без внешних запросов. Это напрямую поддерживает self-service install/update/rollback и снижает риск блокировки внедрения из-за недоступности сети.

**Правила**

- Offline mode не имеет права выполнять сетевые запросы; любые попытки fetch считаются ошибкой smoke-теста.
- Node.js для MVP считается внешней предпосылкой с проверкой версии Node.js `>=20`.
- Portable Node допускается как отдельный вариант после проверки юридики, размера пакета и матрицы поддержки.
- Release bundle является замороженным артефактом CI, не редактируется вручную.
- PR, меняющий installable artifacts без обновления lock/vendor bundle, считается неполным.
- Offline smoke выполняется в среде без DNS/интернета и проверяет установку, повторную установку, rollback и минимальный health-check.

**Влияние**

Это решение влияет на структуру репозитория, release pipeline, CI, documentation, support expectations и acceptance criteria MVP. В следующих шагах нужно детализировать layout bundle, manifest format, sync-script contract и offline smoke fixture.

### Модель артефактов и mapping upstream→ru

**Решение**

Источник истины BMADRUS — редактируемые артефакты локализации, mapping и глоссарий:

- `ru/source/` — русские исходники локализации: тексты навыков, workflow, шагов, шаблонов, README/help и явных переопределений.
- `ru/mapping/` — канонический mapping upstream→ru.
- `glossary/` — единый терминологический источник.

Upstream snapshot хранится или поставляется как read-only fallback по закреплённому SHA. `generated/` и `dist/` являются детерминированным результатом сборки и не редактируются вручную.

Канонический mapping хранится в YAML как человекочитаемый формат для ревью и merge. Табличный CSV/TSV допускается только как производный формат для CI-отчётов и анализа, но не как второй ручной источник истины.

**Минимальные поля mapping**

- `upstream_path` — путь исходного upstream-артефакта.
- `upstream_digest` — SHA-256 файла или bundle на зафиксированном upstream ref.
- `ru_path` — путь русской версии или генерируемого артефакта.
- `status` — `mapped`, `skipped` или `deferred`.
- `skip_reason` — обязательное пояснение для `skipped`.
- `glossary_term_ids` — список терминов глоссария, значимых для артефакта.
- `locale_note` — необязательное пояснение редакторского решения.

**Обоснование**

Разделение `ru/source`, `mapping`, `glossary`, `generated/dist` и upstream snapshot сохраняет одну понятную цепочку трассируемости:

`upstream SHA → mapping → ru/source → generated/dist → release bundle`.

Это уменьшает риск двойных правок, скрытого drift и расхождения терминологии между workflow, help, README и release docs.

**Правила**

- Каждый обязательный upstream artifact должен иметь статус `mapped`, `skipped` или `deferred`.
- `skipped` и `deferred` не являются «дырами»: у каждого должна быть причина и владелец решения.
- `generated/`, `dist/` и upstream snapshot не редактируются вручную; изменения в этих путях допускаются только через build/sync/release job.
- CI блокирует неполный mapping, коллизии ключей, невалидные ссылки на glossary, ручные правки snapshot/generated/dist и рассинхрон output после build.
- Глоссарий является единственным источником терминов; пользовательская документация и release notes должны ссылаться на те же термины.

**Влияние**

Это решение задаёт структуру репозитория, формат ревью PR, CI gates и документацию сопровождения. В следующих шагах нужно описать конкретные схемы `mapping.yaml`, `glossary/terms.yaml`, `manifest.json` и правила сборки `dist`.

### Версионирование, release policy и changelog

**Решение**

Версия BMADRUS связывается с версией upstream BMAD по схеме:

`v<upstream-version>-ru.<n>`

Пример: `v6.6.0-ru.1`.

Release tag BMADRUS обязан фиксировать:

- `upstreamRef` — тег или commit upstream BMAD.
- `upstreamDigest` — контрольная сумма upstream snapshot или bundle.
- `mappingVersion` — версия или digest mapping.
- `bundleDigest` — контрольная сумма итогового online/offline release bundle.
- `glossaryVersion` — версия или digest глоссария.

Changelog локализации разделяется минимум на два потока:

- **Upstream sync:** какие изменения upstream приняты, адаптированы, отложены или отклонены.
- **Localization changes:** переводы, терминология, имена агентов, workflow wording, README/help, mapping.

**Обоснование**

Без явной связи версии BMADRUS с upstream невозможно гарантировать воспроизводимый rollback, аудит релиза и понятное self-service обновление. Раздельный changelog нужен потому, что пользователю важно видеть и изменения исходного BMAD, и редакторские решения русской локализации.

**Release gates**

Release недоступен без:

- актуального manifest/lock;
- online install path;
- полного offline bundle;
- smoke online и smoke offline;
- проверки повторной установки;
- проверки rollback;
- проверки mapping coverage;
- проверки glossary consistency;
- проверки Markdown/TOML/YAML;
- license/NOTICE для включённых upstream/npm артефактов;
- changelog с блоками `Upstream sync` и `Localization changes`.

**Security/update policy**

Если upstream выпускает security fix или критичный compatibility fix, BMADRUS должен выпустить новый релиз на соответствующем upstream ref либо явно зафиксировать deferred decision с причиной, риском и владельцем. Нельзя молча оставлять offline bundle на устаревшем upstream без отражения в changelog/release notes.

**Влияние**

Это решение задаёт формат release metadata, changelog, rollback, support expectations и критерии приёмки для MVP. В следующих шагах нужно определить конкретный файл release manifest и шаблон changelog.

### Rollback, идемпотентность и safety boundaries

**Решение**

Установка BMADRUS работает только по `managed-paths` manifest. Любая запись вне allowlist запрещена. `_bmad/custom/` и пользовательские override-файлы являются read-only safe zone для установщика.

Процесс установки строится как транзакционная цепочка:

1. `preflight` — проверка версии Node.js, целевых путей, прав записи, свободного места, manifest, хешей и safe zones.
2. `plan/dry-run` — построение списка изменений без записи.
3. `backup` — инкрементальный backup только затрагиваемых managed-файлов.
4. `apply` — атомарная запись через временный файл на том же томе, проверка хеша и replace/rename.
5. `verify` — сверка дерева с manifest.
6. `state commit` — запись `installed-manifest.json` только после успешной проверки.

После установки создаётся `installed-manifest.json` с версией, bundle digest, списком файлов, SHA-256, размером и маркером владения. Повторная установка той же версии обязана завершаться пустым или заранее ожидаемым diff.

Rollback восстанавливает только managed-файлы из `backup-manifest`, затем пересчитывает installed state. Частичные состояния и drift после verify считаются ошибкой, а не допустимым предупреждением.

**Обоснование**

Self-service установка и откат создают доверие только при ясных границах безопасности. Идемпотентность без проверки хешей и состояния может скрыть поломку. Rollback безопасен только если перед изменением сохранено состояние затрагиваемых managed-файлов, а custom/user-owned зоны недоступны для перезаписи.

**Правила**

- Установщик не пишет файлы вне manifest/allowlist.
- `_bmad/custom/` read-only для установщика без исключений.
- User-owned файлы не перезаписываются без явного `--force`; для MVP `--force` не является основным сценарием.
- Все JSON/manifest файлы пишутся в UTF-8.
- Пути нормализуются одинаково для Windows/Linux; поведение CRLF/LF фиксируется явно.
- На Windows учитываются блокировки файлов и используется replace-existing семантика только для managed-файлов.
- Ошибки preflight/apply/verify должны быть actionable: шаг, причина, путь, код ошибки, рекомендуемое действие.

**Acceptance smoke**

CI обязан проверять:

- dry-run без записи;
- install в чистый проект;
- reinstall той же версии без неожиданных изменений;
- rollback до зафиксированной точки;
- повторный install после rollback;
- отсутствие записей в `_bmad/custom/`;
- drift-report при локально изменённом managed-файле;
- корректную работу на Windows/Linux для путей и кириллицы.

**Влияние**

Это решение влияет на installer design, manifest format, error handling, CI smoke и пользовательскую документацию. В следующих шагах нужно определить layout state-файлов, формат backup-manifest и список managed paths MVP.

### Quality gates, CI и acceptance criteria MVP

**Решение**

Release pipeline BMADRUS строится как последовательный quality gate:

1. Schema validation.
2. Mapping coverage.
3. Glossary consistency.
4. Build determinism.
5. Online smoke.
6. Offline smoke.
7. Rollback smoke.
8. License/NOTICE check.

Release tag запрещён при любой ошибке уровня release-blocker. Warning допустим только если он явно классифицирован как non-blocking, имеет владельца и зафиксирован в release notes.

**Обязательные отчёты CI**

- `mapping-report` — покрытие upstream→ru, статусы `mapped/skipped/deferred`, сироты, коллизии, причины исключений.
- `glossary-report` — нарушения терминологии, запрещённые термины, missing glossary refs.
- `bundle-manifest` — версии, digest, состав online/offline bundle, upstreamRef, mappingVersion, glossaryVersion.
- `smoke-report` — результаты online install, offline install, reinstall, rollback, reinstall after rollback.
- `license-report` или `NOTICE` — состав включённых upstream/npm артефактов и лицензии.

**Acceptance criteria MVP**

MVP считается архитектурно готовым к реализации, если CI доказывает:

- clean online install через BMAD `--custom-source`;
- clean offline install без сетевых запросов;
- повторную установку без неожиданных изменений;
- rollback до зафиксированной точки;
- повторную установку после rollback;
- резолв и доступность локализованных MVP workflows;
- корректную обработку кириллицы в содержимом и путях;
- отсутствие записей в `_bmad/custom/`;
- наличие baseline generated artifacts для 2–3 эталонных workflow.

**Обоснование**

BMADRUS — не просто набор переведённых файлов, а воспроизводимый toolkit. Поэтому quality gate должен проверять поставку, синхронизацию, локализацию, откат и юридическую готовность как единый релизный контракт.

**Влияние**

Это решение завершает набор core architectural decisions и задаёт вход для следующего шага: implementation patterns. Нужно будет описать конкретные паттерны схем, скриптов, отчётов, smoke fixtures и release bundle layout.

## Паттерны реализации и правила консистентности

### Определённые категории паттернов

**Критические точки конфликтов:** восемь зон, где разные AI-агенты могут принять несовместимые решения:

1. Имена каталогов и файлов.
2. Формат `mapping.yaml`.
3. Формат `glossary/terms.yaml`.
4. Формат `manifest.json` и `installed-manifest.json`.
5. Разделение `source`, `generated`, `dist`, `snapshot`.
6. Формат ошибок CLI и отчётов.
7. Правила build/sync/release scripts.
8. Правила smoke fixtures.

### Naming Patterns

**Каталоги**

- `ru/source/` — редактируемые русские исходники.
- `ru/mapping/` — mapping upstream→ru.
- `glossary/` — терминология.
- `upstream/snapshot/` — read-only upstream fallback.
- `generated/` — промежуточный build output.
- `dist/` — installable/release output.
- `reports/` — CI reports.
- `fixtures/` — smoke/test fixtures.
- `scripts/` — build/sync/install tooling.
- `docs/` — user-facing docs и runbooks.

**Файлы**

- `mapping.yaml` — канонический mapping.
- `terms.yaml` — канонический глоссарий.
- `manifest.json` — release/bundle manifest.
- `installed-manifest.json` — состояние установленной версии.
- `backup-manifest.json` — состояние для rollback.
- `CHANGELOG.md` — changelog с разделами `Upstream sync` и `Localization changes`.
- `NOTICE.md` — лицензии/уведомления для redistributable bundle.

**Имена ключей**

- В YAML/JSON используется `camelCase` для machine-readable полей: `upstreamPath`, `upstreamDigest`, `ruPath`, `glossaryTermIds`.
- В Markdown заголовки и человекочитаемые разделы — на русском языке.

### Structure Patterns

**Разделение источников и output**

- Редактируются только `ru/source/`, `ru/mapping/`, `glossary/`, `docs/`, `scripts/`, `fixtures/`.
- `generated/`, `dist/`, `upstream/snapshot/` не редактируются вручную.
- Любой PR, меняющий generated/snapshot/dist без соответствующего build/sync artifact, считается неконсистентным.

**Mapping**

Каждая запись содержит:

```yaml
- upstreamPath: "src/bmm-skills/..."
  upstreamDigest: "sha256:..."
  ruPath: "ru/source/..."
  status: "mapped"
  glossaryTermIds:
    - "workflow"
    - "agent"
  localeNote: "..."
```

Допустимые `status`: `mapped`, `skipped`, `deferred`.

### Format Patterns

**Manifest**

`manifest.json` всегда содержит:

- `releaseVersion`
- `upstreamRef`
- `upstreamDigest`
- `mappingVersion`
- `glossaryVersion`
- `bundleDigest`
- `createdAt`
- `files[]` с `path`, `sha256`, `size`, `owner`, `mode`

**Installed state**

`installed-manifest.json` содержит только фактически установленные managed files и не включает `_bmad/custom/`.

**CLI errors**

Единый формат ошибки:

```text
BMADRUS_<AREA>_<CODE>: <краткое описание>
Path: <path>
Action: <что сделать пользователю>
```

### Process Patterns

**Build pipeline**

`source + mapping + glossary + upstream snapshot → generated → dist → manifest → reports`.

**Install pipeline**

`preflight → plan/dry-run → backup → apply → verify → state commit`.

**Rollback pipeline**

`preflight → restore from backup-manifest → verify → state commit`.

**Sync pipeline**

`fetch/resolve upstream → snapshot → digest → mapping coverage → report`.

### Enforcement Guidelines

**Все AI-агенты обязаны:**

- Не создавать новые корневые каталоги без добавления их в архитектуру.
- Не редактировать `generated/`, `dist/`, `upstream/snapshot/` вручную.
- Использовать `camelCase` в YAML/JSON и русский язык в Markdown-документах.
- Добавлять новые upstream-артефакты только через `mapping.yaml`.
- Проверять глоссарий при любом изменении текстов локализации.
- Сохранять `_bmad/custom/` как read-only safe zone.
- Любое исключение фиксировать как `skipped/deferred` с причиной.

### Anti-Patterns

- Ручной перевод прямо в `dist/`.
- Второй mapping в CSV как ручной источник истины.
- Snapshot upstream без `upstreamRef` и digest.
- Установка, которая пишет вне managed manifest.
- Rollback, который удаляет пользовательские файлы.
- Offline bundle, который пытается докачать зависимости из интернета.

## Структура проекта и границы компонентов

### Полная структура каталогов проекта

```text
BMADRUS/
├── README.md
├── architecture.md
├── package.json
├── package-lock.json
├── CHANGELOG.md
├── NOTICE.md
├── LICENSES.md
├── .gitignore
├── planning-artifacts/
│   ├── prd.md
│   ├── prd-validation-report.md
│   ├── product-brief-bmad-ru-toolkit.md
│   └── product-brief-bmad-ru-toolkit-distillate.md
├── ru/
│   ├── source/
│   │   ├── core-skills/
│   │   ├── bmm-skills/
│   │   ├── workflows/
│   │   ├── templates/
│   │   ├── module-help/
│   │   └── readme/
│   └── mapping/
│       └── mapping.yaml
├── glossary/
│   └── terms.yaml
├── upstream/
│   ├── upstream.lock.json
│   └── snapshot/
│       └── README.md
├── generated/
│   └── README.md
├── dist/
│   └── README.md
├── manifests/
│   ├── examples/
│   │   ├── manifest.example.json
│   │   ├── installed-manifest.example.json
│   │   └── backup-manifest.example.json
│   └── README.md
├── schemas/
│   ├── mapping.schema.json
│   ├── glossary.schema.json
│   ├── manifest.schema.json
│   ├── installed-manifest.schema.json
│   └── backup-manifest.schema.json
├── scripts/
│   ├── build.mjs
│   ├── sync-upstream.mjs
│   ├── validate.mjs
│   ├── validate-mapping.mjs
│   ├── validate-glossary.mjs
│   ├── make-bundle.mjs
│   ├── install.mjs
│   ├── rollback.mjs
│   └── verify-offline.mjs
├── tests/
│   ├── mapping/
│   ├── glossary/
│   ├── manifest/
│   ├── installer/
│   └── smoke/
├── fixtures/
│   ├── clean/
│   ├── cyrillic/
│   ├── modified-managed/
│   ├── snapshot/
│   └── expected-dist/
├── reports/
│   └── README.md
├── docs/
│   ├── overview.md
│   ├── install-online.md
│   ├── install-offline.md
│   ├── runbooks/
│   │   ├── rollback.md
│   │   └── upstream-sync-runbook.md
│   ├── contracts/
│   │   ├── artifact-contract.md
│   │   └── language-matrix.md
│   └── releases/
│       ├── release-checklist.md
│       └── changelog-template.md
├── .local/
│   └── README.md
└── .github/
    └── workflows/
        ├── quality.yml
        ├── validate-mapping.yml
        ├── rebuild-dist.yml
        ├── smoke-online.yml
        ├── smoke-offline.yml
        └── release.yml
```

### Архитектурные границы

**Граница исходников локализации**

`ru/source/` — единственная ручная зона для русских текстов навыков, workflow, шаблонов, module-help и README/help. Агенты не должны писать русские тексты напрямую в `generated/` или `dist/`.

**Граница трассировки upstream**

`ru/mapping/mapping.yaml` связывает upstream artifact с русским артефактом и статусом. Новые upstream-файлы не попадают в релиз без записи mapping.

**Граница терминологии**

`glossary/terms.yaml` — единственный источник терминов. Документация, локализованные workflow и release notes должны использовать этот глоссарий.

**Граница upstream fallback**

`upstream/snapshot/` — read-only зона, обновляемая только sync job. Snapshot не является местом разработки и не должен изменяться вручную.

**Граница generated/dist**

`generated/` — промежуточный результат сборки. `dist/` — installable/release output. Оба каталога не редактируются вручную, а проверяются build determinism gate.

**Граница runtime state**

`.local/` — gitignored зона для локального состояния, бэкапов и временных файлов. Runtime state не смешивается с `fixtures/`, `reports/` и исходниками.

**Граница отчётов**

`reports/` — место для локальных/CI отчётов, но сами отчёты не являются источником истины и не должны засорять историю git, если не зафиксированы как release artifact.

### Mapping требований к структуре

**FR1–FR4: установка, идемпотентность и rollback**

- `scripts/install.mjs`
- `scripts/rollback.mjs`
- `schemas/manifest.schema.json`
- `schemas/installed-manifest.schema.json`
- `schemas/backup-manifest.schema.json`
- `manifests/examples/`
- `fixtures/clean/`
- `fixtures/modified-managed/`
- `docs/install-online.md`
- `docs/install-offline.md`
- `docs/runbooks/rollback.md`

**FR5–FR8: AOT-локализация, имена агентов, глоссарий, терминальный/help UX**

- `ru/source/`
- `ru/mapping/mapping.yaml`
- `glossary/terms.yaml`
- `schemas/glossary.schema.json`
- `scripts/build.mjs`
- `scripts/validate-glossary.mjs`
- `generated/`
- `docs/contracts/language-matrix.md`

**FR9–FR16: локализованные lifecycle workflow и baseline artifacts**

- `ru/source/workflows/`
- `ru/source/templates/`
- `ru/source/core-skills/`
- `ru/source/bmm-skills/`
- `fixtures/expected-dist/`
- `tests/smoke/`

**FR17–FR21: CI, валидация, drift detection, smoke install**

- `.github/workflows/quality.yml`
- `.github/workflows/validate-mapping.yml`
- `.github/workflows/rebuild-dist.yml`
- `.github/workflows/smoke-online.yml`
- `.github/workflows/smoke-offline.yml`
- `.github/workflows/release.yml`
- `scripts/validate.mjs`
- `scripts/validate-mapping.mjs`
- `scripts/make-bundle.mjs`
- `scripts/verify-offline.mjs`
- `reports/`

**NFR: offline, кириллица, воспроизводимость, лицензии**

- `upstream/`
- `dist/`
- `schemas/`
- `fixtures/cyrillic/`
- `NOTICE.md`
- `LICENSES.md`
- `docs/contracts/artifact-contract.md`
- `docs/releases/release-checklist.md`

### Интеграционные точки и потоки данных

**Build flow**

`upstream/snapshot + ru/mapping + ru/source + glossary → generated → dist → manifest → reports`.

**Sync flow**

`upstreamRef → upstream/snapshot → upstream.lock.json → mapping coverage → mapping-report`.

**Install flow**

`dist bundle → preflight → plan/dry-run → backup → apply → verify → installed-manifest`.

**Rollback flow**

`backup-manifest → restore managed files → verify → installed-manifest`.

**Release flow**

`quality gates → online smoke → offline smoke → rollback smoke → license/NOTICE → release bundle → changelog`.

### Организация документации

`README.md` остаётся короткой входной точкой. Пользовательские инструкции живут в `docs/install-online.md`, `docs/install-offline.md` и `docs/runbooks/rollback.md`. Контракты для maintainers живут в `docs/contracts/`. Release checklist и шаблоны changelog живут в `docs/releases/`.

`planning-artifacts/` содержит внутренние материалы планирования и не должен смешиваться с пользовательской документацией.

### Правила git и локального состояния

- `generated/`, `dist/`, `reports/` и `.local/` должны иметь явную политику в `.gitignore`.
- `.local/` всегда исключён из git.
- `schemas/`, `ru/source/`, `ru/mapping/`, `glossary/`, `scripts/`, `tests/`, `fixtures/` и `docs/` версионируются.
- Generated/release артефакты попадают в git только если для конкретного файла это явно принято как часть release contract; иначе они публикуются как CI/release artifacts.

## Результаты валидации архитектуры

### Проверка связности

**Совместимость решений**

Ключевые решения согласованы: Node.js `>=20`, лёгкая CLI/toolkit-основа, online/offline поставка, upstream snapshot fallback, `ru/source` + `mapping` + `glossary`, `generated/dist`, manifest-based install, rollback/idempotency и CI quality gates работают как единая архитектурная цепочка.

Критической логической дыры не найдено. Оставшиеся gaps относятся к формализации контрактов, а не к отсутствию архитектурного направления.

**Консистентность паттернов**

Паттерны реализации поддерживают архитектурные решения:

- редактируемые источники отделены от output;
- mapping и glossary имеют отдельные зоны ответственности;
- snapshot read-only;
- installer работает только по manifest/allowlist;
- build/install/rollback/sync описаны как проверяемые pipeline.

**Соответствие структуры**

Структура `BMADRUS/` поддерживает все решения: есть зоны для исходников, mapping, glossary, upstream snapshot, generated/dist, manifests/schemas, scripts, tests, fixtures, docs, reports и CI workflows.

### Проверка покрытия требований

**Функциональные требования**

- FR1–FR4 покрыты install/rollback scripts, manifests, docs и smoke fixtures.
- FR5–FR8 покрыты `ru/source`, `glossary`, mapping, build pipeline и language matrix.
- FR9–FR16 покрыты структурой workflow/templates/skills и baseline fixtures.
- FR17–FR21 покрыты CI workflows, validation scripts, reports, bundle manifest и online/offline smoke.

**Нефункциональные требования**

Offline availability, идемпотентность, rollback, UTF-8/кириллица, self-service support и upstream sync покрыты архитектурными решениями и структурой. Security/privacy покрыты запретом скрытой телеметрии, manifest-based install, license/NOTICE и safe zones.

### Проверка готовности реализации

**Полнота решений**

Критические решения задокументированы: repository model, offline bundle, artifact model, versioning, rollback/idempotency, CI gates.

**Полнота структуры**

Проектная структура конкретная и достаточно детальная для первой implementation story.

**Полнота паттернов**

Именование, структура, manifest, mapping, CLI errors, build/install/rollback/sync pipelines и anti-patterns определены.

### Gap Analysis

**Critical gaps:** нет.

**Important gaps**

- Требуется формализовать точные JSON/YAML schemas для `mapping.yaml`, `terms.yaml`, `manifest.json`, `installed-manifest.json`, `backup-manifest.json`.
- Требуется явно определить git policy для `generated/` и `dist`: какие файлы коммитятся, какие публикуются только как release artifacts.

Эти gaps остаются minor только при условии, что первая implementation story явно включает создание схем и `.gitignore`/git policy для generated output. Если первая story этого не включает, оба gaps становятся blocking для безопасной реализации.

**Nice-to-have gaps**

- Шаблоны CLI error catalog.
- Пример release bundle manifest.
- Пример `mapping-report` и `glossary-report`.
- Автообновление диаграмм и контрактов из репозитория.
- Расширенные примеры для редких корпоративных окружений.

### Validation Issues Addressed

После Party Mode усилены следующие пункты:

- Статус `READY WITH MINOR GAPS` подтверждён только при условии, что первая implementation story закрывает schemas и git policy.
- Handoff дополняется Definition of Done для первой implementation story.
- Документационная готовность трактуется как замкнутый контур: README → docs overview → online/offline install → rollback → contracts → release checklist.

### Чеклист полноты архитектуры

**Requirements Analysis**

- [x] Project context thoroughly analyzed
- [x] Scale and complexity assessed
- [x] Technical constraints identified
- [x] Cross-cutting concerns mapped

**Architectural Decisions**

- [x] Critical decisions documented with versions
- [x] Technology stack fully specified
- [x] Integration patterns defined
- [x] Performance considerations addressed

**Implementation Patterns**

- [x] Naming conventions established
- [x] Structure patterns defined
- [x] Communication patterns specified
- [x] Process patterns documented

**Project Structure**

- [x] Complete directory structure defined
- [x] Component boundaries established
- [x] Integration points mapped
- [x] Requirements to structure mapping complete

### Оценка готовности

**Overall Status:** READY WITH MINOR GAPS  
**Confidence Level:** high

**Key Strengths**

- Offline-first поставка и проверяемый fallback upstream.
- Чёткая трассировка upstream→mapping→source→dist.
- Manifest-based installer с rollback и safe zones.
- Quality gates привязаны к PRD и NFR.
- Структура проекта отражает реальные границы реализации, а не generic starter.

**Areas for Future Enhancement**

- Подпись release bundle.
- Portable Node variant.
- Более строгий license scanner.
- Public/community distribution mode.
- Автоматическая генерация отчётов и диаграмм из схем.

### Implementation Handoff

**AI Agent Guidelines**

- Следовать решениям архитектуры как источнику истины.
- Не создавать новые корневые каталоги без обновления архитектуры.
- Не редактировать `generated/`, `dist/`, `upstream/snapshot/` вручную.
- Все исключения фиксировать через mapping status и release notes.
- Любое изменение install/rollback должно иметь smoke coverage.
- При сомнении между удобством и safety boundaries выбирать safety boundaries.

**First Implementation Priority**

Создать skeleton репозитория BMADRUS и закрыть два important gaps:

- `package.json` и Node.js `>=20` scripts;
- `schemas/` для mapping, glossary и manifests;
- `ru/mapping/mapping.yaml`;
- `glossary/terms.yaml`;
- `.gitignore` и git policy для `generated/`, `dist/`, `reports/`, `.local/`;
- базовые `scripts/validate.mjs`, `scripts/build.mjs`, `scripts/sync-upstream.mjs`;
- smoke fixtures `fixtures/clean/`, `fixtures/cyrillic/`, `fixtures/modified-managed/`;
- README/docs overview с online/offline/rollback entry points.

**Definition of Done для первой implementation story**

- Структура каталогов создана в соответствии с архитектурой.
- Все JSON/YAML schemas валидны и подключены к `scripts/validate.mjs`.
- `mapping.yaml` и `terms.yaml` проходят schema validation.
- `.gitignore` явно фиксирует policy для generated/dist/reports/.local.
- `generated/` и `dist/` не редактируются вручную и имеют README с правилами.
- Минимальные fixtures созданы и документированы.
- Локальный `npm run validate` проходит без сетевых запросов.
- Документация содержит краткий путь для online install, offline install и rollback.
