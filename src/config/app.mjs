const appConfig = {
    'envPlaceholders': [ '# example', '<your-key', 'todo', 'your_key', 'your_key_here' ],
    'locations': {
        'allowedLibraries': { 'base': 'globalFolder', 'path': 'allowed-libraries', 'setting': 'allowedLibrariesPath', 'variable': null },
        'benchmarkData':    { 'base': 'gradingData', 'path': 'benchmarks', 'setting': null, 'variable': null },
        'cache':            { 'base': 'globalFolder', 'path': 'cache', 'setting': null, 'variable': null },
        'catalogFile':      { 'base': 'cwd', 'path': '.claude/rules/flowmcp-catalog.md', 'setting': null, 'variable': null },
        'envBackups':       { 'base': 'globalFolder', 'path': '.env-backups', 'setting': null, 'variable': null },
        'envFile':          { 'base': 'globalFolder', 'path': '.env', 'setting': 'envPath', 'variable': null },
        'globalConfig':     { 'base': 'globalFolder', 'path': 'config.json', 'setting': null, 'variable': null },
        'globalFolder':     { 'base': 'home', 'path': '.flowmcp', 'setting': null, 'variable': null },
        'gradingData':      { 'base': 'globalFolder', 'path': 'grading', 'setting': 'gradingDataDir', 'variable': 'FLOWMCP_GRADING_DATA' },
        'gradingExport':    { 'base': 'gradingData', 'path': '_exports', 'setting': 'gradingExportDir', 'variable': 'FLOWMCP_GRADING_EXPORT' },
        'localConfig':      { 'base': 'localFolder', 'path': 'config.json', 'setting': null, 'variable': null },
        'localEnvFile':     { 'base': 'localFolder', 'path': '.env', 'setting': null, 'variable': null },
        'localFolder':      { 'base': 'cwd', 'path': '.flowmcp', 'setting': null, 'variable': null },
        'loginData':        { 'base': 'gradingData', 'path': 'logins', 'setting': null, 'variable': null },
        'resources':        { 'base': 'globalFolder', 'path': 'resources', 'setting': null, 'variable': 'FLOWMCP_RESOURCES' }
    },
    'profiles': {
        'benchmarkOutput':   { 'format': 'json', 'location': 'benchmarkData', 'update': false, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/[a-z][a-z0-9-]*/[0-9]+\\.[0-9]+\\.[0-9]+/[0-9]{8}-[0-9a-f]{7,40}-(calibration|final)/(output|chartdata/[A-Za-z][A-Za-z0-9-]*)\\.json$', 'remove': false },
        'benchmarkPage':     { 'format': 'text', 'location': 'benchmarkData', 'update': false, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/[a-z][a-z0-9-]*/[0-9]+\\.[0-9]+\\.[0-9]+/[0-9]{8}-[0-9a-f]{7,40}-(calibration|final)/(index\\.html|[a-z][a-z0-9-]*\\.css)$', 'remove': false },
        'benchmarkRunInbox': { 'format': 'json', 'location': 'benchmarkData', 'update': false, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/[a-z][a-z0-9-]*/runs/wf-[0-9]{8}-[0-9]{3}/inbox/[a-z][A-Za-z0-9-]*\\.json$', 'remove': false },
        'benchmarkRunLog':   { 'format': 'text', 'location': 'benchmarkData', 'update': true, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/[a-z][a-z0-9-]*/runs/wf-[0-9]{8}-[0-9]{3}/progress\\.log$', 'remove': false },
        'benchmarkRunState': { 'format': 'json', 'location': 'benchmarkData', 'update': true, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/[a-z][a-z0-9-]*/runs/wf-[0-9]{8}-[0-9]{3}/(state|result|steps/[0-9]{2}-[a-z][A-Za-z0-9]*)\\.json$', 'remove': false },
        'benchmarkSeries':   { 'format': 'json', 'location': 'benchmarkData', 'update': true, 'backup': true, 'pattern': '^[a-z][a-z0-9-]*/[a-z][a-z0-9-]*/series\\.json$', 'remove': false },
        'cache':         { 'format': 'json', 'location': 'cache', 'update': true, 'backup': false, 'pattern': '^[A-Za-z0-9_][A-Za-z0-9_./-]*\\.json$', 'remove': true },
        'catalogFile':   { 'format': 'text', 'location': 'catalogFile', 'update': true, 'backup': true, 'pattern': null, 'remove': false },
        'envBackup':     { 'format': 'text', 'location': 'envBackups', 'update': false, 'backup': false, 'pattern': '^[0-9A-Za-z:._-]+\\.env$', 'remove': false },
        'envFile':       { 'format': 'text', 'location': 'envFile', 'update': false, 'backup': false, 'pattern': null, 'remove': false },
        'globalConfig':  { 'format': 'json', 'location': 'globalConfig', 'update': true, 'backup': true, 'pattern': null, 'remove': false },
        'gradingData':   { 'format': 'json', 'location': 'gradingData', 'update': true, 'backup': true, 'pattern': '^[A-Za-z0-9_][A-Za-z0-9_./-]*\\.json$', 'remove': false },
        'gradingExport': { 'format': 'json', 'location': 'gradingExport', 'update': false, 'backup': false, 'pattern': '^[A-Za-z0-9_][A-Za-z0-9_./-]*\\.json$', 'remove': false },
        'localConfig':   { 'format': 'json', 'location': 'localConfig', 'update': true, 'backup': true, 'pattern': null, 'remove': false },
        'localEnvFile':  { 'format': 'text', 'location': 'localEnvFile', 'update': false, 'backup': false, 'pattern': null, 'remove': false },
        'loginRunInbox': { 'format': 'json', 'location': 'loginData', 'update': false, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/runs/wf-[0-9]{8}-[0-9]{3}/inbox/[a-z][A-Za-z0-9-]*\\.json$', 'remove': false },
        'loginRunLog':   { 'format': 'text', 'location': 'loginData', 'update': true, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/runs/wf-[0-9]{8}-[0-9]{3}/progress\\.log$', 'remove': false },
        'loginRunState': { 'format': 'json', 'location': 'loginData', 'update': true, 'backup': false, 'pattern': '^[a-z][a-z0-9-]*/runs/wf-[0-9]{8}-[0-9]{3}/(state|result|steps/[0-9]{2}-[a-z][A-Za-z0-9]*)\\.json$', 'remove': false }
    },
    'requestTimeout': { 'default': 60000, 'setting': 'requestTimeoutMs' },
    'settings': {
        'allowedLibrariesPath': { 'file': 'globalConfig', 'type': 'string' },
        'defaultGroup':         { 'file': 'localConfig', 'type': 'string' },
        'envPath':              { 'file': 'globalConfig', 'type': 'string' },
        'experimental':         { 'file': 'globalConfig', 'type': 'object' },
        'flowmcpCore':          { 'file': 'globalConfig', 'type': 'object' },
        'grading':              { 'file': 'globalConfig', 'type': 'object' },
        'gradingDataDir':       { 'file': 'globalConfig', 'type': 'string' },
        'gradingExportDir':     { 'file': 'globalConfig', 'type': 'string' },
        'groups':               { 'file': 'localConfig', 'type': 'object' },
        'initialized':          { 'file': 'globalConfig', 'type': 'string' },
        'requestTimeoutMs':     { 'file': 'globalConfig', 'type': 'number' },
        'root':                 { 'file': 'localConfig', 'type': 'string' },
        'schemaFolders':        { 'file': 'globalConfig', 'type': 'array' },
        'schemasDir':           { 'file': 'localConfig', 'type': 'string' },
        'sources':              { 'file': 'globalConfig', 'type': 'object' }
    },
    'variables': [ 'FLOWMCP_GRADING_DATA', 'FLOWMCP_GRADING_EXPORT', 'FLOWMCP_GRADING_USE_KEYS', 'FLOWMCP_RESOURCES' ]
}


export { appConfig }
