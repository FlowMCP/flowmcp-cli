const cases = {
    'CommandManager': [
        { 'id': 'command-manager-unknown-command', 'kind': 'command', 'home': 'basic', 'argv': [ 'nope' ], 'expect': { 'status': false, 'codes': [ 'CMD-001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-unknown-command-suggestion', 'kind': 'command', 'home': 'basic', 'argv': [ 'serch', 'echo' ], 'expect': { 'status': false, 'codes': [ 'CMD-021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-unknown-sub-command', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache', 'zzz' ], 'expect': { 'status': false, 'codes': [ 'CMD-002' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-unknown-sub-command-suggestion', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache', 'stats' ], 'expect': { 'status': false, 'codes': [ 'CMD-022' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-sub-command-missing', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache' ], 'expect': { 'status': false, 'codes': [ 'CMD-003' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-valid', 'kind': 'direct', 'call': 'commandManagerConfigValid', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-extra-key', 'kind': 'direct', 'call': 'commandManagerConfigExtraKey', 'expect': { 'status': false, 'codes': [ 'CMD-066' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-no-description', 'kind': 'direct', 'call': 'commandManagerConfigNoDescription', 'expect': { 'status': false, 'codes': [ 'CMD-051' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-unknown-flag', 'kind': 'direct', 'call': 'commandManagerConfigUnknownFlag', 'expect': { 'status': false, 'codes': [ 'CMD-052' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-double-alias', 'kind': 'direct', 'call': 'commandManagerConfigDoubleAlias', 'expect': { 'status': false, 'codes': [ 'CMD-056' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-unknown-note', 'kind': 'direct', 'call': 'commandManagerConfigUnknownNote', 'expect': { 'status': false, 'codes': [ 'CMD-057' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-unknown-output', 'kind': 'direct', 'call': 'commandManagerConfigUnknownOutput', 'expect': { 'status': false, 'codes': [ 'CMD-058' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-unknown-type', 'kind': 'direct', 'call': 'commandManagerConfigUnknownType', 'expect': { 'status': false, 'codes': [ 'CMD-061' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-bad-base', 'kind': 'direct', 'call': 'commandManagerConfigBadBase', 'expect': { 'status': false, 'codes': [ 'CMD-062' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-source-without-list-allowed', 'kind': 'direct', 'call': 'commandManagerConfigSourceWithoutListAllowed', 'expect': { 'status': false, 'codes': [ 'CMD-062' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-bad-range', 'kind': 'direct', 'call': 'commandManagerConfigBadRange', 'expect': { 'status': false, 'codes': [ 'CMD-063' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-unknown-requirement', 'kind': 'direct', 'call': 'commandManagerConfigUnknownRequirement', 'expect': { 'status': false, 'codes': [ 'CMD-065' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-unknown-arg', 'kind': 'direct', 'call': 'commandManagerConfigUnknownArg', 'expect': { 'status': false, 'codes': [ 'CMD-067' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-config-empty-group', 'kind': 'direct', 'call': 'commandManagerConfigEmptyGroup', 'expect': { 'status': false, 'codes': [ 'CMD-068' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-handler-config-missing-handler', 'kind': 'direct', 'call': 'commandManagerHandlerConfigMissingHandler', 'expect': { 'status': false, 'codes': [ 'CMD-054' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-config-extra-handler', 'kind': 'direct', 'call': 'commandManagerHandlerConfigExtraHandler', 'expect': { 'status': false, 'codes': [ 'CMD-055' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-config-missing-hint', 'kind': 'direct', 'call': 'commandManagerHandlerConfigMissingHint', 'expect': { 'status': false, 'codes': [ 'CMD-059' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-config-missing-value-source', 'kind': 'direct', 'call': 'commandManagerHandlerConfigMissingValueSource', 'expect': { 'status': false, 'codes': [ 'CMD-062' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-config-missing-requirement-check', 'kind': 'direct', 'call': 'commandManagerHandlerConfigMissingRequirementCheck', 'expect': { 'status': false, 'codes': [ 'CMD-065' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-config-extra-section', 'kind': 'direct', 'call': 'commandManagerHandlerConfigExtraSection', 'expect': { 'status': false, 'codes': [ 'CMD-066' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-module-throws-at-start', 'kind': 'direct', 'call': 'commandManagerHandlerModuleThrowsAtStart', 'expect': { 'status': false, 'codes': [ 'CMD-069' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-throws', 'kind': 'direct', 'call': 'commandManagerHandlerThrows', 'expect': { 'status': false, 'codes': [ 'CMD-080' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-hint-throws', 'kind': 'direct', 'call': 'commandManagerHintThrows', 'expect': { 'status': false, 'codes': [ 'CMD-010' ], 'messages': [ 'CMD-081' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.3, 'network': false } },
        { 'id': 'command-manager-requirement-check-throws', 'kind': 'direct', 'call': 'commandManagerRequirementCheckThrows', 'expect': { 'status': false, 'codes': [ 'CMD-082' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-value-source-throws', 'kind': 'direct', 'call': 'commandManagerValueSourceThrows', 'expect': { 'status': false, 'codes': [ 'CMD-083' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-answers-wrong-shape', 'kind': 'direct', 'call': 'commandManagerHandlerAnswersWrongShape', 'expect': { 'status': false, 'codes': [ 'CMD-084' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-handler-reads-undeclared-arg', 'kind': 'direct', 'call': 'commandManagerHandlerReadsUndeclaredArg', 'expect': { 'status': false, 'codes': [ 'CMD-060' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-execution-parse-throws', 'kind': 'direct', 'call': 'commandManagerParseThrows', 'expect': { 'status': false, 'codes': [ 'CMD-099' ] }, 'cost': { 'seconds': 0.1, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'allowlist add': [
        { 'id': 'command-manager-arg-wrong-form', 'kind': 'command', 'home': 'basic', 'argv': [ 'allowlist', 'add', 'Bad..Name' ], 'expect': { 'status': false, 'codes': [ 'CMD-011' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-deprecated-warning', 'kind': 'command', 'home': 'basic', 'argv': [ 'allowlist', 'add', 'left-pad' ], 'expect': { 'status': true, 'codes': [], 'messages': [ 'CMD-020' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'cache clear': [
        { 'id': 'command-manager-default-null', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache', 'clear' ], 'expect': { 'status': true, 'codes': [], 'messages': [ 'CMD-041' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'cache status': [
        { 'id': 'command-manager-too-many-arguments', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache', 'status', 'extra' ], 'expect': { 'status': false, 'codes': [ 'CMD-005' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-flag-not-accepted', 'kind': 'command', 'home': 'basic', 'argv': [ 'cache', 'status', '--zzz' ], 'expect': { 'status': false, 'codes': [ 'CMD-006' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'call': [
        { 'id': 'command-manager-required-argument-missing', 'kind': 'command', 'home': 'basic', 'argv': [ 'call' ], 'expect': { 'status': false, 'codes': [ 'CMD-004' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.6, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-json-not-valid', 'kind': 'command', 'home': 'basic', 'argv': [ 'call', 'demo/tool/echo', '{bad' ], 'expect': { 'status': false, 'codes': [ 'CMD-010' ], 'messages': [ 'CMD-030' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-json-not-valid-unknown-tool', 'kind': 'command', 'home': 'basic', 'argv': [ 'call', 'nope/tool/x', '{bad' ], 'expect': { 'status': false, 'codes': [ 'CMD-010' ], 'messages': [ 'CMD-031' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-arguments-swapped', 'kind': 'command', 'home': 'basic', 'argv': [ 'call', '{"text":"a"}', 'demo/tool/echo' ], 'expect': { 'status': false, 'codes': [ 'CMD-015' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.2, 'network': false } }
    ],
    'env doctor': [
        { 'id': 'command-manager-defaults-applied', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'doctor' ], 'expect': { 'status': true, 'codes': [], 'messages': [ 'CMD-040', 'CMD-041' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.4, 'cpuSeconds': 0.2, 'network': false } },
        { 'id': 'command-manager-value-not-in-source', 'kind': 'command', 'home': 'basic', 'argv': [ 'env', 'doctor', '--schema', 'zzzzzzz' ], 'expect': { 'status': false, 'codes': [ 'CMD-009' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.2, 'network': false } }
    ],
    'grading config': [
        { 'id': 'command-manager-flag-suggestion', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'config', '--jsn' ], 'expect': { 'status': false, 'codes': [ 'CMD-023' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-flag-needs-value', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'config', '--set-data-dir' ], 'expect': { 'status': false, 'codes': [ 'CMD-007' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'grading deterministic': [
        { 'id': 'command-manager-integer-wrong-type', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'deterministic', 'demo', '--throttle', 'abc' ], 'expect': { 'status': false, 'codes': [ 'CMD-008' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-integer-below-minimum', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'deterministic', 'demo', '--throttle=-5' ], 'expect': { 'status': false, 'codes': [ 'CMD-012' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-integer-above-maximum', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'deterministic', 'demo', '--throttle', '99999' ], 'expect': { 'status': false, 'codes': [ 'CMD-016' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'grading non-deterministic': [
        { 'id': 'command-manager-exactly-one-flag', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'non-deterministic', 'demo' ], 'expect': { 'status': false, 'codes': [ 'CMD-014' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-enum-not-allowed', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'non-deterministic', 'demo', '--emit-prompts', '--on-conflict', 'zzzzzz' ], 'expect': { 'status': false, 'codes': [ 'CMD-009' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-enum-suggestion', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'non-deterministic', 'demo', '--emit-prompts', '--on-conflict', 'skp' ], 'expect': { 'status': false, 'codes': [ 'CMD-024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-value-not-allowed-right-now', 'kind': 'command', 'home': 'basic', 'argv': [ 'grading', 'non-deterministic', 'demo', '--emit-prompts', '--phase', 'zzzzzzzz' ], 'expect': { 'status': false, 'codes': [ 'CMD-025' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.2, 'network': false } }
    ],
    'list': [
        { 'id': 'command-manager-requires-initialized', 'kind': 'command', 'home': 'empty', 'argv': [ 'list' ], 'expect': { 'status': false, 'codes': [ 'CMD-070' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'command-manager-requires-schema-folders', 'kind': 'command', 'home': 'basic', 'overlays': [ 'doctor-folders-empty' ], 'argv': [ 'list' ], 'expect': { 'status': false, 'codes': [ 'CMD-071' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ],
    'prompt add': [
        { 'id': 'command-manager-required-flag-missing', 'kind': 'direct', 'call': 'commandManagerRequiredFlagMissing', 'expect': { 'status': false, 'codes': [ 'CMD-013' ] }, 'cost': { 'seconds': 0.2, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
