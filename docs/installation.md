# Установка BMADRUS и граница safe zone

Целевая платформа toolkit и примеров в этом документе: **Node.js 20 или новее**.

Документ описывает канонический контур установки русской редакции BMAD поверх целевого проекта. Архитектурная основа: [architecture.md](../architecture.md) (раздел «Rollback, идемпотентность и safety boundaries»).

## Правило allowlist и `_bmad/custom/`

- Установщик **может** создавать и изменять файлы **только** внутри путей, перечисленных в манифесте `managed-paths` (пример: `config/managed-paths.example.yaml`), относительно **корня целевого проекта** (не каталога репозитория BMADRUS).
- Любая запись **вне** этого списка запрещена.
- Каталог **`_bmad/custom/`** и пользовательские overrides — **read-only зона** для установщика: тулкит **никогда** не записывает туда файлы и не перезаписывает overrides.

Канон формата манифеста на MVP: **YAML** + проверка **JSON Schema** (`config/managed-paths.schema.json`). Маски путей в манифесте **не** поддерживаются; нужен исчерпывающий список префиксов/путей.

## Команды CLI (из каталога `BMADRUS/`)

Все пути в флагах `-t` / `--manifest` / `--stub` можно указывать в кавычках, если содержат пробелы.

### Проверить манифест локально (валидация схемы)

**Рабочий каталог:** корень репозитория (где лежит каталог `BMADRUS/`).

**Предпосылки:** Node.js **20+**, зависимости установлены (`npm install` внутри `BMADRUS/`).

**Ожидаемый результат:** код выхода `0`, в stdout строка `OK:` и путь к файлу.

```powershell
cd "C:\path\to\your\project\BMADRUS"
npm install
node .\scripts\validate-managed-paths.mjs .\config\managed-paths.example.yaml
```

### Preflight / plan / apply / verify / rollback

```powershell
cd "C:\path\to\your\project\BMADRUS"
$target = "C:\temp\my-target-project"
node .\scripts\install-cli.mjs preflight -t $target
node .\scripts\install-cli.mjs plan -t $target
node .\scripts\install-cli.mjs apply -t $target --yes
node .\scripts\install-cli.mjs verify -t $target
node .\scripts\install-cli.mjs rollback -t $target
```

- **plan** — только чтение и отчёт, запись managed-файлов **не** выполняется (dry-run по смыслу истории 1.3).
- **apply** требует явного **`--yes`** (безопасный по умолчанию порядок действий, UX-DR9).
- При **расхождении** содержимого managed-файла с ожидаемым планом (ручной drift) повторный **apply** завершится ошибкой `MANAGED_DRIFT` до использования **`--force`** (опасный режим, см. политику в architecture.md).

После успешного **apply** создаётся **`_bmad/installed-manifest.json`** в целевом проекте (версия, файлы, SHA-256, размеры) — только после успешной верификации.

### Локальный smoke (FR21 / NFR1)

```powershell
cd "C:\path\to\your\project\BMADRUS"
node .\scripts\smoke-install.mjs
```

Ожидается JSON-отчёт со статусом `READY` и метрикой `installPhaseMs` в пределах бюджета NFR1 (5 с на фазу установки в эталонном профиле).

**Сценарий clean-offline (релизный контур):** перед smoke должен быть собран самодостаточный архив `reports/bmadrus-offline-bundle-<version>.tgz` командой `npm run make:bundle`. Smoke распаковывает этот архив во временный каталог, проверяет `bundle-manifest.json` и наличие `package/node_modules/`, затем выполняет `preflight` → `plan` → `apply` через `package/scripts/install-cli.mjs`. Зависимости из рабочей копии BMADRUS во время smoke не копируются.

**Граница NFR1 (зафиксировано):** `installPhaseMs` измеряет только **первичную установку** в smoke — последовательность **`preflight` → `plan` → первый `apply`**. Повторные `plan` / `apply`, откат и установка после отката в этой метрике **не** учитываются; они остаются частью полного smoke-контроля FR21, но не входят в бюджет времени NFR1.

## Где лежат артефакты

| Артефакт | Назначение |
|----------|------------|
| `config/managed-paths.example.yaml` | Пример allowlist |
| `config/managed-paths.schema.json` | JSON Schema |
| `scripts/validate-managed-paths.mjs` | Gate валидации манифеста |
| `scripts/install-cli.mjs` | Preflight / plan / apply / verify / rollback |
| `fixtures/stub-layer/` | Минимальный слой файлов для тестов и smoke |
| `docs/errors/out-of-policy-write.md` | UX-DR4 коды и шаблон ошибки |

## Эталонный профиль NFR1

Измерение «менее 5 секунд» относится к **локальной фазе первичной установки** (`preflight` → `plan` → первый `apply` в smoke) при уже доступном исходнике тулкита на машине (без учёта клонирования сети); сценарий фиксируется smoke-скриптом и может уточняться в release checklist.
