# Проверка доступности витрины (UX-DR14)

## Scope

Статические файлы в каталоге `BMADRUS/showcase/` (`index.html`, `status.html`, `showcase.css`).

## Локальный прогон

Из корня `BMADRUS/`:

```bash
npm install
npm run check:a11y
```

Реализация: **`axe-core`** (сборка `axe.min.js`) внутри **jsdom**, без браузера и без `@axe-core/cli`. Политика релиза: **0 нарушений с уровнем `critical` или `serious`**; прочие уровни не блокируют gate. Allowlist при необходимости — в changelog и согласовании, не скрывать в коде проверки.

## CI

Рекомендуется отдельный шаг после установки зависимостей; при необходимости объединить с `npm run release-check` через переменную `BMADRUS_RELEASE_CHECK_INCLUDE_A11Y=1` (если включено в пайплайне).
