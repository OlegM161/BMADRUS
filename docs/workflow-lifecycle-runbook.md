# Runbook: локализованный жизненный цикл MVP (PRD → архитектура → эпики → реализация)

Цель: воспроизводимый проход ключевых workflow BMADRUS с русским UI-слоем и предсказуемыми артефактами.

## Предпосылки

- Node.js ≥ 20, PowerShell.
- Собранный слой: из корня `BMADRUS`:

```powershell
Set-Location "D:\proj\2026\BMAD\BMADRUS"
npm install
npm run validate:glossary
npm run build:ru
```

- Установка в **фикстурный** проект по вашему runbook установщика (например `npm run apply` с `managed-paths`), без ручной правки `generated/` и `dist/`.

## Ожидаемые пути конфигурации BMAD

В целевом проекте: `_bmad/bmm/config.yaml` — ключи `planning_artifacts`, `implementation_artifacts`, языковые поля.

## 1. Product Brief и PRD (CB / CP)

**Вход:** при необходимости бриф, исследования в `planning_artifacts` или `project_knowledge`.  
**Действие:** в агенте выбрать навыки `bmad-product-brief`, затем `bmad-create-prd`, пройти шаги.  
**Ожидаемый артефакт:** `*prd*.md` под `planning_artifacts`, UTF-8, кириллица.  
**Успех (UX-DR1):** итог шага с явным **OK** и русским пояснением.

```powershell
# Проверка файла после прохода (подставьте корень проекта):
Get-ChildItem -LiteralPath "D:\path\to\fixture\_bmad-output\planning-artifacts" -Filter "*prd*.md" |
  Select-Object -First 1 FullName
```

## 2. Архитектура (CA)

**Вход:** PRD в `planning_artifacts` (согласовано с п. 1).  
**Действие:** `bmad-create-architecture`.  
**Ожидаемый артефакт:** `*architecture*.md` в `planning_artifacts`.  
**Mermaid (UX-DR12):** под каждой диаграммой — краткое текстовое описание.

## 3. Эпики и истории (CE)

**Вход:** PRD и архитектура.  
**Действие:** `bmad-create-epics-and-stories`.  
**Ожидаемый артефакт:** `*epic*.md` (или шард) в `planning_artifacts`, структура по русскому шаблону.

## 4. Implementation quadrant: SS → DS → CR → QQ

Коды меню: **SS**, **DS**, **CR**, **QQ** — не переименовывать.

| Workflow | Навык | Минимальный вход | Артефакт |
|----------|--------|------------------|----------|
| Sprint Status | `bmad-sprint-status` | `implementation_artifacts/sprint-status.yaml` | Обновлённый YAML / отчёт на русском |
| Dev Story | `bmad-dev-story` | Story `ready-for-dev` | Обновлённый story-файл, статус → review по завершении |
| Code Review | `bmad-code-review` | Story в review | Отчёт ревью (markdown) на русском |
| Quick Dev | `bmad-quick-dev` | Задача пользователя | Спека/план изменений на русском |

Рекомендуемый порядок смока: **SS** (актуализировать статус) → **DS** (прогон одной истории) → **CR** → **QQ**.

```powershell
# Быстрая проверка кодировки story после DS:
$p = "D:\path\to\fixture\_bmad-output\implementation-artifacts\1-1-example.md"
[System.IO.File]::ReadAllText($p)
```

## 5. Регресс baseline и NFR2

```powershell
Set-Location "D:\proj\2026\BMAD\BMADRUS"
npm run test:baseline
```

- Отчёт при расхождении: `reports/baseline-lifecycle-diff.md` (секции со стабильными статусами **OK** / **NEEDS WORK** / **BLOCKED**).
- Методика NFR2: `reports/benchmark-nfr2.md`.

## Ошибки CLI/скриптов

Формат сообщений: `BMADRUS_<AREA>_<CODE>:` (см.explanation в `architecture.md`).
