# Языковая матрица и идентификаторы терминов (Эпик 3)

## glossary_term_ids в mapping.yaml

Строки канонического `ru/mapping/mapping.yaml` могут содержать поле **`glossary_term_ids`** (массив строк, snake_case ключ в YAML по соглашению репозитория).

- Каждый элемент — **`id` записи** из `glossary/terms.yaml` (единственный машиночитаемый канон терминов).
- При добавлении нового терминного понятия сначала добавьте запись в **`glossary/terms.yaml`** (и прогоните **`npm run validate:glossary`**), затем ссылайтесь на `id` из mapping.
- Если `mapping.yaml` пуст или в строках нет `glossary_term_ids`, проверка ссылок пропускается с информационным сообщением (см. история 3.1, AC 3).

## Согласование с русским слоем

- Утверждённые русские подписи задаются полем **`russianLabel`** в `terms.yaml`.
- Запрещённые альтернативы (англоязычные или нежелательные формулировки) перечисляются в **`forbiddenAlternatives`** и ловятся сканером `scripts/validate-glossary.mjs` в зоне **`BMADRUS/ru/source/**`** (и в режиме `--content-only` — в шаблонах/workflow, см. история 3.5).

Общая модель артефактов: [`artifact-contract.md`](./artifact-contract.md).

Сводные правила строгости глоссария на релизной линии: [`release-checklist.md`](release-checklist.md).
