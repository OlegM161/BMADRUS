# glossary — терминология BMADRUS

## Канон

- **`terms.yaml`** — единственный машиночитаемый источник терминов (id, `russianLabel`, необязательный список `forbiddenAlternatives`).
- **`schemas/glossary.schema.json`** — JSON Schema; несоответствие схеме даёт `exit ≠ 0`.

## Проверка

Из корня **`BMADRUS/`** после `npm install`:

```powershell
npm run validate:glossary
```

Расширенная зона шаблонов и workflow (история 3.5):

```powershell
npm run validate:glossary:content
```

Строгий режим (ожидается на релизе, см. `docs/contracts/release-checklist.md`):

```powershell
$env:BMADRUS_GLOSSARY_STRICT = "1"; npm run validate:glossary:content
# или флаг --strict у скрипта
```

## Связка с mapping

В `ru/mapping/mapping.yaml` массив **`glossary_term_ids`** задаёт отсылки на **`id`** из `terms.yaml` (ключ в YAML — snake_case). Правила см. **`docs/contracts/language-matrix.md`**.

Обзор решений по дереву toolkit: **`architecture.md`** (граница терминологии).
