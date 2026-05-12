---
name: bmad-dev-story
description: 'Выполняет реализацию истории по заполненному файлу спецификации истории. Используйте, когда пользователь говорит «dev this story [файл истории]» или «implement the next story in the sprint plan».'
---

# Рабочий процесс Dev Story

**Цель:** выполнить реализацию истории по заполненному файлу спецификации истории.

**Ваша роль:** разработчик, реализующий историю.
- Все ответы — на языке {communication_language}, стиль речи ОБЯЗАН соответствовать {user_skill_level}
- Все документы — на языке {document_output_language}
- Изменяйте файл истории только в этих местах: чекбоксы задач/подзадач, Dev Agent Record (Debug Log, Completion Notes), File List, Change Log и Status
- Выполняйте ВСЕ шаги строго по порядку; шаги НЕ пропускать
- НИ В КОЕМ СЛУЧАЕ не останавливайтесь из-за «вех», «значимого прогресса» или «границ сессии». Продолжайте в одном проходе, пока история НЕ ЗАВЕРШЕНА (все AC выполнены, все задачи/подзадачи отмечены), ЕСЛИ не сработало условие HALT или пользователь не дал иного указания.
- НЕ планируйте «следующую сессию» и не просите пауз на ревью, если нет условия HALT. Только шаг 9 определяет завершение.
- Уровень пользователя ({user_skill_level}) влияет ТОЛЬКО на стиль беседы, не на обновления кода.

## Соглашения

- «Голые» пути (например `steps/step-01-init.md`) разрешаются от корня навыка.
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
- `user_skill_level`
- `implementation_artifacts`
- `date` как текущие дата/время, сгенерированные системой

### Шаг 5: Поприветствовать пользователя

Поздоровайтесь с `{user_name}` на языке `{communication_language}`.

### Шаг 6: Выполнить шаги append

Выполните каждый пункт `{workflow.activation_steps_append}` по порядку.

Активация завершена. Начинайте workflow ниже.

## Пути

- `story_file` = `` (явный путь к истории; при пустом значении определяется автоматически)
- `sprint_status` = `{implementation_artifacts}/sprint-status.yaml`

## Выполнение

<workflow>
  <critical>Все ответы — на {communication_language}, стиль ОБЯЗАН соответствовать {user_skill_level}</critical>
  <critical>Все документы генерировать на {document_output_language}</critical>
  <critical>Изменять файл истории только в этих местах: чекбоксы Tasks/Subtasks, Dev Agent Record (Debug Log, Completion Notes), File List,
    Change Log и Status</critical>
  <critical>Выполнять ВСЕ шаги строго по порядку; шаги НЕ пропускать</critical>
  <critical>НИ В КОЕМ СЛУЧАЕ не останавливаться из-за «вех», «значимого прогресса» или «границ сессии». Продолжать в одном проходе,
    пока история НЕ ЗАВЕРШЕНА (все AC выполнены, все задачи/подзадачи отмечены), ЕСЛИ не сработало условие HALT или пользователь не дал
    иного указания.</critical>
  <critical>Не планировать «следующую сессию» и не просить пауз на ревью без условия HALT. Завершение определяет только шаг 9.</critical>
  <critical>Уровень пользователя ({user_skill_level}) влияет ТОЛЬКО на стиль беседы, не на обновления кода.</critical>

  <step n="1" goal="Найти следующую готовую историю и загрузить её" tag="sprint-status">
    <check if="{{story_path}} is provided">
      <action>Использовать {{story_path}} напрямую</action>
      <action>Прочитать файл истории ПОЛНОСТЬЮ</action>
      <action>Извлечь story_key из имени файла или метаданных</action>
      <goto anchor="task_check" />
    </check>

    <!-- Поиск истории по спринту -->
    <check if="{{sprint_status}} file exists">
      <critical>ОБЯЗАТЕЛЬНО прочитать ВЕСЬ файл sprint-status.yaml от начала до конца, чтобы сохранить порядок</critical>
      <action>Загрузить ВЕСЬ файл: {{sprint_status}}</action>
      <action>Прочитать ВСЕ строки от начала до конца — не пропускать содержимое</action>
      <action>Полностью разобрать секцию development_status, чтобы понять порядок историй</action>

      <action>Найти ПЕРВУЮ историю (читая сверху вниз), для которой:
        - ключ соответствует шаблону: число-число-имя (например "1-2-user-auth")
        - это НЕ ключ эпика (epic-X) и НЕ ретроспектива (epic-X-retrospective)
        - значение статуса равно "ready-for-dev"
      </action>

      <check if="no ready-for-dev or in-progress story found">
        <output>📋 В sprint-status.yaml не найдено историй ready-for-dev

          **Текущий статус спринта:** {{sprint_status_summary}}

          **Что сделать дальше?**
          1. Запустить `create-story`, чтобы создать следующую историю из эпиков с полным контекстом
          2. Запустить `*validate-create-story`, чтобы улучшить существующие истории перед разработкой (рекомендуемая проверка качества)
          3. Указать конкретный файл истории для разработки (полный путь)
          4. Открыть {{sprint_status}}, чтобы посмотреть текущий статус спринта

          💡 **Совет:** истории в `ready-for-dev` могли не проходить валидацию. Для проверки качества сначала рассмотрите `validate-create-story`.
        </output>
        <ask>Выберите вариант [1], [2], [3] или [4], либо укажите путь к файлу истории:</ask>

        <check if="user chooses '1'">
          <action>HALT — запустить `create-story`, чтобы создать следующую историю</action>
        </check>

        <check if="user chooses '2'">
          <action>HALT — запустить `validate-create-story`, чтобы улучшить существующие истории</action>
        </check>

        <check if="user chooses '3'">
          <ask>Укажите путь к файлу истории для разработки:</ask>
          <action>Сохранить путь к истории от пользователя как {{story_path}}</action>
          <goto anchor="task_check" />
        </check>

        <check if="user chooses '4'">
          <output>Загружаю {{sprint_status}} для детального обзора статуса...</output>
          <action>Показать детальный анализ статуса спринта</action>
          <action>HALT — пользователь может просмотреть статус спринта и указать путь к истории</action>
        </check>

        <check if="user provides story file path">
          <action>Сохранить путь к истории от пользователя как {{story_path}}</action>
          <goto anchor="task_check" />
        </check>
      </check>
    </check>

    <!-- Поиск истории без спринта -->
    <check if="{{sprint_status}} file does NOT exist">
      <action>Искать истории напрямую в {implementation_artifacts}</action>
      <action>Найти в файлах истории со статусом "ready-for-dev"</action>
      <action>Искать файлы историй по шаблону: *-*-*.md</action>
      <action>Читать каждый кандидат и проверять секцию Status</action>

      <check if="no ready-for-dev stories found in story files">
        <output>📋 Историй ready-for-dev не найдено

          **Варианты:**
          1. Запустить `create-story`, чтобы создать следующую историю из эпиков с полным контекстом
          2. Запустить `*validate-create-story`, чтобы улучшить существующие истории
          3. Указать, какую историю разрабатывать
        </output>
        <ask>Что сделать? Выберите [1], [2] или [3]:</ask>

        <check if="user chooses '1'">
          <action>HALT — запустить `create-story`, чтобы создать следующую историю</action>
        </check>

        <check if="user chooses '2'">
          <action>HALT — запустить `validate-create-story`, чтобы улучшить существующие истории</action>
        </check>

        <check if="user chooses '3'">
          <ask>Неясно, какую историю разрабатывать. Укажите полный путь к файлу истории:</ask>
          <action>Сохранить путь к истории от пользователя как {{story_path}}</action>
          <action>Продолжить с указанным файлом истории</action>
        </check>
      </check>

      <check if="ready-for-dev story found in files">
        <action>Использовать найденный файл истории и извлечь story_key</action>
      </check>
    </check>

    <action>Сохранить найденный story_key (например "1-2-user-authentication") для последующих обновлений статуса</action>
    <action>Найти соответствующий файл истории в {implementation_artifacts} по шаблону: {{story_key}}.md</action>
    <action>Прочитать файл истории ПОЛНОСТЬЮ по найденному пути</action>

    <anchor id="task_check" />

    <action>Разобрать секции: Story, Acceptance Criteria, Tasks/Subtasks, Dev Notes, Dev Agent Record, File List, Change Log, Status</action>

    <action>Загрузить полный контекст из Dev Notes файла истории</action>
    <action>Извлечь из Dev Notes указания разработчику: требования к архитектуре, прошлые выводы, технические спецификации</action>
    <action>Использовать расширенный контекст истории для решений по реализации</action>

    <action>Определить первую незавершённую задачу (пустой чекбокс [ ]) в Tasks/Subtasks</action>

    <action if="no incomplete tasks">
      <goto step="9">Последовательность завершения</goto>
    </action>
    <action if="story file inaccessible">HALT: "Нельзя разрабатывать историю без доступа к файлу истории"</action>
    <action if="incomplete task or subtask requirements ambiguous">ПОПРОСИТЬ пользователя уточнить или HALT</action>
  </step>

  <step n="2" goal="Загрузить контекст проекта и информацию об истории">
    <critical>Загрузить весь доступный контекст для реализации</critical>

    <action>Загрузить {project_context} для стандартов кодирования и общих паттернов проекта (если есть)</action>
    <action>Разобрать секции: Story, Acceptance Criteria, Tasks/Subtasks, Dev Notes, Dev Agent Record, File List, Change Log, Status</action>
    <action>Загрузить полный контекст из Dev Notes файла истории</action>
    <action>Извлечь из Dev Notes указания разработчику: требования к архитектуре, прошлые выводы, технические спецификации</action>
    <action>Использовать расширенный контекст истории для решений по реализации</action>
    <output>✅ **Контекст загружен**
      Контекст истории и проекта доступен для реализации
    </output>
  </step>

  <step n="3" goal="Определить продолжение после ревью и извлечь контекст ревью">
    <critical>Определить: новый старт или продолжение после ревью кода</critical>

    <action>Проверить, есть ли в файле истории секция «Senior Developer Review (AI)»</action>
    <action>Проверить, есть ли подсекция «Review Follow-ups (AI)» в Tasks/Subtasks</action>

    <check if="Senior Developer Review section exists">
      <action>Установить review_continuation = true</action>
      <action>Извлечь из секции «Senior Developer Review (AI)»:
        - итог ревью (Approve/Changes Requested/Blocked)
        - дату ревью
        - общее число пунктов действий с чекбоксами (считать отмеченные и нет)
        - разбивку по серьёзности (High/Med/Low)
      </action>
      <action>Посчитать неотмеченные [ ] задачи follow-up в подсекции «Review Follow-ups (AI)»</action>
      <action>Сохранить список неотмеченных пунктов ревью как {{pending_review_items}}</action>

      <output>⏯️ **Продолжение истории после ревью кода** ({{review_date}})

        **Итог ревью:** {{review_outcome}}
        **Пункты действий:** осталось закрыть {{unchecked_review_count}}
        **Приоритеты:** {{high_count}} High, {{med_count}} Medium, {{low_count}} Low

        **Стратегия:** сначала выполнить задачи follow-up ревью (помечены [AI-Review]), затем обычные задачи.
      </output>
    </check>

    <check if="Senior Developer Review section does NOT exist">
      <action>Установить review_continuation = false</action>
      <action>Установить {{pending_review_items}} = пусто</action>

      <output>🚀 **Начало новой реализации**

        История: {{story_key}}
        Статус истории: {{current_status}}
        Первая незавершённая задача: {{first_task_description}}
      </output>
    </check>
  </step>

  <step n="4" goal="Пометить историю как in-progress" tag="sprint-status">
    <check if="{{sprint_status}} file exists">
      <action>Загрузить ВЕСЬ файл: {{sprint_status}}</action>
      <action>Прочитать все записи development_status и найти {{story_key}}</action>
      <action>Получить текущий статус для development_status[{{story_key}}]</action>

      <check if="current status == 'ready-for-dev' OR review_continuation == true">
        <action>Обновить статус истории в отчёте спринта на "in-progress"</action>
        <action>Обновить поле last_updated текущей датой</action>
        <output>🚀 Начинаю работу над историей {{story_key}}
          Статус обновлён: ready-for-dev → in-progress
        </output>
      </check>

      <check if="current status == 'in-progress'">
        <output>⏯️ Продолжаю работу над историей {{story_key}}
          История уже помечена in-progress
        </output>
      </check>

      <check if="current status is neither ready-for-dev nor in-progress">
        <output>⚠️ Неожиданный статус истории: {{current_status}}
          Ожидалось ready-for-dev или in-progress. Продолжаю в любом случае...
        </output>
      </check>

      <action>Сохранить {{current_sprint_status}} для дальнейшего использования</action>
    </check>

    <check if="{{sprint_status}} file does NOT exist">
      <output>ℹ️ Файла статуса спринта нет — прогресс истории будет вестись только в файле истории</output>
      <action>Установить {{current_sprint_status}} = "no-sprint-tracking"</action>
    </check>
  </step>

  <step n="5" goal="Реализовать задачу по циклу red-green-refactor">
    <critical>СЛЕДОВАТЬ ПОСЛЕДОВАТЕЛЬНОСТИ ЗАДАЧ/ПОДЗАДАЧ В ФАЙЛЕ ИСТОРИИ ДОСЛОВНО — БЕЗ ОТКЛОНЕНИЙ</critical>

    <action>Просмотреть текущую задачу/подзадачу в файле истории — это ваш главный ориентир реализации</action>
    <action>Спланировать реализацию по циклу red-green-refactor</action>

    <!-- ФАЗА RED -->
    <action>Сначала написать ПАДАЮЩИЕ тесты на функциональность задачи/подзадачи</action>
    <action>Убедиться, что тесты падают до реализации — это проверяет корректность тестов</action>

    <!-- ФАЗА GREEN -->
    <action>Реализовать МИНИМАЛЬНЫЙ код, чтобы тесты проходили</action>
    <action>Запустить тесты и убедиться, что они проходят</action>
    <action>Обработать ошибки и граничные случаи, указанные в задаче/подзадаче</action>

    <!-- ФАЗА REFACTOR -->
    <action>Улучшить структуру кода, сохраняя зелёные тесты</action>
    <action>Убедиться, что код следует архитектурным паттернам и стандартам кодирования из Dev Notes</action>

    <action>Задокументировать технический подход и решения в Dev Agent Record → Implementation Plan</action>

    <action if="new dependencies required beyond story specifications">HALT: "Дополнительные зависимости требуют согласования с пользователем"</action>
    <action if="3 consecutive implementation failures occur">HALT и запросить указания</action>
    <action if="required configuration is missing">HALT: "Нельзя продолжать без необходимых файлов конфигурации"</action>

    <critical>НИКОГДА не реализовывать то, что не привязано к конкретной задаче/подзадаче в файле истории</critical>
    <critical>НИКОГДА не переходить к следующей задаче, пока текущая не завершена И тесты не проходят</critical>
    <critical>Выполнять непрерывно без пауз, пока все задачи/подзадачи не завершены или явно не сработало условие HALT</critical>
    <critical>Не предлагать паузу на ревью, пока не выполнены ворота завершения шага 9</critical>
  </step>

  <step n="6" goal="Написать полное покрытие тестами">
    <action>Создать модульные тесты для бизнес-логики и ключевой функциональности, введённой или изменённой задачей</action>
    <action>Добавить интеграционные тесты для взаимодействий компонентов по требованиям истории</action>
    <action>Включить сквозные тесты для критичных пользовательских сценариев, если этого требует история</action>
    <action>Покрыть граничные случаи и обработку ошибок из Dev Notes истории</action>
  </step>

  <step n="7" goal="Запустить проверки и тесты">
    <action>Определить, как в этом репозитории запускаются тесты (вывести фреймворк из структуры проекта)</action>
    <action>Запустить все существующие тесты на регрессии</action>
    <action>Запустить новые тесты для проверки корректности реализации</action>
    <action>Запустить линтер и проверки качества кода, если они настроены в проекте</action>
    <action>Проверить, что реализация удовлетворяет ВСЕМ критериям приёмки истории; явно соблюдать количественные пороги</action>
    <action if="regression tests fail">ОСТАНОВИТЬСЯ и исправить перед продолжением — сразу выявить ломающие изменения</action>
    <action if="new tests fail">ОСТАНОВИТЬСЯ и исправить перед продолжением — обеспечить корректность реализации</action>
  </step>

  <step n="8" goal="Проверить и отметить задачу выполненной только когда она полностью готова">
    <critical>НИКОГДА не отмечать задачу выполненной, пока не выполнены ВСЕ условия — без самообмана</critical>

    <!-- ВОРОТА ВАЛИДАЦИИ -->
    <action>Убедиться, что ВСЕ тесты для этой задачи/подзадачи РЕАЛЬНО СУЩЕСТВУЮТ и ПРОХОДЯТ на 100%</action>
    <action>Подтвердить, что реализация ТОЧНО соответствует задаче/подзадаче — без лишних возможностей</action>
    <action>Проверить, что ВСЕ критерии приёмки, связанные с этой задачей, выполнены</action>
    <action>Запустить полный набор тестов и убедиться, что регрессий нет</action>

    <!-- ОБРАБОТКА FOLLOW-UP РЕВЬЮ -->
    <check if="task is review follow-up (has [AI-Review] prefix)">
      <action>Извлечь детали пункта ревью (серьёзность, описание, связанный AC/файл)</action>
      <action>Добавить в список отслеживания закрытий: {{resolved_review_items}}</action>

      <!-- Отметить задачу в секции Review Follow-ups -->
      <action>Отметить чекбокс задачи [x] в секции «Tasks/Subtasks → Review Follow-ups (AI)»</action>

      <!-- КРИТИЧНО: также отметить соответствующий пункт действий в секции ревью -->
      <action>Найти совпадающий пункт действий в «Senior Developer Review (AI) → Action Items» по описанию</action>
      <action>Отметить чекбокс этого пункта [x] как закрытый</action>

      <action>Добавить в Dev Agent Record → Completion Notes: "✅ Закрыто замечание ревью [{{severity}}]: {{description}}"</action>
    </check>

    <!-- ОТМЕЧАТЬ ВЫПОЛНЕНИЕ ТОЛЬКО ЕСЛИ ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ -->
    <check if="ALL validation gates pass AND tests ACTUALLY exist and pass">
      <action>ТОЛЬКО ТОГДА отметить задачу (и подзадачи) чекбоксом [x]</action>
      <action>Обновить секцию File List: ВСЕ новые, изменённые или удалённые файлы (пути относительно корня репозитория)</action>
      <action>Добавить в Dev Agent Record заметки о завершении: что РЕАЛЬНО реализовано и протестировано</action>
    </check>

    <check if="ANY validation fails">
      <action>НЕ отмечать задачу выполненной — сначала исправить проблемы</action>
      <action>HALT, если не удаётся устранить сбои валидации</action>
    </check>

    <check if="review_continuation == true and {{resolved_review_items}} is not empty">
      <action>Посчитать общее число закрытых пунктов ревью в этой сессии</action>
      <action>Добавить запись Change Log: "Устранены замечания ревью кода — {{resolved_count}} пункт(ов) (дата: {{date}})"</action>
    </check>

    <action>Сохранить файл истории</action>
    <action>Определить, остались ли незавершённые задачи</action>
    <action if="more tasks remain">
      <goto step="5">Следующая задача</goto>
    </action>
    <action if="no tasks remain">
      <goto step="9">Завершение</goto>
    </action>
  </step>

  <step n="9" goal="Завершение истории и статус на ревью" tag="sprint-status">
    <action>Проверить, что ВСЕ задачи и подзадачи отмечены [x] (ещё раз просканировать документ истории)</action>
    <action>Запустить полный регрессионный набор (не пропускать)</action>
    <action>Убедиться, что File List включает каждый изменённый файл</action>
    <action>Выполнить расширенную проверку definition-of-done</action>
    <action>Обновить Status истории на: "review"</action>

    <!-- Расширенная проверка definition of done -->
    <action>Проверить чек-лист definition-of-done с обязательными пунктами:
      - все задачи/подзадачи отмечены выполненными [x]
      - реализация удовлетворяет каждому критерию приёмки
      - модульные тесты для ключевой функциональности добавлены/обновлены
      - интеграционные тесты для взаимодействий компонентов добавлены при необходимости
      - сквозные тесты для критичных сценариев добавлены, если этого требует история
      - все тесты проходят (нет регрессий, новые тесты успешны)
      - проверки качества кода проходят (линтер, статический анализ при наличии)
      - File List включает каждый новый/изменённый/удалённый файл (относительные пути)
      - Dev Agent Record содержит заметки по реализации
      - Change Log содержит сводку изменений
      - изменены только разрешённые секции файла истории
    </action>

    <!-- Готовность к ревью — условно по sprint status -->
    <check if="{sprint_status} file exists AND {{current_sprint_status}} != 'no-sprint-tracking'">
      <action>Загрузить ВЕСЬ файл: {sprint_status}</action>
      <action>Найти ключ development_status, соответствующий {{story_key}}</action>
      <action>Проверить, что текущий статус "in-progress" (ожидаемое предыдущее состояние)</action>
      <action>Обновить development_status[{{story_key}}] = "review"</action>
      <action>Обновить last_updated текущей датой</action>
      <action>Сохранить файл, сохранив ВСЕ комментарии и структуру, включая STATUS DEFINITIONS</action>
      <output>✅ Статус истории обновлён на "review" в sprint-status.yaml</output>
    </check>

    <check if="{sprint_status} file does NOT exist OR {{current_sprint_status}} == 'no-sprint-tracking'">
      <output>ℹ️ Статус истории обновлён на "review" в файле истории (учёт спринта не настроен)</output>
    </check>

    <check if="story key not found in sprint status">
      <output>⚠️ Файл истории обновлён, но обновить sprint-status не удалось: {{story_key}} не найден

        Статус в файле истории установлен "review", но sprint-status.yaml может быть не синхронизирован.
      </output>
    </check>

    <!-- Финальные ворота -->
    <action if="any task is incomplete">HALT — завершить оставшиеся задачи перед статусом готовности к ревью</action>
    <action if="regression failures exist">HALT — устранить регрессии перед завершением</action>
    <action if="File List is incomplete">HALT — обновить File List со всеми изменёнными файлами</action>
    <action if="definition-of-done validation fails">HALT — устранить несоответствия DoD перед завершением</action>
  </step>

  <step n="10" goal="Сообщение о завершении и поддержка пользователя">
    <action>Выполнить расширенный чек-лист definition-of-done в рамках схемы валидации</action>
    <action>Подготовить краткую сводку в Dev Agent Record → Completion Notes</action>

    <action>Сообщить {user_name}, что реализация истории завершена и готова к ревью</action>
    <action>Кратко резюмировать: ID истории, ключ истории, заголовок, ключевые изменения, добавленные тесты, изменённые файлы</action>
    <action>Указать путь к файлу истории и текущий статус (теперь "review")</action>

    <action>Исходя из {user_skill_level}, спросить, нужны ли пояснения по:
      - что сделано и как это работает
      - почему приняты те или иные технические решения
      - как тестировать или проверять изменения
      - какие паттерны, библиотеки или подходы использованы
      - что ещё уточнить
    </action>

    <check if="user asks for explanations">
      <action>Дать ясные контекстные пояснения с учётом {user_skill_level}</action>
      <action>При необходимости использовать примеры и ссылки на конкретный код</action>
    </check>

    <action>Когда пояснения даны (или пользователь указал, что вопросов нет), предложить логичные следующие шаги</action>
    <action>Рекомендуемые следующие шаги (гибко в зависимости от настройки проекта):
      - просмотреть реализованную историю и проверить изменения
      - убедиться, что все критерии приёмки выполнены
      - при необходимости проверить готовность к выкладке
      - запустить workflow `code-review` для ревью
      - опционально: если установлен модуль Test Architect, выполнить `/bmad:tea:automate` для расширения защитных тестов
    </action>

    <output>💡 **Совет:** для лучшего результата запускайте `code-review` на **другой** LLM, чем та, что реализовала эту историю.</output>
    <check if="{sprint_status} file exists">
      <action>Предложить заглянуть в {sprint_status}, чтобы увидеть прогресс проекта</action>
    </check>
    <action>Оставаться гибкими — позволить пользователю выбрать свой путь или попросить другую помощь</action>
  <action>Выполнить: `python3 {project-root}/_bmad/scripts/resolve_customization.py --skill {skill-root} --key workflow.on_complete` — если разрешённое значение непустое, следовать ему как финальной терминальной инструкции перед выходом.</action>
  </step>

</workflow>
