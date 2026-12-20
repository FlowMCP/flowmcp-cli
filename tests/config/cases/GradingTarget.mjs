const cases = {
    'grading config': [
        { 'id': 'grading-target-config-show-fail-read-1', 'kind': 'fault', 'home': 'grading-island', 'argv': [ 'grading', 'config' ], 'fault': { 'method': 'read', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-019' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'grading-target-config-set-data-dir-fail-write-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'grading', 'config', '--set-data-dir', '@home/island' ], 'fault': { 'method': 'write', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-013' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'grading-target-config-show', 'kind': 'command', 'home': 'grading-island', 'argv': [ 'grading', 'config' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'configPath', 'resolvedDataRoot', 'resolvedExportRoot', 'updated' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'grading-target-config-set-data-dir', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'config', '--set-data-dir', '@home/island' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'gradingDataDir', 'updated' ], 'files': { 'added': [ '.flowmcp/config.json.backup-001-<stamp>' ], 'changed': [ '.flowmcp/config.json' ] } }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'grading-target-config-no-config', 'kind': 'command', 'home': 'empty', 'argv': [ 'grading', 'config' ], 'expect': { 'status': false, 'codes': [ 'GTA-001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'grading-target-config-empty-folder', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'config', '--set-data-dir', '' ], 'expect': { 'status': false, 'codes': [ 'GTA-002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'grading-target-config-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'grading', 'config' ], 'fault': { 'method': 'location' }, 'expect': { 'status': false, 'codes': [ 'GTA-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } }
    ]
}


export { cases }
