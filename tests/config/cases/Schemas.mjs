const cases = {
    'call list-tools': [
        { 'id': 'schemas-load-syntax-error', 'kind': 'command', 'home': 'basic', 'overlays': [ 'schemas-syntax' ], 'argv': [ 'call', 'list-tools' ], 'expect': { 'status': true, 'codes': [ 'CAL-S015', 'CAL-W014<SCH-E001', 'CAL-W014<SCH-E009' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'schemas-load-no-main', 'kind': 'command', 'home': 'basic', 'overlays': [ 'schemas-no-main' ], 'argv': [ 'call', 'list-tools' ], 'expect': { 'status': true, 'codes': [ 'CAL-S015', 'CAL-W014<SCH-E002', 'CAL-W014<SCH-E009' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'schemas-load-routes-only', 'kind': 'command', 'home': 'basic', 'argv': [ 'call', 'list-tools' ], 'expect': { 'status': true, 'codes': [ 'CAL-S015', 'CAL-W014<SCH-E009' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'call': [
        { 'id': 'schemas-library-missing', 'kind': 'command', 'home': 'basic', 'overlays': [ 'schemas-library' ], 'argv': [ 'call', 'samplelibrary/tool/ping', '{}' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'SCH-E005' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'schemas-handlers-factory-throws', 'kind': 'command', 'home': 'basic', 'overlays': [ 'schemas-handlers' ], 'argv': [ 'call', 'samplehandlers/tool/ping', '{}' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'SCH-E006' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'schemas-shared-list-missing', 'kind': 'command', 'home': 'basic', 'overlays': [ 'schemas-lists' ], 'argv': [ 'call', 'samplelists/tool/ping', '{}' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'SCH-E007' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'private call': [
        { 'id': 'schemas-load-gate-rejects', 'kind': 'command', 'home': 'basic', 'argv': [ 'private', 'call', '@home/fixtures/v4.0.0/providers/res/res.mjs', 'byName', '{"name":"a","size":1}' ], 'expect': { 'status': false, 'codes': [ 'CMD-I041', 'SCH-E008' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'Schemas': [
        { 'id': 'schemas-resolve-no-source', 'kind': 'direct', 'call': 'schemasResolveNoSource', 'expect': { 'status': false, 'codes': [ 'SCH-E003' ] }, 'cost': { 'seconds': 0.05, 'cpuSeconds': 0.05, 'network': false } },
        { 'id': 'schemas-shared-lists-no-folder', 'kind': 'direct', 'call': 'schemasSharedListsNoFolder', 'expect': { 'status': false, 'codes': [ 'SCH-E004' ] }, 'cost': { 'seconds': 0.05, 'cpuSeconds': 0.05, 'network': false } }
    ]
}


export { cases }
