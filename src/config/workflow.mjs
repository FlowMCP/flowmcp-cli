const workflowConfig = {
    'experimentalVersion': '4.4',
    'format': 'flowmcp-workflow',
    'formatVersions': [ '0.2.0-experimental' ],
    'headerFields': [ 'format', 'formatVersion', 'name', 'version', 'description', 'type', 'verification', 'tokenAccess', 'harness', 'resumable', 'limits' ],
    'types': [ 'benchmark', 'login', 'workflow' ],
    'access': [ 'use', 'write' ],
    'progressModes': [ 'lines', 'silent' ],
    'stepFields': [ 'id', 'kind', 'progress', 'resumable', 'verification' ],
    'kinds': {
        'toolCall':  { 'types': [ 'benchmark', 'workflow' ], 'wake': null, 'checks': [], 'resumable': true },
        'compute':   { 'types': [ 'benchmark', 'workflow' ], 'wake': null, 'checks': [], 'resumable': true },
        'gate':      { 'types': [ 'benchmark', 'workflow' ], 'wake': null, 'checks': [], 'resumable': true },
        'user':      { 'types': [ 'benchmark', 'workflow' ], 'wake': 'ask-user', 'checks': [], 'resumable': true },
        'subagents': { 'types': [ 'benchmark', 'workflow' ], 'wake': 'spawn-agent', 'checks': [ 'prompt-as-declared', 'protocol-as-expected', 'submit-from-same-agent' ], 'resumable': true },
        'evaluate':  { 'types': [ 'benchmark', 'workflow' ], 'wake': null, 'checks': [ 'custom' ], 'resumable': true },
        'receive':   { 'types': [ 'login' ], 'wake': 'login', 'checks': [], 'resumable': false },
        'exchange':  { 'types': [ 'login' ], 'wake': null, 'checks': [], 'resumable': false },
        'verify':    { 'types': [ 'login' ], 'wake': null, 'checks': [], 'resumable': false },
        'commit':    { 'types': [ 'login' ], 'wake': null, 'checks': [], 'resumable': false }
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
