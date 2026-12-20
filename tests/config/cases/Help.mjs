const cases = {
    'help': [
        { 'id': 'help-all', 'kind': 'command', 'home': 'basic', 'argv': [ 'help' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'help-one-command', 'kind': 'command', 'home': 'basic', 'argv': [ 'help', 'call' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'help-flag', 'kind': 'command', 'home': 'basic', 'argv': [ 'call', '--help' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'help-dev-prefix', 'kind': 'command', 'home': 'basic', 'argv': [ 'dev' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'help-not-initialized', 'kind': 'command', 'home': 'empty', 'argv': [ 'help' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'help-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'help' ], 'fault': { 'method': 'isInitialized' }, 'expect': { 'status': false, 'codes': [ 'HLP-099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'how-to': [
        { 'id': 'help-how-to-text', 'kind': 'command', 'home': 'basic', 'argv': [ 'how-to' ], 'expect': { 'status': true, 'codes': [], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'version': [
        { 'id': 'help-version-command', 'kind': 'command', 'home': 'basic', 'argv': [ 'version' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'name', 'version' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'help-version-flag', 'kind': 'command', 'home': 'empty', 'argv': [ '--version' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'name', 'version' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
