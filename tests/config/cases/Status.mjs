const cases = {
    'status': [
        { 'id': 'status-basic-fail-schema-sources-2', 'kind': 'fault', 'home': 'basic', 'argv': [ 'status' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 2 }, 'expect': { 'status': false, 'codes': [ 'ENV-E021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'status-basic', 'kind': 'command', 'home': 'basic', 'argv': [ 'status' ], 'expect': { 'status': true, 'codes': [ 'STA-S002' ], 'fields': [ 'checks', 'healthy', 'initialized', 'schemaFolders' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'status-not-initialized', 'kind': 'command', 'home': 'empty', 'argv': [ 'status' ], 'expect': { 'status': true, 'codes': [ 'STA-S002', 'STA-W001' ], 'fields': [ 'checks', 'healthy' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'status-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'status' ], 'fault': { 'method': 'display' }, 'expect': { 'status': false, 'codes': [ 'STA-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
