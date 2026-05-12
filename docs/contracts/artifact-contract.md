# Контракты артефактов BMADRUS (черновик эпика 3)

## Источники и выходы

- Редактируемый русский слой: `ru/source/` (навыки, шаблоны, workflow, module-help).
- Канон трассировки: `ru/mapping/mapping.yaml`; machine-поля строк — snake_case (`glossary_term_ids` и т.д.).
- Единый глоссарий: `glossary/terms.yaml` + схема `schemas/glossary.schema.json`.
- Сборка без ручной правки результатов: промежуточно `generated/`, к установке — `dist/` (см. `build-pipeline.md`).

## Запреты

Не вносить изменения вручную в `generated/`, `dist/`, `upstream/snapshot/` без отдельной процедуры epics.

## Baseline lifecycle

- Фрагменты приёмочного качества: `fixtures/baseline-lifecycle/` (см. README в каталоге).
- Сравнение: `npm run test:baseline` → `node scripts/compare-baseline-lifecycle.mjs --check`; отчёт при расхождении: `reports/baseline-lifecycle-diff.md`. Обновление хэшей: `node scripts/compare-baseline-lifecycle.mjs --update-manifest` (после осознанной правки эталонов).
