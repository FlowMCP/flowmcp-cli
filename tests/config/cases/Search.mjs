const cases = {
    'search': [
        { 'id': 'search-sparse-schema', 'kind': 'command', 'home': 'basic', 'overlays': [ 'search-sparse-schema' ], 'argv': [ 'search', 'sparse' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'tools', 'matchCount' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-sparse-single-hit', 'kind': 'command', 'home': 'basic', 'overlays': [ 'search-sparse-schema' ], 'argv': [ 'search', 'loose' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'tools', 'matchCount' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-typed-params-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'overlays': [ 'search-typed-params' ], 'argv': [ 'search', 'sampletyped' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-typed-params-fail-server-params-1', 'kind': 'fault', 'home': 'basic', 'overlays': [ 'search-typed-params' ], 'argv': [ 'search', 'sampletyped' ], 'fault': { 'method': 'serverParams', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': true, 'codes': [], 'messages': [ 'ENV-019' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-typed-params-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'overlays': [ 'search-typed-params' ], 'argv': [ 'search', 'sampletyped' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-parameter-details-user-only', 'kind': 'direct', 'call': 'searchParameterDetailsUserOnly', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'search-typed-params', 'kind': 'command', 'home': 'basic', 'overlays': [ 'search-typed-params' ], 'argv': [ 'search', 'sampletyped' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'matchCount', 'tools' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-hit', 'kind': 'command', 'home': 'basic', 'argv': [ 'search', 'echo' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'matchCount', 'query', 'showing', 'tools' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-no-hit', 'kind': 'command', 'home': 'basic', 'argv': [ 'search', 'zzzz' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'search-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'search', 'echo' ], 'fault': { 'method': 'cli' }, 'expect': { 'status': false, 'codes': [ 'SRH-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.3, 'network': false } }
    ]
}


export { cases }
