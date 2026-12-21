const cases = {
    'init': [
        { 'id': 'init-with-env-path-fail-write-1', 'kind': 'fault', 'home': 'keys-only', 'argv': [ 'init', '--env-path', '@home/keys.env' ], 'fault': { 'method': 'write', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E013' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'init-no-env', 'kind': 'command', 'home': 'empty', 'argv': [ 'init' ], 'expect': { 'status': false, 'codes': [ 'CMD-I041', 'INI-E001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'init-env-path-missing', 'kind': 'command', 'home': 'empty', 'argv': [ 'init', '--env-path', '@home/nope.env' ], 'expect': { 'status': false, 'codes': [ 'INI-E001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'init-with-env-path', 'kind': 'command', 'home': 'keys-only', 'argv': [ 'init', '--env-path', '@home/keys.env' ], 'expect': { 'status': true, 'codes': [ 'INI-S003' ], 'fields': [ 'config', 'envFile' ], 'files': { 'added': [ '.flowmcp/config.json' ] } }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'init-again', 'kind': 'command', 'home': 'basic', 'argv': [ 'init' ], 'expect': { 'status': true, 'codes': [ 'CMD-I041', 'INI-S002' ], 'fields': [ 'checks' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'init-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'init' ], 'fault': { 'method': 'isInitialized' }, 'expect': { 'status': false, 'codes': [ 'INI-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
