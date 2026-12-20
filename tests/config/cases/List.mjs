const cases = {
    'list': [
        { 'id': 'list-sparse-schema', 'kind': 'command', 'home': 'basic', 'overlays': [ 'search-sparse-schema' ], 'argv': [ 'list' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'tools', 'toolCount' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'list-typed-params-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'overlays': [ 'search-typed-params' ], 'argv': [ 'list' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'list-typed-params-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'overlays': [ 'search-typed-params' ], 'argv': [ 'list' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'list-parameter-types', 'kind': 'direct', 'call': 'listParameterTypes', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'list-typed-params', 'kind': 'command', 'home': 'basic', 'overlays': [ 'search-typed-params' ], 'argv': [ 'list' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'toolCount', 'tools' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'list-basic', 'kind': 'command', 'home': 'basic', 'argv': [ 'list' ], 'expect': { 'status': true, 'codes': [], 'messages': [ 'SCH-009' ], 'fields': [ 'disabledCount', 'toolCount', 'tools' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'list-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'list' ], 'fault': { 'method': 'schemaSources' }, 'expect': { 'status': false, 'codes': [ 'LIS-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
