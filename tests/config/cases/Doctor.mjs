const cases = {
    'doctor': [
        { 'id': 'doctor-basic-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'doctor' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'doctor-basic-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'doctor' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'doctor-basic', 'kind': 'command', 'home': 'basic', 'argv': [ 'doctor' ], 'expect': { 'status': true, 'codes': [], 'messages': [ 'DOC-008' ], 'fields': [ 'checks', 'cli', 'counts', 'fix' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'doctor-folders-invalid', 'kind': 'command', 'home': 'basic', 'overlays': [ 'doctor-folders-invalid' ], 'argv': [ 'doctor' ], 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'messages': [ 'DOC-001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'doctor-folders-empty', 'kind': 'command', 'home': 'basic', 'overlays': [ 'doctor-folders-empty' ], 'argv': [ 'doctor' ], 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'messages': [ 'DOC-002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'doctor-folders-missing', 'kind': 'command', 'home': 'basic', 'overlays': [ 'doctor-folders-missing' ], 'argv': [ 'doctor' ], 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'messages': [ 'DOC-003' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'doctor-schema-not-loaded', 'kind': 'command', 'home': 'basic', 'overlays': [ 'doctor-broken-schema' ], 'argv': [ 'doctor' ], 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'messages': [ 'DOC-004' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'doctor-list-and-library-missing', 'kind': 'command', 'home': 'basic', 'overlays': [ 'doctor-library-problems' ], 'argv': [ 'doctor' ], 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'messages': [ 'DOC-005', 'DOC-006' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'doctor-library-does-not-load', 'kind': 'command', 'home': 'basic', 'overlays': [ 'doctor-library-binding' ], 'argv': [ 'doctor' ], 'expect': { 'status': false, 'codes': [ 'DOC-009' ], 'messages': [ 'DOC-007' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'doctor-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'doctor' ], 'fault': { 'method': 'cli' }, 'expect': { 'status': false, 'codes': [ 'DOC-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } }
    ]
}


export { cases }
