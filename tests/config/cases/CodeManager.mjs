const cases = {
    'CodeManager': [
        { 'id': 'code-manager-valid', 'kind': 'direct', 'call': 'codeManagerValid', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-without-own-codes', 'kind': 'direct', 'call': 'codeManagerWithoutOwnCodes', 'expect': { 'status': false, 'codes': [ 'COD-E000' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-entry-valid', 'kind': 'direct', 'call': 'codeManagerEntryValid', 'expect': { 'status': false, 'codes': [ 'ENV-E002' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-full-form', 'kind': 'direct', 'call': 'codeManagerFullForm', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-entry-unknown-code', 'kind': 'direct', 'call': 'codeManagerUnknownCode', 'expect': { 'status': false, 'codes': [ 'COD-E001' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-entry-placeholder-missing', 'kind': 'direct', 'call': 'codeManagerPlaceholderMissing', 'expect': { 'status': false, 'codes': [ 'COD-E002' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-entry-value-surplus', 'kind': 'direct', 'call': 'codeManagerValueSurplus', 'expect': { 'status': false, 'codes': [ 'COD-E003' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-fill-template-missing', 'kind': 'direct', 'call': 'codeManagerTemplateMissing', 'expect': { 'status': false, 'codes': [ 'COD-E004' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-message-valid', 'kind': 'direct', 'call': 'codeManagerMessageValid', 'expect': { 'status': true, 'codes': [] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-message-placeholder-missing', 'kind': 'direct', 'call': 'codeManagerMessagePlaceholderMissing', 'expect': { 'status': false, 'codes': [ 'COD-E002' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-message-value-surplus', 'kind': 'direct', 'call': 'codeManagerMessageValueSurplus', 'expect': { 'status': false, 'codes': [ 'COD-E003' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-message-unknown-key', 'kind': 'direct', 'call': 'codeManagerMessageUnknownKey', 'expect': { 'status': false, 'codes': [ 'COD-E016' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-code-bad-format', 'kind': 'direct', 'call': 'codeManagerCodeBadFormat', 'expect': { 'status': false, 'codes': [ 'COD-E010' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-code-without-kind', 'kind': 'direct', 'call': 'codeManagerCodeWithoutKind', 'expect': { 'status': false, 'codes': [ 'COD-E010' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-code-wrong-keys', 'kind': 'direct', 'call': 'codeManagerCodeWrongKeys', 'expect': { 'status': false, 'codes': [ 'COD-E011' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-code-severity-field', 'kind': 'direct', 'call': 'codeManagerCodeSeverityField', 'expect': { 'status': false, 'codes': [ 'COD-E011' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-origin-missing', 'kind': 'direct', 'call': 'codeManagerOriginMissing', 'expect': { 'status': false, 'codes': [ 'COD-E012' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-origin-invalid', 'kind': 'direct', 'call': 'codeManagerOriginInvalid', 'expect': { 'status': false, 'codes': [ 'COD-E012' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-code-bad-message', 'kind': 'direct', 'call': 'codeManagerCodeBadMessage', 'expect': { 'status': false, 'codes': [ 'COD-E013' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-code-empty-detail', 'kind': 'direct', 'call': 'codeManagerCodeEmptyDetail', 'expect': { 'status': false, 'codes': [ 'COD-E014' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-texts-not-object', 'kind': 'direct', 'call': 'codeManagerTextsNotObject', 'expect': { 'status': false, 'codes': [ 'COD-E015' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } },
        { 'id': 'code-manager-texts-broken', 'kind': 'direct', 'call': 'codeManagerTextsBroken', 'expect': { 'status': false, 'codes': [ 'COD-E015' ] }, 'cost': { 'seconds': 0.3, 'cpuSeconds': 0.1, 'network': false } }
    ]
}


export { cases }
