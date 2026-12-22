const handlerConfig = {
    'handlers': {
        'allowlist add': async ( { args: { library }, modules: { allowlist } } ) => {
            const { result } = await allowlist
                .add( { library } )
            return { result, 'summary': null, 'text': null }
        },
        'allowlist list': async ( { modules: { allowlist } } ) => {
            const { result } = await allowlist
                .list()
            return { result, 'summary': null, 'text': null }
        },
        'allowlist remove': async ( { args: { library }, modules: { allowlist } } ) => {
            const { result } = await allowlist
                .remove( { library } )
            return { result, 'summary': null, 'text': null }
        },
        'cache clear': async ( { args: { namespace }, modules: { cache } } ) => {
            const { result } = await cache
                .clear( { namespace } )
            return { result, 'summary': null, 'text': null }
        },
        'cache status': async ( { modules: { cache } } ) => {
            const { result } = await cache
                .status()
            return { result, 'summary': null, 'text': null }
        },
        'call': async ( { args: { toolName, jsonArgs }, flags, modules: { call } } ) => {
            const { result } = await call
                .callTool( {
                    toolName, jsonArgs,
                    'noCache': flags[ 'no-cache' ], 'refresh': flags[ 'refresh' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'call list-tools': async ( { modules: { call } } ) => {
            const { result } = await call
                .callListTools()
            return { result, 'summary': null, 'text': null }
        },
        'catalog generate': async ( { modules: { catalog } } ) => {
            const { result } = await catalog
                .generateCatalog()
            return { result, 'summary': null, 'text': null }
        },
        'catalog sources': async ( { modules: { catalog } } ) => {
            const { result } = await catalog
                .catalogSources()
            return { result, 'summary': null, 'text': null }
        },
        'doctor': async ( { modules: { doctor } } ) => {
            const { result } = await doctor
                .run()
            const { summary } = doctor
                .summary( { result } )
            return { result, summary, 'text': null }
        },
        'env backup': async ( { modules: { env } } ) => {
            const { result } = await env
                .backup()
            return { result, 'summary': null, 'text': null }
        },
        'env diff': async ( { args: { backupFile }, modules: { env } } ) => {
            const { result } = await env
                .diff( { 'file': backupFile } )
            return { result, 'summary': null, 'text': null }
        },
        'env doctor': async ( { flags, modules: { env } } ) => {
            const { result } = await env
                .doctor( { 'fixTemplate': flags[ 'fix-template' ], 'schema': flags[ 'schema' ], 'strict': flags[ 'strict' ] } )
            return { result, 'summary': null, 'text': null }
        },
        'env restore': async ( { args: { backupFile }, modules: { env } } ) => {
            const { result } = await env
                .restore( { 'file': backupFile } )
            return { result, 'summary': null, 'text': null }
        },
        'grading config': async ( { flags, modules: { gradingTarget } } ) => {
            const { result } = await gradingTarget
                .gradingConfig( {
                    'setDataDir': flags[ 'set-data-dir' ], 'setExportDir': flags[ 'set-export-dir' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'grading deterministic': async ( { args: { gradingTarget }, flags, modules: { gradingDeterministic } } ) => {
            const { result } = await gradingDeterministic
                .gradingDeterministic( {
                    'target': gradingTarget,
                    'dryRun': flags[ 'no-save' ], 'force': flags[ 'force' ], 'gradingDataDir': flags[ 'grading-data' ],
                    'gradingExportDir': flags[ 'export-dir' ], 'only': flags[ 'only' ],
                    'quiet': flags[ 'quiet' ], 'throttleMs': flags[ 'throttle' ], 'withKeys': flags[ 'with-keys' ]
                } )
            const { summary } = gradingDeterministic
                .deterministicSummary( { result } )
            return { result, summary, 'text': null }
        },
        'grading doctor': async ( { args: { gradingNamespace }, flags, modules: { gradingStatus } } ) => {
            const { result } = await gradingStatus
                .gradingDoctor( {
                    'target': gradingNamespace,
                    'gradingDataDir': flags[ 'grading-data' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'grading export': async ( { args: { gradingSubject }, flags, modules: { gradingConsume } } ) => {
            const { result } = await gradingConsume
                .gradingExport( {
                    'target': gradingSubject,
                    'gradingDataDir': flags[ 'grading-data' ], 'gradingExportDir': flags[ 'export-dir' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'grading finalize': async ( { args: { gradingNamespace }, flags, modules: { gradingStatus } } ) => {
            const { result } = await gradingStatus
                .gradingFinalize( {
                    'target': gradingNamespace,
                    'gradingDataDir': flags[ 'grading-data' ], 'gradingExportDir': flags[ 'export-dir' ],
                    'targetGrade': flags[ 'target' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'grading non-deterministic': async ( { args: { gradingSubject }, flags, modules: { gradingConsume, gradingEmit } } ) => {
            if( flags[ 'consume-scores' ] !== null ) {
                const { result: consumed } = await gradingConsume
                    .consumeScores( {
                        'target': gradingSubject,
                        'consumeScores': flags[ 'consume-scores' ], 'dryRun': flags[ 'no-save' ],
                        'gradingDataDir': flags[ 'grading-data' ], 'gradingExportDir': flags[ 'export-dir' ], 'memberSource': flags[ 'member-source' ]
                    } )
                return { 'result': consumed, 'summary': null, 'text': null }
            }
            const { result } = await gradingEmit
                .emitPrompts( {
                    'target': gradingSubject,
                    'dryRun': flags[ 'no-save' ], 'gradingDataDir': flags[ 'grading-data' ], 'gradingExportDir': flags[ 'export-dir' ],
                    'maxIterations': flags[ 'max-iterations' ], 'maxTurns': flags[ 'max-turns' ], 'memberSource': flags[ 'member-source' ],
                    'onConflict': flags[ 'on-conflict' ], 'phase': flags[ 'phase' ], 'quiet': flags[ 'quiet' ],
                    'runId': flags[ 'run' ], 'withKeys': flags[ 'with-keys' ]
                } )
            const isHandoff = result[ 'status' ] === true && typeof result[ 'emitSkill' ] === 'string'
            return { result, 'summary': null, 'text': isHandoff === true ? result[ 'emitSkill' ] : null }
        },
        'grading plan': async ( { args: { gradingNamespace }, flags, modules: { gradingStatus } } ) => {
            const { result } = await gradingStatus
                .gradingPlan( {
                    'target': gradingNamespace,
                    'gradingDataDir': flags[ 'grading-data' ], 'targetGrade': flags[ 'target' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'grading reload': async ( { args: { gradingReloadTarget }, flags, modules: { gradingDeterministic } } ) => {
            const { result } = await gradingDeterministic
                .gradingReload( {
                    'target': gradingReloadTarget,
                    'gradingDataDir': flags[ 'grading-data' ], 'quiet': flags[ 'quiet' ], 'withKeys': flags[ 'with-keys' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'grading skill': async ( { args: { gradingSubject }, flags, modules: { gradingStatus } } ) => {
            const { result } = await gradingStatus
                .gradingSkill( {
                    'target': gradingSubject,
                    'gradingDataDir': flags[ 'grading-data' ]
                } )
            return { result, 'summary': null, 'text': result[ 'status' ] === true ? result[ 'skill' ] : null }
        },
        'grading state': async ( { args: { gradingSubject }, flags, modules: { gradingStatus } } ) => {
            const { result } = await gradingStatus
                .gradingState( {
                    'target': gradingSubject,
                    'gradingDataDir': flags[ 'grading-data' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'grading worklist': async ( { args: { gradingNamespace }, flags, modules: { gradingStatus } } ) => {
            const { result } = await gradingStatus
                .gradingWorklist( {
                    'target': gradingNamespace,
                    'gradingDataDir': flags[ 'grading-data' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'help': async ( { args: { helpPath }, context: { renderHelp }, modules: { help } } ) => {
            const { result } = await help
                .help()
            const { text } = renderHelp( { 'path': helpPath } )
            return { result, 'summary': null, text }
        },
        'how-to': async ( { modules: { help } } ) => {
            const { result, text } = await help
                .howTo()
            return { result, 'summary': null, text }
        },
        'init': async ( { flags, modules: { init } } ) => {
            const { result } = await init
                .init( { 'envPath': flags[ 'env-path' ] } )
            return { result, 'summary': null, 'text': null }
        },
        'list': async ( { modules: { list } } ) => {
            const { result } = await list
                .list()
            return { result, 'summary': null, 'text': null }
        },
        'lists': async ( { args: { listFilter }, modules: { lists } } ) => {
            const { result } = await lists
                .listSharedLists( { 'listName': listFilter } )
            return { result, 'summary': null, 'text': null }
        },
        'lists add-entry': async ( { args: { listName, jsonEntry }, modules: { lists } } ) => {
            const { result } = await lists
                .listsAddEntry( { jsonEntry, listName } )
            return { result, 'summary': null, 'text': null }
        },
        'lists list': async ( { modules: { lists } } ) => {
            const { result } = await lists
                .listSharedLists( { 'listName': null } )
            return { result, 'summary': null, 'text': null }
        },
        'lists refs': async ( { args: { alias }, modules: { lists } } ) => {
            const { result } = await lists
                .listsRefs( { alias } )
            return { result, 'summary': null, 'text': null }
        },
        'lists show': async ( { args: { listName }, modules: { lists } } ) => {
            const { result } = await lists
                .listSharedLists( { listName } )
            return { result, 'summary': null, 'text': null }
        },
        'migrate': async ( { args: { migratePath }, flags, modules: { migrate } } ) => {
            const { result } = await migrate
                .migrate( {
                    'schemaPath': migratePath,
                    'all': flags[ 'all' ], 'dryRun': flags[ 'dry-run' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'migrate-config': async ( { flags, modules: { migrate } } ) => {
            const { result } = await migrate
                .migrateConfig( {
                    'dryRun': flags[ 'dry-run' ], 'isGlobal': flags[ 'global' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'private call': async ( { args: { schemaFile, schemaToolName, privateJsonArgs }, flags, modules: { privateSchema } } ) => {
            const { result } = await privateSchema
                .call( {
                    'jsonArgs': privateJsonArgs, 'schemaPath': schemaFile, 'toolName': schemaToolName,
                    'listsDir': flags[ 'lists-dir' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'prompt list': async ( { modules: { prompt } } ) => {
            const { result } = await prompt
                .promptList()
            return { result, 'summary': null, 'text': null }
        },
        'prompt search': async ( { args: { promptQuery }, modules: { prompt } } ) => {
            const { result } = await prompt
                .promptSearch( { 'query': promptQuery } )
            return { result, 'summary': null, 'text': null }
        },
        'prompt show': async ( { args: { promptRef }, modules: { prompt } } ) => {
            const { result } = await prompt
                .promptShow( { promptRef } )
            return { result, 'summary': null, 'text': null }
        },
        'resource create': async ( { args: { schemaFile }, flags, modules: { resource } } ) => {
            const { result } = await resource
                .resourceCreate( {
                    'schemaPath': schemaFile,
                    'autoConfirm': flags[ 'yes' ], 'basis': flags[ 'basis' ]
                } )
            return { result, 'summary': null, 'text': null }
        },
        'schema-check': async ( { args: { schemaPath }, modules: { validate } } ) => {
            const { result } = await validate
                .validate( { schemaPath } )
            return { result, 'summary': null, 'text': null }
        },
        'schemas': async ( { modules: { validate } } ) => {
            const { result } = await validate
                .schemas()
            return { result, 'summary': null, 'text': null }
        },
        'search': async ( { args: { searchWords }, modules: { search } } ) => {
            const { result } = await search
                .search( { 'query': searchWords.join( ' ' ) } )
            return { result, 'summary': null, 'text': null }
        },
        'selection list': async ( { modules: { selection } } ) => {
            const { result } = await selection
                .list()
            return { result, 'summary': null, 'text': null }
        },
        'selection show': async ( { args: { selectionName }, modules: { selection } } ) => {
            const { result } = await selection
                .show( { 'name': selectionName } )
            return { result, 'summary': null, 'text': null }
        },
        'selection validate': async ( { args: { selectionPath }, modules: { selection } } ) => {
            const { result } = await selection
                .validate( { 'path': selectionPath } )
            return { result, 'summary': null, 'text': null }
        },
        'skill show': async ( { args: { skillRef }, modules: { skill } } ) => {
            const { result } = await skill
                .skillShow( { 'ref': skillRef } )
            const isSkill = result[ 'status' ] === true && typeof result[ 'content' ] === 'string'
            if( isSkill === false ) { return { result, 'summary': null, 'text': null } }
            const { text } = skill
                .renderText( { result } )
            return { result, 'summary': null, text }
        },
        'status': async ( { modules: { status } } ) => {
            const { result } = await status
                .status()
            return { result, 'summary': null, 'text': null }
        },
        'validate-catalog': async ( { args: { catalogDir }, modules: { catalog } } ) => {
            const { result } = await catalog
                .validateCatalog( { catalogDir } )
            return { result, 'summary': null, 'text': null }
        },
        'version': async ( { modules: { help } } ) => {
            const { result } = await help
                .version()
            return { result, 'summary': null, 'text': null }
        },
        'workflow cache': async ( { args: { runId, stepId }, modules: { workflow } } ) => {
            const { result } = await workflow
                .cache( { runId, stepId } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow cancel': async ( { args: { runId }, modules: { workflow } } ) => {
            const { result } = await workflow
                .cancel( { runId } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow list': async ( { modules: { workflow } } ) => {
            const { result } = await workflow
                .list()
            return { result, 'summary': null, 'text': null }
        },
        'workflow rebuild': async ( { args: { benchmarkRef }, modules: { workflow } } ) => {
            const { result } = await workflow
                .rebuild( { benchmarkRef } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow result': async ( { args: { runId }, modules: { workflow } } ) => {
            const { result } = await workflow
                .result( { runId } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow resume': async ( { args: { runId }, flags, modules: { workflow } } ) => {
            const { result } = await workflow
                .resume( { runId, 'from': flags[ 'from' ], 'force': flags[ 'force' ], 'session': flags[ 'session' ], 'foreground': flags[ 'foreground' ] } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow run': async ( { args: { runId }, flags, modules: { workflow } } ) => {
            const { result } = await workflow
                .run( { runId, 'from': flags[ 'from' ] } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow start': async ( { args: { workflowRef }, flags, modules: { workflow } } ) => {
            const { result } = await workflow
                .start( { workflowRef, 'input': flags[ 'input' ], 'inputStdin': flags[ 'input-stdin' ], 'session': flags[ 'session' ], 'foreground': flags[ 'foreground' ] } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow status': async ( { args: { optionalRunId }, modules: { workflow } } ) => {
            const { result } = await workflow
                .status( { 'runId': optionalRunId } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow store create': async ( { modules: { workflow } } ) => {
            const { result } = await workflow
                .storeCreate()
            return { result, 'summary': null, 'text': null }
        },
        'workflow store status': async ( { modules: { workflow } } ) => {
            const { result } = await workflow
                .storeStatus()
            return { result, 'summary': null, 'text': null }
        },
        'workflow submit': async ( { args: { runId, submitId, answerJson }, flags, modules: { workflow } } ) => {
            const { result } = await workflow
                .submit( { runId, submitId, 'answer': answerJson, 'session': flags[ 'session' ] } )
            return { result, 'summary': null, 'text': null }
        },
        'workflow task': async ( { args: { runId, taskId }, flags, modules: { workflow } } ) => {
            const { result, text } = await workflow
                .task( { runId, taskId, 'session': flags[ 'session' ] } )
            return { result, 'summary': null, 'text': result[ 'status' ] === true ? text : null }
        },
        'workflow watch': async ( { args: { runId }, flags, modules: { workflow } } ) => {
            const { result } = await workflow
                .watch( { runId, 'next': flags[ 'next' ] } )
            const failed = result[ 'status' ] === false ? `${ JSON.stringify( result, null, 4 ) }\n` : ''
            return { result, 'summary': null, 'text': failed }
        }
    },
    'hints': {
        'toolExample': async ( { args, context: { cliName }, modules: { call } } ) => {
            if( Object.hasOwn( args, 'toolName' ) === false ) { return { 'hint': null, 'notes': [] } }
            const { example } = await call
                .toolExample( { 'toolName': args.toolName } )
            if( example === null ) { return { 'hint': null, 'notes': [ { 'code': 'CMD-I031', 'values': { 'tool': args.toolName } } ] } }
            const { description, params, parameters } = example
            const hint = {
                'example': `${ cliName } call ${ args.toolName } '${ JSON.stringify( params ) }'`,
                'more': `${ cliName } search ${ args.toolName.split( '/' )[ 0 ] }`,
                parameters,
                'tool': args.toolName
            }
            return { hint, 'notes': [ { 'code': 'CMD-I030', 'values': { description, 'tool': args.toolName } } ] }
        }
    },
    'requirementChecks': {
        'initialized': async ( { context: { environment } } ) => {
            const { initialized } = environment
                .isInitialized()
            return { 'ok': initialized }
        },
        'schemaFolders': async ( { context: { environment } } ) => {
            const { value } = environment
                .setting( { 'key': 'schemaFolders' } )
            return { 'ok': value !== null && value.length > 0 }
        }
    },
    'valueSources': {
        'gradingAreas': async ( { modules: { gradingTarget } } ) => {
            const { errors, values } = await gradingTarget
                .gradingAreas()
            return { errors, values }
        },
        'namespaces': async ( { modules: { search } } ) => {
            const { errors, values } = await search
                .namespaces()
            return { errors, values }
        },
        'tools': async ( { modules: { search } } ) => {
            const { errors, values } = await search
                .toolIds()
            return { errors, values }
        }
    }
}


export { handlerConfig }
