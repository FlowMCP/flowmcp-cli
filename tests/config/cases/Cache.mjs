const cases = {
    'cache clear': [
        { 'id': 'cache-clear-namespace-fail-remove-1', 'kind': 'fault', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'sample' ], 'fault': { 'method': 'remove', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E016' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-namespace', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'sample' ], 'expect': { 'status': true, 'codes': [ 'CCH-S007' ], 'files': { 'removed': [ '.flowmcp/cache/sample/getItem/example0001.json' ] } }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-all', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'clear' ], 'expect': { 'status': true, 'codes': [ 'CCH-S001', 'CMD-I041' ], 'files': { 'removed': [ '.flowmcp/cache/sample/getItem/example0001.json' ] } }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-unknown', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'nope' ], 'expect': { 'status': false, 'codes': [ 'CCH-E002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-fault', 'kind': 'fault', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'sample' ], 'fault': { 'method': 'remove' }, 'expect': { 'status': false, 'codes': [ 'CCH-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'cache status': [
        { 'id': 'cache-status-filled-fail-read-1', 'kind': 'fault', 'home': 'cache-filled', 'argv': [ 'cache', 'status' ], 'fault': { 'method': 'read', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': true, 'codes': [ 'CCH-S003', 'CCH-W004<ENV-E019' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-status-no-meta', 'kind': 'command', 'home': 'cache-filled', 'overlays': [ 'cache-no-meta' ], 'argv': [ 'cache', 'status' ], 'expect': { 'status': true, 'codes': [ 'CCH-S003', 'CCH-W005' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-status-filled-fail-list-1', 'kind': 'fault', 'home': 'cache-filled', 'argv': [ 'cache', 'status' ], 'fault': { 'method': 'list', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E017' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-status-filled', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'status' ], 'expect': { 'status': true, 'codes': [ 'CCH-S003' ], 'fields': [ 'entries', 'totalEntries', 'totalSize' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-status-empty', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache', 'status' ], 'expect': { 'status': true, 'codes': [ 'CCH-I006', 'CCH-S003' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
