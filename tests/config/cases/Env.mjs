const cases = {
    'env backup': [
        { 'id': 'env-backup-fail-env-backup-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'backup' ], 'fault': { 'method': 'envBackup', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-013' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-backup', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'backup' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'backup', 'source' ], 'files': { 'added': [ '.flowmcp/.env-backups/<stamp>' ] } }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-backup-no-env', 'kind': 'command', 'home': 'empty', 'argv': [ 'env', 'backup' ], 'expect': { 'status': false, 'codes': [ 'KEY-001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-backup-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'backup' ], 'fault': { 'method': 'envBackup' }, 'expect': { 'status': false, 'codes': [ 'KEY-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'env diff': [
        { 'id': 'env-diff-fail-env-diff-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'diff', '@home/.flowmcp/.env-backups/fixture.env' ], 'fault': { 'method': 'envDiff', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-026' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-diff', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'diff', '@home/.flowmcp/.env-backups/fixture.env' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'onlyInBackup', 'onlyInCurrent', 'valueDiffKeys' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-diff-missing-file', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'diff', '@home/nope.env' ], 'expect': { 'status': false, 'codes': [ 'ENV-025' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-diff-folder-unreadable', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'diff', '@home/fixtures' ], 'expect': { 'status': false, 'codes': [ 'ENV-026' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'env doctor': [
        { 'id': 'env-doctor-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'doctor' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor-fail-server-params-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'doctor' ], 'fault': { 'method': 'serverParams', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-019' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'doctor' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor-one-schema-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'doctor', '--schema', 'demo', '--strict', '--fix-template' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor-one-schema-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'env', 'doctor', '--schema', 'demo', '--strict', '--fix-template' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'doctor' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'required', 'filled', 'missing', 'unused', 'sources' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor-strict-missing', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'doctor', '--strict' ], 'expect': { 'status': false, 'codes': [ 'KEY-002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor-one-schema', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'doctor', '--schema', 'demo', '--strict', '--fix-template' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'template' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'env-doctor-folder-invalid', 'kind': 'command', 'home': 'basic', 'overlays': [ 'environment-manager-folder-invalid' ], 'argv': [ 'env', 'doctor' ], 'expect': { 'status': false, 'codes': [ 'ENV-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-doctor-folder-doubled', 'kind': 'command', 'home': 'basic', 'overlays': [ 'environment-manager-folder-doubled' ], 'argv': [ 'env', 'doctor' ], 'expect': { 'status': false, 'codes': [ 'ENV-022' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'env restore': [
        { 'id': 'env-restore-into-empty-fail-env-restore-1', 'kind': 'fault', 'home': 'keys-only', 'argv': [ 'env', 'restore', '@home/keys.env' ], 'fault': { 'method': 'envRestore', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-026' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-restore-into-empty', 'kind': 'command', 'home': 'keys-only', 'argv': [ 'env', 'restore', '@home/keys.env' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'restored' ], 'files': { 'added': [ '.flowmcp/.env' ] } }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-restore-never-overwrites', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'restore', '@home/.flowmcp/.env-backups/fixture.env' ], 'expect': { 'status': false, 'codes': [ 'ENV-012' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'env-restore-missing-file', 'kind': 'command', 'home': 'keys-only', 'argv': [ 'env', 'restore', '@home/nope.env' ], 'expect': { 'status': false, 'codes': [ 'ENV-025' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
