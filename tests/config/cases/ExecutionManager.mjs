const cases = {
    'ExecutionManager': [
        { 'id': 'execution-manager-process-success', 'kind': 'process', 'home': 'basic', 'argv': [ 'status' ], 'expect': { 'status': true, 'codes': [ 'STA-S002' ], 'fields': [ 'checks', 'schemaFolders' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'execution-manager-process-failure', 'kind': 'process', 'home': 'basic', 'argv': [ 'nope' ], 'expect': { 'status': false, 'codes': [ 'CMD-E001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'execution-manager-process-home-in-argument', 'kind': 'process', 'home': 'basic', 'argv': [ 'skill', 'show', '@home/sample' ], 'expect': { 'status': false, 'codes': [ 'CMD-E011' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'execution-manager-process-progress', 'kind': 'process', 'home': 'grading-island', 'argv': [ 'grading', 'deterministic', 'demo/demo', '--no-save' ], 'expect': { 'status': true, 'codes': [ 'CMD-I040', 'CMD-I041', 'GDE-S013' ], 'fields': [ 'pretest', 'validate' ], 'files': 'unchanged' }, 'cost': { 'seconds': 1, 'cpuSeconds': 1, 'network': false } }
    ]
}


export { cases }
