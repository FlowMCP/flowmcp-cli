const commandConfig = {
    'args': {
        'alias':               { 'default': null, 'description': 'List alias.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'answerJson':          { 'default': null, 'description': 'Answer as JSON (object for a task, quoted string for a question).', 'example': null, 'hint': null, 'required': true, 'type': 'json', 'variadic': false },
        'backupFile':          { 'default': null, 'description': 'Backup file.', 'example': null, 'hint': null, 'required': true, 'type': 'path', 'variadic': false },
        'catalogDir':          { 'default': null, 'description': 'Catalog folder.', 'example': null, 'hint': null, 'required': true, 'type': 'path', 'variadic': false },
        'gradingNamespace':    { 'default': null, 'description': 'Namespace.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'gradingReloadTarget': { 'default': null, 'description': 'Namespace or namespace/schema.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'gradingSubject':      { 'default': null, 'description': 'Namespace or selection.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'gradingTarget':       { 'default': null, 'description': 'Grading id: namespace, namespace/schema, namespace/tool/name or namespace/selection/name.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'helpPath':            { 'default': [], 'description': 'Command path, e.g. grading deterministic.', 'example': null, 'hint': null, 'required': false, 'type': 'string', 'variadic': true },
        'jsonArgs':            { 'default': null, 'description': 'Tool arguments as a JSON object.', 'example': null, 'hint': 'toolExample', 'required': false, 'type': 'json', 'variadic': false },
        'jsonEntry':           { 'default': null, 'description': 'Entry as a JSON object.', 'example': null, 'hint': null, 'required': true, 'type': 'json', 'variadic': false },
        'library':             { 'default': null, 'description': 'npm package name.', 'example': null, 'hint': null, 'required': true, 'type': 'libraryName', 'variadic': false },
        'listFilter':          { 'default': null, 'description': 'List name (omit for all).', 'example': null, 'hint': null, 'required': false, 'type': 'string', 'variadic': false },
        'listName':            { 'default': null, 'description': 'List name.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'migratePath':         { 'default': null, 'description': 'Schema file or folder (omit with --all).', 'example': null, 'hint': null, 'required': false, 'type': 'path', 'variadic': false },
        'namespace':           { 'default': null, 'description': 'Namespace (omit for all).', 'example': null, 'hint': null, 'required': false, 'type': 'string', 'variadic': false },
        'optionalRunId':       { 'default': null, 'description': 'Run id (omit for all runs).', 'example': null, 'hint': null, 'required': false, 'type': 'runId', 'variadic': false },
        'privateJsonArgs':     { 'default': null, 'description': 'Tool arguments as a JSON object.', 'example': null, 'hint': null, 'required': false, 'type': 'json', 'variadic': false },
        'promptQuery':         { 'default': null, 'description': 'Search text.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'promptRef':           { 'default': null, 'description': 'Prompt reference.', 'example': null, 'hint': null, 'required': true, 'type': 'promptRef', 'variadic': false },
        'runId':               { 'default': null, 'description': 'Run id.', 'example': null, 'hint': null, 'required': true, 'type': 'runId', 'variadic': false },
        'schemaFile':          { 'default': null, 'description': 'Schema file.', 'example': null, 'hint': null, 'required': true, 'type': 'path', 'variadic': false },
        'schemaPath':          { 'default': null, 'description': 'Schema file or folder.', 'example': null, 'hint': null, 'required': true, 'type': 'path', 'variadic': false },
        'schemaToolName':      { 'default': null, 'description': 'Tool name inside the schema.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'searchWords':         { 'default': null, 'description': 'Search words.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': true },
        'selectionName':       { 'default': null, 'description': 'Selection name.', 'example': null, 'hint': null, 'required': true, 'type': 'string', 'variadic': false },
        'selectionPath':       { 'default': null, 'description': 'Selection file.', 'example': null, 'hint': null, 'required': true, 'type': 'path', 'variadic': false },
        'skillRef':            { 'default': null, 'description': 'Skill reference.', 'example': null, 'hint': null, 'required': true, 'type': 'skillRef', 'variadic': false },
        'stepId':              { 'default': null, 'description': 'Step id.', 'example': null, 'hint': null, 'required': true, 'type': 'workflowId', 'variadic': false },
        'submitId':            { 'default': null, 'description': 'Task id or action id of a question.', 'example': null, 'hint': null, 'required': true, 'type': 'submitId', 'variadic': false },
        'taskId':              { 'default': null, 'description': 'Task id.', 'example': null, 'hint': null, 'required': true, 'type': 'workflowId', 'variadic': false },
        'toolName':            { 'default': null, 'description': 'Tool id.', 'example': null, 'hint': null, 'required': true, 'type': 'toolId', 'variadic': false },
        'benchmarkRef':        { 'default': null, 'description': 'Benchmark as benchmark:[<source>:]<namespace>/<name>.', 'example': null, 'hint': null, 'required': true, 'type': 'workflowRef', 'variadic': false },
        'workflowRef':         { 'default': null, 'description': 'Benchmark as benchmark:[<source>:]<namespace>/<name>, or login:<name>.', 'example': null, 'hint': null, 'required': true, 'type': 'workflowRef', 'variadic': false }
    },

    'cli': {
        'description': 'Agent-facing CLI (JSON I/O, non-interactive).',
        'globalFlags': [ 'help', 'version' ],
        'prefixes': [ 'dev' ],
        'tiers': {
            'agent': [ 'Setup', 'Tool Discovery', 'Execution', 'Diagnostics' ],
            'dev': [
                'Validation',
                'Configuration',
                'Schema Management',
                'Prompts',
                'Resources',
                'Selections',
                'Grading',
                'Shared Lists',
                'Environment',
                'Other'
            ]
        }
    },


    'flags': {
        'all':            { 'default': false, 'description': 'Apply to every schema.', 'short': null, 'type': 'boolean' },
        'basis':          { 'default': 'flowmcp', 'description': 'Name of the hidden folder for resource databases (.<basis>/resources).', 'short': null, 'type': 'folderName' },
        'consume-scores': { 'default': null, 'description': 'Stage 3: read one scores payload back.', 'short': null, 'type': 'path' },
        'dry-run':        { 'default': false, 'description': 'Show the changes without applying them.', 'short': null, 'type': 'boolean' },
        'env-path':       { 'default': null, 'description': 'Path of an existing .env file; without it the standard place is used.', 'short': null, 'type': 'path' },
        'emit-prompts':   { 'default': false, 'description': 'Stage 1: emit one handoff for a grading sub-agent.', 'short': null, 'type': 'boolean' },
        'export-dir':     { 'default': null, 'description': 'Export folder for this call (else config, then <island>/_exports).', 'short': null, 'type': 'path' },
        'fix-template':   { 'default': false, 'description': 'Print a template with the missing keys.', 'short': null, 'type': 'boolean' },
        'force':          { 'default': false, 'description': 'Grading: fetch the test data again. Workflow resume: accept a new session; the run stays unverified.', 'short': null, 'type': 'boolean' },
        'foreground':     { 'default': false, 'description': 'Run the workflow engine in this process instead of its own.', 'short': null, 'type': 'boolean' },
        'from':           { 'default': null, 'description': 'Step number to resume from, or next for the first open step.', 'short': null, 'type': 'resumeFrom' },
        'global':         { 'default': false, 'description': 'Use the global config in the home folder.', 'short': null, 'type': 'boolean' },
        'grading-data':   { 'default': null, 'description': 'Island folder for this call (else config, then ~/.flowmcp/grading).', 'short': null, 'type': 'path' },
        'help':           { 'default': false, 'description': 'Show the help of the command.', 'short': 'h', 'type': 'boolean' },
        'input':          { 'default': null, 'description': 'Workflow input as a JSON object.', 'short': null, 'type': 'json' },
        'input-stdin':    { 'default': null, 'description': 'Read the text piped to the command as the workflow input of this key.', 'short': null, 'type': 'workflowId' },
        'json':           { 'default': false, 'description': 'Print the JSON envelope instead of text.', 'short': null, 'type': 'boolean' },
        'lists-dir':      { 'default': null, 'description': 'Folder with shared lists for a standalone private schema.', 'short': null, 'type': 'path' },
        'max-iterations': { 'default': 1, 'description': 'Grading passes.', 'short': null, 'type': 'gradingPasses' },
        'max-turns':      { 'default': 25, 'description': 'Turns per grading sub-agent.', 'short': null, 'type': 'agentTurns' },
        'member-source':  { 'default': null, 'description': 'Providers root for selection members instead of schemaFolders[].', 'short': null, 'type': 'path' },
        'next':           { 'default': false, 'description': 'Stop after the next wake line.', 'short': null, 'type': 'boolean' },
        'no-cache':       { 'default': false, 'description': 'Neither read nor write the response cache.', 'short': null, 'type': 'boolean' },
        'no-save':        { 'default': false, 'description': 'Grade without writing to the island.', 'short': null, 'type': 'boolean' },
        'on-conflict':    { 'default': 'skip', 'description': 'What to do when a target file exists.', 'short': null, 'type': 'conflictPolicy' },
        'only':           { 'default': null, 'description': 'Restrict to these v4 primitives.', 'short': null, 'type': 'primitives' },
        'phase':          { 'default': null, 'description': 'Restrict grading to these areas (none = all applicable).', 'short': null, 'type': 'gradingAreas' },
        'quiet':          { 'default': false, 'description': 'No progress and no summary on stderr.', 'short': null, 'type': 'boolean' },
        'refresh':        { 'default': false, 'description': 'Fetch again and replace the cached response.', 'short': null, 'type': 'boolean' },
        'run':            { 'default': null, 'description': 'Id of the grading run to continue.', 'short': null, 'type': 'string' },
        'schema':         { 'default': null, 'description': 'Restrict the check to one namespace.', 'short': null, 'type': 'namespace' },
        'session':        { 'default': null, 'description': 'Session id of the harness, e.g. "$CLAUDE_CODE_SESSION_ID"; needed when the workflow verifies.', 'short': null, 'type': 'sessionId' },
        'set-data-dir':   { 'default': null, 'description': 'Store a new island folder in the config.', 'short': null, 'type': 'path' },
        'set-export-dir': { 'default': null, 'description': 'Store a new export folder in the config.', 'short': null, 'type': 'path' },
        'strict':         { 'default': false, 'description': 'Exit with code 1 when a key is missing.', 'short': null, 'type': 'boolean' },
        'target':         { 'default': null, 'description': 'Quality lens: also list schemas below this grade.', 'short': null, 'type': 'grade' },
        'throttle':       { 'default': 0, 'description': 'Pause between live fetches.', 'short': null, 'type': 'milliseconds' },
        'version':        { 'default': false, 'description': 'Print the CLI name and version.', 'short': null, 'type': 'boolean' },
        'with-keys':      { 'default': false, 'description': 'Also run tools that need an API key.', 'short': null, 'type': 'boolean' },
        'yes':            { 'default': false, 'description': 'Confirm without asking.', 'short': 'y', 'type': 'boolean' }
    },

    'notes': {
        'gradingIsland': [
            'Island: --grading-data, else FLOWMCP_GRADING_DATA, else gradingDataDir in the config, else ~/.flowmcp/grading.',
            'Export: --export-dir, else FLOWMCP_GRADING_EXPORT, else gradingExportDir in the config, else <island>/_exports.'
        ],
        'idFormat': [
            '<namespace>                         whole provider',
            '<namespace>/<schema>                all tools of a schema',
            '<namespace>/tool/<tool>             a single tool',
            '<namespace>/selection/<selection>   a named selection',
            '<source>:<id>                       pick one schemaFolders[] source',
            'Your namespaces: {cliName} schemas · your tools: {cliName} list'
        ],
        'libraries': [
            'External requiredLibraries load from allowed-libraries (config allowedLibrariesPath).',
            'The CLI never installs. Install: npm install --prefix <allowedLibrariesPath> <lib>',
            'After a Node major upgrade: npm rebuild --prefix <allowedLibrariesPath>'
        ],
        'schemaFolders': [
            'Tools come straight from the folders in schemaFolders[] of ~/.flowmcp/config.json.',
            'There is no add or import step. A tool whose key is missing shows [disabled: missing KEY].'
        ],
        'workflow': [
            'Experimental: enable it with "experimental": { "version": "4.4", "workflows": { "enabled": true } } in ~/.flowmcp/config.json.',
            'Benchmarks: benchmarks/<namespace>/<name>/ in a schema folder, started as benchmark:[<source>:]<namespace>/<name>. Logins: login:<name>.',
            'Runs: <grading folder>/benchmarks/<namespace>/<name>/runs/<runId>/ and <grading folder>/logins/<name>/runs/<runId>/. Measurements: <grading folder>/benchmarks/<namespace>/<name>/<version>/<date>-<hash>-<type>/.',
            'An agent starts a run, then follows {cliName} workflow watch <runId> with its Monitor tool; every other command runs without Monitor.',
            'Wake lines: ACTION <id> <kind> <target>, DONE <runId>, FAILED <runId> <text>. Details: {cliName} workflow status <runId>.'
        ]
    },

    'requirements': {
        'initialized':   { 'code': 'CMD-E070', 'description': 'The CLI is set up ({cliName} init has run).' },
        'schemaFolders': { 'code': 'CMD-E071', 'description': 'At least one schema folder is configured in schemaFolders[].' }
    },

    'tree': {
        'allowlist': {
            'args': [],
            'children': {
                'add': {
                    'args': [ 'library' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Print the install command for a library.',
                    'flags': [],
                    'help': {
                        'aliases': [],
                        'deprecated': 'The CLI never installs; use npm install --prefix <allowedLibrariesPath> <lib>.',
                        'hidden': false, 'notes': [], 'section': null, 'tier': null
                    },
                    'output': 'json',
                    'requires': []
                },
                'list': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'List the installed libraries (installed = allowed).',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'remove': {
                    'args': [ 'library' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Print the uninstall command for a library.',
                    'flags': [],
                    'help': {
                        'aliases': [], 'deprecated': 'The CLI never uninstalls; remove the folder by hand.',
                        'hidden': false, 'notes': [], 'section': null, 'tier': null
                    },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Show the libraries installed in allowed-libraries.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [ 'libraries' ], 'section': 'Configuration', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'cache': {
            'args': [],
            'children': {
                'clear': {
                    'args': [ 'namespace' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Clear the cache, or one namespace of it.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'status': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show namespaces, entry counts and sizes.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Inspect or clear the response cache.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Other', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'call': {
            'args': [ 'toolName', 'jsonArgs' ],
            'children': {
                'list-tools': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'List every callable tool.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized', 'schemaFolders' ]
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Call a tool by id.',
            'flags': [ 'no-cache', 'refresh' ],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [ 'idFormat' ], 'section': 'Execution', 'tier': 'agent' },
            'output': 'json',
            'requires': [ 'initialized', 'schemaFolders' ]
        },
        'catalog': {
            'args': [],
            'children': {
                'generate': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Generate the catalog from the configured schemaFolders[].',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized', 'schemaFolders' ]
                },
                'sources': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'List the configured schemaFolders[].',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Build the local tool catalog.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Other', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'doctor': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Structural health check over schemaFolders[], reported by error code.',
            'flags': [ 'json' ],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Diagnostics', 'tier': 'agent' },
            'output': 'jsonWithSummary',
            'requires': [ 'initialized' ]
        },
        'env': {
            'args': [],
            'children': {
                'backup': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Snapshot the current .env.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'diff': {
                    'args': [ 'backupFile' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Compare the .env with a backup (key names only).',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'doctor': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Which required keys are missing.',
                    'flags': [ 'fix-template', 'schema', 'strict' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'restore': {
                    'args': [ 'backupFile' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Restore the .env from a backup.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Check and manage the environment keys (.env).',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Environment', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'grading': {
            'args': [],
            'children': {
                'config': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show or store the island and export folders.',
                    'flags': [ 'json', 'set-data-dir', 'set-export-dir' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'deterministic': {
                    'args': [ 'gradingTarget' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Structure check plus live data pretest, no scoring.',
                    'flags': [ 'export-dir', 'force', 'grading-data', 'json', 'no-save', 'only', 'quiet', 'throttle', 'with-keys' ],
                    'help': { 'aliases': [ 'det' ], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'jsonWithSummary',
                    'requires': []
                },
                'doctor': {
                    'args': [ 'gradingNamespace' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Defects, last tips and next step (local, read-only).',
                    'flags': [ 'grading-data', 'json' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'export': {
                    'args': [ 'gradingSubject' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Export the graded state back to the source.',
                    'flags': [ 'export-dir', 'grading-data', 'json' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'finalize': {
                    'args': [ 'gradingNamespace' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Rebuild index.json and grade.json, then print the plan.',
                    'flags': [ 'export-dir', 'grading-data', 'json', 'target' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'non-deterministic': {
                    'args': [ 'gradingSubject' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [ [ 'emit-prompts', 'consume-scores' ] ], 'required': [] },
                    'description': 'LLM scoring: emit one handoff, then consume one scores payload.',
                    'flags': [ 'consume-scores', 'emit-prompts', 'export-dir', 'grading-data', 'json', 'max-iterations', 'max-turns', 'member-source', 'no-save', 'on-conflict', 'phase', 'quiet', 'run', 'with-keys' ],
                    'help': { 'aliases': [ 'nondet', 'run' ], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'textUnlessJson',
                    'requires': []
                },
                'plan': {
                    'args': [ 'gradingNamespace' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Which schemas need grading: ungraded, stale or below --target (read-only).',
                    'flags': [ 'grading-data', 'json', 'target' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'reload': {
                    'args': [ 'gradingReloadTarget' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Fetch the test data again, without grading.',
                    'flags': [ 'grading-data', 'json', 'quiet', 'with-keys' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'skill': {
                    'args': [ 'gradingSubject' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Print the emit skill text.',
                    'flags': [ 'grading-data', 'json' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'textUnlessJson',
                    'requires': []
                },
                'state': {
                    'args': [ 'gradingSubject' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show the rollup status and the next action (read-only).',
                    'flags': [ 'grading-data', 'json' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'worklist': {
                    'args': [ 'gradingNamespace' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Deterministic defect list (kept for back-compat, see doctor).',
                    'flags': [ 'grading-data', 'json' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Deterministic and non-deterministic grading of schemas.',
            'flags': [],
            'help': {
                'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [ 'idFormat', 'gradingIsland' ],
                'section': 'Grading', 'tier': 'dev'
            },
            'output': null,
            'requires': []
        },
        'help': {
            'args': [ 'helpPath' ],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Show the help of the CLI or of one command.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': true, 'notes': [], 'section': 'Setup', 'tier': 'agent' },
            'output': 'text',
            'requires': []
        },
        'how-to': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Print the getting-started guide.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Setup', 'tier': 'agent' },
            'output': 'text',
            'requires': []
        },
        'init': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'First-run setup: checks the .env and writes the global config.',
            'flags': [ 'env-path' ],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Setup', 'tier': 'agent' },
            'output': 'json',
            'requires': []
        },
        'list': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'List every tool of the configured schemaFolders[].',
            'flags': [],
            'help': {
                'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [ 'schemaFolders' ],
                'section': 'Tool Discovery', 'tier': 'agent'
            },
            'output': 'json',
            'requires': [ 'initialized', 'schemaFolders' ]
        },
        'lists': {
            'args': [ 'listFilter' ],
            'children': {
                'add-entry': {
                    'args': [ 'listName', 'jsonEntry' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Append a JSON entry to a shared list.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'list': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show every shared list.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'refs': {
                    'args': [ 'alias' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show which schemas reference an alias.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'show': {
                    'args': [ 'listName' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show one shared list.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Show the shared lists, or one list by name.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Shared Lists', 'tier': 'dev' },
            'output': 'json',
            'requires': [ 'initialized' ]
        },
        'migrate': {
            'args': [ 'migratePath' ],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Migrate schemas to the current format.',
            'flags': [ 'all', 'dry-run' ],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Configuration', 'tier': 'dev' },
            'output': 'json',
            'requires': [ 'initialized' ]
        },
        'migrate-config': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Migrate the config from v3 path::route to v4 spec ids.',
            'flags': [ 'dry-run', 'global' ],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Configuration', 'tier': 'dev' },
            'output': 'json',
            'requires': []
        },
        'private': {
            'args': [],
            'children': {
                'call': {
                    'args': [ 'schemaFile', 'schemaToolName', 'privateJsonArgs' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Call a tool of a private schema.',
                    'flags': [ 'lists-dir' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Call a tool of a schema by path, without registering it.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Validation', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'prompt': {
            'args': [],
            'children': {
                'list': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'List every prompt that a selection names.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'search': {
                    'args': [ 'promptQuery' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Search the prompts of the selections by id and description.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'show': {
                    'args': [ 'promptRef' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show one prompt with its content.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Read the prompts that selections name.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Prompts', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'resource': {
            'args': [],
            'children': {
                'create': {
                    'args': [ 'schemaFile' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Create the databases of the file-based resources of a schema.',
                    'flags': [ 'basis', 'yes' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Create the databases of resource schemas.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Resources', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'schema-check': {
            'args': [ 'schemaPath' ],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Offline structure check of a schema file or folder (no API call).',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Validation', 'tier': 'dev' },
            'output': 'json',
            'requires': [ 'initialized' ]
        },
        'schemas': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'List the schema namespaces of the configured schemaFolders[].',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Schema Management', 'tier': 'dev' },
            'output': 'json',
            'requires': [ 'initialized', 'schemaFolders' ]
        },
        'search': {
            'args': [ 'searchWords' ],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Search tools and skills by free text.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Tool Discovery', 'tier': 'agent' },
            'output': 'json',
            'requires': [ 'initialized', 'schemaFolders' ]
        },
        'selection': {
            'args': [],
            'children': {
                'list': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'List every selection.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'show': {
                    'args': [ 'selectionName' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show one selection.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                },
                'validate': {
                    'args': [ 'selectionPath' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Validate a selection file.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': []
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Inspect the named selections.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Selections', 'tier': 'dev' },
            'output': null,
            'requires': []
        },
        'skill': {
            'args': [],
            'children': {
                'show': {
                    'args': [ 'skillRef' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show a skill as written, or list the skills of a namespace.',
                    'flags': [ 'json' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'textUnlessJson',
                    'requires': [ 'initialized', 'schemaFolders' ]
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Read the skills that ship in the schema folders.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Tool Discovery', 'tier': 'agent' },
            'output': null,
            'requires': []
        },
        'status': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Show config, schemaFolders[] and health.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Schema Management', 'tier': 'dev' },
            'output': 'json',
            'requires': []
        },
        'validate-catalog': {
            'args': [ 'catalogDir' ],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Validate a catalog folder.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Other', 'tier': 'dev' },
            'output': 'json',
            'requires': []
        },
        'version': {
            'args': [],
            'children': {},
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Print the CLI name and version.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': 'Diagnostics', 'tier': 'agent' },
            'output': 'json',
            'requires': []
        },
        'workflow': {
            'args': [],
            'children': {
                'cache': {
                    'args': [ 'runId', 'stepId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show the stored output of one finished step.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'cancel': {
                    'args': [ 'runId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Stop a run; the engine ends it at the next step or wait.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'list': {
                    'args': [],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'List the benchmarks of all schema folders and the configured logins.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'rebuild': {
                    'args': [ 'benchmarkRef' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Score every stored measurement of a benchmark again with its current version.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'result': {
                    'args': [ 'runId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Show the result of a finished run.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'resume': {
                    'args': [ 'runId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [ 'from' ] },
                    'description': 'Run a stopped run again from a step; the steps before it come from the cache.',
                    'flags': [ 'force', 'foreground', 'from', 'session' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'run': {
                    'args': [ 'runId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Engine process of a run; started by start and resume.',
                    'flags': [ 'from' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': true, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'start': {
                    'args': [ 'workflowRef' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Start a benchmark or a login as its own process and print the run id.',
                    'flags': [ 'foreground', 'input', 'input-stdin', 'session' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [ 'workflow' ], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'status': {
                    'args': [ 'optionalRunId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'List the runs, or show the steps and open actions of one run.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'store': {
                    'args': [],
                    'children': {
                        'create': {
                            'args': [],
                            'children': {},
                            'constraints': { 'exactlyOne': [], 'required': [] },
                            'description': 'Create the encrypted token store once.',
                            'flags': [],
                            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                            'output': 'json',
                            'requires': [ 'initialized' ]
                        },
                        'status': {
                            'args': [],
                            'children': {},
                            'constraints': { 'exactlyOne': [], 'required': [] },
                            'description': 'List the stored tokens by name, login and expiry; never a value.',
                            'flags': [],
                            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                            'output': 'json',
                            'requires': [ 'initialized' ]
                        }
                    },
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Create or inspect the encrypted token store.',
                    'flags': [],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': null,
                    'requires': []
                },
                'submit': {
                    'args': [ 'runId', 'submitId', 'answerJson' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Hand in the answer of a task or of a question to the user.',
                    'flags': [ 'session' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'json',
                    'requires': [ 'initialized' ]
                },
                'task': {
                    'args': [ 'runId', 'taskId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Print the prompt of an open subagent task.',
                    'flags': [ 'json', 'session' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [], 'section': null, 'tier': null },
                    'output': 'textUnlessJson',
                    'requires': [ 'initialized' ]
                },
                'watch': {
                    'args': [ 'runId' ],
                    'children': {},
                    'constraints': { 'exactlyOne': [], 'required': [] },
                    'description': 'Print the wake lines of a run as they come; for the Monitor tool.',
                    'flags': [ 'next' ],
                    'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [ 'workflow' ], 'section': null, 'tier': null },
                    'output': 'text',
                    'requires': [ 'initialized' ]
                }
            },
            'constraints': { 'exactlyOne': [], 'required': [] },
            'description': 'Experimental: run long workflows, logins and benchmarks as their own process.',
            'flags': [],
            'help': { 'aliases': [], 'deprecated': null, 'hidden': false, 'notes': [ 'workflow' ], 'section': 'Execution', 'tier': 'agent' },
            'output': null,
            'requires': []
        }
    },

    'types': {
        'agentTurns': {
            'base': 'integer',
            'description': 'A whole number from {min} to {max}; default {default}.',
            'example': 40, 'exampleFrom': null, 'form': null, 'listAllowed': null, 'max': 100, 'min': 1,
            'pattern': null, 'values': null, 'valuesFrom': null
        },
        'conflictPolicy': {
            'base': 'enum',
            'description': 'Allowed: {values}; default {default}.',
            'example': 'skip', 'exampleFrom': null, 'form': null, 'listAllowed': null, 'max': null,
            'min': null, 'pattern': null, 'values': [ 'abort', 'overwrite', 'skip' ], 'valuesFrom': null
        },
        'folderName': {
            'base': 'string',
            'description': 'One folder name ({form}), never a path; the CLI adds the dot; default {default}.',
            'example': 'flowmcp', 'exampleFrom': null,
            'form': 'letters, digits, dot, dash, underscore; no leading dot, no slash', 'listAllowed': null,
            'max': null, 'min': null, 'pattern': '^[A-Za-z0-9][A-Za-z0-9._-]*$', 'values': null,
            'valuesFrom': null
        },
        'grade': {
            'base': 'enum',
            'description': 'Allowed: {values} (best to worst); default {default}.',
            'example': 'B', 'exampleFrom': null, 'form': null, 'listAllowed': null, 'max': null, 'min': null,
            'pattern': null, 'values': [ 'A', 'B', 'C', 'D', 'F' ], 'valuesFrom': null
        },
        'gradingAreas': {
            'base': 'csv',
            'description': 'Comma-separated areas of the installed grading package; default {default} (all applicable).',
            'example': null, 'exampleFrom': null, 'form': null, 'listAllowed': true, 'max': null, 'min': null,
            'pattern': null, 'values': null, 'valuesFrom': 'gradingAreas'
        },
        'gradingPasses': {
            'base': 'integer',
            'description': 'A whole number from {min} to {max}; default {default}.',
            'example': 2, 'exampleFrom': null, 'form': null, 'listAllowed': null, 'max': 10, 'min': 1,
            'pattern': null, 'values': null, 'valuesFrom': null
        },
        'libraryName': {
            'base': 'string',
            'description': 'An npm package name ({form}).',
            'example': 'talib', 'exampleFrom': null,
            'form': 'letters, digits, dot, dash, underscore; optional @scope/; no leading dot, no ..', 'listAllowed': null,
            'max': null, 'min': null, 'pattern': '^(?!.*\\.\\.)(@[a-z0-9_-]+\\/)?[a-z0-9_-][a-z0-9_.-]*$', 'values': null,
            'valuesFrom': null
        },
        'milliseconds': {
            'base': 'integer',
            'description': 'Milliseconds, a whole number from {min} to {max}; default {default}.',
            'example': 500, 'exampleFrom': null, 'form': null, 'listAllowed': null, 'max': 60000, 'min': 0,
            'pattern': null, 'values': null, 'valuesFrom': null
        },
        'namespace': {
            'base': 'string',
            'description': 'A namespace of the configured schemaFolders[] (list: {cliName} schemas); default {default}.',
            'example': null, 'exampleFrom': null, 'form': null, 'listAllowed': false, 'max': null, 'min': null,
            'pattern': null, 'values': null, 'valuesFrom': 'namespaces'
        },
        'primitives': {
            'base': 'csv',
            'description': 'Comma-separated, any of: {values}; default {default}.',
            'example': 'tools,resources', 'exampleFrom': null, 'form': null, 'listAllowed': null, 'max': null,
            'min': null, 'pattern': null,
            'values': [ 'prompts', 'resources', 'selections', 'skills', 'tools' ], 'valuesFrom': null
        },
        'promptRef': {
            'base': 'string',
            'description': 'A prompt reference in the form {form}.',
            'example': null, 'exampleFrom': null, 'form': '<namespace>/prompt/<name>', 'listAllowed': null, 'max': null,
            'min': null, 'pattern': '^[a-z][a-z0-9-]*/prompt/[a-zA-Z][a-zA-Z0-9-]*$', 'values': null, 'valuesFrom': null
        },
        'resumeFrom': {
            'base': 'string',
            'description': 'A step number from 1 to 99, or next.',
            'example': 'next', 'exampleFrom': null, 'form': null, 'listAllowed': null, 'max': null,
            'min': null, 'pattern': '^([1-9][0-9]?|next)$', 'values': null, 'valuesFrom': null
        },
        'runId': {
            'base': 'string',
            'description': 'A run id in the form {form} (list: {cliName} workflow status).',
            'example': 'wf-20261220-001', 'exampleFrom': null, 'form': 'wf-<YYYYMMDD>-<NNN>', 'listAllowed': null, 'max': null,
            'min': null, 'pattern': '^wf-[0-9]{8}-[0-9]{3}$', 'values': null, 'valuesFrom': null
        },
        'sessionId': {
            'base': 'string',
            'description': 'A session id ({form}).',
            'example': null, 'exampleFrom': null, 'form': '8 to 64 letters, digits or dashes', 'listAllowed': null, 'max': null,
            'min': null, 'pattern': '^[A-Za-z0-9-]{8,64}$', 'values': null, 'valuesFrom': null
        },
        'skillRef': {
            'base': 'string',
            'description': 'A skill reference in the form {form}.',
            'example': null, 'exampleFrom': null, 'form': '<namespace> or <namespace>/skill/<skill>, optional <source>: in front; or benchmark:[<source>:]<namespace>/<name>[/<skill>]',
            'listAllowed': null, 'max': null, 'min': null, 'pattern': '^(([a-z][a-z0-9-]*:)?[a-z][a-z0-9-]*(/skill/[a-zA-Z][a-zA-Z0-9-]*)?|benchmark:([a-z][a-z0-9-]*:)?[a-z][a-z0-9-]*/[a-z][a-z0-9-]*(/[a-z][a-z0-9-]*)?)$', 'values': null,
            'valuesFrom': null
        },
        'submitId': {
            'base': 'string',
            'description': 'A task id or the action id of a question ({form}).',
            'example': null, 'exampleFrom': null, 'form': 'a call id like probeOne, or a-NN', 'listAllowed': null, 'max': null,
            'min': null, 'pattern': '^([a-z][A-Za-z0-9]*|a-[0-9]{2,})$', 'values': null, 'valuesFrom': null
        },
        'toolId': {
            'base': 'string',
            'description': 'A tool id in the form <namespace>/tool/<tool> (list: {cliName} list).',
            'example': null, 'exampleFrom': 'tools', 'form': null, 'listAllowed': null, 'max': null,
            'min': null, 'pattern': null, 'values': null, 'valuesFrom': null
        },
        'workflowId': {
            'base': 'string',
            'description': 'An id of a step or task ({form}).',
            'example': null, 'exampleFrom': null, 'form': 'lower letter first, then letters and digits', 'listAllowed': null, 'max': null,
            'min': null, 'pattern': '^[a-z][A-Za-z0-9]*$', 'values': null, 'valuesFrom': null
        },
        'workflowRef': {
            'base': 'string',
            'description': 'A benchmark or login in the form {form} (list: {cliName} workflow list).',
            'example': null, 'exampleFrom': null, 'form': 'benchmark:[<source>:]<namespace>/<name> or login:<name>', 'listAllowed': null, 'max': null,
            'min': null, 'pattern': '^\\S+$', 'values': null, 'valuesFrom': null
        }
    }
}


export { commandConfig }
