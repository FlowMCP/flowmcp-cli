const workflowConfig = {
    'access': [ 'use', 'write' ],
    'answerTypes': [ 'array', 'boolean', 'number', 'object', 'string' ],
    'benchmark': {
        'assetPattern': '^[a-z][a-z0-9-]*\\.css$',
        'chapterFields': [ 'id', 'label', 'goal', 'question', 'maxPoints' ],
        'chartIdPattern': '^[A-Za-z][A-Za-z0-9-]*$',
        'extensions': [ '.mjs', '.css' ],
        'folder': 'benchmarks',
        'format': 'flowmcp-benchmark',
        'formatVersions': [ '0.1.0-experimental' ],
        'goalFields': [ 'id', 'label', 'question', 'minScore' ],
        'hashPattern': '^[0-9a-f]{7,40}$',
        'indexFields': [ 'format', 'formatVersion', 'namespace', 'name', 'version', 'description', 'parts' ],
        'marks': [ 'D', 'S1', 'S2' ],
        'measurementTypes': [ 'calibration', 'final' ],
        'metricFields': [ 'id', 'chapter', 'question', 'mark', 'stage', 'measureRule', 'scoreRule', 'state', 'since', 'threshold', 'target' ],
        'metricStates': [ 'observed', 'counts', 'replaced' ],
        'occasions': [ 'phase', 'memo-end', 'release', 'month-end', 'manual' ],
        'partFields': [ 'workflow', 'benchmark', 'converter', 'report', 'skills' ],
        'rawFields': [ 'subject', 'measurement', 'values', 'findings', 'questions', 'upkeep' ],
        'requiredSkills': [ 'start', 'report' ],
        'rulesFields': [ 'goals', 'chapters', 'metrics', 'versions', 'expectation' ],
        'stages': [ 1, 2, 3 ],
        'versionFields': [ 'version', 'kind', 'change' ],
        'versionKinds': [ 'patch', 'minor', 'major' ],
        'versionPattern': '^[0-9]+\\.[0-9]+\\.[0-9]+$'
    },
    'evaluateReads': [ 'session:main', 'session:subagents' ],
    'experimentalVersion': '4.4',
    'format': 'flowmcp-workflow',
    'formatVersions': [ '0.3.0-experimental' ],
    'gateChecks': [ 'equals', 'evaluate', 'money', 'present' ],
    'harnesses': {
        'claude-code': { 'variable': 'CLAUDE_CODE_SESSION_ID', 'suggestedDir': '~/.claude/projects' }
    },
    'headerFields': [ 'format', 'formatVersion', 'name', 'version', 'description', 'verification', 'tokenAccess', 'harness', 'resumable', 'limits' ],
    'idPattern': '^[a-z][A-Za-z0-9]*$',
    'inputTypes': [ 'boolean', 'number', 'string' ],
    'kinds': {
        'commit':    { 'sources': [ 'template' ], 'wake': null, 'checks': [], 'resumable': false },
        'compute':   { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [], 'resumable': true },
        'evaluate':  { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [ 'custom' ], 'resumable': true },
        'exchange':  { 'sources': [ 'template' ], 'wake': null, 'checks': [], 'resumable': false },
        'gate':      { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [], 'resumable': true },
        'receive':   { 'sources': [ 'template' ], 'wake': 'login', 'checks': [], 'resumable': false },
        'subagents': { 'sources': [ 'benchmark' ], 'wake': 'spawn-agent', 'checks': [ 'prompt-as-declared', 'protocol-as-expected', 'submit-from-same-agent' ], 'resumable': true },
        'toolCall':  { 'sources': [ 'benchmark' ], 'wake': null, 'checks': [], 'resumable': true },
        'user':      { 'sources': [ 'benchmark' ], 'wake': 'ask-user', 'checks': [], 'resumable': true },
        'verify':    { 'sources': [ 'template' ], 'wake': null, 'checks': [], 'resumable': false }
    },
    'limits': {
        'maxParallelSubagents': { 'min': 1, 'max': 10 },
        'maxUsd': { 'min': 0, 'max': 100 },
        'runMinutes': { 'min': 1, 'max': 30 }
    },
    'lines': {
        'progress': [ 'RUN', 'STEP', 'VERIFY' ],
        'wake': [ 'ACTION', 'DONE', 'FAILED' ]
    },
    'namePattern': '^[a-z][a-z0-9-]*$',
    'progressModes': [ 'lines', 'silent' ],
    'redaction': {
        'forms': [ 'plain', 'urlEncoded', 'base64', 'base64url' ],
        'minLength': 8,
        'replacement': '[redacted:{name}]'
    },
    'runIdPattern': '^wf-[0-9]{8}-[0-9]{3}$',
    'stepFields': [ 'id', 'kind', 'progress', 'resumable', 'verification' ],
    'taskPrefix': 'Benchmark task: ',
    'timing': {
        'heartbeatSeconds': 5,
        'pollMs': 100,
        'readRetry': { 'attempts': 5, 'pause': 20 },
        'staleSeconds': 30,
        'tokenMarginMinutes': 5,
        'watchMinutes': 29
    },
    'waitMinutes': { 'max': 30, 'min': 1 }
}


export { workflowConfig }
