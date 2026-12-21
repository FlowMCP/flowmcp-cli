const cases = {
    'catalog generate': [
        { 'id': 'catalog-generate-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'catalog', 'generate' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-generate-fail-source-files-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'catalog', 'generate' ], 'fault': { 'method': 'sourceFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E024' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-generate-fail-write-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'catalog', 'generate' ], 'fault': { 'method': 'write', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E013' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-generate', 'kind': 'command', 'home': 'basic', 'argv': [ 'catalog', 'generate' ], 'expect': { 'status': true, 'codes': [ 'CAT-S010' ], 'fields': [ 'groups', 'path', 'totalTools' ], 'files': { 'added': [ 'work/.claude/rules/flowmcp-catalog.md' ] } }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-generate-fault', 'kind': 'fault', 'home': 'basic', 'argv': [ 'catalog', 'generate' ], 'fault': { 'method': 'write' }, 'expect': { 'status': false, 'codes': [ 'CAT-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'catalog sources': [
        { 'id': 'catalog-sources-fail-schema-sources-1', 'kind': 'fault', 'home': 'basic', 'argv': [ 'catalog', 'sources' ], 'fault': { 'method': 'schemaSources', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E021' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-sources', 'kind': 'command', 'home': 'basic', 'argv': [ 'catalog', 'sources' ], 'expect': { 'status': true, 'codes': [ 'CAT-S009' ], 'fields': [ 'count', 'sources' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ],
    'validate-catalog': [
        { 'id': 'catalog-validate-valid-fail-input-files-1', 'kind': 'fault', 'home': 'catalogs', 'argv': [ 'validate-catalog', '@home/fixtures/catalogs/flowmcp-community' ], 'fault': { 'method': 'inputFiles', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'ENV-E025' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-validate-valid-fail-read-path-1', 'kind': 'fault', 'home': 'catalogs', 'argv': [ 'validate-catalog', '@home/fixtures/catalogs/flowmcp-community' ], 'fault': { 'method': 'readPath', 'mode': 'fail', 'nth': 1 }, 'expect': { 'status': false, 'codes': [ 'CAT-E001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-validate-valid', 'kind': 'command', 'home': 'catalogs', 'argv': [ 'validate-catalog', '@home/fixtures/catalogs/flowmcp-community' ], 'expect': { 'status': true, 'codes': [ 'CAT-S011', 'CAT-W006' ], 'fields': [ 'catalog', 'counts' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-validate-no-registry', 'kind': 'command', 'home': 'catalogs', 'argv': [ 'validate-catalog', '@home/fixtures/catalogs/nope' ], 'expect': { 'status': false, 'codes': [ 'CAT-E001' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-validate-broken', 'kind': 'command', 'home': 'catalogs', 'argv': [ 'validate-catalog', '@home/fixtures/catalogs/broken' ], 'expect': { 'status': false, 'codes': [ 'CAT-E002', 'CAT-E003', 'CAT-E007', 'CAT-E008' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-validate-files-missing', 'kind': 'command', 'home': 'catalogs', 'overlays': [ 'catalog-missing-files' ], 'argv': [ 'validate-catalog', '@home/fixtures/catalogs/sample-missing' ], 'expect': { 'status': false, 'codes': [ 'CAT-E004', 'CAT-E005' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } },
        { 'id': 'catalog-validate-fault', 'kind': 'fault', 'home': 'catalogs', 'argv': [ 'validate-catalog', '@home/fixtures/catalogs/flowmcp-community' ], 'fault': { 'method': 'readPath' }, 'expect': { 'status': false, 'codes': [ 'CAT-E099' ], 'files': 'unchanged' }, 'cost': { 'seconds': 0.5, 'cpuSeconds': 0.5, 'network': false } }
    ]
}


export { cases }
