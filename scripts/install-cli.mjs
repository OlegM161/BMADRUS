#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command, Help } from 'commander';
import { assertValidUtf8 } from './lib/utf8.mjs';
import { loadManagedPathsManifest, normalizeManifestPath } from './lib/managed-paths.mjs';
import { sha256File } from './lib/hash.mjs';
import { formatActionableErrorBlock } from './lib/actionable-error.mjs';
import {
	buildInstallPlan,
	formatPlanReport,
	createBackup,
	applyPlan,
	writeInstalledManifest,
	verifyInstalled,
	rollbackFromBackup,
	saveState,
	readState,
	planHasWrites,
	listStubFilesRecursive,
	readInstalledManifest
} from './lib/install-engine.mjs';

const TOOLKIT_VERSION = '0.0.0-mvp';

const toolkitRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function die(err, meta = {}) {
	const block = formatActionableErrorBlock({
		code: meta.code || err.code || 'FATAL',
		path: meta.path || err.path,
		cause: err.message || String(err),
		action: meta.action || 'Смотрите BMADRUS/docs/installation.md и docs/errors/out-of-policy-write.md',
		retryable: meta.retryable ?? false,
		severity: meta.severity || 'blocker'
	});
	console.error(block);
	process.exitCode = meta.exitCode ?? 1;
}

function assertNodeVersion() {
	const major = parseInt(process.versions.node.split('.')[0], 10);
	if (Number.isNaN(major) || major < 20) {
		const err = new Error(
			`Требуется Node.js 20+ (текущая ${process.version}).`
		);
		err.code = 'NODE_VERSION_LOW';
		die(err, {
			code: 'NODE_VERSION_LOW',
			action: 'Установите Node.js 20 LTS или новее с https://nodejs.org/ и повторите команду.',
			retryable: true,
			severity: 'blocker'
		});
		process.exit(1);
	}
}

async function assertTargetWritableForManaged(targetRoot, allowPrefixes) {
	const roots = new Set();
	for (const p of allowPrefixes) {
		const first = normalizeManifestPath(p).split('/')[0];
		roots.add(first);
	}
	for (const root of roots) {
		const p = path.join(targetRoot, ...root.split('/'));
		await fs.mkdir(p, { recursive: true });
		try {
			await fs.access(p, fs.constants.W_OK);
		} catch {
			const err = new Error(`Нет прав записи в каталог: ${p}`);
			err.code = 'TARGET_NOT_WRITABLE';
			err.path = p;
			throw err;
		}
	}
}

async function checkStubUtf8(stubRoot) {
	const files = await listStubFilesRecursive(stubRoot);
	for (const rel of files) {
		const abs = path.join(stubRoot, ...rel.split('/'));
		const buf = await fs.readFile(abs);
		assertValidUtf8(buf, abs);
	}
}

const program = new Command();
program
	.name('bmadrus-install')
	.description(
		'BMADRUS: предпроверка среды, план установки, применение изменений, проверка установки и откат управляемых файлов.',
	)
	.configureHelp({
		sortSubcommands: true,
		formatHelp(cmd, helper) {
			let text = Help.prototype.formatHelp.call(helper, cmd, helper);
			text = text
				.replace(/^Options:/gm, 'Опции:')
				.replace(/^Commands:/gm, 'Команды:')
				.replace(/^Global Options:/gm, 'Глобальные опции:')
				.replaceAll('(default:', '(по умолчанию:');
			return text;
		},
	})
	.helpOption('-h, --help', 'Показать справку для команды')
	.helpCommand('help [command]', 'Справка по подкоманде')
	.addHelpText(
		'after',
		`\nКарта workflow и ключевых команд: docs/cli-commands-inventory.md.\nПодсказка по ошибке: см. блок «Безопасное действие» в выводе и docs/installation.md.\n`,
	);

program
	.command('preflight')
	.description('Проверить UTF-8 stub, манифест managed-paths и возможность записи в целевой проект')
	.requiredOption('-t, --target <dir>', 'корень целевого проекта')
	.option('-m, --manifest <file>', 'managed-paths YAML', path.join(toolkitRoot, 'config/managed-paths.example.yaml'))
	.option('--stub <dir>', 'каталог stub-layer', path.join(toolkitRoot, 'fixtures/stub-layer'))
	.action(async (opts) => {
		assertNodeVersion();
		try {
			const { paths } = await loadManagedPathsManifest(opts.manifest);
			await checkStubUtf8(opts.stub);
			await assertTargetWritableForManaged(opts.target, paths);
		} catch (e) {
			if (e.code === 'UTF8_INVALID') {
				die(e, {
					code: 'UTF8_INVALID',
					action: 'Пересохраните файл как UTF-8 (без BOM) в редакторе.',
					retryable: true,
					severity: 'blocker'
				});
				process.exit(1);
			}
			if (e.code === 'TARGET_NOT_WRITABLE') {
				die(e, {
					code: 'TARGET_NOT_WRITABLE',
					path: e.path,
					action: 'Выберите каталог проекта с правом записи или запустите терминал с достаточными правами.',
					retryable: true,
					severity: 'blocker'
				});
				process.exit(1);
			}
			die(e, { severity: 'blocker' });
			process.exit(1);
		}
		console.log('STATUS: OK');
		console.log('Preflight: среда, UTF-8 stub/manifest, права записи в целевой _bmad — успешно.');
	});

program
	.command('plan')
	.description('Показать план копирования управляемых файлов без записи в цель')
	.requiredOption('-t, --target <dir>')
	.option('-m, --manifest <file>', '', path.join(toolkitRoot, 'config/managed-paths.example.yaml'))
	.option('--stub <dir>', '', path.join(toolkitRoot, 'fixtures/stub-layer'))
	.action(async (opts) => {
		assertNodeVersion();
		try {
			const { paths } = await loadManagedPathsManifest(opts.manifest);
			const ops = await buildInstallPlan(opts.stub, opts.target, paths);
			console.log(formatPlanReport(ops));
		} catch (e) {
			die(e);
			process.exit(1);
		}
	});

program
	.command('apply')
	.description('Применить план установки после явного подтверждения (--yes)')
	.requiredOption('-t, --target <dir>')
	.option('-m, --manifest <file>', '', path.join(toolkitRoot, 'config/managed-paths.example.yaml'))
	.option('--stub <dir>', '', path.join(toolkitRoot, 'fixtures/stub-layer'))
	.option('--yes', 'подтверждение записи (обязательно)')
	.option('--force', 'разрешить перезапись при drift managed-файлов (опасно)')
	.action(async (opts) => {
		assertNodeVersion();
		if (!opts.yes) {
			const err = new Error('Для apply укажите флаг --yes (явное подтверждение записи).');
			err.code = 'CONFIRMATION_REQUIRED';
			die(err, {
				action: 'Сначала выполните `plan`, затем `apply --yes` или отмените операцию.',
				severity: 'requires_manual_action',
				retryable: true
			});
			process.exit(1);
		}
		try {
			const { paths } = await loadManagedPathsManifest(opts.manifest);
			const ops = await buildInstallPlan(opts.stub, opts.target, paths);
			if (!planHasWrites(ops)) {
				console.log('STATUS: OK');
				console.log('Нет изменений для записи — apply пропущен.');
				return;
			}
			const backupId = new Date().toISOString().replace(/[:.]/g, '-');
			await createBackup(opts.target, ops, backupId);
			let installedDoc = null;
			try {
				installedDoc = await readInstalledManifest(opts.target);
			} catch {
				installedDoc = null;
			}
			await applyPlan(opts.stub, opts.target, ops, {
				allowOverwrite: !!opts.force,
				installedManifest: installedDoc
			});
			for (const o of ops) {
				if (o.action === 'unchanged' || o.action === 'create' || o.action === 'update') {
					const tgtAbs = path.join(opts.target, ...o.relativePath.split('/'));
					const h = await sha256File(tgtAbs);
					if (h !== o.sourceSha256) {
						const err = new Error('Верификация после apply не прошла (хеш не совпадает с источником).');
						err.code = 'VERIFY_FAILED';
						die(err, { severity: 'recoverable', retryable: true, action: 'Попробуйте rollback из последнего backup или обратитесь к BMADRUS/docs/installation.md.' });
						process.exit(1);
					}
				}
			}
			const doc = await writeInstalledManifest(opts.target, ops, TOOLKIT_VERSION);
			await verifyInstalled(opts.target);
			await saveState(opts.target, backupId, doc.installId);
			console.log('STATUS: OK');
			console.log(`Установка применена. backupId=${backupId} installId=${doc.installId}`);
			console.log(`Манифест: ${path.join(opts.target, '_bmad', 'installed-manifest.json')}`);
		} catch (e) {
			if (e.code === 'MANAGED_DRIFT') {
				die(e, {
					code: 'MANAGED_DRIFT',
					path: e.path,
					action: 'Устраните ручные правки в managed-файле или используйте --force с пониманием риска (документировано в installation.md).',
					severity: 'blocker',
					retryable: false
				});
				process.exit(1);
			}
			die(e);
			process.exit(1);
		}
	});

program
	.command('verify')
	.description('Сверить хеши установленных управляемых файлов с installed-manifest.json')
	.requiredOption('-t, --target <dir>')
	.action(async (opts) => {
		assertNodeVersion();
		try {
			await verifyInstalled(opts.target);
			console.log('STATUS: OK');
			console.log('verify: хеши совпадают с installed-manifest.json');
		} catch (e) {
			die(e, {
				code: e.code || 'VERIFY_FAILED',
				path: e.path,
				severity: 'recoverable',
				retryable: true,
				action: 'Проверьте целостность файлов или выполните rollback.'
			});
			process.exit(1);
		}
	});

program
	.command('rollback')
	.description('Восстановить состояние из резервной копии (последней или указанной --backup-id)')
	.requiredOption('-t, --target <dir>')
	.option('--backup-id <id>', 'иначе берётся latest из state')
	.action(async (opts) => {
		assertNodeVersion();
		try {
			let backupId = opts.backupId;
			if (!backupId) {
				const st = await readState(opts.target);
				backupId = st.latestBackupId;
			}
			await rollbackFromBackup(opts.target, backupId);
			console.log('STATUS: OK');
			console.log(`Rollback выполнен для backupId=${backupId}`);
		} catch (e) {
			die(e, { severity: 'recoverable', retryable: false });
			process.exit(1);
		}
	});

program.parseAsync(process.argv).catch((e) => {
	die(e);
	process.exit(1);
});
