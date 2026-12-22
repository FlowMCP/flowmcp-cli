import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

import { appConfig } from '../../../src/config/app.mjs'
import { oauthConfig } from '../../../src/config/oauth.mjs'
import { workflowConfig } from '../../../src/config/workflow.mjs'
import { crashOwners } from '../../../src/config/modules.mjs'
import { boot } from '../../../src/boot.mjs'
import { GradingContext } from '../../../src/helpers/GradingContext.mjs'
import { Guard } from '../../../src/helpers/Guard.mjs'
import { Schemas } from '../../../src/helpers/Schemas.mjs'
import { CodeManager } from '../../../src/managers/CodeManager.mjs'
import { EnvironmentManager } from '../../../src/managers/EnvironmentManager.mjs'
import { Answer } from '../../../src/workflow/Answer.mjs'
import { Benchmarks } from '../../../src/workflow/Benchmarks.mjs'
import { Definition } from '../../../src/workflow/Definition.mjs'
import { Detach } from '../../../src/workflow/Detach.mjs'
import { Engine } from '../../../src/workflow/Engine.mjs'
import { Experimental } from '../../../src/workflow/Experimental.mjs'
import { Measurement } from '../../../src/workflow/Measurement.mjs'
import { OAuth } from '../../../src/workflow/OAuth.mjs'
import { Redactor } from '../../../src/workflow/Redactor.mjs'
import { References } from '../../../src/workflow/References.mjs'
import { RunStore } from '../../../src/workflow/RunStore.mjs'
import { Session } from '../../../src/workflow/Session.mjs'
import { Tokens } from '../../../src/workflow/Tokens.mjs'
import { buildHome } from '../homes.mjs'
import { createCodeManager } from './shared.mjs'


const cli = { 'name': 'flowmcp', 'version': '0.0.0-test' }
const enabled = [ 'workflow-enabled' ]
const withSession = [ 'workflow-enabled', 'workflow-session' ]
const sessionId = 'sample-session-0001'
const accessToken = 'sample-access-token-0001'


const codes = ( result ) => ( Array.isArray( result.codes ) ? result.codes : [] )
    .filter( ( entry ) => entry.kind === 'E' )
    .map( ( entry ) => entry.code.replace( /^FMC:R-CLI:/, '' ) )
    .join( ',' )


const observed = new Set()


const observe = ( { entries } ) => {
    entries
        .forEach( ( entry ) => {
            observed.add( entry.code.replace( /^FMC:R-CLI:/, '' ) )
            if( entry.cause !== null && typeof entry.cause === 'object' ) { observe( { 'entries': [ entry.cause ] } ) }
        } )
    return { 'observed': observed.size }
}


const verdict = ( { checks } ) => {
    const failed = checks
        .filter( ( [ ok ] ) => ok !== true )
        .map( ( [ , label ] ) => label )
    const proven = Array
        .from( observed )
        .sort()
    return { 'result': { 'status': failed.length === 0, 'codes': [], 'result': { failed, proven } } }
}


const editConfig = ( { home, edit } ) => {
    const file = join( home, '.flowmcp', 'config.json' )
    const config = JSON.parse( readFileSync( file, 'utf8' ) )
    edit( { config } )
    writeFileSync( file, JSON.stringify( config, null, 4 ) )
    return { 'edited': true }
}


const bootIn = ( { home, cwd } ) => {
    const lines = []
    const silent = () => ( { 'status': true, 'error': null } )
    const collect = ( { text } ) => {
        lines.push( text )
        return { 'status': true, 'error': null }
    }
    const unchanged = ( { environmentManager } ) => ( { environmentManager } )
    const { executionManager } = boot( { 'system': { cli, cwd, home, 'variables': {} }, 'cliName': 'flowmcp', 'wrapEnvironment': unchanged, 'progress': silent, 'lines': collect } )
    const run = async ( argv ) => {
        const { result } = await executionManager
            .answer( { argv } )
        observe( { 'entries': result.codes } )
        const payload = result.result === null ? {} : result.result
        const flat = Object
            .assign( {}, payload, { 'status': result.status, 'codes': result.codes } )
        return flat
    }
    return { run, lines }
}


const cliEntry = join( import.meta.dirname, '..', '..', '..', 'src', 'index.mjs' )


const runProcess = ( { home, cwd, argv, input } ) => {
    const env = Object
        .assign( {}, process.env, { 'HOME': home } )
    const options = Object
        .assign( { cwd, env, 'encoding': 'utf8' }, input === null ? {} : { input } )
    const { stdout } = spawnSync( process.execPath, [ cliEntry ].concat( argv ), options )
    const result = JSON.parse( stdout )
    observe( { 'entries': result.codes } )
    const payload = result.result === null ? {} : result.result
    return Object
        .assign( {}, payload, { 'status': result.status, 'codes': result.codes } )
}


const open = ( { overlays, edit } ) => {
    const { home, cwd } = buildHome( { 'name': 'basic', overlays } )
    if( edit !== null ) { editConfig( { home, edit } ) }
    const { run, lines } = bootIn( { home, cwd } )
    return { home, cwd, run, lines }
}


const pause = ( ms ) => new Promise( ( resolvePause ) => setTimeout( resolvePause, ms ) )


const pollUntil = async ( { check, ms } ) => {
    const deadline = Date.now() + ms
    const attempt = async () => {
        const value = await check()
        if( value !== null ) { return value }
        if( Date.now() > deadline ) { return null }
        await pause( 10 )
        return attempt()
    }
    return attempt()
}


const runFolders = ( { home } ) => {
    const roots = [ join( home, '.flowmcp', 'grading', 'benchmarks' ), join( home, '.flowmcp', 'grading', 'logins' ) ]
    const folders = roots
        .filter( ( root ) => existsSync( root ) )
        .flatMap( ( root ) => readdirSync( root, { 'recursive': true } ).map( ( name ) => join( root, name ) ) )
        .filter( ( path ) => /\/runs\/wf-[0-9]{8}-[0-9]{3}$/.test( path ) )
        .sort( ( a, b ) => a.slice( -15 ).localeCompare( b.slice( -15 ) ) )
    return folders
}


const runFolder = ( { home, runId } ) => {
    const found = runFolders( { home } )
        .find( ( path ) => path.endsWith( `/${ runId }` ) )
    return found === undefined ? join( home, 'missing-run', runId ) : found
}


const stateOf = ( { home, runId } ) => {
    try {
        return JSON.parse( readFileSync( join( runFolder( { home, runId } ), 'state.json' ), 'utf8' ) )
    } catch {
        return null
    }
}


const runNumber = async ( { home, number } ) => pollUntil( {
    'check': () => {
        const runs = runFolders( { home } )
            .map( ( path ) => path.slice( -15 ) )
        return runs.length >= number ? runs[ number - 1 ] : null
    },
    'ms': 3000
} )


const openActions = async ( { home, runId, kind, count } ) => pollUntil( {
    'check': () => {
        const state = stateOf( { home, runId } )
        if( state === null ) { return null }
        const found = state[ 'openActions' ]
            .filter( ( action ) => action[ 'kind' ] === kind )
        return found.length >= count ? found : null
    },
    'ms': 3000
} )


const writeMainRow = ( { home, prompt, callId, runId, folder } ) => {
    const base = join( home, '.flowmcp', 'sessions', 'sample-project' )
    const call = JSON.stringify( { 'type': 'assistant', 'message': { 'role': 'assistant', 'content': [ { 'type': 'tool_use', 'id': `toolu_${ runId }_${ callId }`, 'name': 'Task', 'input': { prompt } } ] } } )
    appendFileSync( join( base, `${ folder }.jsonl` ), `${ call }\n` )
    return { 'written': true }
}


const writeSubagent = ( { home, prompt, callId, runId, folder, mainRow } ) => {
    const base = join( home, '.flowmcp', 'sessions', 'sample-project' )
    const subFolder = join( base, folder, 'subagents' )
    mkdirSync( subFolder, { 'recursive': true } )
    const first = JSON.stringify( { 'type': 'user', 'message': { 'role': 'user', 'content': prompt } } )
    const submit = JSON.stringify( { 'type': 'assistant', 'command': `flowmcp workflow submit ${ runId } ${ callId }` } )
    writeFileSync( join( subFolder, `agent-${ runId }-${ callId }.jsonl` ), `${ first }\n${ submit }\n` )
    if( mainRow === true ) { writeMainRow( { home, prompt, callId, runId, folder } ) }
    return { 'written': true }
}


const answerTasks = async ( { home, run, runId, session, folder } ) => {
    const answered = await [ 'one', 'two' ]
        .reduce( async ( previous, callId ) => {
            const done = await previous
            const task = await run( [ 'workflow', 'task', runId, callId, '--session', session, '--json' ] )
            writeSubagent( { home, 'prompt': task.prompt, callId, runId, folder, 'mainRow': true } )
            const submitted = await run( [ 'workflow', 'submit', runId, callId, '{"colour":"blue"}', '--session', session ] )
            return done.concat( [ submitted ] )
        }, Promise.resolve( [] ) )
    return answered
}


const provider = ( { mode } ) => new Promise( ( resolveProvider ) => {
    const grants = []
    const answers = {
        'ok': [ 200, { 'access_token': accessToken, 'refresh_token': 'sample-refresh-token-0001', 'token_type': 'Bearer', 'expires_in': 1, 'scope': 'read' } ],
        'refused': [ 400, { 'error': 'invalid_grant' } ],
        'other': [ 200, { 'access_token': 'sample-other-token-0001', 'token_type': 'Bearer' } ]
    }
    const server = createServer( ( request, response ) => {
        const chunks = []
        request.on( 'data', ( chunk ) => chunks.push( chunk ) )
        request.on( 'end', () => {
            const form = new URLSearchParams( Buffer.concat( chunks ).toString( 'utf8' ) )
            grants.push( { 'grant': form.get( 'grant_type' ), 'authorization': request.headers[ 'authorization' ] === undefined ? null : request.headers[ 'authorization' ], 'secret': form.get( 'client_secret' ) } )
            const [ statusCode, payload ] = answers[ mode.value ]
            response.writeHead( statusCode, { 'content-type': 'application/json' } )
            response.end( JSON.stringify( payload ) )
        } )
    } )
    server.listen( 0, '127.0.0.1', () => resolveProvider( { server, 'port': server.address().port, grants } ) )
} )


const benchmarkFolder = ( { home, namespace, name } ) => join( home, 'fixtures', 'v4.0.0', 'benchmarks', namespace, name )


const copyBenchmark = ( { home, namespace, name, change } ) => {
    const target = benchmarkFolder( { home, namespace, name } )
    cpSync( benchmarkFolder( { home, 'namespace': 'sample', 'name': 'flow' } ), target, { 'recursive': true } )
    const edit = ( { file, from, to } ) => {
        const path = join( target, file )
        writeFileSync( path, readFileSync( path, 'utf8' ).replace( from, to ) )
        return { 'edited': file }
    }
    change( { target, edit } )
    return { target }
}


const seenInSession = ( { home, command } ) => {
    appendFileSync( join( home, '.flowmcp', 'sessions', 'sample-project', `${ sessionId }.jsonl` ), `${ JSON.stringify( { 'type': 'assistant', command } ) }\n` )
    return { 'added': command }
}


const pointLogin = ( { port, extra } ) => ( { config } ) => {
    const params = config[ 'experimental' ][ 'oauth' ][ 'logins' ][ 'sample' ][ 'params' ]
    Object.assign( params, { 'tokenUrl': `http://127.0.0.1:${ port }/token` }, extra )
}


const loginRun = async ( { home, run, number, callback } ) => {
    const started = run( [ 'workflow', 'start', 'login:sample', '--foreground' ] )
    const runId = await runNumber( { home, number } )
    const [ action ] = await openActions( { home, runId, 'kind': 'login', 'count': 1 } )
    const url = new URL( action[ 'details' ][ 'url' ] )
    const redirect = url.searchParams.get( 'redirect_uri' )
    const state = url.searchParams.get( 'state' )
    const extra = await callback( { redirect, state, runId, 'port': action[ 'details' ][ 'port' ] } )
    const done = await started
    return { done, runId, url, extra }
}


const engineHome = ( { overlays } ) => {
    const { home, cwd } = buildHome( { 'name': 'basic', overlays } )
    const { codeManager } = createCodeManager()
    const { environmentManager } = EnvironmentManager
        .create( { appConfig, codeManager, 'system': { cli, cwd, home, 'variables': {} } } )
    return { home, codeManager, environmentManager }
}


const header = ( { name, verification, limits } ) => ( {
    'format': 'flowmcp-workflow', 'formatVersion': '0.3.0-experimental', name, 'version': '0.1.0',
    'description': 'Engine sample', verification,
    'tokenAccess': [], 'harness': verification ? { 'name': 'claude-code' } : 'any', 'resumable': true, limits
} )


const step = ( fields ) => Object.assign( { 'progress': 'lines', 'resumable': true, 'verification': { 'checks': [] } }, fields )


const runEngine = async ( { definition, input, overlays, prepare, fromIndex, verification } ) => {
    const { home, codeManager, environmentManager } = engineHome( { overlays } )
    const runId = 'wf-20261201-001'
    const clock = { 'ms': Date.parse( '2026-12-01T10:00:00.000Z' ) }
    const now = () => new Date( clock.ms )
    const sleep = async () => {
        clock.ms = clock.ms + 60000
        await new Promise( ( resolveTick ) => setImmediate( resolveTick ) )
    }
    const { redactor } = Redactor
        .create( { 'secrets': [], 'minLength': 8, 'replacement': '[redacted:{name}]' } )
    const { store } = RunStore
        .open( { environmentManager, redactor, runId, 'home': { 'kind': 'benchmark', 'base': 'sample/engine' } } )
    const { tokens } = Tokens
        .create( { environmentManager, now } )
    const state = {
        runId, 'workflow': { 'ref': 'benchmark:sample/engine', 'name': definition[ 'header' ][ 'name' ], 'version': '0.1.0', 'source': 'benchmark', 'sha256': null },
        'status': 'starting', 'createdAt': now().toISOString(), 'heartbeatAt': now().toISOString(), 'finishedAt': null, 'pid': null, input,
        'verification': Object.assign( { 'required': false, 'sessionId': null, 'harness': null, 'sessionFolder': null, 'atStart': null, 'valid': null, 'atEnd': null, 'steps': {}, 'sessionChanges': [] }, verification ),
        'serverParams': { 'checkedAt': null, 'frozenAt': null, 'values': [] },
        'steps': definition[ 'steps' ].map( ( item ) => ( { 'id': item[ 'id' ], 'kind': item[ 'kind' ], 'status': 'pending', 'startedAt': null, 'finishedAt': null, 'cache': null, 'error': null } ) ),
        'openActions': [], 'actionCount': 0, 'tasks': {}, 'costUsd': 0, 'result': null, 'failure': null, 'resumes': [], 'redactions': { 'hits': 0, 'names': [] }, 'notes': []
    }
    prepare( { store, state } )
    const { engine } = Engine
        .create( { environmentManager, codeManager, definition, store, redactor, tokens, state, 'frozen': {}, 'finish': null, now, sleep } )
    const { status } = await engine
        .run( { fromIndex, 'pid': 1 } )
    const failure = state[ 'failure' ] === null ? '' : state[ 'failure' ][ 'code' ]
    return { status, failure, state, home }
}


const nothing = () => ( { 'prepared': true } )


const engineCase = async ( { label, steps, verification, limits, input, prepare, fromIndex, expect, overlays } ) => {
    const definition = { 'header': header( { 'name': 'engine-sample', verification, limits } ), 'input': [], steps, 'result': null }
    const verified = verification ? { 'required': true, sessionId, 'harness': 'claude-code', 'sessionFolder': 'sessions', 'valid': true } : {}
    const { status, failure, state } = await runEngine( { definition, input, 'overlays': overlays === undefined ? enabled : overlays, 'prepare': prepare === undefined ? nothing : prepare, 'fromIndex': fromIndex === undefined ? 0 : fromIndex, 'verification': verified } )
    const { ok, detail } = expect( { status, failure, state } )
    return [ ok, `${ label }: ${ status } ${ failure } ${ detail === undefined ? '' : detail }` ]
}


const definitionCase = ( { label, workflow, source, code } ) => {
    const { findings } = Definition
        .check( { workflow, 'source': source === undefined ? 'benchmark' : source, workflowConfig } )
    const found = findings
        .map( ( finding ) => finding.code )
    return [ code === null ? found.length === 0 : found.includes( code ), `${ label }: expected ${ code }, found ${ found.join( ',' ) } ${ JSON.stringify( findings.map( ( finding ) => finding.values ) ) }` ]
}


const validWorkflow = () => ( {
    'header': header( { 'name': 'rule-sample', 'verification': true, 'limits': { 'runMinutes': 5 } } ),
    'input': [ { 'key': 'text', 'type': 'string', 'required': true, 'description': 'Text' } ],
    'steps': [
        step( { 'id': 'call', 'kind': 'toolCall', 'calls': [ { 'id': 'first', 'tool': 'demo/tool/echo', 'params': {} } ], 'onError': 'fail' } ),
        step( { 'id': 'value', 'kind': 'compute', 'handler': async () => ( {} ) } ),
        step( { 'id': 'ask', 'kind': 'user', 'question': 'Go?', 'options': [ 'yes', 'no' ], 'timeoutMinutes': 1 } ),
        step( { 'id': 'check', 'kind': 'gate', 'require': [ { 'check': 'money', 'maxUsd': 1 } ], 'onFail': 'stop-with-code' } )
    ],
    'result': { 'step': 'value' }
} )


const benchWorkflow = () => ( {
    'header': header( { 'name': 'bench-rule', 'verification': true, 'limits': { 'runMinutes': 5, 'maxParallelSubagents': 2 } } ),
    'input': [],
    'steps': [
        step( { 'id': 'ask', 'kind': 'subagents', 'verification': { 'checks': [ 'prompt-as-declared' ] }, 'task': { 'template': 'Say it.', 'answer': { 'type': 'object', 'properties': { 'word': { 'type': 'string' } }, 'required': [ 'word' ] }, 'compareField': 'word' }, 'calls': [ { 'id': 'one', 'params': {}, 'expect': {}, 'timeoutMinutes': 1 } ] } ),
        step( { 'id': 'judge', 'kind': 'evaluate', 'verification': { 'checks': [ 'custom' ] }, 'reads': [ 'session:main' ], 'handler': async () => ( { 'passed': true } ), 'output': { 'type': 'object', 'properties': { 'passed': { 'type': 'boolean' } }, 'required': [ 'passed' ] } } ),
        step( { 'id': 'final', 'kind': 'gate', 'require': [ { 'check': 'evaluate', 'step': 'judge' } ], 'onFail': 'stop-with-code' } )
    ],
    'result': { 'step': 'ask' }
} )


const changed = ( { base, change } ) => {
    const workflow = base()
    change( { workflow } )
    return workflow
}


const loginEntry = ( params ) => ( {
    'template': 'oauth2',
    'params': Object.assign( { 'provides': 'SAMPLE_ACCESS_TOKEN', 'authorizeUrl': 'https://example.org/authorize', 'tokenUrl': 'https://example.org/token', 'clientId': 'sample-client-id', 'clientAuth': 'none', 'scopes': [ 'read' ], 'probe': 'authdemo/tool/whoami' }, params )
} )


const templateCase = ( { label, entry, code } ) => {
    const { findings } = Definition
        .fromTemplate( { 'loginName': 'sample', entry, oauthConfig, workflowConfig } )
    const found = findings
        .map( ( finding ) => finding.code )
    return [ code === null ? found.length === 0 : found.includes( code ), `${ label }: expected ${ code }, found ${ found.join( ',' ) }` ]
}


const calls = {
    'workflowAskAnswered': async () => {
        const { home, run, lines } = open( { 'overlays': withSession, 'edit': null } )
        const started = run( [ 'workflow', 'start', 'benchmark:sample/ask', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId, '--foreground' ] )
        const runId = await runNumber( { home, 'number': 1 } )
        const [ action ] = await openActions( { home, runId, 'kind': 'ask-user', 'count': 1 } )
        const watched = await run( [ 'workflow', 'watch', runId, '--next' ] )
        const wrong = await run( [ 'workflow', 'submit', runId, action[ 'id' ], '"maybe"', '--session', sessionId ] )
        const unknown = await run( [ 'workflow', 'submit', runId, 'a-09', '"yes"', '--session', sessionId ] )
        const noTask = await run( [ 'workflow', 'task', runId, 'nothing', '--session', sessionId ] )
        const noSession = await run( [ 'workflow', 'submit', runId, action[ 'id' ], '"yes"' ] )
        const notReady = await run( [ 'workflow', 'result', runId ] )
        const busy = await run( [ 'workflow', 'resume', runId, '--from', 'next', '--session', sessionId ] )
        const given = await run( [ 'workflow', 'submit', runId, action[ 'id' ], '"yes"', '--session', sessionId ] )
        const done = await started
        const cached = await run( [ 'workflow', 'cache', runId, 'ask' ] )
        const missing = await run( [ 'workflow', 'cache', runId, 'nope' ] )
        const listed = await run( [ 'workflow', 'status' ] )
        const shown = await run( [ 'workflow', 'status', runId ] )
        const after = await run( [ 'workflow', 'watch', runId ] )
        const again = await run( [ 'workflow', 'resume', runId, '--from', 'next', '--session', sessionId ] )
        const cancelDone = await run( [ 'workflow', 'cancel', runId ] )
        const unknownRun = await run( [ 'workflow', 'status', 'wf-20261201-999' ] )
        return verdict( { 'checks': [
            [ watched.status === true && watched.lines[ 0 ] === `ACTION ${ action[ 'id' ] } ask-user ask`, `watch --next: ${ JSON.stringify( watched.lines ) }` ],
            [ lines.includes( `ACTION ${ action[ 'id' ] } ask-user ask` ), `lines channel: ${ JSON.stringify( lines ) }` ],
            [ codes( wrong ) === 'WFL-E016', `wrong option: ${ codes( wrong ) }` ],
            [ codes( unknown ) === 'WFL-E015', `unknown id: ${ codes( unknown ) }` ],
            [ codes( noTask ) === 'WFL-E015', `no task: ${ codes( noTask ) }` ],
            [ codes( noSession ) === 'WFL-E011', `submit without session: ${ codes( noSession ) }` ],
            [ codes( notReady ) === 'WFL-E033', `result early: ${ codes( notReady ) }` ],
            [ codes( busy ) === 'WFL-E018', `resume while running: ${ codes( busy ) }` ],
            [ given.status === true, `submit: ${ codes( given ) }` ],
            [ done.status === true && done.output.answer === 'yes', `run: ${ JSON.stringify( done ) }` ],
            [ cached.status === true && cached.output.answer === 'yes', `cache: ${ codes( cached ) }` ],
            [ codes( missing ) === 'WFL-E032', `cache missing: ${ codes( missing ) }` ],
            [ listed.status === true && listed.runs.length === 1 && listed.runs[ 0 ].state === 'completed', `status list: ${ JSON.stringify( listed.runs ) }` ],
            [ shown.state === 'completed' && shown.resultReady === true && shown.verification.valid === true && shown.measurement !== null, `status one: ${ shown.state } ${ JSON.stringify( shown.verification ) }` ],
            [ after.lines[ 0 ] === `DONE ${ runId }`, `watch after: ${ JSON.stringify( after.lines ) }` ],
            [ codes( again ) === 'WFL-E034', `resume completed: ${ codes( again ) }` ],
            [ codes( cancelDone ) === 'WFL-E034', `cancel completed: ${ codes( cancelDone ) }` ],
            [ codes( unknownRun ) === 'WFL-E013', `unknown run: ${ codes( unknownRun ) }` ]
        ] } )
    },
    'workflowAskCancelledAndResumed': async () => {
        const { home, run } = open( { 'overlays': withSession, 'edit': null } )
        const started = run( [ 'workflow', 'start', 'benchmark:sample/ask', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId, '--foreground' ] )
        const runId = await runNumber( { home, 'number': 1 } )
        await openActions( { home, runId, 'kind': 'ask-user', 'count': 1 } )
        const cancelled = await run( [ 'workflow', 'cancel', runId ] )
        const stopped = await started
        const shown = await run( [ 'workflow', 'status', runId ] )
        const result = await run( [ 'workflow', 'result', runId ] )
        const tooFar = await run( [ 'workflow', 'resume', runId, '--from', '3' ] )
        const gap = await run( [ 'workflow', 'resume', runId, '--from', '2' ] )
        const unseen = await run( [ 'workflow', 'resume', runId, '--from', '1', '--session', sessionId ] )
        appendFileSync( join( home, '.flowmcp', 'sessions', 'sample-project', `${ sessionId }.jsonl` ), `${ JSON.stringify( { 'type': 'assistant', 'command': `flowmcp workflow resume ${ runId } --from 1 --session "$CLAUDE_CODE_SESSION_ID"` } ) }\n` )
        const resumed = run( [ 'workflow', 'resume', runId, '--from', '1', '--session', sessionId, '--foreground' ] )
        const [ action ] = await openActions( { home, runId, 'kind': 'ask-user', 'count': 1 } )
        const given = await run( [ 'workflow', 'submit', runId, action[ 'id' ], '"no"', '--session', sessionId ] )
        const done = await resumed
        const log = readFileSync( join( runFolder( { home, runId } ), 'progress.log' ), 'utf8' )
        return verdict( { 'checks': [
            [ cancelled.status === true && cancelled.requested === true, `cancel: ${ JSON.stringify( cancelled ) }` ],
            [ codes( stopped ) === 'WFL-E026', `stopped: ${ codes( stopped ) }` ],
            [ shown.state === 'cancelled', `status: ${ shown.state }` ],
            [ codes( result ) === 'WFL-E026', `result: ${ codes( result ) }` ],
            [ codes( tooFar ) === 'WFL-E014', `from 3: ${ codes( tooFar ) }` ],
            [ codes( gap ) === 'WFL-E014', `from 2: ${ codes( gap ) }` ],
            [ codes( unseen ) === 'WFL-E035', `resume not seen in the session: ${ codes( unseen ) }` ],
            [ action[ 'id' ] === 'a-02' && given.status === true, `second action: ${ action[ 'id' ] }` ],
            [ done.status === true && done.output.answer === 'no', `resumed: ${ JSON.stringify( done ) }` ],
            [ log.includes( 'resume requested at step 1' ) && log.includes( 'resumed at step 1' ), 'log lines of the resume' ]
        ] } )
    },
    'workflowBenchVerified': async () => {
        const { home, run } = open( { 'overlays': withSession, 'edit': null } )
        const input = '{"item":"sky","hash":"abc1234","type":"final"}'
        const noSession = await run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', input ] )
        const wrongInput = await run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', '{"colour":"x","hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        const notObject = await run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', '[1]', '--session', sessionId ] )
        const unknownSession = await run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', input, '--session', 'unknown-session-0001' ] )
        const noDirs = open( { 'overlays': withSession, 'edit': ( { config } ) => { delete config[ 'experimental' ][ 'harnessSessionDirs' ] } } )
        const noDir = await noDirs.run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', input, '--session', sessionId ] )
        const started = run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', input, '--session', sessionId, '--foreground' ] )
        const runId = await runNumber( { home, 'number': 1 } )
        await openActions( { home, runId, 'kind': 'spawn-agent', 'count': 2 } )
        const taskNoSession = await run( [ 'workflow', 'task', runId, 'one' ] )
        const taskOther = await run( [ 'workflow', 'task', runId, 'one', '--session', 'other-session-0001' ] )
        const badAnswer = await run( [ 'workflow', 'submit', runId, 'one', '{"shade":"x"}', '--session', sessionId ] )
        const submitted = await answerTasks( { home, run, runId, 'session': sessionId, 'folder': sessionId } )
        const done = await started
        const shown = await run( [ 'workflow', 'status', runId ] )
        const result = await run( [ 'workflow', 'result', runId ] )
        const tasks = stateOf( { home, runId } ).tasks
        const usage = stateOf( { home, runId } ).usage
        const timed = Object
            .values( tasks )
            .every( ( task ) => typeof task.openedAt === 'string' && typeof task.submittedAt === 'string' && Date.parse( task.submittedAt ) >= Date.parse( task.openedAt ) )
        const sample = [
            JSON.stringify( { 'message': { 'id': 'msg-1', 'model': 'sample-model', 'usage': { 'input_tokens': 10, 'output_tokens': 5, 'cache_read_input_tokens': 100, 'cache_creation_input_tokens': 20 } } } ),
            JSON.stringify( { 'message': { 'id': 'msg-1', 'model': 'sample-model', 'usage': { 'input_tokens': 10, 'output_tokens': 7, 'cache_read_input_tokens': 100, 'cache_creation_input_tokens': 20 } } } ),
            JSON.stringify( { 'message': { 'model': 'other-model', 'usage': { 'input_tokens': 3, 'output_tokens': 1 } } } ),
            'not json'
        ].join( '\n' )
        const { usage: counted } = Session
            .usageOf( { 'text': sample } )
        const mainSample = [
            JSON.stringify( { 'type': 'assistant', 'timestamp': '2026-12-01T10:00:00.000Z', 'message': { 'content': [ { 'type': 'tool_use', 'id': 'tool-1', 'name': 'Bash' } ], 'usage': { 'input_tokens': 5, 'cache_read_input_tokens': 1000 } } } ),
            JSON.stringify( { 'type': 'assistant', 'timestamp': '2026-12-01T10:05:00.000Z', 'message': { 'content': [ { 'type': 'tool_use', 'id': 'tool-2', 'name': 'Bash' } ], 'usage': { 'input_tokens': 5, 'cache_read_input_tokens': 2000 } } } ),
            JSON.stringify( { 'type': 'assistant', 'timestamp': '2026-12-01T10:05:00.000Z', 'message': { 'content': [ { 'type': 'tool_use', 'id': 'tool-2', 'name': 'Bash' } ] } } ),
            JSON.stringify( { 'type': 'assistant', 'isSidechain': true, 'timestamp': '2026-12-01T10:06:00.000Z', 'message': { 'content': [ { 'type': 'tool_use', 'id': 'tool-9', 'name': 'Read' } ] } } ),
            JSON.stringify( { 'type': 'assistant', 'timestamp': '2026-12-01T10:07:00.000Z', 'message': { 'content': [ { 'type': 'text', 'text': 'no tool' }, { 'type': 'tool_use', 'id': 'tool-3', 'name': 'Agent' } ], 'usage': { 'input_tokens': 1, 'cache_creation_input_tokens': 500, 'cache_read_input_tokens': 2000 } } } )
        ].join( '\n' )
        const { commands } = Session
            .commandsOf( { 'text': mainSample, 'from': '2026-12-01T10:01:00.000Z', 'to': '2026-12-01T10:10:00.000Z', 'limit': 1 } )
        const runCommands = stateOf( { home, runId } ).commands
        return verdict( { 'checks': [
            [ usage !== null && usage.agents === 2 && typeof usage.inputTokens === 'number' && Object.values( usage.steps ).reduce( ( sum, step ) => sum + step.agents, 0 ) === 2, `agent usage of the run: ${ JSON.stringify( usage ) }` ],            [ counted.turns === 2 && counted.startContext === 130 && counted.endContext === 3, `turns and context of a session file: ${ JSON.stringify( counted ) }` ],
            [ commands.before === 1 && commands.contextAtStart === 1005 && commands.during === 2 && commands.shown.length === 1 && commands.shown[ 0 ].number === 2 && commands.shown[ 0 ].context === 2005, `commands of the main session: ${ JSON.stringify( commands ) }` ],
            [ runCommands !== null && typeof runCommands.before === 'number' && Array.isArray( runCommands.shown ) && usage.tasks.length === 2, `commands of the run: ${ JSON.stringify( runCommands ) }` ],
            [ usage.tasks.every( ( task ) => typeof task.agentId === 'string' && task.agentId.length > 0 ) && Session.agentIdOf( { 'name': 'agent-a1b2.jsonl' } ).agentId === 'a1b2' && Session.agentIdOf( { 'name': 'notes.txt' } ).agentId === null, `agent id per task: ${ JSON.stringify( usage.tasks.map( ( task ) => task.agentId ) ) }` ],
            [ timed, `tasks carry openedAt and submittedAt: ${ JSON.stringify( Object.values( tasks ).map( ( task ) => [ task.openedAt, task.submittedAt ] ) ) }` ],
            [ counted.inputTokens === 13 && counted.outputTokens === 8 && counted.cacheReadTokens === 100 && counted.cacheWriteTokens === 20 && counted.models.join() === 'other-model,sample-model', `usage of a session file: ${ JSON.stringify( counted ) }` ],
            [ tasks.one.prompt.includes( 'as the first sample reader sees it' ) && tasks.two.prompt.includes( 'as sky itself sees it' ), `prompts per call: ${ JSON.stringify( [ tasks.one.prompt, tasks.two.prompt ] ) }` ],
            [ codes( noSession ) === 'WFL-E011', `no session: ${ codes( noSession ) }` ],
            [ codes( wrongInput ) === 'WFL-E010', `wrong input: ${ codes( wrongInput ) }` ],
            [ codes( notObject ) === 'WFL-E010', `input not an object: ${ codes( notObject ) }` ],
            [ JSON.stringify( unknownSession ).includes( 'ENV-E038' ), `unknown session: ${ JSON.stringify( unknownSession ) }` ],
            [ codes( noDir ) === 'WFL-E031', `no session folder configured: ${ JSON.stringify( noDir ) }` ],
            [ codes( taskNoSession ) === 'WFL-E011', `task without session: ${ codes( taskNoSession ) }` ],
            [ codes( taskOther ) === 'WFL-E019', `task other session: ${ codes( taskOther ) }` ],
            [ codes( badAnswer ) === 'WFL-E016', `bad answer: ${ codes( badAnswer ) }` ],
            [ submitted.every( ( item ) => item !== null && item.status === true && item.checks.every( ( check ) => check.passed === true ) ), `submits: ${ JSON.stringify( submitted ) }` ],
            [ done.status === true && done.output.agreed === true && done.output.majority === 'blue', `run: ${ JSON.stringify( done ) }` ],
            [ shown.verification !== null && shown.verification.valid === true && shown.verification.atEnd !== null && shown.verification.atEnd.status === 'passed', `verification: ${ JSON.stringify( shown.verification ) }` ],
            [ result.status === true && result.verification.valid === true, `result: ${ JSON.stringify( result ) }` ]
        ] } )
    },
    'workflowBenchLateRow': async () => {
        const { home, run } = open( { 'overlays': withSession, 'edit': null } )
        const started = run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', '{"item":"leaf","hash":"abc1234","type":"calibration"}', '--session', sessionId, '--foreground' ] )
        const runId = await runNumber( { home, 'number': 1 } )
        await openActions( { home, runId, 'kind': 'spawn-agent', 'count': 2 } )
        const taskOne = await run( [ 'workflow', 'task', runId, 'one', '--session', sessionId, '--json' ] )
        writeSubagent( { home, 'prompt': taskOne.prompt, 'callId': 'one', runId, 'folder': sessionId, 'mainRow': false } )
        const early = await run( [ 'workflow', 'submit', runId, 'one', '{"colour":"blue"}', '--session', sessionId ] )
        writeMainRow( { home, 'prompt': taskOne.prompt, 'callId': 'one', runId, 'folder': sessionId } )
        const taskTwo = await run( [ 'workflow', 'task', runId, 'two', '--session', sessionId, '--json' ] )
        writeSubagent( { home, 'prompt': taskTwo.prompt, 'callId': 'two', runId, 'folder': sessionId, 'mainRow': true } )
        await run( [ 'workflow', 'submit', runId, 'two', '{"colour":"blue"}', '--session', sessionId ] )
        const done = await started
        const shown = await run( [ 'workflow', 'status', runId ] )
        const protocolAtSubmit = early !== null && early.checks !== undefined ? early.checks.find( ( check ) => check.check === 'protocol-as-expected' ) : undefined
        return verdict( { 'checks': [
            [ protocolAtSubmit !== undefined && protocolAtSubmit.passed === false, `protocol at submit: ${ JSON.stringify( early ) }` ],
            [ done.status === true, `run: ${ JSON.stringify( done ) }` ],
            [ shown.verification !== null && shown.verification.valid === true && shown.verification.atEnd.status === 'passed', `verification checked again at the end: ${ JSON.stringify( shown.verification ) }` ]
        ] } )
    },
    'workflowBenchResumed': async () => {
        const { home, run } = open( { 'overlays': withSession, 'edit': null } )
        const input = '{"item":"sea","hash":"abc1234","type":"calibration"}'
        const first = run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', input, '--session', sessionId, '--foreground' ] )
        const runId = await runNumber( { home, 'number': 1 } )
        await openActions( { home, runId, 'kind': 'spawn-agent', 'count': 2 } )
        await run( [ 'workflow', 'cancel', runId ] )
        const stopped = await first
        const unseen = await run( [ 'workflow', 'resume', runId, '--from', '1', '--session', sessionId ] )
        const noSession = await run( [ 'workflow', 'resume', runId, '--from', '1' ] )
        appendFileSync( join( home, '.flowmcp', 'sessions', 'sample-project', `${ sessionId }.jsonl` ), `${ JSON.stringify( { 'type': 'assistant', 'command': `flowmcp workflow resume ${ runId } --from 1 --session "$CLAUDE_CODE_SESSION_ID"` } ) }\n` )
        const resumed = run( [ 'workflow', 'resume', runId, '--from', '1', '--session', sessionId, '--foreground' ] )
        await pollUntil( { 'check': () => {
            const state = stateOf( { home, runId } )
            return state !== null && state[ 'openActions' ].filter( ( action ) => action[ 'kind' ] === 'spawn-agent' && action[ 'id' ] > 'a-02' ).length === 2 ? true : null
        }, 'ms': 3000 } )
        await answerTasks( { home, run, runId, 'session': sessionId, 'folder': sessionId } )
        const done = await resumed
        const second = run( [ 'workflow', 'start', 'benchmark:sample/bench', '--input', '{"item":"sea","hash":"def5678","type":"calibration"}', '--session', sessionId, '--foreground' ] )
        const otherRun = await runNumber( { home, 'number': 2 } )
        await openActions( { home, 'runId': otherRun, 'kind': 'spawn-agent', 'count': 2 } )
        await run( [ 'workflow', 'cancel', otherRun ] )
        await second
        const other = 'other-session-0001'
        const refused = await run( [ 'workflow', 'resume', otherRun, '--from', '1', '--session', other ] )
        const forced = run( [ 'workflow', 'resume', otherRun, '--from', '1', '--session', other, '--force', '--foreground' ] )
        await pollUntil( { 'check': () => {
            const state = stateOf( { home, 'runId': otherRun } )
            return state !== null && state[ 'status' ] === 'waiting' && state[ 'openActions' ].length === 2 && state[ 'verification' ][ 'sessionId' ] === other ? true : null
        }, 'ms': 3000 } )
        const forcedSubmits = await [ 'one', 'two' ]
            .reduce( async ( previous, callId ) => ( await previous ).concat( [ await run( [ 'workflow', 'submit', otherRun, callId, '{"colour":"red"}', '--session', other ] ) ] ), Promise.resolve( [] ) )
        const forcedDone = await forced
        const forcedState = stateOf( { home, 'runId': otherRun } )
        return verdict( { 'checks': [
            [ codes( stopped ) === 'WFL-E026', `stopped: ${ codes( stopped ) }` ],
            [ codes( unseen ) === 'WFL-E035', `resume not in session: ${ codes( unseen ) }` ],
            [ codes( noSession ) === 'WFL-E011', `resume without session: ${ codes( noSession ) }` ],
            [ done.status === true && done.verification.valid === true, `resumed: ${ JSON.stringify( done ) }` ],
            [ codes( refused ) === 'WFL-E019', `other session: ${ codes( refused ) }` ],
            [ forcedSubmits.every( ( item ) => item.status === true && item.codes.some( ( entry ) => entry.kind === 'W' ) ), `forced submits: ${ JSON.stringify( forcedSubmits ) }` ],
            [ codes( forcedDone ) === 'WFL-E028', `forced run: ${ codes( forcedDone ) }` ],
            [ forcedState[ 'verification' ][ 'valid' ] === false && forcedState[ 'verification' ][ 'sessionChanges' ].length === 1, `forced verification: ${ JSON.stringify( forcedState[ 'verification' ][ 'sessionChanges' ] ) }` ]
        ] } )
    },
    'workflowLoginStored': async () => {
        const mode = { 'value': 'ok' }
        const { server, port, grants } = await provider( { mode } )
        const { home, run } = open( { 'overlays': withSession, 'edit': pointLogin( { port, 'extra': {} } ) } )
        const noStore = await run( [ 'workflow', 'start', 'login:sample' ] )
        const statusBefore = await run( [ 'workflow', 'store', 'status' ] )
        const created = await run( [ 'workflow', 'store', 'create' ] )
        const listedBefore = await run( [ 'list' ] )
        const again = await run( [ 'workflow', 'store', 'create' ] )
        const unknownLogin = await run( [ 'workflow', 'start', 'login:nobody' ] )
        const sessionLogin = await run( [ 'workflow', 'start', 'login:sample', '--session', sessionId ] )
        const { done, extra } = await loginRun( { home, run, 'number': 1, 'callback': async ( { redirect, state, port: loopback } ) => {
            const wrongRoute = await fetch( `http://127.0.0.1:${ loopback }/other` )
            const wrongState = await fetch( `${ redirect }?code=sample-code&state=wrong` )
            const right = await fetch( `${ redirect }?code=sample-code&state=${ state }` )
            return { 'statuses': [ wrongRoute.status, wrongState.status, right.status ] }
        } } )
        const listed = await run( [ 'workflow', 'store', 'status' ] )
        const called = await run( [ 'call', 'authdemo/tool/whoami' ] )
        const listedAfter = await bootIn( { home, 'cwd': join( home, 'work' ) } ).run( [ 'list' ] )
        const found = await bootIn( { home, 'cwd': join( home, 'work' ) } ).run( [ 'search', 'whoami' ] )
        const graded = await bootIn( { home, 'cwd': join( home, 'work' ) } ).run( [ 'grading', 'deterministic', 'authdemo/authdemo', '--no-save', '--with-keys', '--quiet' ] )
        const gradedSaved = await bootIn( { home, 'cwd': join( home, 'work' ) } ).run( [ 'grading', 'deterministic', 'authdemo/authdemo', '--with-keys', '--quiet' ] )
        const doctor = await bootIn( { home, 'cwd': join( home, 'work' ) } ).run( [ 'doctor' ] )
        const keyCheck = doctor.checks.find( ( check ) => check.check === 'key-coverage' )
        const whoami = ( answer ) => answer.tools.find( ( tool ) => tool.name === 'whoami_authdemo' )
        const used = await run( [ 'workflow', 'start', 'benchmark:sample/tokens', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId, '--foreground' ] )
        const gradingFolder = join( home, '.flowmcp', 'grading' )
        const testFiles = readdirSync( gradingFolder, { 'recursive': true } )
            .filter( ( name ) => /tests[\\/]test-\d+\.json$/.test( name ) )
            .map( ( name ) => readFileSync( join( gradingFolder, name ), 'utf8' ) )
            .join( '\n' )
        const files = readdirSync( gradingFolder, { 'recursive': true } )
            .filter( ( name ) => name.endsWith( '.json' ) || name.endsWith( '.log' ) || name.endsWith( '.html' ) )
            .map( ( name ) => readFileSync( join( gradingFolder, name ), 'utf8' ) )
            .join( '\n' )
        const workflows = await run( [ 'workflow', 'list' ] )
        mode.value = 'refused'
        const renewFails = await run( [ 'workflow', 'start', 'benchmark:sample/tokens', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        server.close()
        return verdict( { 'checks': [
            [ codes( noStore ) === 'ENV-E035', `no store: ${ codes( noStore ) }` ],
            [ codes( statusBefore ) === 'ENV-E035', `status before: ${ codes( statusBefore ) }` ],
            [ created.status === true, `create: ${ codes( created ) }` ],
            [ codes( again ) === 'ENV-E036', `create again: ${ codes( again ) }` ],
            [ codes( unknownLogin ) === 'OAU-E012', `unknown login: ${ codes( unknownLogin ) }` ],
            [ codes( sessionLogin ) === 'WFL-E012', `login with session: ${ codes( sessionLogin ) }` ],
            [ JSON.stringify( extra.statuses ) === '[404,400,200]', `callback answers: ${ JSON.stringify( extra.statuses ) }` ],
            [ done.status === true && done.state === 'completed', `login: ${ JSON.stringify( done ) }` ],
            [ listed.status === true && listed.tokens.length === 1 && listed.tokens[ 0 ].name === 'SAMPLE_ACCESS_TOKEN' && JSON.stringify( listed ).includes( accessToken ) === false, `store status: ${ JSON.stringify( listed.tokens ) }` ],
            [ called.status === true && JSON.stringify( called ).includes( 'sample-account' ), `call with stored token: ${ JSON.stringify( called ) }` ],
            [ graded.status === true && JSON.stringify( graded ).includes( 'DPT-007' ) === false &&JSON.stringify( graded ).includes( accessToken ) === false, `grading uses the stored token: ${ JSON.stringify( graded ).slice( 0, 1500 ) }` ],
            [ JSON.stringify( keyCheck ).includes( 'SAMPLE_ACCESS_TOKEN' ) === false, `doctor counts the stored token: ${ JSON.stringify( keyCheck ) }` ],
            [ whoami( listedBefore ).disabled === true && whoami( listedAfter ).disabled !== true && whoami( found ).disabled !== true, `stored token counts in list and search: ${ JSON.stringify( [ whoami( listedBefore ), whoami( listedAfter ), whoami( found ) ] ) }` ],
            [ used.status === true && used.output.me === true, `token used: ${ JSON.stringify( used ) }` ],
            [ grants.some( ( item ) => item.grant === 'refresh_token' ) && grants[ 0 ].secret === 'sample-client-secret-0001', `grants: ${ JSON.stringify( grants.map( ( item ) => item.grant ) ) }` ],
            [ files.includes( accessToken ) === false && files.includes( 'sample-client-secret-0001' ) === false, 'run files carry no secret' ],
            [ gradedSaved.status === true && testFiles.includes( 'sample-account' ) && testFiles.includes( '[redacted:SAMPLE_ACCESS_TOKEN]' ) && testFiles.includes( accessToken ) === false, `grading test files carry the echoed token only redacted: ${ testFiles.slice( 0, 600 ) }` ],
            [ used.measurement !== null && readFileSync( join( gradingFolder, 'benchmarks', 'sample', 'tokens', '0.1.0', used.measurement.name, 'output.json' ), 'utf8' ).includes( '[redacted:SAMPLE_ACCESS_TOKEN]' ), 'the measurement carries the token only redacted' ],
            [ used.measurement !== null && JSON.parse( readFileSync( join( gradingFolder, 'benchmarks', 'sample', 'tokens', '0.1.0', used.measurement.name, 'output.json' ), 'utf8' ) ).run.steps.every( ( step ) => typeof step.id === 'string' && typeof step.seconds === 'number' ), 'the measurement carries every step with its seconds' ],
            [ used.measurement !== null && Array.isArray( JSON.parse( readFileSync( join( gradingFolder, 'benchmarks', 'sample', 'tokens', '0.1.0', used.measurement.name, 'output.json' ), 'utf8' ) ).run.tasks ), 'the measurement carries the tasks of the run' ],
            [ used.measurement !== null && JSON.parse( readFileSync( join( gradingFolder, 'benchmarks', 'sample', 'tokens', '0.1.0', used.measurement.name, 'output.json' ), 'utf8' ) ).run.checks.some( ( item ) => item.check === 'session-validated' && item.passed === true && item.step === null ), 'the measurement carries every session check with its result' ],
            [ workflows.logins.length === 1 && workflows.logins[ 0 ].ref === 'login:sample', `list: ${ JSON.stringify( workflows.logins ) }` ],
            [ codes( renewFails ) === 'TOK-E007', `renew refused: ${ codes( renewFails ) }` ]
        ] } )
    },
    'workflowLoginRefused': async () => {
        const mode = { 'value': 'ok' }
        const { server, port } = await provider( { mode } )
        const { home, run } = open( { 'overlays': withSession, 'edit': pointLogin( { port, 'extra': { 'clientAuth': 'basic' } } ) } )
        await run( [ 'workflow', 'store', 'create' ] )
        const denied = await loginRun( { home, run, 'number': 1, 'callback': async ( { redirect, state } ) => fetch( `${ redirect }?error=access_denied&state=${ state }` ) } )
        mode.value = 'refused'
        const exchange = await loginRun( { home, run, 'number': 2, 'callback': async ( { redirect, state } ) => fetch( `${ redirect }?code=sample-code&state=${ state }` ) } )
        mode.value = 'other'
        const probe = await loginRun( { home, run, 'number': 3, 'callback': async ( { redirect, state } ) => fetch( `${ redirect }?code=sample-code&state=${ state }` ) } )
        const cancelled = await loginRun( { home, run, 'number': 4, 'callback': async ( { runId } ) => run( [ 'workflow', 'cancel', runId ] ) } )
        server.close()
        return verdict( { 'checks': [
            [ codes( denied.done ) === 'OAU-E007', `denied: ${ codes( denied.done ) }` ],
            [ denied.url.searchParams.get( 'code_challenge_method' ) === 'S256', 'pkce in the address' ],
            [ codes( exchange.done ) === 'OAU-E008', `exchange: ${ codes( exchange.done ) }` ],
            [ codes( probe.done ) === 'OAU-E009', `probe: ${ codes( probe.done ) }` ],
            [ codes( cancelled.done ) === 'WFL-E026', `cancelled: ${ codes( cancelled.done ) }` ]
        ] } )
    },
    'workflowTokenRules': async () => {
        const plain = open( { 'overlays': withSession, 'edit': ( { config } ) => { delete config[ 'experimental' ][ 'tokenStore' ] } } )
        const noStoreConfig = await plain.run( [ 'workflow', 'store', 'status' ] )
        const noKey = open( { 'overlays': withSession, 'edit': ( { config } ) => { config[ 'experimental' ][ 'tokenStore' ][ 'keySource' ] = 'env:SAMPLE_NOT_SET' } } )
        const keyMissing = await noKey.run( [ 'workflow', 'store', 'create' ] )
        const secretGone = open( { 'overlays': withSession, 'edit': ( { config } ) => { config[ 'experimental' ][ 'oauth' ][ 'logins' ][ 'sample' ][ 'params' ][ 'clientSecret' ] = '{{env:SAMPLE_GONE_SECRET}}' } } )
        await secretGone.run( [ 'workflow', 'store', 'create' ] )
        const clientSecret = await secretGone.run( [ 'workflow', 'start', 'login:sample' ] )
        const badTemplate = open( { 'overlays': withSession, 'edit': ( { config } ) => { config[ 'experimental' ][ 'oauth' ][ 'logins' ][ 'sample' ][ 'template' ] = 'atproto' } } )
        const template = await badTemplate.run( [ 'workflow', 'start', 'login:sample' ] )
        const stored = open( { 'overlays': withSession, 'edit': null } )
        await stored.run( [ 'workflow', 'store', 'create' ] )
        const notStored = await stored.run( [ 'workflow', 'start', 'benchmark:sample/tokens', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        const callNotStored = await stored.run( [ 'call', 'authdemo/tool/whoami' ] )
        const broken = open( { 'overlays': withSession, 'edit': ( { config } ) => { config[ 'experimental' ][ 'version' ] = 'sample' } } )
        const callBroken = await broken.run( [ 'call', 'demo/tool/echo', '{"text":"x"}' ] )
        const undeclared = await stored.run( [ 'workflow', 'start', 'benchmark:sample/undeclared', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId, '--foreground' ] )
        const envFile = join( stored.home, '.flowmcp', '.env' )
        appendFileSync( envFile, `SAMPLE_ACCESS_TOKEN=${ accessToken }\n` )
        const doubled = await bootIn( { 'home': stored.home, 'cwd': stored.cwd } ).run( [ 'workflow', 'start', 'benchmark:sample/tokens', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        writeFileSync( envFile, 'DEMO_KEY=sample-value\nFLOWMCP_DB_KEY=another-store-key-0002\n' )
        const wrongKey = await bootIn( { 'home': stored.home, 'cwd': stored.cwd } ).run( [ 'workflow', 'store', 'status' ] )
        return verdict( { 'checks': [
            [ codes( noStoreConfig ) === 'TOK-E003', `no tokenStore: ${ codes( noStoreConfig ) }` ],
            [ codes( keyMissing ) === 'TOK-E006', `key missing: ${ codes( keyMissing ) }` ],
            [ codes( clientSecret ) === 'OAU-E010', `client secret: ${ JSON.stringify( clientSecret.codes ) }` ],
            [ codes( template ) === 'OAU-E001', `template: ${ codes( template ) }` ],
            [ codes( notStored ) === 'TOK-E004', `not stored: ${ codes( notStored ) }` ],
            [ codes( callNotStored ) === 'TOK-E004', `call not stored: ${ codes( callNotStored ) }` ],
            [ codes( callBroken ) === 'WFL-E002', `call with a broken experimental block: ${ codes( callBroken ) }` ],
            [ codes( undeclared ) === 'WFL-E020' && JSON.stringify( undeclared ).includes( 'WFL-E021' ), `undeclared: ${ codes( undeclared ) }` ],
            [ codes( doubled ) === 'TOK-E001', `doubled: ${ codes( doubled ) }` ],
            [ codes( wrongKey ) === 'ENV-E037', `wrong key: ${ codes( wrongKey ) }` ]
        ] } )
    },
    'workflowTokenExpired': async () => {
        const mode = { 'value': 'ok' }
        const { server, port } = await provider( { mode } )
        const { home, run } = open( { 'overlays': withSession, 'edit': pointLogin( { port, 'extra': { 'refresh': false } } ) } )
        await run( [ 'workflow', 'store', 'create' ] )
        const { done } = await loginRun( { home, run, 'number': 1, 'callback': async ( { redirect, state } ) => fetch( `${ redirect }?code=sample-code&state=${ state }` ) } )
        const expired = await run( [ 'workflow', 'start', 'benchmark:sample/tokens', '--input', '{"hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        const listed = await run( [ 'workflow', 'store', 'status' ] )
        server.close()
        return verdict( { 'checks': [
            [ done.status === true, `login: ${ codes( done ) }` ],
            [ codes( expired ) === 'TOK-E005', `expired: ${ codes( expired ) }` ],
            [ listed.tokens[ 0 ].hasRefresh === true, `listed: ${ JSON.stringify( listed.tokens ) }` ]
        ] } )
    },
    'workflowDetached': async () => {
        const { home, run } = open( { 'overlays': withSession, 'edit': null } )
        const started = await run( [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"detached","hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        const finished = await pollUntil( { 'check': () => {
            const state = stateOf( { home, 'runId': started.runId } )
            return state !== null && state[ 'status' ] === 'completed' ? state : null
        }, 'ms': 5000 } )
        const watched = await run( [ 'workflow', 'watch', started.runId ] )
        const detached = Detach
            .start( { 'args': [], 'cwd': 7, 'env': { 'HOME': home } } )
        return verdict( { 'checks': [
            [ started.status === true && started.state === 'started' && Number.isInteger( started.pid ), `start: ${ JSON.stringify( started ) }` ],
            [ finished !== null, 'the engine process finished the run' ],
            [ watched.lines[ 0 ] === `DONE ${ started.runId }`, `watch: ${ JSON.stringify( watched.lines ) }` ],
            [ detached.status === false && typeof detached.reason === 'string', `detach failure: ${ JSON.stringify( detached ) }` ]
        ] } )
    },
    'workflowBenchmarkRules': async () => {
        const { home, cwd, run } = open( { 'overlays': withSession, 'edit': null } )
        const has = ( answer, code ) => Array.isArray( answer.codes ) && answer.codes.some( ( entry ) => entry.code === `FMC:R-CLI:${ code }` )
        const variant = ( { name, change } ) => copyBenchmark( { home, 'namespace': 'broken', name, 'change': ( { target, edit } ) => {
            edit( { 'file': 'index.mjs', 'from': "namespace: 'sample'", 'to': "namespace: 'broken'" } )
            edit( { 'file': 'index.mjs', 'from': "name: 'flow'", 'to': `name: '${ name }'` } )
            edit( { 'file': 'workflow.mjs', 'from': "name: 'flow'", 'to': `name: '${ name }'` } )
            change( { target, edit } )
            return { 'changed': name }
        } } )
        const start = async ( { ref, hash } ) => {
            seenInSession( { home, 'command': `flowmcp workflow start ${ ref } --session "$CLAUDE_CODE_SESSION_ID"` } )
            return run( [ 'workflow', 'start', ref, '--input', `{"text":"sample","hash":"${ hash }","type":"final"}`, '--session', sessionId, '--foreground' ] )
        }
        variant( { 'name': 'nopart', 'change': ( { target } ) => renameSync( join( target, 'converter.mjs' ), join( target, 'converter.txt' ) ) } )
        variant( { 'name': 'renamed', 'change': ( { edit } ) => edit( { 'file': 'index.mjs', 'from': "name: 'renamed'", 'to': "name: 'other'" } ) } )
        variant( { 'name': 'version', 'change': ( { edit } ) => edit( { 'file': 'index.mjs', 'from': "version: '0.1.0'", 'to': "version: '0.2.0'" } ) } )
        variant( { 'name': 'noexport', 'change': ( { edit } ) => edit( { 'file': 'converter.mjs', 'from': 'export const handlers', 'to': 'export const helpers' } ) } )
        variant( { 'name': 'badindex', 'change': ( { edit } ) => edit( { 'file': 'index.mjs', 'from': "format: 'flowmcp-benchmark'", 'to': "format: 'other'" } ) } )
        variant( { 'name': 'badrules', 'change': ( { edit } ) => edit( { 'file': 'benchmark.mjs', 'from': "mark: 'D'", 'to': "mark: 'X'" } ) } )
        variant( { 'name': 'nullcounts', 'change': ( { edit } ) => edit( { 'file': 'benchmark.mjs', 'from': "threshold: 0.4, target: 1", 'to': "threshold: null, target: null" } ) } )
        variant( { 'name': 'observed', 'change': ( { edit } ) => edit( { 'file': 'benchmark.mjs', 'from': "state: 'counts', since: '0.1.0', threshold: 0.4, target: 1", 'to': "state: 'observed', since: '0.1.0', threshold: null, target: null" } ) } )
        variant( { 'name': 'equal', 'change': ( { edit } ) => edit( { 'file': 'benchmark.mjs', 'from': "threshold: 0.4, target: 1", 'to': "threshold: 1, target: 1" } ) } )
        variant( { 'name': 'rawbad', 'change': ( { edit } ) => edit( { 'file': 'workflow.mjs', 'from': 'part: 1, whole: 2', 'to': 'part: 3, whole: 2' } ) } )
        variant( { 'name': 'convertfails', 'change': ( { edit } ) => edit( { 'file': 'converter.mjs', 'from': 'convert: ( { output, series } ) => (', 'to': "convert: ( { output, series } ) => { throw new Error( 'sample converter failure' ) }, unused: ( { output, series } ) => (" } ) } )
        writeFileSync( join( home, 'fixtures', 'v4.0.0', 'benchmarks', 'stray.mjs' ), 'export const stray = 1\n' )
        const listed = await run( [ 'workflow', 'list' ] )
        const refused = {}
        await [ 'nopart', 'renamed', 'version', 'noexport', 'badindex', 'badrules', 'nullcounts' ]
            .reduce( async ( previous, name ) => {
                await previous
                refused[ name ] = await run( [ 'workflow', 'start', `benchmark:broken/${ name }`, '--input', '{"text":"sample","hash":"abc1234","type":"final"}', '--session', sessionId ] )
                return { 'done': name }
            }, Promise.resolve( { 'done': null } ) )
        const rawBad = await start( { 'ref': 'benchmark:broken/rawbad', 'hash': 'abc1234' } )
        const convertFails = await start( { 'ref': 'benchmark:broken/convertfails', 'hash': 'abc1234' } )
        const first = await start( { 'ref': 'benchmark:sample/flow', 'hash': 'abc1234' } )
        const again = await start( { 'ref': 'benchmark:sample/flow', 'hash': 'abc1234' } )
        const second = await start( { 'ref': 'benchmark:sample/flow', 'hash': 'def5678' } )
        const seriesFile = join( home, '.flowmcp', 'grading', 'benchmarks', 'sample', 'flow', 'series.json' )
        const seriesText = readFileSync( seriesFile, 'utf8' )
        writeFileSync( seriesFile, '{ "benchmark": "sample/other", "versions": {} }' )
        const blocked = await start( { 'ref': 'benchmark:sample/flow', 'hash': 'aaa1111' } )
        const doneTwice = await run( [ 'workflow', 'resume', blocked.runId, '--from', '1', '--session', sessionId, '--foreground' ] )
        writeFileSync( seriesFile, seriesText )
        seenInSession( { home, 'command': `flowmcp workflow resume ${ blocked.runId } --from next --session "$CLAUDE_CODE_SESSION_ID"` } )
        const measuredAgain = await run( [ 'workflow', 'resume', blocked.runId, '--from', 'next', '--session', sessionId, '--foreground' ] )
        const flow = benchmarkFolder( { home, 'namespace': 'sample', 'name': 'flow' } )
        const bump = ( { file, from, to } ) => writeFileSync( join( flow, file ), readFileSync( join( flow, file ), 'utf8' ).replace( from, to ) )
        bump( { 'file': 'index.mjs', 'from': "version: '0.1.0'", 'to': "version: '0.2.0'" } )
        bump( { 'file': 'workflow.mjs', 'from': "version: '0.1.0'", 'to': "version: '0.2.0'" } )
        bump( { 'file': 'benchmark.mjs', 'from': "versions: [ { version: '0.1.0'", 'to': "versions: [ { version: '0.2.0', kind: 'minor', change: 'Sample bump.' }, { version: '0.1.0'" } )
        const outputs = join( home, '.flowmcp', 'grading', 'benchmarks', 'sample', 'flow' )
        writeFileSync( join( outputs, '0.1.0', second.measurement.name, 'output.json' ), '{ broken' )
        const rebuilt = runProcess( { home, cwd, 'argv': [ 'workflow', 'rebuild', 'benchmark:sample/flow' ], 'input': null } )
        const rebuiltAgain = runProcess( { home, cwd, 'argv': [ 'workflow', 'rebuild', 'benchmark:sample/flow' ], 'input': null } )
        const keptBefore = JSON.parse( readFileSync( join( outputs, 'series.json' ), 'utf8' ) )
        writeFileSync( join( outputs, '0.2.0', first.measurement.name, 'output.json' ), '[]' )
        const rebuiltShape = runProcess( { home, cwd, 'argv': [ 'workflow', 'rebuild', 'benchmark:sample/flow' ], 'input': null } )
        const notBenchmark = await run( [ 'workflow', 'rebuild', 'sample/flow' ] )
        const series = JSON.parse( readFileSync( join( outputs, 'series.json' ), 'utf8' ) )
        const skills = await run( [ 'skill', 'show', 'benchmark:sample/flow' ] )
        const startSkill = await run( [ 'skill', 'show', 'benchmark:sample/flow/start', '--json' ] )
        const noSkill = await run( [ 'skill', 'show', 'benchmark:sample/flow/nope' ] )
        const noBenchmark = await run( [ 'skill', 'show', 'benchmark:sample/missing' ] )
        const brokenSkill = await run( [ 'skill', 'show', 'benchmark:broken/noexport/start' ] )
        const otherFolder = join( home, 'second', 'benchmarks', 'sample' )
        mkdirSync( otherFolder, { 'recursive': true } )
        cpSync( flow, join( otherFolder, 'flow' ), { 'recursive': true } )
        editConfig( { home, 'edit': ( { config } ) => { config[ 'schemaFolders' ] = config[ 'schemaFolders' ].concat( [ { 'name': 'second', 'path': '../second' } ] ) } } )
        const twice = await bootIn( { home, cwd } ).run( [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"sample","hash":"abc9999","type":"final"}', '--session', sessionId ] )
        const named = await bootIn( { home, cwd } ).run( [ 'workflow', 'list' ] )
        return verdict( { 'checks': [
            [ has( listed, 'WFL-W053' ) && listed.benchmarks.some( ( entry ) => entry.ref === 'benchmark:broken/rawbad' ), `list: ${ JSON.stringify( listed.codes ) }` ],
            [ codes( refused.nopart ) === 'BEN-E002', `missing part: ${ codes( refused.nopart ) }` ],
            [ codes( refused.renamed ) === 'BEN-E003', `names: ${ codes( refused.renamed ) }` ],
            [ codes( refused.version ) === 'BEN-E004', `version: ${ codes( refused.version ) }` ],
            [ codes( refused.noexport ) === 'BEN-E005', `export: ${ codes( refused.noexport ) }` ],
            [ codes( refused.badindex ) === 'BEN-E008', `index: ${ codes( refused.badindex ) }` ],
            [ codes( refused.badrules ) === 'BEN-E009', `rules: ${ codes( refused.badrules ) }` ],
            [ codes( refused.nullcounts ) === 'BEN-E009', `counting metric without bounds: ${ codes( refused.nullcounts ) }` ],
            [ [ 'observed', 'equal' ].every( ( name ) => listed.benchmarks.some( ( entry ) => entry.ref === `benchmark:broken/${ name }` ) ), `observed and equal bounds load: ${ JSON.stringify( listed.benchmarks.map( ( entry ) => entry.ref ) ) }` ],
            [ codes( rawBad ) === 'BEN-E010', `raw output: ${ codes( rawBad ) }` ],
            [ codes( convertFails ) === 'BEN-E012', `converter: ${ codes( convertFails ) }` ],
            [ first.status === true && has( first, 'BEN-S013' ) && first.measurement.inSeries === true, `first: ${ JSON.stringify( first.measurement ) }` ],
            [ codes( again ) === 'BEN-E011', `again: ${ codes( again ) }` ],
            [ second.status === true, `second: ${ codes( second ) }` ],
            [ codes( blocked ) === 'BEN-E017' && typeof blocked.runId === 'string', `broken series: ${ codes( blocked ) }` ],
            [ codes( doneTwice ) === 'WFL-E014', `resume a step after all steps are done: ${ codes( doneTwice ) }` ],
            [ measuredAgain.status === true && has( measuredAgain, 'BEN-S013' ) && measuredAgain.measurement.inSeries === true, `measured again: ${ JSON.stringify( measuredAgain.codes ) }` ],
            [ has( rebuilt, 'BEN-S014' ) && has( rebuilt, 'BEN-W016' ) && rebuilt.written === 2, `rebuild: ${ JSON.stringify( rebuilt ) }` ],
            [ has( rebuiltAgain, 'BEN-I015' ) && rebuiltAgain.kept === 2 && rebuiltAgain.written === 0, `rebuild again: ${ JSON.stringify( rebuiltAgain ) }` ],
            [ existsSync( join( outputs, '0.2.0', first.measurement.name, 'index.html' ) ), 'rebuild wrote the page of the new version' ],
            [ keptBefore.versions[ '0.1.0' ].length === 3 && keptBefore.versions[ '0.2.0' ].length === 2, `series: ${ JSON.stringify( keptBefore.versions ) }` ],
            [ has( rebuiltShape, 'BEN-W016' ) && rebuiltShape.series === 1 && series.versions[ '0.2.0' ].length === 1, `rebuild over a broken output: ${ JSON.stringify( rebuiltShape ) }` ],
            [ codes( notBenchmark ) === 'WFL-E003', `rebuild of a plain name: ${ codes( notBenchmark ) }` ],
            [ skills.status === true && skills.skillCount === 2, `skills: ${ JSON.stringify( skills ) }` ],
            [ startSkill.status === true && startSkill.type === 'benchmark' && startSkill.content.includes( 'workflow start benchmark:sample/flow' ), `start skill: ${ codes( startSkill ) }` ],
            [ codes( noSkill ) === 'SKC-E009', `unknown skill: ${ codes( noSkill ) }` ],
            [ codes( noBenchmark ) === 'BEN-E006', `unknown benchmark: ${ codes( noBenchmark ) }` ],
            [ codes( brokenSkill ) === 'BEN-E005', `broken benchmark skill: ${ codes( brokenSkill ) }` ],
            [ codes( twice ) === 'BEN-E007', `two schema folders: ${ codes( twice ) }` ],
            [ named.benchmarks.some( ( entry ) => entry.ref === 'benchmark:second:sample/flow' ), `named in list: ${ JSON.stringify( named.benchmarks.map( ( entry ) => entry.ref ) ) }` ]
        ] } )
    },
    'workflowInputStdin': async () => {
        const { home, cwd, run } = open( { 'overlays': withSession, 'edit': null } )
        const startWith = ( { given, input } ) => runProcess( { home, cwd, 'argv': [ 'workflow', 'start', 'benchmark:sample/flow', '--input', JSON.stringify( given ), '--input-stdin', 'text', '--session', sessionId, '--foreground' ], input } )
        const piped = startWith( { 'given': { 'hash': 'abc1234', 'type': 'calibration' }, 'input': 'sample text from stdin' } )
        const twice = startWith( { 'given': { 'text': 'sample', 'hash': 'abc1234', 'type': 'calibration' }, 'input': 'sample' } )
        const empty = startWith( { 'given': { 'hash': 'abc1234', 'type': 'calibration' }, 'input': '' } )
        const notObject = startWith( { 'given': [], 'input': 'sample' } )
        const unknownKey = runProcess( { home, cwd, 'argv': [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"sample","hash":"abc1234","type":"calibration"}', '--input-stdin', 'other', '--session', sessionId ], 'input': 'sample' } )
        const notPiped = await run( [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"hash":"abc1234","type":"calibration"}', '--input-stdin', 'text', '--session', sessionId ] )
        const slowPipe = `{ sleep 1; printf 'sample text from a slow pipe'; } | "${ process.execPath }" "${ cliEntry }" workflow start benchmark:sample/flow --input '{"hash":"abc9999","type":"calibration"}' --input-stdin text --session ${ sessionId } --foreground`
        const { stdout: slowOut } = spawnSync( '/bin/sh', [ '-c', slowPipe ], { cwd, 'env': Object.assign( {}, process.env, { 'HOME': home } ), 'encoding': 'utf8' } )
        const slow = JSON.parse( slowOut )
        observe( { 'entries': slow.codes } )
        return verdict( { 'checks': [
            [ slow.status === true && slow.result.output.text === 'sample text from a slow pipe', `slow pipe: ${ JSON.stringify( slow.codes ) }` ],
            [ piped.status === true && piped.output.text === 'sample text from stdin', `piped: ${ JSON.stringify( piped.codes ) }` ],
            [ codes( twice ) === 'WFL-E010' && JSON.stringify( twice.codes ).includes( 'in --input and in --input-stdin' ), `given twice: ${ JSON.stringify( twice.codes ) }` ],
            [ codes( empty ) === 'WFL-E010' && JSON.stringify( empty.codes ).includes( 'is empty' ), `empty: ${ JSON.stringify( empty.codes ) }` ],
            [ codes( notObject ) === 'WFL-E010' && JSON.stringify( notObject.codes ).includes( 'must be a JSON object' ), `not an object: ${ JSON.stringify( notObject.codes ) }` ],
            [ codes( unknownKey ) === 'WFL-E010' && JSON.stringify( unknownKey.codes ).includes( "unknown input 'other'" ), `unknown key: ${ JSON.stringify( unknownKey.codes ) }` ],
            [ codes( notPiped ) === 'ENV-E040', `not piped: ${ codes( notPiped ) }` ]
        ] } )
    },
    'workflowMeasurementRules': async () => {
        const oldOutput = { 'run': { 'runId': 'wf-20261130-001', 'finishedAt': '2026-11-30T10:00:00Z', 'valid': true }, 'measurement': { 'type': 'calibration', 'occasion': 'phase' }, 'subject': { 'hash': 'def5678' }, 'total': { 'score': 3.5, 'releasable': false }, 'metrics': [ { 'below': true }, { 'below': false } ] }
        const store = {
            'exists': false,
            'read': { 'status': true, 'errors': [], 'content': { 'benchmark': 'sample/unit', 'versions': { '0.1.0': [ { 'measurement': 'old' } ] } } },
            'list': { 'status': true, 'errors': [], 'files': [ { 'name': 'sample/unit/0.1.0/old/output.json' }, { 'name': 'sample/unit/0.0.9/bad/output.json' }, { 'name': 'sample/other/0.1.0/foreign/output.json' }, { 'name': 'sample/unit/0.1.0/old/chartdata/total.json' } ] },
            'outputs': { 'sample/unit/0.1.0/old/output.json': { 'status': true, 'errors': [], 'content': oldOutput }, 'sample/unit/0.0.9/bad/output.json': { 'status': true, 'errors': [], 'content': { 'run': 'broken' } } }
        }
        const environmentManager = {
            'location': () => ( { 'path': 'sample-grading/benchmarks' } ),
            'exists': () => ( { 'exists': store.exists } ),
            'read': ( { file } ) => ( file.endsWith( 'output.json' ) ? store.outputs[ file ] : store.read ),
            'list': () => store.list,
            'display': ( { path } ) => ( { 'text': path } )
        }
        const histories = []
        const measurement = new Measurement( { environmentManager } )
        const scored = { 'metrics': [], 'chapters': [], 'goals': [], 'total': {} }
        const loose = { 'type': 'object', 'properties': {}, 'required': [] }
        const list = { 'type': 'array', 'items': loose }
        const expectation = ( { odd } ) => ( { 'type': 'object', 'required': [], 'properties': {
            'subject': { 'type': 'object', 'properties': { 'repo': { 'type': 'string' }, 'hash': { 'type': 'string' }, 'from': { 'type': 'string', 'nullable': true } }, 'required': [] },
            'measurement': { 'type': 'object', 'properties': { 'type': { 'type': 'string' }, 'occasion': { 'type': 'string' } }, 'required': [] },
            'values': { 'type': 'object', 'properties': { 'M1': { 'type': 'object', 'nullable': true, 'properties': { 'part': { 'type': 'number' }, 'whole': { 'type': 'number' } }, 'required': [] }, 'M9': { 'type': 'string', 'nullable': true } }, 'required': [] },
            'findings': odd ? loose : list, 'questions': odd ? loose : list, 'upkeep': odd ? list : loose
        } } )
        const sample = ( { score, convert, render } ) => ( {
            'ref': 'benchmark:sample/unit', 'namespace': 'sample', 'name': 'unit', 'version': '0.1.0', 'sha256': 'sample', 'assets': [],
            'rules': { 'metrics': [ { 'id': 'M1' } ], 'expectation': expectation( { 'odd': false } ) },
            score, convert, render
        } )
        const good = sample( { 'score': () => ( { 'output': scored } ), 'convert': () => ( { 'charts': { 'total': {} } } ), 'render': () => ( { 'html': '<p>sample</p>' } ) } )
        const raw = { 'subject': { 'repo': 'sample', 'hash': 'abc1234', 'from': null }, 'measurement': { 'type': 'final', 'occasion': 'manual' }, 'values': { 'M1': null }, 'findings': [], 'questions': [], 'upkeep': {} }
        const run = { 'runId': 'wf-20261201-001', 'valid': true }
        const prepare = ( { benchmark, value } ) => measurement.prepare( { benchmark, 'raw': value, run, 'measurementName': null, 'now': new Date( '2026-12-01T00:00:00Z' ) } )
        const reasonOf = ( answer ) => answer.finding === null ? 'none' : `${ answer.finding.code } ${ Object.hasOwn( answer.finding.values, 'reason' ) ? answer.finding.values.reason : answer.finding.values.problems }`
        const notObject = await prepare( { 'benchmark': good, 'value': [] } )
        const lacking = await prepare( { 'benchmark': good, 'value': { 'subject': raw.subject } } )
        const wrongShapes = await prepare( { 'benchmark': good, 'value': { 'subject': { 'repo': 'sample', 'hash': 'XYZ', 'from': null }, 'measurement': { 'type': 'other', 'occasion': 'manual' }, 'values': {}, 'findings': [], 'questions': [], 'upkeep': {} } } )
        const oddOne = Object.assign( {}, good, { 'rules': { 'metrics': good.rules.metrics, 'expectation': expectation( { 'odd': true } ) } } )
        const oddShapes = await prepare( { 'benchmark': oddOne, 'value': { 'subject': raw.subject, 'measurement': raw.measurement, 'values': { 'M9': null }, 'findings': {}, 'questions': {}, 'upkeep': [] } } )
        const badValues = await prepare( { 'benchmark': good, 'value': Object.assign( {}, raw, { 'values': { 'M1': { 'part': 1, 'whole': 0 }, 'M9': null } } ) } )
        const noOutput = await prepare( { 'benchmark': sample( { 'score': () => null, 'convert': good.convert, 'render': good.render } ), 'value': raw } )
        const partial = await prepare( { 'benchmark': sample( { 'score': () => ( { 'output': { 'metrics': [] } } ), 'convert': good.convert, 'render': good.render } ), 'value': raw } )
        const notCharts = await prepare( { 'benchmark': sample( { 'score': good.score, 'convert': () => ( { 'charts': { '1bad': {} } } ), 'render': good.render } ), 'value': raw } )
        const listCharts = await prepare( { 'benchmark': sample( { 'score': good.score, 'convert': () => ( { 'charts': [] } ), 'render': good.render } ), 'value': raw } )
        const renderThrows = await prepare( { 'benchmark': sample( { 'score': good.score, 'convert': good.convert, 'render': () => { throw new Error( 'sample render failure' ) } } ), 'value': raw } )
        const throwsText = await prepare( { 'benchmark': sample( { 'score': () => { throw 'sample text failure' }, 'convert': good.convert, 'render': good.render } ), 'value': raw } )
        const emptyPage = await prepare( { 'benchmark': sample( { 'score': good.score, 'convert': good.convert, 'render': () => ( { 'html': '' } ) } ), 'value': raw } )
        const asyncHandlers = await prepare( { 'benchmark': sample( { 'score': async () => ( { 'output': scored } ), 'convert': async () => ( { 'charts': { 'total': [] } } ), 'render': async () => ( { 'html': '<p>async</p>' } ) } ), 'value': raw } )
        const fresh = await prepare( { 'benchmark': good, 'value': raw } )
        const recording = sample( { 'score': good.score, 'convert': ( { history } ) => { histories.push( history ); return { 'charts': { 'total': {} } } }, 'render': good.render } )
        await prepare( { 'benchmark': recording, 'value': raw } )
        store.list = { 'status': false, 'errors': [ { 'code': 'FMC:R-CLI:ENV-E019' } ], 'files': [] }
        await prepare( { 'benchmark': recording, 'value': raw } )
        store.list = { 'status': true, 'errors': [], 'files': [] }
        const [ history, unlisted ] = histories
        const oldHeader = history === undefined ? null : history.find( ( item ) => item.measurement === 'old' )
        const badHeader = history === undefined ? null : history.find( ( item ) => item.measurement === 'bad' )
        store.exists = true
        const withSeries = await prepare( { 'benchmark': good, 'value': raw } )
        store.read = { 'status': true, 'errors': [], 'content': { 'benchmark': 'sample/other', 'versions': {} } }
        const otherSeries = await prepare( { 'benchmark': good, 'value': raw } )
        store.read = { 'status': true, 'errors': [], 'content': { 'benchmark': 'sample/unit', 'versions': { '0.1.0': [ 'broken' ] } } }
        const badEntries = await prepare( { 'benchmark': good, 'value': raw } )
        const badWrite = measurement.writeSeries( { 'base': 'sample/unit', 'version': '0.1.0', 'entries': [], 'replace': true } )
        store.read = { 'status': false, 'errors': [ { 'code': 'FMC:R-CLI:ENV-E019' } ], 'content': null }
        const seriesBroken = await prepare( { 'benchmark': good, 'value': raw } )
        const unread = measurement.writeSeries( { 'base': 'sample/unit', 'version': '0.1.0', 'entries': [], 'replace': true } )
        return verdict( { 'checks': [
            [ reasonOf( notObject ) === 'BEN-E010 raw output must be an object', `not an object: ${ reasonOf( notObject ) }` ],
            [ reasonOf( lacking ).includes( 'raw.values is missing' ), `lacking fields: ${ reasonOf( lacking ) }` ],
            [ [ 'raw.subject', 'raw.measurement' ].every( ( part ) => reasonOf( wrongShapes ).includes( part ) ), `wrong shapes: ${ reasonOf( wrongShapes ) }` ],
            [ [ 'raw.findings', 'raw.questions', 'raw.upkeep', 'raw.values.M9' ].every( ( part ) => reasonOf( oddShapes ).includes( part ) ), `odd expectation: ${ reasonOf( oddShapes ) }` ],
            [ reasonOf( badValues ).includes( 'raw.values.M1' ) && reasonOf( badValues ).includes( 'raw.values.M9' ), `bad values: ${ reasonOf( badValues ) }` ],
            [ reasonOf( noOutput ) === 'BEN-E012 must return { output }', `no output: ${ reasonOf( noOutput ) }` ],
            [ reasonOf( partial ) === 'BEN-E012 output lacks chapters, goals, total', `partial: ${ reasonOf( partial ) }` ],
            [ reasonOf( notCharts ).startsWith( 'BEN-E012 charts' ) && reasonOf( listCharts ).startsWith( 'BEN-E012 charts' ), `charts: ${ reasonOf( notCharts ) } / ${ reasonOf( listCharts ) }` ],
            [ reasonOf( renderThrows ) === 'BEN-E012 sample render failure', `render throws: ${ reasonOf( renderThrows ) }` ],
            [ reasonOf( throwsText ) === 'BEN-E012 sample text failure', `throws a text: ${ reasonOf( throwsText ) }` ],
            [ reasonOf( emptyPage ) === 'BEN-E012 html must be a non-empty text', `empty page: ${ reasonOf( emptyPage ) }` ],
            [ asyncHandlers.status === true && asyncHandlers.plan.html === '<p>async</p>', `async handlers: ${ reasonOf( asyncHandlers ) }` ],
            [ fresh.status === true && fresh.plan.name === '20261201-abc1234-final' && fresh.plan.folder === 'sample/unit/0.1.0/20261201-abc1234-final', `fresh: ${ JSON.stringify( fresh.plan === null ? fresh : fresh.plan.folder ) }` ],
            [ withSeries.status === true && withSeries.plan.series.versions[ '0.1.0' ].length === 1, 'the series of the version is read' ],
            [ Array.isArray( history ) && history.length === 2 && oldHeader !== null && oldHeader.readable === true && oldHeader.version === '0.1.0' && oldHeader.type === 'calibration' && oldHeader.score === 3.5 && oldHeader.below === 1 && oldHeader.hash === 'def5678' && oldHeader.finishedAt === '2026-11-30T10:00:00Z', `history of every version: ${ JSON.stringify( history ) }` ],
            [ badHeader !== null && badHeader.readable === false && badHeader.score === null && badHeader.version === '0.0.9', `unreadable output in the history: ${ JSON.stringify( badHeader ) }` ],
            [ unlisted === null, `history when the folder cannot be listed: ${ JSON.stringify( unlisted ) }` ],
            [ otherSeries.finding !== null && otherSeries.finding.code === 'BEN-E017' && badEntries.finding !== null && badEntries.finding.code === 'BEN-E017', `series of another shape: ${ JSON.stringify( [ otherSeries.finding, badEntries.finding ] ) }` ],
            [ badWrite.status === false && badWrite.finding.code === 'BEN-E017', `write over a broken series: ${ JSON.stringify( badWrite ) }` ],
            [ seriesBroken.status === false && seriesBroken.errors.length === 1 && seriesBroken.finding === null, `series unreadable: ${ JSON.stringify( seriesBroken ) }` ],
            [ unread.status === false && unread.errors.length === 1 && unread.finding === null, `write over an unreadable series: ${ JSON.stringify( unread ) }` ],
            [ Measurement.isOutput( { 'output': [] } ).found === false && Measurement.isOutput( { 'output': { 'run': {} } } ).found === false && Measurement.isOutput( { 'output': fresh.plan.output } ).found === true, 'isOutput needs run and measurement' ],
            [ Measurement.rawOf( { 'output': fresh.plan.output } ).raw.subject.hash === 'abc1234' && Object.hasOwn( Measurement.rawOf( { 'output': fresh.plan.output } ).raw, 'total' ) === false, 'rawOf keeps the raw fields only' ]
        ] } )
    },
    'workflowRunInline': async () => {
        const { home, run } = open( { 'overlays': withSession, 'edit': null } )
        const original = Detach.start
        Detach.start = () => ( { 'status': true, 'pid': null, 'reason': null } )
        const first = await run( [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"inline","hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        const second = await run( [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"stale","hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        Detach.start = () => ( { 'status': false, 'pid': null, 'reason': 'sample refusal' } )
        const refused = await run( [ 'workflow', 'start', 'benchmark:sample/flow', '--input', '{"text":"refused","hash":"abc1234","type":"calibration"}', '--session', sessionId ] )
        Detach.start = original
        const finished = await run( [ 'workflow', 'run', first.runId ] )
        const file = join( runFolder( { home, 'runId': second.runId } ), 'state.json' )
        const state = JSON.parse( readFileSync( file, 'utf8' ) )
        state[ 'heartbeatAt' ] = '2026-01-01T00:00:00.000Z'
        writeFileSync( file, JSON.stringify( Object.assign( {}, state, { 'pid': process.pid } ), null, 4 ) )
        const busy = await run( [ 'workflow', 'status', second.runId ] )
        writeFileSync( file, JSON.stringify( state, null, 4 ) )
        const stopped = await run( [ 'workflow', 'watch', second.runId ] )
        const stoppedLine = `FAILED ${ second.runId } FMC:R-CLI:WFL-E029: engine process stopped '${ second.runId }'`
        observe( { 'entries': stopped.lines.includes( stoppedLine ) ? [ { 'code': 'FMC:R-CLI:WFL-E029', 'cause': null } ] : [] } )
        const cancelled = await run( [ 'workflow', 'cancel', second.runId ] )
        const shown = await run( [ 'workflow', 'status', second.runId ] )
        return verdict( { 'checks': [
            [ first.status === true && first.state === 'started' && first.pid === null, `start: ${ JSON.stringify( first ) }` ],
            [ finished.status === true && finished.state === 'completed', `run: ${ codes( finished ) } ${ finished.state }` ],
            [ codes( refused ) === 'WFL-E037', `refused: ${ codes( refused ) }` ],
            [ busy.state !== 'interrupted', `old heartbeat, engine alive: ${ busy.state }` ],
            [ stopped.lines.includes( stoppedLine ), `watch of a stopped engine: ${ JSON.stringify( stopped.lines ) }` ],
            [ Detach.alive( { 'pid': process.pid } ).alive === true && Detach.alive( { 'pid': null } ).alive === false && Detach.alive( { 'pid': 2147483646 } ).alive === false, 'engine alive check' ],
            [ cancelled.status === true && cancelled.cancelled === true && cancelled.requested === false, `cancel stale: ${ JSON.stringify( cancelled ) }` ],
            [ shown.state === 'cancelled', `status after cancel: ${ shown.state }` ]
        ] } )
    },
    'workflowCrashOwners': async () => {
        const { codeManager } = createCodeManager()
        const crashes = {
            'BEN-E099': () => Benchmarks.isReference( undefined ),
            'COD-E099': () => CodeManager.create( undefined ),
            'GRA-E099': () => GradingContext.stamp( undefined ),
            'OAU-E099': () => OAuth.authorizeUrl( undefined ),
            'RED-E099': () => Redactor.create( undefined ),
            'SCH-E099': () => new Schemas( undefined ),
            'TOK-E099': () => Tokens.create( undefined ),
            'WFL-E099': () => null.missing
        }
        const { instance } = Guard
            .wrap( { 'target': crashes, 'crashCode': 'WFL-E099', codeManager, 'owners': crashOwners } )
        const reported = Object
            .keys( crashes )
            .map( ( expected ) => {
                try {
                    instance[ expected ]()
                    return { expected, 'found': 'no crash' }
                } catch( thrown ) {
                    const entries = thrown.answer.codes
                    observe( { entries } )
                    return { expected, 'found': entries[ 0 ].code.replace( /^FMC:R-CLI:/, '' ) }
                }
            } )
        return verdict( { 'checks': reported.map( ( { expected, found } ) => [ found === expected, `crash owner ${ expected }: ${ found }` ] ) } )
    },
    'workflowEngineSteps': async () => {
        const answered = ( answers ) => ( { store } ) => {
            Object
                .entries( answers )
                .forEach( ( [ name, content ] ) => store.writeInbox( { name, content } ) )
            return { 'prepared': true }
        }
        const failureIs = ( code ) => ( { failure } ) => ( { 'ok': failure === `FMC:R-CLI:${ code }` } )
        const rows = await [
            { 'label': 'user timeout', 'steps': [ step( { 'id': 'ask', 'kind': 'user', 'question': 'Go?', 'options': [ 'yes', 'no' ], 'timeoutMinutes': 1 } ) ], 'limits': { 'runMinutes': 30 }, 'expect': failureIs( 'WFL-E024' ) },
            { 'label': 'run overrun', 'steps': [ step( { 'id': 'ask', 'kind': 'user', 'question': 'Go?', 'options': [ 'yes', 'no' ], 'timeoutMinutes': 5 } ) ], 'limits': { 'runMinutes': 1 }, 'expect': failureIs( 'WFL-E025' ) },
            { 'label': 'question reference', 'steps': [ step( { 'id': 'ask', 'kind': 'user', 'question': 'Go {{input:nope}}?', 'options': [ 'yes', 'no' ], 'timeoutMinutes': 5 } ) ], 'limits': { 'runMinutes': 5 }, 'expect': failureIs( 'WFL-E022' ) },
            { 'label': 'compute throws', 'steps': [ step( { 'id': 'value', 'kind': 'compute', 'handler': async () => { throw new Error( 'sample failure' ) } } ) ], 'limits': { 'runMinutes': 5 }, 'expect': failureIs( 'WFL-E027' ) },
            { 'label': 'compute without value', 'steps': [ step( { 'id': 'value', 'kind': 'compute', 'handler': async () => undefined } ) ], 'limits': { 'runMinutes': 5 }, 'expect': failureIs( 'WFL-E027' ) },
            { 'label': 'tool reference', 'steps': [ step( { 'id': 'call', 'kind': 'toolCall', 'calls': [ { 'id': 'first', 'tool': 'demo/tool/echo', 'params': { 'text': '{{input:nope}}' } } ], 'onError': 'fail' } ) ], 'limits': { 'runMinutes': 5 }, 'expect': failureIs( 'WFL-E022' ) },
            { 'label': 'tool error continues, money gate stops', 'steps': [
                step( { 'id': 'call', 'kind': 'toolCall', 'calls': [ { 'id': 'first', 'tool': 'demo/tool/nope', 'params': {}, 'costUsdMax': 2 } ], 'onError': 'continue' } ),
                step( { 'id': 'check', 'kind': 'gate', 'require': [ { 'check': 'money', 'maxUsd': 1 }, { 'check': 'present', 'values': [ '{{cache:call:calls.first.content}}' ] } ], 'onFail': 'stop-with-code' } )
            ], 'limits': { 'runMinutes': 5 }, 'expect': ( { failure, state } ) => ( { 'ok': failure === 'FMC:R-CLI:WFL-E023' && state[ 'costUsd' ] === 2, 'detail': state[ 'costUsd' ] } ) },
            { 'label': 'subagent late', 'steps': [ step( { 'id': 'ask', 'kind': 'subagents', 'task': { 'template': 'Say it.', 'answer': { 'type': 'object', 'properties': {}, 'required': [] } }, 'calls': [ { 'id': 'one', 'params': {}, 'expect': {}, 'timeoutMinutes': 1 } ] } ) ], 'limits': { 'runMinutes': 30 }, 'expect': failureIs( 'WFL-E024' ) },
            { 'label': 'subagent template reference', 'steps': [ step( { 'id': 'ask', 'kind': 'subagents', 'task': { 'template': 'Say {{input:nope}}.', 'answer': { 'type': 'object', 'properties': {}, 'required': [] } }, 'calls': [ { 'id': 'one', 'params': {}, 'expect': {}, 'timeoutMinutes': 1 } ] } ) ], 'limits': { 'runMinutes': 30 }, 'expect': failureIs( 'WFL-E022' ) },
            { 'label': 'subagents disagree', 'steps': [ step( { 'id': 'ask', 'kind': 'subagents', 'task': { 'template': 'Say it.', 'answer': { 'type': 'object', 'properties': { 'word': { 'type': 'string' } }, 'required': [] }, 'compareField': 'word' }, 'calls': [ { 'id': 'one', 'params': {}, 'expect': {}, 'timeoutMinutes': 5 }, { 'id': 'two', 'params': {}, 'expect': {}, 'timeoutMinutes': 5 } ] } ) ], 'limits': { 'runMinutes': 30, 'maxParallelSubagents': 1 }, 'prepare': answered( { 'a-01': { 'answer': { 'word': 'a' }, 'checks': [] }, 'a-02': { 'answer': { 'word': 'b' }, 'checks': [] } } ), 'expect': ( { status, state } ) => ( { 'ok': status === 'completed' && state[ 'result' ][ 'output' ][ 'agreed' ] === false && state[ 'result' ][ 'output' ][ 'majority' ] === null } ) },
            { 'label': 'cancel before a step', 'steps': [ step( { 'id': 'value', 'kind': 'compute', 'handler': async () => ( { 'x': 1 } ) } ) ], 'limits': { 'runMinutes': 5 }, 'prepare': answered( { 'cancel-0': { 'requestedAt': 'now' } } ), 'expect': ( { status, failure } ) => ( { 'ok': status === 'cancelled' && failure === 'FMC:R-CLI:WFL-E026' } ) },
            { 'label': 'when without value skips', 'steps': [ step( { 'id': 'value', 'kind': 'compute', 'when': { 'value': '{{input:nope}}', 'equals': 'x' }, 'handler': async () => ( { 'x': 1 } ) } ), step( { 'id': 'quiet', 'kind': 'compute', 'progress': 'silent', 'handler': async () => ( { 'y': 2 } ) } ) ], 'limits': { 'runMinutes': 5 }, 'expect': ( { status, state } ) => ( { 'ok': status === 'completed' && state[ 'steps' ][ 0 ][ 'status' ] === 'skipped' && state[ 'result' ][ 'output' ][ 'y' ] === 2 } ) },
            { 'label': 'resume reads the cache', 'steps': [ step( { 'id': 'first', 'kind': 'compute', 'handler': async () => ( { 'n': 0 } ) } ), step( { 'id': 'second', 'kind': 'compute', 'handler': async ( { cache } ) => ( { 'n': cache.first.n + 1 } ) } ) ], 'limits': { 'runMinutes': 5 }, 'fromIndex': 1, 'prepare': ( { store, state } ) => {
                store.writeStep( { 'position': 1, 'stepId': 'first', 'content': { 'stepId': 'first', 'kind': 'compute', 'output': { 'n': 41 }, 'finishedAt': 'then' } } )
                Object.assign( state[ 'steps' ][ 0 ], { 'status': 'completed', 'cache': 'steps/01-first.json' } )
                return { 'prepared': true }
            }, 'expect': ( { status, state } ) => ( { 'ok': status === 'completed' && state[ 'result' ][ 'output' ][ 'n' ] === 42 } ) },
            { 'label': 'evaluate without session', 'verification': true, 'steps': [ step( { 'id': 'judge', 'kind': 'evaluate', 'reads': [ 'session:main' ], 'handler': async () => ( { 'passed': true } ), 'output': { 'type': 'object', 'properties': { 'passed': { 'type': 'boolean' } }, 'required': [ 'passed' ] } } ) ], 'limits': { 'runMinutes': 5 }, 'expect': failureIs( 'WFL-E028' ) },
            { 'label': 'evaluate wrong output', 'verification': true, 'overlays': withSession, 'steps': [ step( { 'id': 'judge', 'kind': 'evaluate', 'reads': [ 'session:subagents' ], 'handler': async () => ( { 'passed': 'yes' } ), 'output': { 'type': 'object', 'properties': { 'passed': { 'type': 'boolean' } }, 'required': [ 'passed' ] } } ) ], 'limits': { 'runMinutes': 5 }, 'expect': failureIs( 'WFL-E028' ) },
            { 'label': 'evaluate not passed', 'verification': true, 'overlays': withSession, 'steps': [ step( { 'id': 'judge', 'kind': 'evaluate', 'reads': [ 'session:main' ], 'handler': async () => ( { 'passed': false } ), 'output': { 'type': 'object', 'properties': { 'passed': { 'type': 'boolean' } }, 'required': [ 'passed' ] } } ) ], 'limits': { 'runMinutes': 5 }, 'expect': ( { status, state } ) => ( { 'ok': status === 'completed' && state[ 'verification' ][ 'valid' ] === false, 'detail': JSON.stringify( state[ 'verification' ][ 'atEnd' ] ) } ) }
        ]
            .reduce( async ( previous, row ) => {
                const done = await previous
                const checked = await engineCase( { 'label': row.label, 'steps': row.steps, 'verification': row.verification === true, 'limits': row.limits, 'input': {}, 'prepare': row.prepare, 'fromIndex': row.fromIndex, 'expect': row.expect, 'overlays': row.overlays } )
                return done.concat( [ checked ] )
            }, Promise.resolve( [] ) )
        return verdict( { 'checks': rows } )
    },
    'workflowDefinitionRules': async () => {
        const rows = [
            definitionCase( { 'label': 'valid', 'workflow': validWorkflow(), 'code': null } ),
            definitionCase( { 'label': 'valid bench', 'workflow': benchWorkflow(), 'code': null } ),
            definitionCase( { 'label': 'not an object', 'workflow': null, 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'unknown top key', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'extra' ] = 1 } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'unknown header key', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'extra' ] = 1 } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'header values', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => Object.assign( workflow[ 'header' ], { 'format': 'x', 'formatVersion': 'x', 'name': 'X', 'version': '', 'description': '', 'type': 'x', 'verification': 'x', 'resumable': 'x', 'harness': { 'name': 'x' } } ) } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'verification needs named harness', 'workflow': changed( { 'base': benchWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'harness' ] = 'any' } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'limits not an object', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'limits' ] = [] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'limits values', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'limits' ] = { 'maxUsd': 500, 'other': 1 } } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'tokenAccess not a list', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'tokenAccess' ] = {} } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'tokenAccess shape', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'tokenAccess' ] = [ { 'name': 'lower', 'access': 'use' } ] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'tokenAccess twice', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'tokenAccess' ] = [ { 'name': 'SAMPLE_KEY', 'access': 'use' }, { 'name': 'SAMPLE_KEY', 'access': 'use' } ] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'write outside templates', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'tokenAccess' ] = [ { 'name': 'SAMPLE_KEY', 'access': 'write' } ] } } ), 'code': 'WFL-E009' } ),
            definitionCase( { 'label': 'benchmark without verification', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ] = header( { 'name': 'rule-sample', 'verification': false, 'limits': { 'runMinutes': 5 } } ) } } ), 'code': 'WFL-E006' } ),
            definitionCase( { 'label': 'header type is gone', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'type' ] = 'login' } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'input not a list', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'input' ] = {} } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'input entry', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'input' ] = [ { 'key': 'x' } ] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'result missing', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'result' ] = { 'step': 'nope' } } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'steps empty', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ] = [] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'step id twice', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 1 ][ 'id' ] = 'call' } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'step not an object', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ].push( null ) } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'login kind in a workflow', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ].push( step( { 'id': 'take', 'kind': 'receive', 'route': '/x' } ) ) } } ), 'code': 'WFL-E008' } ),
            definitionCase( { 'label': 'step keys', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 1 ] = { 'id': 'value', 'kind': 'compute', 'extra': 1 } } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'step fields', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => Object.assign( workflow[ 'steps' ][ 1 ], { 'id': 'Bad', 'progress': 'loud', 'resumable': 'x', 'verification': { 'checks': [ 'custom' ], 'extra': 1 }, 'when': 'x', 'handler': 'x' } ) } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'tool calls', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 0 ][ 'calls' ] = [ { 'id': 'a', 'tool': 'bad', 'params': {} }, { 'id': 'a', 'tool': 'demo/tool/echo', 'params': {} } ]; workflow[ 'steps' ][ 0 ][ 'onError' ] = 'x' } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'tool calls empty', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 0 ][ 'calls' ] = [] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'user fields', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => Object.assign( workflow[ 'steps' ][ 2 ], { 'question': '', 'options': [ 'one' ], 'timeoutMinutes': 99 } ) } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'gate fields', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => Object.assign( workflow[ 'steps' ][ 3 ], { 'require': [ { 'check': 'evaluate', 'step': 'none' } ], 'onFail': 'x' } ) } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'gate empty', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 3 ][ 'require' ] = [] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'subagent task', 'workflow': changed( { 'base': benchWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 0 ][ 'task' ] = 'x' } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'subagent fields', 'workflow': changed( { 'base': benchWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 0 ][ 'task' ] = { 'template': 'x', 'answer': { 'type': 'string' }, 'compareField': 'x', 'extra': 1 }; workflow[ 'steps' ][ 0 ][ 'calls' ] = [ { 'id': 'one' } ] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'subagent calls empty', 'workflow': changed( { 'base': benchWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ][ 0 ][ 'calls' ] = [] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'evaluate fields', 'workflow': changed( { 'base': benchWorkflow, 'change': ( { workflow } ) => Object.assign( workflow[ 'steps' ][ 1 ], { 'reads': [ 'x' ], 'handler': 'x', 'output': { 'type': 'object', 'properties': {} } } ) } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'evaluate needs verification', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'steps' ].push( step( { 'id': 'judge', 'kind': 'evaluate', 'reads': [ 'session:main' ], 'handler': async () => ( {} ), 'output': { 'type': 'boolean' } } ) ) } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'receive route', 'source': 'template', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'type' ] = 'login'; workflow[ 'steps' ] = [ step( { 'id': 'take', 'kind': 'receive', 'resumable': false, 'route': 'x' } ) ] } } ), 'code': 'WFL-E005' } ),
            definitionCase( { 'label': 'login kind can never resume', 'source': 'template', 'workflow': changed( { 'base': validWorkflow, 'change': ( { workflow } ) => { workflow[ 'header' ][ 'type' ] = 'login'; workflow[ 'steps' ] = [ step( { 'id': 'swap', 'kind': 'exchange' } ) ] } } ), 'code': 'WFL-E005' } )
        ]
        const templates = [
            templateCase( { 'label': 'valid public client', 'entry': loginEntry( {} ), 'code': null } ),
            templateCase( { 'label': 'unsupported', 'entry': { 'template': 'atproto', 'params': {} }, 'code': 'OAU-E001' } ),
            templateCase( { 'label': 'unknown param', 'entry': loginEntry( { 'extra': 1 } ), 'code': 'OAU-E002' } ),
            templateCase( { 'label': 'missing param', 'entry': { 'template': 'oauth2', 'params': {} }, 'code': 'OAU-E003' } ),
            templateCase( { 'label': 'param types', 'entry': loginEntry( { 'provides': 'lower', 'authorizeUrl': 'http://example.org', 'clientAuth': 'x', 'scopes': [], 'probe': 'x', 'clientSecret': 'plain', 'port': 80, 'receiveSeconds': 5, 'refresh': 'x', 'quirks': { 'other': 'x' } } ), 'code': 'OAU-E004' } ),
            templateCase( { 'label': 'enum type', 'entry': loginEntry( { 'pkce': 'plain' } ), 'code': 'OAU-E004' } ),
            templateCase( { 'label': 'secret needed', 'entry': loginEntry( { 'clientAuth': 'body' } ), 'code': 'OAU-E005' } ),
            templateCase( { 'label': 'secret forbidden', 'entry': loginEntry( { 'clientSecret': '{{env:SAMPLE_SECRET}}', 'pkce': 'none' } ), 'code': 'OAU-E005' } ),
            templateCase( { 'label': 'port needed', 'entry': loginEntry( { 'redirect': 'https' } ), 'code': 'OAU-E005' } ),
            templateCase( { 'label': 'redirect url only with https', 'entry': loginEntry( { 'redirectUrl': 'https://example.org/back' } ), 'code': 'OAU-E005' } ),
            templateCase( { 'label': 'https with port and url', 'entry': loginEntry( { 'redirect': 'https', 'port': 8765, 'redirectUrl': 'https://example.org/back', 'quirks': { 'prompt': 'consent' }, 'receiveSeconds': 60 } ), 'code': null } )
        ]
        return verdict( { 'checks': rows.concat( templates ) } )
    },
    'workflowPartRules': async () => {
        const sample = '"experimental": { "version": "4.4", "workflows": { "enabled": true } }'
        const readOf = ( value ) => Experimental.read( { value, 'version': '4.4' } )
        const firstCode = ( answer ) => answer.findings.length === 0 ? null : answer.findings[ 0 ].code
        const experimentalRows = [
            [ firstCode( readOf( null ) ) === 'WFL-E001' && readOf( null ).findings[ 0 ].values.sample === sample, 'experimental missing' ],
            [ firstCode( readOf( { 'version': '4.4', 'workflows': { 'enabled': false } } ) ) === 'WFL-E001', 'experimental disabled' ],
            [ readOf( { 'version': '1', 'workflows': 1, 'tokenStore': { 'file': '' }, 'harnessSessionDirs': [ 1 ], 'oauth': { 'enabled': 'x' }, 'other': 1 } ).findings.length === 6, 'experimental problems' ],
            [ readOf( { 'version': '4.4', 'workflows': { 'enabled': true }, 'oauth': { 'enabled': false, 'logins': {} } } ).experimental.logins !== undefined, 'oauth disabled keeps logins empty' ]
        ]
        const schema = { 'type': 'object', 'properties': { 'list': { 'type': 'array', 'items': { 'type': 'string', 'enum': [ 'a' ] }, 'minItems': 1, 'maxItems': 1 }, 'flag': { 'type': 'boolean' }, 'n': { 'type': 'number' } }, 'required': [ 'list' ] }
        const answerRows = [
            [ Answer.schemaProblems( { schema, 'path': 's' } ).problems.length === 0, 'answer schema valid' ],
            [ Answer.schemaProblems( { 'schema': { 'type': 'x' }, 'path': 's' } ).problems.length === 1, 'answer schema type' ],
            [ Answer.schemaProblems( { 'schema': { 'type': 'string', 'enum': [], 'extra': 1 }, 'path': 's' } ).problems.length === 2, 'answer schema enum and key' ],
            [ Answer.schemaProblems( { 'schema': { 'type': 'array', 'minItems': -1 }, 'path': 's' } ).problems.length === 2, 'answer schema array' ],
            [ Answer.schemaProblems( { 'schema': { 'type': 'object', 'properties': 1 }, 'path': 's' } ).problems.length === 1, 'answer schema properties' ],
            [ Answer.schemaProblems( { 'schema': { 'type': 'object', 'properties': {}, 'required': [ 'x' ] }, 'path': 's' } ).problems.length === 1, 'answer schema required' ],
            [ Answer.check( { schema, 'value': { 'list': [ 'a' ], 'flag': true, 'n': 1 }, 'path': 'v' } ).problems.length === 0, 'answer valid' ],
            [ Answer.check( { schema, 'value': { 'list': [ 'b', 'a' ], 'other': 1 }, 'path': 'v' } ).problems.length === 3, 'answer problems' ],
            [ Answer.check( { schema, 'value': { 'list': [] }, 'path': 'v' } ).problems.length === 1, 'answer too few' ],
            [ Answer.check( { schema, 'value': null, 'path': 'v' } ).problems.length === 1, 'answer null' ]
        ]
        const scope = { 'input': { 'a': { 'b': 2 } }, 'cache': { 'one': { 'list': [ 1 ] } } }
        const referenceRows = [
            [ References.resolve( { 'value': { 'x': [ '{{input:a.b}}', 'n {{cache:one:list}} {{input:z}}', 5 ] }, scope } ).missing.join() === 'input:z', 'references resolve' ],
            [ References.lookup( { 'reference': 'other:x', scope } ).found === false, 'reference source' ],
            [ References.lookup( { 'reference': 'cache:two', scope } ).found === false, 'reference cache missing' ],
            [ References.lookup( { 'reference': 'cache:one', scope } ).value.list[ 0 ] === 1, 'reference whole cache' ]
        ]
        const { redactor } = Redactor
            .create( { 'secrets': [ { 'name': 'SHORT', 'value': 'abc' }, { 'name': 'SHORT', 'value': 'abd' }, { 'name': 'NONE', 'value': null }, { 'name': 'LONG_KEY', 'value': 'sample secret/value+=' } ], 'minLength': 8, 'replacement': '[redacted:{name}]' } )
        const encoded = Buffer.from( 'sample secret/value+=' ).toString( 'base64' )
        const { text } = redactor
            .text( { 'text': `a ${ encodeURIComponent( 'sample secret/value+=' ) } b ${ encoded } c` } )
        const redactorRows = [
            [ text === 'a [redacted:LONG_KEY] b [redacted:LONG_KEY] c', `redactor forms: ${ text }` ],
            [ redactor.tooShort().names.join() === 'SHORT', 'redactor too short' ],
            [ redactor.hits().hits === 2, 'redactor hits' ]
        ]
        const main = { 'file': 'x', 'text': '{"type":"compact_boundary"}\nnot json\n{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","input":{"prompt":"Benchmark task: k1 do"}}]},"x":"Benchmark task: k1 \\"tool_use\\""}\n{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","input":{"prompt":"Benchmark task: k1 do"}}]}}\n{"type":"api-request-blob","message":{"content":[{"type":"tool_use","id":"t1","input":{"prompt":"Benchmark task: k1 do"}}]}}\n{"tool_use_id":"t1","toolUseResult":{"resolvedModel":"sample-model"},"y":"resolvedModel","z":"\\"tool_use_id\\":\\"t1\\""}' }
        const subagents = [ { 'name': 'agent-a.jsonl', 'text': '{"message":{"content":[{"type":"text","text":"Benchmark task: k1 do"}]}}\nworkflow submit wf-1 one' }, { 'name': 'agent-b.jsonl', 'text': 'not json' }, { 'name': 'agent-c.jsonl', 'text': '{"message":{"content":7}}' } ]
        const { subagent } = Session
            .subagentFor( { subagents, 'key': 'k1', 'prefix': 'Benchmark task: ' } )
        const { results } = Session
            .checks( { 'checks': [ 'prompt-as-declared', 'protocol-as-expected', 'submit-from-same-agent' ], main, subagent, 'key': 'k1', 'prefix': 'Benchmark task: ', 'prompt': 'Benchmark task: k1 do', 'runId': 'wf-1', 'callId': 'one', 'expectModel': 'other-model' } )
        const { results: missing } = Session
            .checks( { 'checks': [ 'prompt-as-declared', 'submit-from-same-agent' ], main, 'subagent': null, 'key': 'k1', 'prefix': 'Benchmark task: ', 'prompt': 'x', 'runId': 'wf-1', 'callId': 'one', 'expectModel': null } )
        const { session } = Session
            .view( { main, subagents } )
        const sessionRows = [
            [ subagent !== null && subagent.name === 'agent-a.jsonl', 'session subagent found' ],
            [ results.map( ( item ) => item.passed ).join() === 'true,false,true', `session checks: ${ JSON.stringify( results ) }` ],
            [ Session.checks( { 'checks': [ 'protocol-as-expected' ], main, subagent, 'key': 'k1', 'prefix': 'Benchmark task: ', 'prompt': 'Benchmark task: k1 do', 'runId': 'wf-1', 'callId': 'one', 'expectModel': 'sample-model' } ).results[ 0 ].passed === true, 'session protocol counts each call once, assistant rows only' ],
            [ Session.checks( { 'checks': [ 'protocol-as-expected' ], 'main': { 'file': 'x', 'text': '{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t1","input":{"prompt":"Benchmark task: k1 do"}}]}}\n{"type":"assistant","message":{"content":[{"type":"tool_use","id":"t2","input":{"prompt":"Benchmark task: k1 do"}}]}}' }, subagent, 'key': 'k1', 'prefix': 'Benchmark task: ', 'prompt': 'Benchmark task: k1 do', 'runId': 'wf-1', 'callId': 'one', 'expectModel': null } ).results[ 0 ].passed === false, 'session protocol two launches' ],
            [ missing.every( ( item ) => item.passed === false ), 'session checks without subagent' ],
            [ session.main.compactions === 1 && session.subagents[ 1 ].firstUserMessage === '' && session.subagents[ 2 ].firstUserMessage === '', 'session view' ],
            [ Session.firstMessage( { 'text': '{"message":null}' } ).message === null, 'session first message null' ],
            [ Session.checks( { 'checks': [ 'prompt-as-declared' ], main, 'subagent': subagents[ 1 ], 'key': 'k1', 'prefix': 'Benchmark task: ', 'prompt': 'x', 'runId': 'wf-1', 'callId': 'one', 'expectModel': null } ).results[ 0 ].passed === false, 'session unreadable first message' ]
        ]
        const failedToken = await OAuth
            .token( { 'tokenUrl': 'http://127.0.0.1:1/token', 'form': {}, 'clientAuth': 'none', 'clientId': 'sample', 'clientSecret': null, 'timeoutMs': 500 } )
        const oauthRows = [
            [ failedToken.status === false && typeof failedToken.reason === 'string', `token network failure: ${ JSON.stringify( failedToken ) }` ],
            [ OAuth.authorizeUrl( { 'authorizeUrl': 'https://example.org/a', 'clientId': 'c', 'redirectUri': 'http://127.0.0.1:1/cb', 'scopes': [ 'a', 'b' ], 'state': 's', 'challenge': null, 'quirks': { 'prompt': 'consent' } } ).url.includes( 'prompt=consent' ), 'authorize address quirks' ]
        ]
        const busy = createServer()
        const busyPort = await new Promise( ( resolveBusy ) => busy.listen( 0, '127.0.0.1', () => resolveBusy( busy.address().port ) ) )
        const blocked = OAuth
            .listen( { 'port': busyPort, 'route': '/callback', 'state': 's', 'timeoutMs': 50, 'shouldStop': () => false, 'pollMs': 10 } )
        const opened = await blocked.listening
        const quiet = OAuth
            .listen( { 'port': 0, 'route': '/callback', 'state': 's', 'timeoutMs': 30, 'shouldStop': () => false, 'pollMs': 10 } )
        await quiet.listening
        const timedOut = await quiet.outcome
        const noCode = OAuth
            .listen( { 'port': 0, 'route': '/callback', 'state': 's', 'timeoutMs': 2000, 'shouldStop': () => false, 'pollMs': 10 } )
        const noCodeOpened = await noCode.listening
        await fetch( `http://127.0.0.1:${ noCodeOpened.port }/callback?state=s` )
        const noCodeOutcome = await noCode.outcome
        busy.close()
        const listenRows = [
            [ opened.status === false, 'listen on a busy port' ],
            [ timedOut.status === 'timeout', 'listen timeout' ],
            [ noCodeOutcome.status === 'error' && noCodeOutcome.error === 'no_code', 'listen without code' ]
        ]
        return verdict( { 'checks': experimentalRows.concat( answerRows, referenceRows, redactorRows, sessionRows, oauthRows, listenRows ) } )
    }
}


const trackedEntries = Object
    .entries( calls )
    .map( ( [ name, call ] ) => {
        const tracked = async () => {
            observed.clear()
            return call()
        }
        return [ name, tracked ]
    } )
const trackedCalls = Object
    .fromEntries( trackedEntries )


export { trackedCalls as calls }
