# BMADRUS — русская редакция BMAD

Каталог **toolkit** поверх upstream BMAD: установка в целевой проект по allowlist `managed-paths`, защита `_bmad/custom/`, smoke и документация.

**Базовая платформа:** Node.js **≥ 20** (см. `engines` в [`package.json`](./package.json) и контур установки в [`docs/installation.md`](./docs/installation.md)).

## С одной командой (PowerShell)

**Рабочий каталог:** `BMADRUS/` (этот каталог репозитория toolkit).

**Предпосылки:** Node 20+, после `npm install` в этом каталоге.

Узнать версию toolkit и доступные запланированные подкоманды репозиторного CLI:

```powershell
cd "C:\path\to\your\project\BMADRUS"
npm install
npm run bmadrus -- --help
# Тот же entrypoint без npm-скрипта (как в AC 2.1):
# node .\scripts\repo-cli.mjs --help
```

Полная онбординг-документация установки и сценариев в целевом проекте: **[docs/installation.md](./docs/installation.md)**.

## С чего начать

| Документ / команда | Назначение |
|--------------------|------------|
| [architecture.md](./architecture.md) | Решения по rollback, safe zone, форматам |
| [docs/installation.md](./docs/installation.md) | Online/offline-вход, PowerShell-блоки, CLI |
| `npm install` (в этом каталоге) | Зависимости Node 20+ |
| `npm run bmadrus -- --help` | Репозиторный CLI (`validate mapping`, `report drift`, эпик 2) |
| [docs/agents-overview.md](./docs/agents-overview.md) | Карточки агентов (русские имена ↔ роли ↔ upstream) |
| `npm run validate:glossary` | Проверка `terms.yaml`, схемы и русского слоя |
| `npm run validate:glossary:content` | Проверка шаблонов/workflow на терминологию |
| `npm run build:ru` | Сборка `ru/source` → `dist` (после `validate:glossary`) |
| `npm run validate:mapping` | Канон и строки `mapping.yaml` |
| `npm run validate:upstream-lock` | Сверка `upstream/lock.yaml` со snapshot |
| `npm run upstream:update-lock` | Пересчёт lock после процедуры наполнения snapshot |
| `npm run validate:managed-paths` | Проверка манифеста |
| `npm test` | Тесты + интеграция |
| `npm run smoke:install` | Полный локальный smoke (FR21 / NFR1) |

Короткая справка по планированию (PRD, отчёты): [planning-artifacts/](./planning-artifacts/).
