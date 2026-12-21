const cases = {
    'allowlist add': [
        { 'id': 'allowlist-add-hint', 'kind': 'command', 'home': 'basic', 'argv': [ 'allowlist', 'add', 'left-pad' ], 'expect': { 'status': true, 'codes': [ 'ALW-S001', 'CMD-W020' ], 'fields': [ 'command', 'folder', 'library' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'allowlist-add-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'allowlist', 'add', 'left-pad' ], 'fault': { 'method': 'location' }, 'expect': { 'status': false, 'codes': [ 'ALW-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'allowlist list': [
        { 'id': 'allowlist-list', 'kind': 'command', 'home': 'basic', 'argv': [ 'allowlist', 'list' ], 'expect': { 'status': true, 'codes': [ 'ALW-S002' ], 'fields': [ 'count', 'folder', 'installed' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'allowlist-list-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'allowlist', 'list' ], 'fault': { 'method': 'installedLibraries' }, 'expect': { 'status': false, 'codes': [ 'ALW-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'allowlist remove': [
        { 'id': 'allowlist-remove-hint', 'kind': 'command', 'home': 'basic', 'argv': [ 'allowlist', 'remove', 'left-pad' ], 'expect': { 'status': true, 'codes': [ 'ALW-S003', 'CMD-W020' ], 'fields': [ 'command', 'folder', 'library' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
