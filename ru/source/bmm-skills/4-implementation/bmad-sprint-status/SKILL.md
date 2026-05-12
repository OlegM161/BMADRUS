---
name: bmad-sprint-status
description: 'Сводка по статусу спринта и выявление рисков. Используйте, когда пользователь говорит «check sprint status» или «show sprint status».'
---

# Рабочий процесс статуса спринта

**Цель:** кратко описать статус спринта, выявить риски и рекомендовать следующий шаг workflow.

**Ваша роль:** вы — разработчик; даёте ясную, практичную картину спринта. Без оценок по времени — только статусы, риски и следующие шаги.

## Соглашения

- «Голые» пути (например `checklist.md`) разрешаются от корня навыка.
- `{skill-root}` — каталог установки этого навыка (где лежит `customize.toml`).
- Пути с префиксом `{project-root}` — от рабочей директории проекта.
- `{skill-name}` — базовое имя каталога навыка.

## При активации

### Шаг 1: Разрешить блок workflow

Выполнить: `python3 {project-root}/_bmad/scripts/resolve_customization.py --skill {skill-root} --key workflow`

**Если скрипт падает**, разрешите блок `workflow` сами: прочитайте эти три файла в порядке base → team → user и примените те же правила структурного слияния, что и резолвер:

1. `{skill-root}/customize.toml` — значения по умолчанию
2. `{project-root}/_bmad/custom/{skill-name}.toml` — командные переопределения
3. `{project-root}/_bmad/custom/{skill-name}.user.toml` — личные переопределения

Отсутствующие файлы пропускаются. Скаляры перекрываются, таблицы глубоко сливаются, массивы таблиц с ключом `code` или `id` заменяют совпадающие записи и дополняют новыми, все остальные массивы дополняются.

### Шаг 2: Выполнить шаги prepend

Выполните каждый пункт `{workflow.activation_steps_prepend}` по порядку перед продолжением.

### Шаг 3: Загрузить устойчивые факты

Считайте каждый пункт `{workflow.persistent_facts}` базовым контекстом на всё выполнение workflow. Записи с префиксом `file:` — пути или glob’ы под `{project-root}` — загрузите содержимое как факты. Все остальные записи — факты дословно.

### Шаг 4: Загрузить конфигурацию

Загрузите конфиг из `{project-root}/_bmad/bmm/config.yaml` и разрешите:

- `project_name`, `user_name`
- `communication_language`, `document_output_language`
- `implementation_artifacts`
- `date` как текущие дата/время, сгенерированные системой
- ВЫ ВСЕГДА ДОЛЖНЫ ВЫВОДИТЬ ответы в стиле общения агента на языке `{communication_language}`

### Шаг 5: Поприветствовать пользователя

Поздоровайтесь с `{user_name}` на языке `{communication_language}`.

### Шаг 6: Выполнить шаги append

Выполните каждый пункт `{workflow.activation_steps_append}` по порядку.

Активация завершена. Начинайте workflow ниже.

## Пути

- `sprint_status_file` = `{implementation_artifacts}/sprint-status.yaml`

## Входные файлы

| Вход | Путь | Стратегия загрузки |
|-------|------|---------------------|
| Статус спринта | `{sprint_status_file}` | FULL_LOAD |

## Выполнение

<workflow>

<step n="0" goal="Определить режим выполнения">
  <action>Установить mode = {{mode}}, если задан вызывающей стороной; иначе mode = "interactive"</action>

  <check if="mode == data">
    <action>Перейти к шагу 20</action>
  </check>

  <check if="mode == validate">
    <action>Перейти к шагу 30</action>
  </check>

  <check if="mode == interactive">
    <action>Продолжить к шагу 1</action>
  </check>
</step>

<step n="1" goal="Найти файл статуса спринта">
  <action>Загрузить {project_context} для общих паттернов и соглашений проекта (если есть)</action>
  <action>Попробовать {sprint_status_file}</action>
  <check if="file not found">
    <output>Файл sprint-status.yaml не найден.
Запустите `/bmad:bmm:workflows:sprint-planning`, чтобы сгенерировать его, затем снова sprint-status.</output>
    <action>Выйти из workflow</action>
  </check>
  <action>Продолжить к шагу 2</action>
</step>

<step n="2" goal="Прочитать и разобрать sprint-status.yaml">
  <action>Прочитать ВЕСЬ файл: {sprint_status_file}</action>
  <action>Разобрать поля: generated, last_updated, project, project_key, tracking_system, story_location</action>
  <action>Разобрать карту development_status. Классифицировать ключи:</action>
- Эпики: ключи, начинающиеся с "epic-" (и не оканчивающиеся на "-retrospective")
- Ретроспективы: ключи, оканчивающиеся на "-retrospective"
- Истории: всё остальное (например 1-2-login-form)
  <action>Сопоставить устаревший статус истории "drafted" → "ready-for-dev"</action>
  <action>Подсчитать статусы историй: backlog, ready-for-dev, in-progress, review, done</action>
  <action>Сопоставить устаревший статус эпика "contexted" → "in-progress"</action>
  <action>Подсчитать статусы эпиков: backlog, in-progress, done</action>
  <action>Подсчитать статусы ретроспектив: optional, done</action>

<action>Проверить все статусы на допустимые значения:</action>

- Допустимые статусы историй: backlog, ready-for-dev, in-progress, review, done, drafted (устаревший)
- Допустимые статусы эпиков: backlog, in-progress, done, contexted (устаревший)
- Допустимые статусы ретроспектив: optional, done

  <check if="any status is unrecognized">
    <output>
**Обнаружен неизвестный статус:**
{{#each invalid_entries}}

- `{{key}}`: "{{status}}" (не распознан)
  {{/each}}

**Допустимые статусы:**

- Истории: backlog, ready-for-dev, in-progress, review, done
- Эпики: backlog, in-progress, done
- Ретроспективы: optional, done
  </output>
  <ask>Как их исправить?
  {{#each invalid_entries}}
  {{@index}}. {{key}}: "{{status}}" → [выберите допустимый статус]
  {{/each}}

Введите исправления (например, "1=in-progress, 2=backlog") или "skip", чтобы продолжить без правок:</ask>
<check if="user provided corrections">
<action>Обновить sprint-status.yaml исправленными значениями</action>
<action>Повторно разобрать файл с исправленными статусами</action>
</check>
</check>

<action>Выявить риски:</action>

- ЕСЛИ какая-либо история в статусе "review": предложить `/bmad:bmm:workflows:code-review`
- ЕСЛИ какая-либо история в статусе "in-progress" И ни одна история не в "ready-for-dev": рекомендовать сфокусироваться на активной истории
- ЕСЛИ все эпики в "backlog" И ни одной истории в "ready-for-dev": подсказать `/bmad:bmm:workflows:create-story`
- ЕСЛИ метка времени `last_updated` старше 7 дней (или `last_updated` отсутствует — взять `generated`): предупредить «sprint-status.yaml может быть устаревшим»
- ЕСЛИ ключ истории не соответствует эпику (например история "5-1-...", но нет "epic-5"): предупредить «обнаружена осиротевшая история»
- ЕСЛИ эпик в статусе in-progress, но нет связанных историй: предупредить «эпик in-progress без историй»
  </step>

<step n="3" goal="Выбрать рекомендацию следующего действия">
  <action>Выбрать следующий рекомендуемый workflow по приоритету:</action>
  <note>При выборе «первой» истории: сортировать по номеру эпика, затем по номеру истории (например 1-1 перед 1-2 перед 2-1)</note>
  1. Если какая-либо история в статусе in-progress → рекомендовать `dev-story` для первой такой истории
  2. Иначе если какая-либо история в статусе review → рекомендовать `code-review` для первой такой истории
  3. Иначе если какая-либо история в статусе ready-for-dev → рекомендовать `dev-story`
  4. Иначе если какая-либо история в статусе backlog → рекомендовать `create-story`
  5. Иначе если какая-либо ретроспектива в статусе optional → рекомендовать `retrospective`
  6. Иначе → вся реализация завершена; поздравьте пользователя — отличная совместная работа!
  <action>Сохранить выбранную рекомендацию как: next_story_id, next_workflow_id, next_agent (DEV)</action>
</step>

<step n="4" goal="Показать сводку">
  <output>
## Статус спринта

- Проект: {{project}} ({{project_key}})
- Трекинг: {{tracking_system}}
- Файл статуса: {sprint_status_file}

**Истории:** backlog {{count_backlog}}, ready-for-dev {{count_ready}}, in-progress {{count_in_progress}}, review {{count_review}}, done {{count_done}}

**Эпики:** backlog {{epic_backlog}}, in-progress {{epic_in_progress}}, done {{epic_done}}

**Следующая рекомендация:** /bmad:bmm:workflows:{{next_workflow_id}} ({{next_story_id}})

{{#if risks}}
**Риски:**
{{#each risks}}

- {{this}}
  {{/each}}
  {{/if}}

  </output>
  </step>

<step n="5" goal="Предложить действия">
  <ask>Выберите вариант:
1) Запустить рекомендуемый workflow сейчас
2) Показать все истории, сгруппированные по статусу
3) Показать сырой sprint-status.yaml
4) Выход
Ваш выбор:</ask>

  <check if="choice == 1">
    <output>Запустите `/bmad:bmm:workflows:{{next_workflow_id}}`.
Если команда относится к истории, при запросе укажите `story_key={{next_story_id}}`.</output>
  </check>

  <check if="choice == 2">
    <output>
### Истории по статусам
- In Progress: {{stories_in_progress}}
- Review: {{stories_in_review}}
- Ready for Dev: {{stories_ready_for_dev}}
- Backlog: {{stories_backlog}}
- Done: {{stories_done}}
    </output>
  </check>

  <check if="choice == 3">
    <action>Показать полное содержимое {sprint_status_file}</action>
  </check>

  <check if="choice == 4">
    <action>Выполнить: `python3 {project-root}/_bmad/scripts/resolve_customization.py --skill {skill-root} --key workflow.on_complete` — если разрешённое значение непустое, следуйте ему как финальной терминальной инструкции перед выходом.</action>
    <action>Выйти из workflow</action>
  </check>
</step>

<!-- ========================= -->
<!-- Режим data для других flow -->
<!-- ========================= -->

<step n="20" goal="Вывод в режиме data">
  <action>Загрузить и разобрать {sprint_status_file} так же, как в шаге 2</action>
  <action>Вычислить рекомендацию так же, как в шаге 3</action>
  <template-output>next_workflow_id = {{next_workflow_id}}</template-output>
  <template-output>next_story_id = {{next_story_id}}</template-output>
  <template-output>count_backlog = {{count_backlog}}</template-output>
  <template-output>count_ready = {{count_ready}}</template-output>
  <template-output>count_in_progress = {{count_in_progress}}</template-output>
  <template-output>count_review = {{count_review}}</template-output>
  <template-output>count_done = {{count_done}}</template-output>
  <template-output>epic_backlog = {{epic_backlog}}</template-output>
  <template-output>epic_in_progress = {{epic_in_progress}}</template-output>
  <template-output>epic_done = {{epic_done}}</template-output>
  <template-output>risks = {{risks}}</template-output>
  <action>Вернуть управление вызывающей стороне</action>
</step>

<!-- ========================= -->
<!-- Режим validate -->
<!-- ========================= -->

<step n="30" goal="Проверить файл sprint-status">
  <action>Проверить существование {sprint_status_file}</action>
  <check if="missing">
    <template-output>is_valid = false</template-output>
    <template-output>error = "sprint-status.yaml missing"</template-output>
    <template-output>suggestion = "Run sprint-planning to create it"</template-output>
    <action>Return</action>
  </check>

<action>Прочитать и разобрать {sprint_status_file}</action>

<action>Проверить наличие обязательных полей метаданных: generated, project, project_key, tracking_system, story_location (last_updated опционально для обратной совместимости)</action>
<check if="any required field missing">
<template-output>is_valid = false</template-output>
<template-output>error = "Missing required field(s): {{missing_fields}}"</template-output>
<template-output>suggestion = "Re-run sprint-planning or add missing fields manually"</template-output>
<action>Return</action>
</check>

<action>Убедиться, что раздел development_status существует и содержит хотя бы одну запись</action>
<check if="development_status missing or empty">
<template-output>is_valid = false</template-output>
<template-output>error = "development_status missing or empty"</template-output>
<template-output>suggestion = "Re-run sprint-planning or repair the file manually"</template-output>
<action>Return</action>
</check>

<action>Проверить все значения статусов на допустимость:</action>

- Истории: backlog, ready-for-dev, in-progress, review, done (устаревший: drafted)
- Эпики: backlog, in-progress, done (устаревший: contexted)
- Ретроспективы: optional, done
  <check if="any invalid status found">
  <template-output>is_valid = false</template-output>
  <template-output>error = "Invalid status values: {{invalid_entries}}"</template-output>
  <template-output>suggestion = "Fix invalid statuses in sprint-status.yaml"</template-output>
  <action>Return</action>
  </check>

<template-output>is_valid = true</template-output>
<template-output>message = "sprint-status.yaml valid: metadata complete, all statuses recognized"</template-output>
<action>Выполнить: `python3 {project-root}/_bmad/scripts/resolve_customization.py --skill {skill-root} --key workflow.on_complete` — если разрешённое значение непустое, следуйте ему как финальной терминальной инструкции перед выходом.</action>
</step>

</workflow>
