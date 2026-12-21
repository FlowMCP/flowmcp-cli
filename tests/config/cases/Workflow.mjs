const quick = { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false }
const enabled = [ 'workflow-enabled' ]


const cases = {
    'workflow list': [
        { 'id': 'workflow-list-enabled', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'list' ], 'expect': { 'status': true, 'codes': [ 'WFL-S040' ], 'fields': [ 'folder', 'logins', 'workflows' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-list-not-enabled', 'kind': 'command', 'home': 'basic', 'argv': [ 'workflow', 'list' ], 'expect': { 'status': false, 'codes': [ 'WFL-E001' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow status': [
        { 'id': 'workflow-status-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'status', 'wf-20261201-999' ], 'expect': { 'status': false, 'codes': [ 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow start': [
        { 'id': 'workflow-ask-answered', 'kind': 'direct', 'call': 'workflowAskAnswered', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'WFL-E012', 'WFL-E013', 'WFL-E015', 'WFL-E016', 'WFL-E018', 'WFL-E032', 'WFL-E033', 'WFL-E034', 'WFL-S042', 'WFL-S045', 'WFL-S046', 'WFL-S047', 'WFL-S050', 'WFL-S051' ], 'cost': quick },
        { 'id': 'workflow-ask-cancelled-and-resumed', 'kind': 'direct', 'call': 'workflowAskCancelledAndResumed', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'WFL-E012', 'WFL-E014', 'WFL-E026', 'WFL-S042', 'WFL-S045', 'WFL-S046', 'WFL-S049' ], 'cost': quick },
        { 'id': 'workflow-bench-verified', 'kind': 'direct', 'call': 'workflowBenchVerified', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'WFL-E010', 'WFL-E011', 'WFL-E016', 'WFL-E019', 'WFL-S042', 'WFL-S043', 'WFL-S045', 'WFL-S046' ], 'cost': quick },
        { 'id': 'workflow-bench-late-row', 'kind': 'direct', 'call': 'workflowBenchLateRow', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'WFL-S042', 'WFL-S043', 'WFL-S045', 'WFL-S046', 'WFL-W044' ], 'cost': quick },
        { 'id': 'workflow-bench-resumed', 'kind': 'direct', 'call': 'workflowBenchResumed', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'WFL-E011', 'WFL-E019', 'WFL-E026', 'WFL-E028', 'WFL-E035', 'WFL-S043', 'WFL-S045', 'WFL-S046', 'WFL-S049', 'WFL-W044' ], 'cost': quick },
        { 'id': 'workflow-login-stored', 'kind': 'direct', 'call': 'workflowLoginStored', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CAL-S019', 'CMD-I040', 'CMD-I041', 'DOC-I008', 'DOC-S010', 'ENV-E035', 'ENV-E036', 'GDE-S013', 'LIS-S003', 'LIS-W001', 'OAU-E012', 'SCH-E009', 'SRH-S004', 'SRH-W001', 'TOK-E007', 'TOK-S008', 'TOK-S009', 'WFL-E012', 'WFL-S040', 'WFL-S046' ], 'cost': quick },
        { 'id': 'workflow-login-refused', 'kind': 'direct', 'call': 'workflowLoginRefused', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I041', 'OAU-E007', 'OAU-E008', 'OAU-E009', 'TOK-S008', 'WFL-E026', 'WFL-S049' ], 'cost': quick },
        { 'id': 'workflow-token-rules', 'kind': 'direct', 'call': 'workflowTokenRules', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'ENV-E037', 'OAU-E001', 'OAU-E010', 'TOK-E001', 'TOK-E003', 'TOK-E004', 'TOK-E006', 'TOK-S008', 'WFL-E002', 'WFL-E020' ], 'cost': quick },
        { 'id': 'workflow-token-expired', 'kind': 'direct', 'call': 'workflowTokenExpired', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'TOK-E005', 'TOK-S008', 'TOK-S009', 'WFL-S046' ], 'cost': quick },
        { 'id': 'workflow-detached', 'kind': 'direct', 'call': 'workflowDetached', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'WFL-S050', 'WFL-S052' ], 'cost': quick },
        { 'id': 'workflow-run-inline', 'kind': 'direct', 'call': 'workflowRunInline', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'WFL-E037', 'WFL-S041', 'WFL-S042', 'WFL-S048', 'WFL-S052' ], 'cost': quick },
        { 'id': 'workflow-engine-steps', 'kind': 'direct', 'call': 'workflowEngineSteps', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-definition-rules', 'kind': 'direct', 'call': 'workflowDefinitionRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-part-rules', 'kind': 'direct', 'call': 'workflowPartRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-start-unknown', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-missing' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E003' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-broken', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-broken' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E004' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-invalid', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-invalid' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E005' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-bench-without-session', 'kind': 'command', 'home': 'basic', 'overlays': [ 'workflow-enabled', 'workflow-session' ], 'argv': [ 'workflow', 'start', 'sample-bench', '--input', '{"item":"sky"}' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E011' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-throws', 'kind': 'fault', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-flow', '--input', '{"text":"sample text"}', '--foreground' ], 'fault': { 'method': 'envEntries', 'mode': 'throw' }, 'expect': { 'status': false, 'codes': [ 'WFL-E099' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-flow-foreground','kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-flow', '--input', '{"text":"sample text"}', '--foreground' ], 'expect': { 'status': true, 'codes': [ 'CMD-I041', 'WFL-S046' ], 'fields': [ 'output', 'state' ], 'files': { 'added': [ '.flowmcp/experimental/runs/<stamp>/state.json', '.flowmcp/experimental/runs/<stamp>/progress.log', '.flowmcp/experimental/runs/<stamp>/steps/01-echo.json', '.flowmcp/experimental/runs/<stamp>/steps/02-shape.json', '.flowmcp/experimental/runs/<stamp>/steps/03-check.json' ] } }, 'cost': quick }
    ]
}


export { cases }
