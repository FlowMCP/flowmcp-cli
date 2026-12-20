const cases = {
    'cache clear': [
        { 'id': 'cache-clear-namespace-fail-remove-1', 'kind': 'fault', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'sample' ], 'fault': { 'method': 'remove', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-016' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-namespace', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'sample' ], 'expect': { 'status': true, 'codes': [], 'files': { 'removed': [ '.flowmcp/cache/sample/getItem/example0001.json' ] } }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-all', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'clear' ], 'expect': { 'status': true, 'codes': [], 'files': { 'removed': [ '.flowmcp/cache/sample/getItem/example0001.json' ] } }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-unknown', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'nope' ], 'expect': { 'status': false, 'codes': [ 'CCH-002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-clear-fault', 'kind': 'fault', 'home': 'cache-filled', 'argv': [ 'cache', 'clear', 'sample' ], 'fault': { 'method': 'remove' }, 'expect': { 'status': false, 'codes': [ 'CCH-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'cache status': [
        { 'id': 'cache-status-filled-fail-list-1', 'kind': 'fault', 'home': 'cache-filled', 'argv': [ 'cache', 'status' ], 'fault': { 'method': 'list', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-017' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-status-filled', 'kind': 'command', 'home': 'cache-filled', 'argv': [ 'cache', 'status' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'entries', 'totalEntries', 'totalSize' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'cache-status-empty', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache', 'status' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
