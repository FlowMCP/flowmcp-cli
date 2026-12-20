const cases = {
    'ErrorManager': [
        { 'id': 'error-manager-valid', 'kind': 'direct', 'call': 'errorManagerValid', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-without-own-codes', 'kind': 'direct', 'call': 'errorManagerWithoutOwnCodes', 'expect': { 'status': false, 'codes': [ 'ERR-000' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-entry-valid', 'kind': 'direct', 'call': 'errorManagerEntryValid', 'expect': { 'status': false, 'codes': [ 'ENV-002' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-entry-unknown-code', 'kind': 'direct', 'call': 'errorManagerUnknownCode', 'expect': { 'status': false, 'codes': [ 'ERR-001' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-entry-placeholder-missing', 'kind': 'direct', 'call': 'errorManagerPlaceholderMissing', 'expect': { 'status': false, 'codes': [ 'ERR-002' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-entry-value-surplus', 'kind': 'direct', 'call': 'errorManagerValueSurplus', 'expect': { 'status': false, 'codes': [ 'ERR-003' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-fill-template-missing', 'kind': 'direct', 'call': 'errorManagerTemplateMissing', 'expect': { 'status': false, 'codes': [ 'ERR-004' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-message-valid', 'kind': 'direct', 'call': 'errorManagerMessageValid', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-message-placeholder-missing', 'kind': 'direct', 'call': 'errorManagerMessagePlaceholderMissing', 'expect': { 'status': false, 'codes': [ 'ERR-002' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-message-value-surplus', 'kind': 'direct', 'call': 'errorManagerMessageValueSurplus', 'expect': { 'status': false, 'codes': [ 'ERR-003' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-message-unknown-key', 'kind': 'direct', 'call': 'errorManagerMessageUnknownKey', 'expect': { 'status': false, 'codes': [ 'ERR-016' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-code-bad-format', 'kind': 'direct', 'call': 'errorManagerCodeBadFormat', 'expect': { 'status': false, 'codes': [ 'ERR-010' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-code-wrong-keys', 'kind': 'direct', 'call': 'errorManagerCodeWrongKeys', 'expect': { 'status': false, 'codes': [ 'ERR-011' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-code-bad-severity', 'kind': 'direct', 'call': 'errorManagerCodeBadSeverity', 'expect': { 'status': false, 'codes': [ 'ERR-012' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-code-bad-message', 'kind': 'direct', 'call': 'errorManagerCodeBadMessage', 'expect': { 'status': false, 'codes': [ 'ERR-013' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-code-empty-detail', 'kind': 'direct', 'call': 'errorManagerCodeEmptyDetail', 'expect': { 'status': false, 'codes': [ 'ERR-014' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-texts-not-object', 'kind': 'direct', 'call': 'errorManagerTextsNotObject', 'expect': { 'status': false, 'codes': [ 'ERR-015' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'error-manager-texts-broken', 'kind': 'direct', 'call': 'errorManagerTextsBroken', 'expect': { 'status': false, 'codes': [ 'ERR-015' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
