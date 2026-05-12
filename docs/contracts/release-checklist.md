# Чеклист релиза (Эпик 5)

## Единая команда quality gates (история 5.1)

Перед тегом релиза из корня **`BMADRUS/`**:

```bash
npm run release-check
```

Скрипт последовательно прогоняет ворота FR17–FR19, **FR22** (release-manifest), NFR4 (markdown) и измеряет время каждого шага и сравнивает сумму с бюджетом **NFR3** (по умолчанию **120 с**; см. `BMADRUS_RELEASE_CHECK_BUDGET_SEC`). Итог в stdout и при необходимости в `reports/readiness-report.md`.

**Коды выхода:** `0` — успех; `1` — ошибка gate; `2` — превышен бюджет NFR3 без ошибок gate. После первого ERROR следующие ворота помечаются **BLOCKED** (не запускаются).

**Зависимости:** для `release-check` / `check:a11y` / `lint:markdown` нужны devDependencies. В CI используйте **`npm ci` без `--omit=dev`** (или эквивалент с полным деревом `node_modules`).

**CI / агент:** рабочий каталог — **`BMADRUS/`**, Node **≥ 20**, переменные по необходимости:

- `BMADRUS_RELEASE_CHECK_BUDGET_SEC` — лимит суммарного времени шагов (секунды).
- `BMADRUS_RELEASE_CHECK_INCLUDE_BASELINE=1` — дополнительно `npm run test:baseline` (учитывается в бюджете).
- `BMADRUS_RELEASE_CHECK_INCLUDE_A11Y=1` — дополнительно `npm run check:a11y` (витрина `showcase/`).
- `BMADRUS_READINESS_REPORT=0` — не записывать `reports/readiness-report.md`.

Релизный CI выполняет полный контур: `npm ci`, `npm test`, `npm run build:ru`, `npm run notice:generate`, `npm run make:bundle`, `BMADRUS_BUNDLE_DIGEST=<sha256 reports/bmadrus-offline-bundle-*.tgz> npm run release:metadata`, `npm run release-check`, `npm run smoke:install`.

После расширения `mapping.yaml` под новые пути upstream: заполнить только нужные файлы в `upstream/snapshot` из каталога **`bmad-release/`** репозитория и **`ru/source`** (bundled), затем пересчитать lock и дайджесты:

```bash
npm run snapshot:populate-from-mapping
npm run upstream:update-lock
npm run sync:mapping-digests-from-lock
```

Полный снимок всего `bmad-release` в snapshot без сужения по mapping раздувает `lock.yaml` и даёт `unmapped_lock_path` в отчёте drift.

Upstream sync runbook: см. **`BMADRUS/docs/workflow-lifecycle-runbook.md`** (если ведётся в репозитории).

## Smoke, метаданные, журнал, NOTICE (FR21–FR22, 5.2–5.4)

- `npm run smoke:install` пишет **`reports/smoke-report-<version>.md`** и JSON в stdout только перед завершением процесса. Сценарий **«Чистая offline-установка из release bundle»** должен иметь результат **PASS**; smoke берёт самодостаточный `reports/bmadrus-offline-bundle-*.tgz`, распаковывает его и запускает `package/scripts/install-cli.mjs` без копирования зависимостей из рабочего дерева.
- Канон полей релиза: **`npm run release:metadata`** → `reports/release-manifest.json` (схема `schemas/release-manifest.schema.json`). Перед тегом задать при необходимости `BMADRUS_RELEASE_VERSION`, `BMADRUS_BUNDLE_DIGEST`.
- Журнал: **`CHANGELOG.md`** — разделы **Upstream sync** / **Localization changes** / **Security**.
- Юридическая прозрачность npm: **`npm run notice:generate`** → `NOTICE.md` (production deps и версии из **package-lock.json**). Иммутабельный offline bundle — по `npm run make:bundle`: итоговый `reports/bmadrus-offline-bundle-<version>.tgz` содержит распакованный toolkit, production `node_modules` и `bundle-manifest.json` (см. `reports/bundle-layout.md`).

## Глоссарий и контент (FR8)

- На **release-ветке** и в **CI релиза** проверка терминологии обязана выполняться в **строгом** режиме:
  - переменная окружения **`BMADRUS_GLOSSARY_STRICT=1`**, и/или флаг **`--strict`** у `scripts/validate-glossary.mjs`;
  - команда контентной зоны (шаблоны, workflow): **`npm run validate:glossary:content`** в том же режиме строгости.
- В **dev/feature** ветках допускаются предупреждения по **`--content-only`** без `strict` (см. история 3.5) — **не** использовать такой режим как единственный gate перед тегом релиза.

Точка интеграции в CI будет добавлена в эпике 5 вместе с агрегатором quality gates; здесь зафиксировано **требование к семантике** строгих ворот.

## Эталоны lifecycle (FR16)

- После изменения русских шаблонов планирования/спринта прогнать `npm run test:baseline` и при смене эталонов обновить `fixtures/baseline-lifecycle/*` по процедуре из `fixtures/baseline-lifecycle/README.md`.
