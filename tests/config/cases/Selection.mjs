const cases = {
    'selection list': [
        { 'id': 'selection-list-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-list-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-list', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'count', 'selections' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-list-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'fault': { 'method': 'sourceFiles' }, 'expect': { 'status': false, 'codes': [ 'SLC-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'selection show': [
        { 'id': 'selection-show-sample-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'show', 'sample' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-show-sample-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'show', 'sample' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-show-sample', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'show', 'sample' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'selection', 'source' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-show-unknown', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'show', 'nope' ], 'expect': { 'status': false, 'codes': [ 'SLC-001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'selection validate': [
        { 'id': 'selection-validate-valid', 'kind': 'command', 'home': 'basic', 'overlays': [ 'selection-valid' ], 'argv': [ 'selection', 'validate', '@home/work/sample-valid.mjs' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'file' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-not-a-selection', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'validate', '@home/fixtures/v4.0.0/_lists/demo-list.mjs' ], 'expect': { 'status': false, 'codes': [ 'SLC-002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-slash', 'kind': 'command', 'home': 'basic', 'overlays': [ 'selection-slash' ], 'argv': [ 'selection', 'validate', '@home/work/sample-slash.mjs' ], 'expect': { 'status': false, 'codes': [ 'SLC-003' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-broken', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'validate', '@home/fixtures/v4.0.0/selections/broken.mjs' ], 'expect': { 'status': false, 'codes': [ 'SEL001', 'SEL002', 'SLC-003', 'SLC-004', 'STRUCT' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'validate', '@home/fixtures/v4.0.0/selections/sample.mjs' ], 'fault': { 'method': 'workingFolder' }, 'expect': { 'status': false, 'codes': [ 'SLC-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ]
}


export { cases }
