# Инвентаризация CLI для снимков help (история 3.4)

Machine-readable перечень команд, для которых поддерживаются эталонные снимки stdout в `test/fixtures/cli-snapshots/`.

| cli | argv | snapshot file |
|-----|------|----------------|
| repo | `--help` | `repo-help.txt` |
| repo | `-h` | `repo-h.txt` |
| install | `--help` | `install-help.txt` |
| install | `preflight --help` | `install-preflight-help.txt` |
| install | `plan --help` | `install-plan-help.txt` |
| install | `apply --help` | `install-apply-help.txt` |
| install | `verify --help` | `install-verify-help.txt` |
| install | `rollback --help` | `install-rollback-help.txt` |

Запись эталона: **`node scripts/regenerate-cli-snapshots.mjs`** из корня `BMADRUS/` (подробности в [`test/README.md`](../../test/README.md)).
