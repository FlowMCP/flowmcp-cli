const workflowConfig = {
    'experimentalVersion': '4.4',
    'format': 'flowmcp-workflow',
    'formatVersions': [ '0.3.0-experimental' ],
    'headerFields': [ 'format', 'formatVersion', 'name', 'version', 'description', 'verification', 'tokenAccess', 'harness', 'resumable', 'limits' ],
    'access': [ 'use', 'write' ],
    'progressModes': [ 'lines', 'silent' ],
    'stepFields': [ 'id', 'kind', 'progress', 'resumable', 'verification' ],
    'kinds': {
        'toolCall':  { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [], 'resumable': true },
        'compute':   { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [], 'resumable': true },
        'gate':      { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [], 'resumable': true },
        'user':      { 'sources': [ 'benchmark' ], 'wake': 'ask-user', 'checks': [], 'resumable': true },
        'subagents': { 'sources': [ 'benchmark' ], 'wake': 'spawn-agent', 'checks': [ 'prompt-as-declared', 'protocol-as-expected', 'submit-from-same-agent' ], 'resumable': true },
        'evaluate':  { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [ 'custom' ], 'resumable': true },
        'receive':   { 'sources': [ 'template' ], 'wake': 'login', 'checks': [], 'resumable': false },
        'exchange':  { 'sources': [ 'template' ], 'wake': null, 'checks': [], 'resumable': false },
        'verify':    { 'sources': [ 'template' ], 'wake': null, 'checks': [], 'resumable': false },
        'commit':    { 'sources': [ 'template' ], 'wake': null, 'checks': [], 'resumable': false }
    },
    'benchmark': {
        'format': 'flowmcp-benchmark',
        'formatVersions': [ '0.1.0-experimental' ],
        'folder': 'benchmarks',
        'indexFields': [ 'format', 'formatVersion', 'namespace', 'name', 'version', 'description', 'parts' ],
        'partFields': [ 'workflow', 'benchmark', 'converter', 'report', 'skills' ],
        'requiredSkills': [ 'start', 'report' ],
        'rulesFields': [ 'goals', 'chapters', 'metrics', 'versions', 'expectation' ],
        'rawFields': [ 'subject', 'measurement', 'values', 'findings', 'questions', 'upkeep' ],
        'goalFields': [ 'id', 'label', 'question', 'minScore' ],
        'chapterFields': [ 'id', 'label', 'goal', 'question', 'maxPoints' ],
        'metricFields': [ 'id', 'chapter', 'question', 'mark', 'stage', 'measureRule', 'scoreRule', 'state', 'since', 'threshold', 'target' ],
        'versionFields': [ 'version', 'kind', 'change' ],
        'marks': [ 'D', 'S1', 'S2' ],
        'stages': [ 1, 2, 3 ],
        'metricStates': [ 'observed', 'counts', 'replaced' ],
        'versionKinds': [ 'patch', 'minor', 'major' ],
        'measurementTypes': [ 'calibration', 'final' ],
        'occasions': [ 'phase', 'memo-end', 'release', 'month-end', 'manual' ],
        'versionPattern': '^[0-9]+\\.[0-9]+\\.[0-9]+$',
        'hashPattern': '^[0-9a-f]{7,40}$',
        'chartIdPattern': '^[A-Za-z][A-Za-z0-9-]*$',
        'assetPattern': '^[a-z][a-z0-9-]*\\.css$',
        'extensions': [ '.mjs', '.css' ]
    },
    'gateChecks': [ 'equals', 'evaluate', 'money', 'present' ],
    'evaluateReads': [ 'session:main', 'session:subagents' ],
    'answerTypes': [ 'array', 'boolean', 'number', 'object', 'string' ],
    'inputTypes': [ 'boolean', 'number', 'string' ],
    'limits': {
        'runMinutes': { 'min': 1, 'max': 30 },
        'maxParallelSubagents': { 'min': 1, 'max': 10 },
        'maxUsd': { 'min': 0, 'max': 100 }
    },
    'waitMinutes': { 'min': 1, 'max': 30 },
    'harnesses': {
        'claude-code': { 'variable': 'CLAUDE_CODE_SESSION_ID', 'suggestedDir': '~/.claude/projects' }
    },
    'lines': {
        'wake': [ 'ACTION', 'DONE', 'FAILED' ],
        'progress': [ 'RUN', 'STEP', 'VERIFY' ]
    },
    'runIdPattern': '^wf-[0-9]{8}-[0-9]{3}$',
    'idPattern': '^[a-z][A-Za-z0-9]*$',
    'namePattern': '^[a-z][a-z0-9-]*$',
    'taskPrefix': 'Benchmark task: ',
    'timing': {
        'pollMs': 100,
        'heartbeatSeconds': 5,
        'staleSeconds': 30,
        'watchMinutes': 29,
        'tokenMarginMinutes': 5,
        'readRetry': { 'attempts': 5, 'pause': 20 }
    },
    'redaction': {
        'minLength': 8,
        'forms': [ 'plain', 'urlEncoded', 'base64', 'base64url' ],
        'replacement': '[redacted:{name}]'
    }
}


export { workflowConfig }
