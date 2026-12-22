const quick = { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false }
const enabled = [ 'workflow-enabled' ]
const withSession = [ 'workflow-enabled', 'workflow-session' ]


const cases = {
    'workflow cache': [
        { 'id': 'workflow-cache-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'cache', 'wf-20261201-999', 'measure' ], 'expect': { 'status': false, 'codes': [ 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow cancel': [
        { 'id': 'workflow-cancel-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'cancel', 'wf-20261201-999' ], 'expect': { 'status': false, 'codes': [ 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow result': [
        { 'id': 'workflow-result-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'result', 'wf-20261201-999' ], 'expect': { 'status': false, 'codes': [ 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow resume': [
        { 'id': 'workflow-resume-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': withSession, 'argv': [ 'workflow', 'resume', 'wf-20261201-999', '--from', 'next', '--session', 'sample-session-0001' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow run': [
        { 'id': 'workflow-run-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'run', 'wf-20261201-999' ], 'expect': { 'status': false, 'codes': [ 'CMD-I041', 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow store create': [
        { 'id': 'workflow-store-create-not-enabled', 'kind': 'command', 'home': 'basic', 'argv': [ 'workflow', 'store', 'create' ], 'expect': { 'status': false, 'codes': [ 'WFL-E001' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow store status': [
        { 'id': 'workflow-store-status-not-enabled', 'kind': 'command', 'home': 'basic', 'argv': [ 'workflow', 'store', 'status' ], 'expect': { 'status': false, 'codes': [ 'WFL-E001' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow submit': [
        { 'id': 'workflow-submit-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': withSession, 'argv': [ 'workflow', 'submit', 'wf-20261201-999', 'one', '"yes"', '--session', 'sample-session-0001' ], 'expect': { 'status': false, 'codes': [ 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow task': [
        { 'id': 'workflow-task-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': withSession, 'argv': [ 'workflow', 'task', 'wf-20261201-999', 'one', '--session', 'sample-session-0001' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow watch': [
        { 'id': 'workflow-watch-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'watch', 'wf-20261201-999' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow list': [
        { 'id': 'workflow-list-enabled', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'list' ], 'expect': { 'status': true, 'codes': [ 'WFL-S040' ], 'fields': [ 'benchmarks', 'experimental', 'logins' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-list-not-enabled', 'kind': 'command', 'home': 'basic', 'argv': [ 'workflow', 'list' ], 'expect': { 'status': false, 'codes': [ 'WFL-E001' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow rebuild': [
        { 'id': 'workflow-rebuild-empty', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'rebuild', 'benchmark:sample/flow' ], 'expect': { 'status': true, 'codes': [ 'BEN-S014' ], 'fields': [ 'kept', 'ref', 'series', 'version', 'written' ], 'files': { 'added': [ '.flowmcp/grading/benchmarks/sample/flow/series.json' ] } }, 'cost': quick },
        { 'id': 'workflow-rebuild-extra-part', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'rebuild', 'benchmark:sample/flow/start' ], 'expect': { 'status': false, 'codes': [ 'WFL-E003' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow status': [
        { 'id': 'workflow-status-unknown-run', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'status', 'wf-20261201-999' ], 'expect': { 'status': false, 'codes': [ 'WFL-E013' ], 'files': 'unchanged' }, 'cost': quick }
    ],
    'workflow start': [
        { 'id': 'workflow-ask-answered', 'kind': 'direct', 'call': 'workflowAskAnswered', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CMD-I040', 'CMD-I041', 'WFL-E011', 'WFL-E013', 'WFL-E015', 'WFL-E016', 'WFL-E018', 'WFL-E032', 'WFL-E033', 'WFL-E034', 'WFL-S042', 'WFL-S045', 'WFL-S046', 'WFL-S047', 'WFL-S050', 'WFL-S051' ], 'cost': quick },
        { 'id': 'workflow-ask-cancelled-and-resumed', 'kind': 'direct', 'call': 'workflowAskCancelledAndResumed', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CMD-I040', 'CMD-I041', 'WFL-E014', 'WFL-E026', 'WFL-E035', 'WFL-S042', 'WFL-S045', 'WFL-S046', 'WFL-S049' ], 'cost': quick },
        { 'id': 'workflow-bench-verified', 'kind': 'direct', 'call': 'workflowBenchVerified', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CMD-I040', 'CMD-I041', 'ENV-E038', 'WFL-E010', 'WFL-E011', 'WFL-E016', 'WFL-E019', 'WFL-E031','WFL-S042', 'WFL-S043', 'WFL-S045', 'WFL-S046' ], 'cost': quick },
        { 'id': 'workflow-bench-late-row', 'kind': 'direct', 'call': 'workflowBenchLateRow', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CMD-I041', 'WFL-S042', 'WFL-S043', 'WFL-S045', 'WFL-S046', 'WFL-W044' ], 'cost': quick },
        { 'id': 'workflow-bench-resumed', 'kind': 'direct', 'call': 'workflowBenchResumed', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CMD-I040', 'CMD-I041', 'WFL-E011', 'WFL-E019', 'WFL-E026', 'WFL-E028', 'WFL-E035', 'WFL-S043', 'WFL-S045', 'WFL-S046', 'WFL-S049', 'WFL-W044' ], 'cost': quick },
        { 'id': 'workflow-login-stored', 'kind': 'direct', 'call': 'workflowLoginStored', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CAL-S019', 'CMD-I040', 'CMD-I041', 'DOC-I008', 'DOC-S010', 'ENV-E035', 'ENV-E036', 'GDE-S013', 'LIS-S003', 'LIS-W001', 'OAU-E012', 'RED-W001', 'SCH-E009', 'SRH-S004', 'SRH-W001', 'TOK-E007', 'TOK-S008', 'TOK-S009', 'WFL-E012', 'WFL-S040', 'WFL-S046' ], 'cost': quick },
        { 'id': 'workflow-login-refused', 'kind': 'direct', 'call': 'workflowLoginRefused', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I041', 'OAU-E007', 'OAU-E008', 'OAU-E009', 'TOK-S008', 'WFL-E026', 'WFL-S049' ], 'cost': quick },
        { 'id': 'workflow-token-rules', 'kind': 'direct', 'call': 'workflowTokenRules', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'ENV-E037', 'OAU-E001', 'OAU-E010', 'TOK-E001', 'TOK-E003', 'TOK-E004', 'TOK-E006', 'TOK-S008', 'WFL-E002', 'WFL-E020' ], 'cost': quick },
        { 'id': 'workflow-token-expired', 'kind': 'direct', 'call': 'workflowTokenExpired', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'TOK-E005', 'TOK-S008', 'TOK-S009', 'WFL-S046' ], 'cost': quick },
        { 'id': 'workflow-detached', 'kind': 'direct', 'call': 'workflowDetached', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'CMD-I040', 'CMD-I041', 'WFL-S050', 'WFL-S052' ], 'cost': quick },
        { 'id': 'workflow-benchmark-rules', 'kind': 'direct', 'call': 'workflowBenchmarkRules', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-E001', 'BEN-E002', 'BEN-E003', 'BEN-E004', 'BEN-E005', 'BEN-E006', 'BEN-E007', 'BEN-E008', 'BEN-E009', 'BEN-E010', 'BEN-E011', 'BEN-E012', 'BEN-E017', 'BEN-I015', 'BEN-S013', 'BEN-S014', 'BEN-W016', 'CMD-I040', 'CMD-I041', 'ENV-E019', 'SKC-E009', 'SKC-S014', 'SKC-S015', 'WFL-E003', 'WFL-E014', 'WFL-S040', 'WFL-S046', 'WFL-W053' ], 'cost': quick },
        { 'id': 'workflow-input-stdin', 'kind': 'direct', 'call': 'workflowInputStdin', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CMD-I040', 'ENV-E040', 'WFL-E010', 'WFL-S046' ], 'cost': quick },
        { 'id': 'workflow-measurement-rules', 'kind': 'direct', 'call': 'workflowMeasurementRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-crash-owners', 'kind': 'direct', 'call': 'workflowCrashOwners', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-E099', 'COD-E099', 'GRA-E099', 'OAU-E099', 'RED-E099', 'SCH-E099', 'TOK-E099', 'WFL-E099' ], 'cost': quick },
        { 'id': 'workflow-run-inline', 'kind': 'direct', 'call': 'workflowRunInline', 'expect': { 'status': true, 'codes': [] }, 'proves': [ 'BEN-S013', 'CMD-I040', 'CMD-I041', 'WFL-E029', 'WFL-E037', 'WFL-S041', 'WFL-S042', 'WFL-S048', 'WFL-S050', 'WFL-S052' ], 'cost': quick },
        { 'id': 'workflow-engine-steps', 'kind': 'direct', 'call': 'workflowEngineSteps', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-definition-rules', 'kind': 'direct', 'call': 'workflowDefinitionRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-part-rules', 'kind': 'direct', 'call': 'workflowPartRules', 'expect': { 'status': true, 'codes': [] }, 'cost': quick },
        { 'id': 'workflow-start-unknown', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'sample-missing' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E003' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-missing-benchmark', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'benchmark:sample/missing' ], 'expect': { 'status': false, 'codes': [ 'BEN-E006', 'CMD-I040', 'CMD-I041' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-broken', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'benchmark:sample/broken' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E004' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-invalid', 'kind': 'command', 'home': 'basic', 'overlays': enabled, 'argv': [ 'workflow', 'start', 'benchmark:sample/invalid' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E005' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-bench-without-session', 'kind': 'command', 'home': 'basic', 'overlays': withSession, 'argv': [ 'workflow', 'start', 'benchmark:sample/bench', '--input', '{"item":"sky","hash":"abc1234","type":"calibration"}' ], 'expect': { 'status': false, 'codes': [ 'CMD-I040', 'CMD-I041', 'WFL-E011' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-throws', 'kind': 'fault', 'home': 'basic', 'overlays': withSession, 'argv': [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"sample text","hash":"abc1234","type":"calibration"}', '--session', 'sample-session-0001', '--foreground' ], 'fault': { 'method': 'envEntries', 'mode': 'throw' }, 'expect': { 'status': false, 'codes': [ 'WFL-E099' ], 'files': 'unchanged' }, 'cost': quick },
        { 'id': 'workflow-start-flow-foreground','kind': 'command', 'home': 'basic', 'overlays': withSession, 'argv': [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"sample text","hash":"abc1234","type":"calibration"}', '--session', 'sample-session-0001', '--foreground' ], 'expect': { 'status': true, 'codes': [ 'BEN-S013', 'CMD-I041', 'WFL-S046' ], 'fields': [ 'measurement', 'output', 'state' ], 'files': { 'added': [ '.flowmcp/grading/benchmarks/sample/flow/runs/<stamp>/state.json', '.flowmcp/grading/benchmarks/sample/flow/runs/<stamp>/progress.log', '.flowmcp/grading/benchmarks/sample/flow/runs/<stamp>/steps/01-echo.json', '.flowmcp/grading/benchmarks/sample/flow/runs/<stamp>/steps/02-shape.json', '.flowmcp/grading/benchmarks/sample/flow/runs/<stamp>/steps/03-check.json', '.flowmcp/grading/benchmarks/sample/flow/runs/<stamp>/steps/05-raw.json', '.flowmcp/grading/benchmarks/sample/flow/0.1.0/<stamp>/output.json', '.flowmcp/grading/benchmarks/sample/flow/0.1.0/<stamp>/chartdata/total.json', '.flowmcp/grading/benchmarks/sample/flow/0.1.0/<stamp>/index.html', '.flowmcp/grading/benchmarks/sample/flow/0.1.0/<stamp>/style.css' ] } }, 'cost': quick }
    ]
}


export { cases }
