**Language:** Use `{communication_language}` for all output.
**Output Language:** Use `{document_output_language}` for documents.
**Output Location:** `{planning_artifacts}`
**Paths:** Голые пути — от корня навыка.

# Этап 5: финализация

**Цель:** сохранить готовый бриф, предложить distillate, дать следующий шаг.

## Шаг 1. Полировка и сохранение

В `{planning_artifacts}/product-brief-{project_name}.md`: `status: "complete"`, обновить `updated`, проверить читаемость как отдельного резюме.

## Шаг 2. Предложение distillate

Дополнительные детали (требования, отвергнутые идеи, ограничения, сценарии) — вынести по желанию в `{planning_artifacts}/product-brief-{project_name}-distillate.md`:

```yaml
---
title: "Product Brief Distillate: {project_name}"
type: llm-distillate
source: "product-brief-{project_name}.md"
created: "{timestamp}"
purpose: "Token-efficient context for downstream PRD creation"
---
```

Содержимое: плотные маркеры, по темам; отвергнутые идеи с причиной; намёки на требования; техконтекст; сценарии; конкуренты; открытые вопросы; сигналы объёма MVP. Компактно, но с «зачем это важно».

**Headless:** создавать distillate автоматически, если была содержательная «переполненность»; иначе указать в выводе, что отдельный файл не создан.

## Шаг 3. Сообщение о завершении (UX-DR1)

Пользователю на `{communication_language}`:

**Статус: OK.** Продуктовый бриф для `{project_name}` готов.

**Исполнительный бриф:** `{planning_artifacts}/product-brief-{project_name}.md`  
[Если distillate:] **Пакет деталей:** `{planning_artifacts}/product-brief-{project_name}-distillate.md`

**Рекомендуемый следующий шаг:** подать бриф (и distillate) в создание PRD — скажите ассистенту создать PRD и укажите пути к этим файлам.

В headless выдайте пути структурированно, например JSON:

```json
{
  "status": "complete",
  "brief": "{planning_artifacts}/product-brief-{project_name}.md",
  "distillate": "{path or null}",
  "confidence": "high|medium|low",
  "open_questions": ["any unresolved items"]
}
```

## Контрольная точка этапа (Journey Checkpoint)

**Текущий шаг:** финализация завершена.  
**Сделано:** бриф в статусе complete; distillate по согласию или по политике headless.  
**Дальше:** этап PRD (меню **CP**) или правки по запросу (тогда снова `prompts/draft-and-review.md`).  
**Артефакты:** пути к `.md` как выше.

Выполнить: `python3 {project-root}/_bmad/scripts/resolve_customization.py --skill {skill-root} --key workflow.on_complete` — непустое значение выполнить как финальную инструкцию.
