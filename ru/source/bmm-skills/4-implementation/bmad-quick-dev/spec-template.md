---
title: '{title}'
type: 'feature' # feature | bugfix | refactor | chore
created: '{date}'
status: 'draft' # draft | ready-for-dev | in-progress | in-review | done
context: [] # опционально: пути с префиксом `{project-root}/` к стандартам/докам проекта для агента-исполнителя. Кратко — только то, чего нет в теле спеки.
---

<!-- Цель: 900–1300 токенов. Выше 1600 — высокий риск «протухания» контекста.
     Не перегружайте «как именно» — границы и примеры вместо пошаговой реализации.
     Сквозные истории (DB+BE+UI) — в ОДНОМ файле.
     ВАЖНО: при заполнении шаблона удалите все HTML-комментарии. -->

<frozen-after-approval reason="намерение под контролем человека — не менять без пересогласования">

## Intent

<!-- Что сломано или отсутствует и почему это важно. Затем высокоуровневый подход — «что», не «как». -->

**Problem:** ONE_TO_TWO_SENTENCES

**Approach:** ONE_TO_TWO_SENTENCES

## Boundaries & Constraints

<!-- Три уровня: Always = инварианты. Ask First = решения только с человеком. Never = запреты и вне scope. -->

**Always:** INVARIANT_RULES

**Ask First:** DECISIONS_REQUIRING_HUMAN_APPROVAL
<!-- Агент: если срабатывает любой из пунктов — HALT и спросить пользователя. -->

**Never:** NON_GOALS_AND_FORBIDDEN_APPROACHES

## I/O & Edge-Case Matrix

<!-- Если осмысленных сценариев ввода/вывода нет — УДАЛИТЕ СЕКЦИЮ ЦЕЛИКОМ. Не пишите «N/A» или «None». -->

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| HAPPY_PATH | INPUT | OUTCOME | N/A |
| ERROR_CASE | INPUT | OUTCOME | ERROR_HANDLING |

</frozen-after-approval>

## Code Map

<!-- Заполняет агент на этапе планирования. Аннотированные пути снижают «слепой» поиск по коду. -->

- `FILE` -- ROLE_OR_RELEVANCE
- `FILE` -- ROLE_OR_RELEVANCE

## Tasks & Acceptance

<!-- Задачи: путь в обратных кавычках — действие — обоснование. Предпочтительно одна задача на файл. -->
<!-- Если есть I/O Matrix — включите задачу на unit-тесты крайних случаев. -->
<!-- AC — поведение уровня системы, не дублируйте строки матрицы. -->

**Execution:**
- [ ] `FILE` -- ACTION -- RATIONALE

**Acceptance Criteria:**
- Given PRECONDITION, when ACTION, then EXPECTED_RESULT

## Spec Change Log

<!-- Только дополнение. Заполняется шагом 04 при циклах ревью. Старые записи не менять и не удалять.
     Каждая запись: что за finding, что исправили, какого плохого состояния избегаем, KEEP (что сохранить при переделке).
     Пусто до первого loopback bad_spec. -->

## Design Notes

<!-- Если подход тривиален — УДАЛИТЕ СЕКЦИЮ. Не пишите «N/A». -->
<!-- Обоснование и золотые примеры только для нетривиальных мест. Примеры 5–10 строк. -->

DESIGN_RATIONALE_AND_EXAMPLES

## Verification

<!-- Если нет сборки, тестов или линта — УДАЛИТЕ СЕКЦИЮ. -->
<!-- Как агент сам проверяет работу. Предпочтительно команды CLI. Без CLI — что смотреть вручную. -->

**Commands:**
- `COMMAND` -- expected: SUCCESS_CRITERIA

**Manual checks (if no CLI):**
- WHAT_TO_INSPECT_AND_EXPECTED_STATE
