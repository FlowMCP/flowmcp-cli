const cases = {
    'selection list': [
        { 'id': 'selection-list-broken-file', 'kind': 'command', 'home': 'basic', 'overlays': [ 'selection-broken-file' ], 'argv': [ 'selection', 'list' ], 'expect': { 'status': true, 'codes': [ 'SLC-S007', 'SLC-W006<SCH-E001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-list-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-list-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-list', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'expect': { 'status': true, 'codes': [ 'SLC-S007' ], 'fields': [ 'count', 'selections' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-list-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'list' ], 'fault': { 'method': 'sourceFiles' }, 'expect': { 'status': false, 'codes': [ 'SLC-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'selection show': [
        { 'id': 'selection-show-sample-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'show', 'sample' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-show-sample-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'show', 'sample' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-show-sample', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'show', 'sample' ], 'expect': { 'status': true, 'codes': [ 'SLC-S008' ], 'fields': [ 'selection', 'source' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-show-unknown', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'show', 'nope' ], 'expect': { 'status': false, 'codes': [ 'SLC-E001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'selection validate': [
        { 'id': 'selection-validate-valid', 'kind': 'command', 'home': 'basic', 'overlays': [ 'selection-valid' ], 'argv': [ 'selection', 'validate', '@home/work/sample-valid.mjs' ], 'expect': { 'status': true, 'codes': [ 'SLC-S009' ], 'fields': [ 'file' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-not-a-selection', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'validate', '@home/fixtures/v4.0.0/_lists/demo-list.mjs' ], 'expect': { 'status': false, 'codes': [ 'SLC-E002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-slash', 'kind': 'command', 'home': 'basic', 'overlays': [ 'selection-slash' ], 'argv': [ 'selection', 'validate', '@home/work/sample-slash.mjs' ], 'expect': { 'status': false, 'codes': [ 'SLC-E003' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-broken', 'kind': 'command', 'home': 'basic', 'argv': [ 'selection', 'validate', '@home/fixtures/v4.0.0/selections/broken.mjs' ], 'expect': { 'status': false, 'codes': [ 'SLC-E003', 'SLC-E004' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'selection-validate-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'selection', 'validate', '@home/fixtures/v4.0.0/selections/sample.mjs' ], 'fault': { 'method': 'workingFolder' }, 'expect': { 'status': false, 'codes': [ 'SLC-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ]
}


export { cases }
