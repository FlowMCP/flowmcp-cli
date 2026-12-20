const quick = { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false }
const enabled = [ 'workflow-enabled' ]


const cases = {
    'workflow list': [
        { 'id': 'workflow-list-enabled', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'list' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'folder', 'logins', 'workflows' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-list-not-enabled', 'kind': 'command', 'home': 'basic', 'argv': [ 'workflow', 'list' ], 'expect': { 'status': false, 'codes': [ 'WFL-001' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow status': [
        { 'id': 'workflow-status-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'status', 'wf-20261201-999' ], 'expect': { 'status': false, 'codes': [ 'WFL-013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow start': [
        { 'id': 'workflow-ask-answered', 'kind': 'direct', 'call': 'workflowAskAnswered', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-ask-cancelled-and-resumed', 'kind': 'direct', 'call': 'workflowAskCancelledAndResumed', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-bench-verified', 'kind': 'direct', 'call': 'workflowBenchVerified', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-bench-late-row', 'kind': 'direct', 'call': 'workflowBenchLateRow', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-bench-resumed', 'kind': 'direct', 'call': 'workflowBenchResumed', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-login-stored', 'kind': 'direct', 'call': 'workflowLoginStored', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-login-refused', 'kind': 'direct', 'call': 'workflowLoginRefused', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-token-rules', 'kind': 'direct', 'call': 'workflowTokenRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-token-expired', 'kind': 'direct', 'call': 'workflowTokenExpired', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-detached', 'kind': 'direct', 'call': 'workflowDetached', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-engine-steps', 'kind': 'direct', 'call': 'workflowEngineSteps', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-definition-rules', 'kind': 'direct', 'call': 'workflowDefinitionRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-part-rules', 'kind': 'direct', 'call': 'workflowPartRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-start-unknown', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-missing' ], 'expect': { 'status': false, 'codes': [ 'WFL-003' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-broken', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-broken' ], 'expect': { 'status': false, 'codes': [ 'WFL-004' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-invalid', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-invalid' ], 'expect': { 'status': false, 'codes': [ 'WFL-005' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-bench-without-session', 'kind': 'command', 'home': 'basic', 'overlays': [ 'workflow-enabled', 'workflow-session' ], 'argv': [ 'workflow', 'start', 'sample-bench', '--input', '{"item":"sky"}' ], 'expect': { 'status': false, 'codes': [ 'WFL-011' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-throws', 'kind': 'fault', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-flow', '--input', '{"text":"sample text"}', '--foreground' ], 'fault': { 'method': 'envEntries', 'mode': 'throw' }, 'expect': { 'status': false, 'codes': [ 'WFL-099' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-flow-foreground','kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-flow', '--input', '{"text":"sample text"}', '--foreground' ], 'expect': { 'status': true, 'codes': [], 'fields': [ 'output', 'state' ], 'files': { 'added': [ '.flowmcp/experimental/runs/<stamp>/state.json', '.flowmcp/experimental/runs/<stamp>/progress.log', '.flowmcp/experimental/runs/<stamp>/steps/01-echo.json', '.flowmcp/experimental/runs/<stamp>/steps/02-shape.json', '.flowmcp/experimental/runs/<stamp>/steps/03-check.json' ] } }, 'cost': quick }
    ]
}


export { cases }
