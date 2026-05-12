# upstream — закрепление ревизии BMAD и read-only snapshot

Зона для **воспроизводимой** привязки к upstream и проверяемого снимка файлов.

- **`lock.yaml`** — `upstream_ref` (тег или SHA) и таблица `files`: относительный путь в дереве upstream → SHA-256 содержимого на этом ref. Обновляется только скриптом `npm run upstream:update-lock` после наполнения `snapshot/` (не править хеши вручную).
- **`snapshot/`** — **read-only** с точки зрения разработки: не место для правок контента; снимок подставляется процедурой sync/release. Подробнее в `snapshot/README.md`.

Проверка целостности: `npm run validate:upstream-lock`.

## Каталог `snapshot/`

**Read-only:** не место для ручной редактуры upstream-файлов; наполняется процедурой синхронизации, после чего пересчитывается `lock.yaml` (`npm run upstream:update-lock`). Служебные файлы вида `.gitkeep` в хеш lock не включаются; в актуальной процедуре sync в lock попадают только пути, соответствующие контролируемым артефактам upstream (как в строках `upstream_path` mapping).
