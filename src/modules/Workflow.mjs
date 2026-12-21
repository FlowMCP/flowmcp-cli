import { createHash } from 'node:crypto'

import { ScannedImport } from 'flowmcp'

import { oauthConfig } from '../config/oauth.mjs'
import { workflowConfig } from '../config/workflow.mjs'
import { Answer } from '../workflow/Answer.mjs'
import { Definition } from '../workflow/Definition.mjs'
import { Detach } from '../workflow/Detach.mjs'
import { Engine } from '../workflow/Engine.mjs'
import { Experimental } from '../workflow/Experimental.mjs'
import { Redactor } from '../workflow/Redactor.mjs'
import { RunStore } from '../workflow/RunStore.mjs'
import { Session } from '../workflow/Session.mjs'
import { Tokens } from '../workflow/Tokens.mjs'


class Workflow {
    static #terminal = [ 'cancelled', 'completed', 'failed' ]
    static #pauseCell = new Int32Array( new SharedArrayBuffer( 4 ) )
    #environmentManager
    #codeManager
    #lines
    #now
    #sleep


    constructor( { codeManager, environmentManager, lines } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#lines = lines
        this.#now = () => new Date()
        this.#sleep = ( ms ) => new Promise( ( resolveSleep ) => setTimeout( resolveSleep, ms ) )
        Object.freeze( this )
    }


    async list() {
        const { status, failed, experimental, tokens } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, errors, files } = this.#environmentManager
            .list( { 'profile': 'workflows', 'folder': null } )
        if( s2 === false ) { return Workflow.#failed( { errors } ) }
        const { path } = this.#environmentManager
            .location( { 'name': 'workflows', 'override': null } )
        const { text: folder } = this.#environmentManager
            .display( { path } )
        const workflows = files
            .map( ( file ) => ( { 'ref': file.name.replace( /\.mjs$/, '' ), 'file': file.name } ) )
        const { logins } = tokens
            .logins()
        const loginRefs = logins
            .map( ( login ) => Object.assign( { 'ref': `login:${ login.name }` }, login ) )
        return this.#success( { 'code': 'WFL-S040', 'values': { 'count': workflows.length + loginRefs.length }, 'notes': [], 'payload': { folder, workflows, 'logins': loginRefs, 'experimental': experimental[ 'version' ] } } )
    }


    async start( { workflowRef, input, session, foreground } ) {
        const { status, failed, experimental, tokens } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, definition, source } = await this
            .#load( { workflowRef, experimental, tokens } )
        if( s2 === false ) { return f2 }
        const { status: s3, findings: inputFindings, values } = Workflow
            .#checkInput( { 'spec': definition[ 'input' ], 'given': input === null ? {} : input, 'name': definition[ 'header' ][ 'name' ] } )
        if( s3 === false ) { return this.#fail( { 'findings': inputFindings } ) }
        const { status: s4, failed: f4, verification } = this
            .#verifyStart( { definition, experimental, session, 'verb': 'start', 'reference': workflowRef } )
        if( s4 === false ) { return f4 }
        const { status: s5, failed: f5, serverParams } = await this
            .#precheckTokens( { definition, tokens } )
        if( s5 === false ) { return f5 }
        const { status: s6, errors: e6, runId } = RunStore
            .nextRunId( { 'environmentManager': this.#environmentManager, 'now': this.#now() } )
        if( s6 === false ) { return Workflow.#failed( { 'errors': e6 } ) }
        const state = this.#initialState( { runId, workflowRef, definition, source, values, verification, serverParams } )
        const { redactor } = this
            .#redactor( { tokens } )
        const { store } = RunStore
            .open( { 'environmentManager': this.#environmentManager, redactor, runId } )
        const { status: s7, errors: e7 } = store
            .writeState( { state } )
        if( s7 === false ) { return Workflow.#failed( { 'errors': e7 } ) }
        if( foreground === true ) { return this.#runInline( { runId, 'fromIndex': 0 } ) }
        return this.#detach( { runId, 'args': [ 'workflow', 'run', runId ] } )
    }


    async run( { runId, from } ) {
        const fromIndex = from === null ? 0 : Number( from ) - 1
        const { status, failed, experimental, tokens } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state, store, redactor } = this
            .#openRun( { runId, tokens } )
        if( s2 === false ) { return f2 }
        const { status: s3, failed: f3, definition } = await this
            .#load( { 'workflowRef': state[ 'workflow' ][ 'ref' ], experimental, tokens, 'sha256': state[ 'workflow' ][ 'sha256' ] } )
        if( s3 === false ) { return this.#abort( { state, store, 'error': f3.result.codes[ 0 ] } ) }
        const useNames = Workflow
            .#useNames( { definition } )
        const { status: s4, findings, errors, missing, serverParams } = await tokens
            .serverParams( { 'required': useNames, 'refresh': true } )
        const problems = findings
            .map( ( finding ) => this.#codeManager.entry( finding ).entry )
            .concat( errors, ( s4 === false ? [] : missing ).map( ( name ) => this.#codeManager.entry( { 'code': 'TOK-E002', 'values': { name } } ).entry ) )
        if( s4 === false || problems.length > 0 ) { return this.#abort( { state, store, 'error': problems[ 0 ] } ) }
        Object
            .values( serverParams )
            .forEach( ( value, index ) => redactor.add( { 'name': Object.keys( serverParams )[ index ], value } ) )
        state[ 'serverParams' ] = {
            'frozenAt': this.#now().toISOString(),
            'values': useNames.map( ( name ) => ( { name, 'source': tokens.loginFor( { name } ).login === null ? 'env' : 'store' } ) )
        }
        const { names: tooShort } = redactor
            .tooShort()
        state[ 'notes' ] = state[ 'notes' ].concat( tooShort.map( ( name ) => this.#codeManager.entry( { 'code': 'RED-W002', 'values': { name } } ).entry ) )
        const { engine } = Engine
            .create( { 'environmentManager': this.#environmentManager, 'codeManager': this.#codeManager, definition, store, redactor, tokens, state, 'frozen': serverParams, 'now': this.#now, 'sleep': this.#sleep } )
        const { status: finished } = await engine
            .run( { fromIndex, 'pid': process.pid } )
        if( finished !== 'completed' ) { return { 'result': { 'codes': state[ 'notes' ].concat( [ this.#stateError( { state } ) ] ), runId, 'state': finished, 'status': false } } }
        return this.#success( { 'code': 'WFL-S041', 'values': { runId }, 'notes': state[ 'notes' ], 'payload': { runId, 'state': finished } } )
    }


    async watch( { runId, next } ) {
        const { status, failed } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state } = this
            .#readRun( { runId } )
        if( s2 === false ) { return f2 }
        const printed = []
        const print = ( line ) => {
            printed.push( line )
            this.#lines( { 'text': line } )
        }
        const { log } = this
            .#readLog( { runId } )
        const lines = log
            .split( '\n' )
        const lastRun = lines
            .map( ( line, index ) => ( { 'kind': line.split( ' ' )[ 1 ], index } ) )
            .filter( ( item ) => item.kind === 'RUN' )
            .map( ( item ) => item.index )
            .reduce( ( last, index ) => Math.max( last, index ), 0 )
        const terminal = lines
            .slice( lastRun )
            .filter( ( line ) => [ 'DONE', 'FAILED' ].includes( Workflow.#wakeKind( { line } ) ) )
        if( terminal.length > 0 ) {
            print( Workflow.#strip( { 'line': terminal[ terminal.length - 1 ] } ) )
            return this.#watchAnswer( { runId, printed, 'notes': [] } )
        }
        const open = state[ 'openActions' ]
            .map( ( action ) => `ACTION ${ action[ 'id' ] } ${ action[ 'kind' ] } ${ action[ 'target' ] }` )
        if( next === true && open.length > 0 ) {
            print( open[ 0 ] )
            return this.#watchAnswer( { runId, printed, 'notes': [] } )
        }
        open.forEach( print )
        const until = this.#now().getTime() + workflowConfig[ 'timing' ][ 'watchMinutes' ] * 60000
        const { notes } = await this
            .#follow( { runId, 'offset': log.length, next, print, until } )
        return this.#watchAnswer( { runId, printed, notes } )
    }


    async status( { runId } ) {
        const { status, failed } = this.#setup()
        if( status === false ) { return failed }
        if( runId === null ) { return this.#runList() }
        const { status: s2, failed: f2, state } = this
            .#readRun( { runId } )
        if( s2 === false ) { return f2 }
        const { path } = this.#environmentManager
            .location( { 'name': 'runs', 'override': null } )
        const { text: folder } = this.#environmentManager
            .display( { path } )
        const steps = state[ 'steps' ]
            .map( ( step ) => ( { 'id': step[ 'id' ], 'kind': step[ 'kind' ], 'status': step[ 'status' ], 'error': step[ 'error' ] } ) )
        const verification = state[ 'verification' ][ 'required' ] === true
            ? { 'valid': state[ 'verification' ][ 'valid' ], 'atStart': state[ 'verification' ][ 'atStart' ], 'atEnd': state[ 'verification' ][ 'atEnd' ], 'sessionChanges': state[ 'verification' ][ 'sessionChanges' ] }
            : null
        const { stale } = this
            .#stale( { state } )
        const payload = {
            runId,
            'workflow': state[ 'workflow' ], 'state': stale ? 'interrupted' : state[ 'status' ],
            steps, 'openActions': state[ 'openActions' ], verification,
            'failure': state[ 'failure' ], 'progressFile': `${ folder }/${ runId }/progress.log`,
            'heartbeatAt': state[ 'heartbeatAt' ], 'resultReady': state[ 'status' ] === 'completed'
        }
        return this.#success( { 'code': 'WFL-S042', 'values': { runId, 'state': payload.state }, 'notes': state[ 'notes' ], payload } )
    }


    async task( { runId, taskId, session } ) {
        const { status, failed } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state } = this
            .#readRun( { runId } )
        if( s2 === false ) { return f2 }
        const task = Object.hasOwn( state[ 'tasks' ], taskId ) ? state[ 'tasks' ][ taskId ] : null
        if( task === null || task[ 'status' ] !== 'open' ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E015', 'values': { runId, 'id': taskId } } ] } ) }
        const { status: s3, failed: f3 } = this
            .#sameSession( { state, session } )
        if( s3 === false ) { return f3 }
        const { result } = this
            .#success( { 'code': 'WFL-S043', 'values': { runId, taskId }, 'notes': [], 'payload': { runId, taskId, 'key': task[ 'key' ], 'params': task[ 'params' ], 'prompt': task[ 'prompt' ] } } )
        return { result, 'text': `${ task[ 'prompt' ] }\n` }
    }


    async submit( { runId, submitId, answer, session } ) {
        const { status, failed } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state, store } = this
            .#openRun( { runId, 'tokens': null } )
        if( s2 === false ) { return f2 }
        const task = Object.hasOwn( state[ 'tasks' ], submitId ) && state[ 'tasks' ][ submitId ][ 'status' ] === 'open' ? state[ 'tasks' ][ submitId ] : null
        const question = state[ 'openActions' ]
            .find( ( action ) => action[ 'id' ] === submitId && action[ 'kind' ] === 'ask-user' )
        if( task === null && question === undefined ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E015', 'values': { runId, 'id': submitId } } ] } ) }
        const { status: s3, failed: f3 } = this
            .#sameSession( { state, session } )
        if( s3 === false ) { return f3 }
        const { status: s4, failed: f4, definition } = await this
            .#definitionOf( { state } )
        if( s4 === false ) { return f4 }
        const problems = task === null
            ? ( question[ 'details' ][ 'options' ].includes( answer ) ? [] : [ `answer must be one of ${ question[ 'details' ][ 'options' ].join( ', ' ) }` ] )
            : Answer.check( { 'schema': Workflow.#stepOf( { definition, 'stepId': task[ 'step' ] } )[ 'task' ][ 'answer' ], 'value': answer, 'path': 'answer' } ).problems
        if( problems.length > 0 ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E016', 'values': { 'id': submitId, 'problems': problems.join( '; ' ) } } ] } ) }
        const { checks } = task === null
            ? { 'checks': [] }
            : this.#taskChecks( { state, definition, task, runId } )
        const content = { answer, 'submittedAt': this.#now().toISOString(), 'sessionId': session, checks }
        const { status: s5, errors } = store
            .writeInbox( { 'name': task === null ? submitId : task[ 'actionId' ], content } )
        if( s5 === false && errors[ 0 ].code === 'ENV-E012' ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E017', 'values': { runId, 'id': submitId } } ] } ) }
        if( s5 === false ) { return Workflow.#failed( { errors } ) }
        const failedChecks = checks
            .filter( ( check ) => check[ 'passed' ] === false )
            .map( ( check ) => this.#codeManager.entry( { 'code': 'WFL-W044', 'values': { 'check': check[ 'check' ], 'detail': check[ 'detail' ] } } ).entry )
        return this.#success( { 'code': 'WFL-S045', 'values': { runId, 'id': submitId }, 'notes': failedChecks, 'payload': { runId, 'id': submitId, 'submitted': true, 'checks': checks.map( ( check ) => ( { 'check': check[ 'check' ], 'passed': check[ 'passed' ] } ) ) } } )
    }


    async result( { runId } ) {
        const { status, failed } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state } = this
            .#readRun( { runId } )
        if( s2 === false ) { return f2 }
        if( state[ 'status' ] === 'completed' ) {
            const hits = state[ 'result' ][ 'redactions' ][ 'hits' ]
            const notes = hits === 0 ? [] : [ this.#codeManager.entry( { 'code': 'RED-W001', 'values': { 'hits': hits, 'names': state[ 'result' ][ 'redactions' ][ 'names' ].join( ', ' ) } } ).entry ]
            return this.#success( { 'code': 'WFL-S046', 'values': { runId }, 'notes': state[ 'notes' ].concat( notes ), 'payload': { runId, 'output': state[ 'result' ][ 'output' ], 'verification': state[ 'result' ][ 'verification' ] } } )
        }
        if( Workflow.#terminal.includes( state[ 'status' ] ) ) { return Workflow.#failed( { 'errors': [ this.#stateError( { state } ) ] } ) }
        return this.#fail( { 'findings': [ { 'code': 'WFL-E033', 'values': { runId, 'state': state[ 'status' ] } } ] } )
    }


    async cache( { runId, stepId } ) {
        const { status, failed } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state } = this
            .#readRun( { runId } )
        if( s2 === false ) { return f2 }
        const index = state[ 'steps' ]
            .findIndex( ( step ) => step[ 'id' ] === stepId )
        const entry = index === -1 ? null : state[ 'steps' ][ index ]
        if( entry === null || entry[ 'status' ] !== 'completed' ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E032', 'values': { runId, 'step': stepId } } ] } ) }
        const { status: s3, errors, content } = this.#environmentManager
            .read( { 'profile': 'runState', 'file': `${ runId }/${ entry[ 'cache' ] }` } )
        if( s3 === false ) { return Workflow.#failed( { errors } ) }
        return this.#success( { 'code': 'WFL-S047', 'values': { runId, 'step': stepId }, 'notes': [], 'payload': { runId, 'step': stepId, 'output': content[ 'output' ], 'finishedAt': content[ 'finishedAt' ] } } )
    }


    async resume( { runId, from, force, session, foreground } ) {
        const { status, failed, experimental, tokens } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state, store } = this
            .#openRun( { runId, tokens } )
        if( s2 === false ) { return f2 }
        const { status: s3, failed: f3, definition } = await this
            .#definitionOf( { state } )
        if( s3 === false ) { return f3 }
        const { stale } = this
            .#stale( { state } )
        if( Workflow.#terminal.includes( state[ 'status' ] ) === false && stale === false ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E018', 'values': { runId } } ] } ) }
        if( state[ 'status' ] === 'completed' ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E034', 'values': { runId, 'state': state[ 'status' ] } } ] } ) }
        const { status: s4, findings, fromIndex } = Workflow
            .#resumeIndex( { definition, state, from, runId } )
        if( s4 === false ) { return this.#fail( { findings } ) }
        const { status: s5, failed: f5 } = this
            .#resumeSession( { state, definition, experimental, session, force, runId } )
        if( s5 === false ) { return f5 }
        state[ 'resumes' ] = state[ 'resumes' ].concat( [ { 'at': this.#now().toISOString(), 'from': fromIndex + 1, 'forced': force, 'sessionId': session } ] )
        state[ 'steps' ]
            .slice( fromIndex )
            .forEach( ( step ) => Object.assign( step, { 'status': 'pending', 'startedAt': null, 'finishedAt': null, 'cache': null, 'error': null } ) )
        const resumedSteps = definition[ 'steps' ]
            .slice( fromIndex )
            .map( ( step ) => step[ 'id' ] )
        const taskPairs = Object
            .entries( state[ 'tasks' ] )
            .filter( ( [ , task ] ) => resumedSteps.includes( task[ 'step' ] ) === false )
        Object.assign( state, { 'status': 'starting', 'failure': null, 'openActions': [], 'finishedAt': null, 'result': null, 'tasks': Object.fromEntries( taskPairs ) } )
        store.appendLine( { 'line': `RUN ${ runId } resume requested at step ${ fromIndex + 1 }`, 'now': this.#now() } )
        const { status: s6, errors: e6 } = store
            .writeState( { state } )
        if( s6 === false ) { return Workflow.#failed( { 'errors': e6 } ) }
        if( foreground === true ) { return this.#runInline( { runId, fromIndex } ) }
        return this.#detach( { runId, 'args': [ 'workflow', 'run', runId, '--from', String( fromIndex + 1 ) ] } )
    }


    async cancel( { runId } ) {
        const { status, failed } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, failed: f2, state, store } = this
            .#openRun( { runId, 'tokens': null } )
        if( s2 === false ) { return f2 }
        if( Workflow.#terminal.includes( state[ 'status' ] ) ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E034', 'values': { runId, 'state': state[ 'status' ] } } ] } ) }
        const { stale } = this
            .#stale( { state } )
        if( stale === true ) {
            Object.assign( state, { 'status': 'cancelled', 'openActions': [], 'finishedAt': this.#now().toISOString(), 'failure': { 'code': this.#codeManager.full( { 'code': 'WFL-E026' } ).code, 'text': this.#codeManager.text( { 'code': 'WFL-E026', 'values': { runId } } ).text } } )
            store.appendLine( { 'line': `FAILED ${ runId } ${ state[ 'failure' ][ 'text' ] }`, 'now': this.#now() } )
            store.writeState( { state } )
            return this.#success( { 'code': 'WFL-S048', 'values': { runId }, 'notes': [], 'payload': { runId, 'cancelled': true, 'requested': false } } )
        }
        const name = `cancel-${ state[ 'resumes' ].length }`
        store.writeInbox( { name, 'content': { 'requestedAt': this.#now().toISOString() } } )
        return this.#success( { 'code': 'WFL-S049', 'values': { runId }, 'notes': [], 'payload': { runId, 'cancelled': false, 'requested': true } } )
    }


    async storeCreate() {
        const { status, failed, tokens } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, findings, errors, store, file } = tokens
            .openStore( { 'create': true } )
        if( s2 === false ) { return this.#failWith( { findings, errors } ) }
        store.close()
        return this.#success( { 'code': 'TOK-S008', 'values': { file }, 'notes': [], 'payload': { 'created': true, file } } )
    }


    async storeStatus() {
        const { status, failed, tokens } = this.#setup()
        if( status === false ) { return failed }
        const { status: s2, findings, errors, store, file } = tokens
            .openStore( { 'create': false } )
        if( s2 === false ) { return this.#failWith( { findings, errors } ) }
        const { infos } = store
            .list()
        store.close()
        const now = this.#now().getTime()
        const listed = infos
            .map( ( info ) => Object.assign( { 'expired': info[ 'expiresAt' ] !== null && Date.parse( info[ 'expiresAt' ] ) <= now }, info ) )
        return this.#success( { 'code': 'TOK-S009', 'values': { 'count': listed.length }, 'notes': [], 'payload': { file, 'tokens': listed } } )
    }


    #setup() {
        const { value } = this.#environmentManager
            .setting( { 'key': 'experimental' } )
        const { status, findings, experimental } = Experimental
            .read( { value, 'version': workflowConfig[ 'experimentalVersion' ] } )
        if( status === false ) { return { 'status': false, 'failed': this.#fail( { findings } ), 'experimental': null, 'tokens': null } }
        const { tokens } = Tokens
            .create( { 'environmentManager': this.#environmentManager, 'now': this.#now } )
        return { 'status': true, 'failed': null, experimental, tokens }
    }


    async #load( { workflowRef, experimental, tokens, sha256 } ) {
        if( workflowRef.startsWith( 'login:' ) ) {
            const login = workflowRef.slice( 'login:'.length )
            const { entry } = tokens
                .loginEntry( { login } )
            if( entry === null ) {
                const available = Object.keys( experimental[ 'logins' ] ).map( ( name ) => `login:${ name }` ).join( ', ' ) || 'none'
                return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'OAU-E012', 'values': { login, available } } ] } ), 'definition': null, 'source': null }
            }
            const { status, findings, definition } = Definition
                .fromTemplate( { 'loginName': login, entry, oauthConfig, workflowConfig } )
            if( status === false ) { return { 'status': false, 'failed': this.#fail( { findings } ), 'definition': null, 'source': null } }
            return { 'status': true, 'failed': null, definition, 'source': { 'kind': 'template', 'template': entry[ 'template' ], 'sha256': null } }
        }
        const file = `${ workflowRef }.mjs`
        const { status: s1, content } = this.#environmentManager
            .read( { 'profile': 'workflows', file } )
        if( s1 === false ) {
            const { files } = this.#environmentManager
                .list( { 'profile': 'workflows', 'folder': null } )
            const available = files.map( ( item ) => item.name.replace( /\.mjs$/, '' ) ).join( ', ' ) || 'none'
            return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E003', 'values': { 'ref': workflowRef, available } } ] } ), 'definition': null, 'source': null }
        }
        const hash = createHash( 'sha256' )
            .update( content )
            .digest( 'hex' )
        if( sha256 !== undefined && sha256 !== hash ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E036', 'values': { 'ref': workflowRef } } ] } ), 'definition': null, 'source': null } }
        const { path } = this.#environmentManager
            .location( { 'name': 'workflows', 'override': null } )
        const { module, reason } = await ScannedImport
            .load( { 'filePath': `${ path }/${ file }`, 'profile': 'schema' } )
            .then( ( loaded ) => ( { 'module': loaded.module, 'reason': null } ) )
            .catch( ( error ) => ( { 'module': null, 'reason': error.message } ) )
        if( module === null ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E004', 'values': { 'ref': workflowRef, reason } } ] } ), 'definition': null, 'source': null } }
        const { status, findings, definition } = Definition
            .check( { 'workflow': module[ 'workflow' ], 'source': 'file', workflowConfig } )
        if( status === false ) { return { 'status': false, 'failed': this.#fail( { findings } ), 'definition': null, 'source': null } }
        return { 'status': true, 'failed': null, definition, 'source': { 'kind': 'file', file, 'sha256': hash } }
    }


    async #definitionOf( { state } ) {
        const { experimental, tokens } = this
            .#setup()
        return this
            .#load( { 'workflowRef': state[ 'workflow' ][ 'ref' ], experimental, tokens, 'sha256': state[ 'workflow' ][ 'sha256' ] === null ? undefined : state[ 'workflow' ][ 'sha256' ] } )
    }


    static #checkInput( { spec, given, name } ) {
        const isObject = given !== null && typeof given === 'object' && Array.isArray( given ) === false
        if( isObject === false ) { return { 'status': false, 'findings': [ { 'code': 'WFL-E010', 'values': { name, 'problems': '--input must be a JSON object' } } ], 'values': null } }
        const keys = spec
            .map( ( entry ) => entry[ 'key' ] )
        const problems = Object
            .keys( given )
            .filter( ( key ) => keys.includes( key ) === false )
            .map( ( key ) => `unknown input '${ key }'` )
            .concat( spec.filter( ( entry ) => entry[ 'required' ] === true && Object.hasOwn( given, entry[ 'key' ] ) === false ).map( ( entry ) => `missing input '${ entry[ 'key' ] }'` ) )
            .concat( spec.filter( ( entry ) => Object.hasOwn( given, entry[ 'key' ] ) && typeof given[ entry[ 'key' ] ] !== entry[ 'type' ] ).map( ( entry ) => `input '${ entry[ 'key' ] }' must be a ${ entry[ 'type' ] }` ) )
        if( problems.length > 0 ) { return { 'status': false, 'findings': [ { 'code': 'WFL-E010', 'values': { name, 'problems': problems.join( '; ' ) } } ], 'values': null } }
        return { 'status': true, 'findings': [], 'values': given }
    }


    #verifyStart( { definition, experimental, session, verb, reference } ) {
        const header = definition[ 'header' ]
        const name = header[ 'name' ]
        if( header[ 'verification' ] === false ) {
            if( session !== null ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E012', 'values': { name } } ] } ), 'verification': null } }
            return { 'status': true, 'failed': null, 'verification': { 'required': false, 'sessionId': null, 'harness': null, 'sessionFolder': null, 'atStart': null } }
        }
        if( session === null ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E011', 'values': { name } } ] } ), 'verification': null } }
        const harness = header[ 'harness' ][ 'name' ]
        const spec = workflowConfig[ 'harnesses' ][ harness ]
        const dirs = experimental[ 'harnessSessionDirs' ]
        if( Object.hasOwn( dirs, harness ) === false ) {
            return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E031', 'values': { harness, 'suggestion': `"harnessSessionDirs": { "${ harness }": "${ spec[ 'suggestedDir' ] }" }` } } ] } ), 'verification': null }
        }
        const { status, errors, main } = this.#environmentManager
            .sessionFiles( { 'folder': dirs[ harness ], 'sessionId': session } )
        if( status === false ) { return { 'status': false, 'failed': Workflow.#failed( { errors } ), 'verification': null } }
        const { seen } = Session
            .commandSeen( { main, verb, reference, 'variable': spec[ 'variable' ] } )
        if( seen === false ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E035', 'values': { verb, reference, 'variable': spec[ 'variable' ] } } ] } ), 'verification': null } }
        return { 'status': true, 'failed': null, 'verification': { 'required': true, 'sessionId': session, harness, 'sessionFolder': dirs[ harness ], 'atStart': { 'check': 'session-present', 'status': 'passed', 'at': this.#now().toISOString() } } }
    }


    async #precheckTokens( { definition, tokens } ) {
        if( definition[ 'header' ][ 'type' ] === 'login' ) {
            const { status, findings, errors, store } = tokens
                .openStore( { 'create': false } )
            if( status === false ) { return { 'status': false, 'failed': this.#failWith( { findings, errors } ), 'serverParams': null } }
            store.close()
            const { name: login, params } = definition[ 'login' ]
            const { status: s2, finding } = tokens
                .envValues( { 'references': [ params[ 'clientId' ], params[ 'clientSecret' ] ], login } )
            if( s2 === false ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ finding ] } ), 'serverParams': null } }
            return { 'status': true, 'failed': null, 'serverParams': [] }
        }
        const useNames = Workflow
            .#useNames( { definition } )
        const { status, findings, errors, missing } = await tokens
            .serverParams( { 'required': useNames, 'refresh': true } )
        const missingFindings = ( status === false ? [] : missing )
            .map( ( name ) => ( { 'code': 'TOK-E002', 'values': { name } } ) )
        if( status === false || missingFindings.length > 0 ) { return { 'status': false, 'failed': this.#failWith( { 'findings': findings.concat( missingFindings ), errors } ), 'serverParams': null } }
        const values = useNames
            .map( ( name ) => ( { name, 'source': tokens.loginFor( { name } ).login === null ? 'env' : 'store' } ) )
        return { 'status': true, 'failed': null, 'serverParams': values }
    }


    #initialState( { runId, workflowRef, definition, source, values, verification, serverParams } ) {
        const header = definition[ 'header' ]
        const now = this.#now().toISOString()
        return {
            runId,
            'workflow': { 'ref': workflowRef, 'name': header[ 'name' ], 'version': header[ 'version' ], 'type': header[ 'type' ], 'source': source[ 'kind' ], 'sha256': source[ 'sha256' ] },
            'status': 'starting', 'createdAt': now, 'heartbeatAt': now, 'finishedAt': null, 'pid': null,
            'input': values,
            'verification': Object.assign( { 'valid': verification[ 'required' ] ? true : null, 'atEnd': null, 'steps': {}, 'sessionChanges': [] }, verification ),
            'serverParams': { 'checkedAt': now, 'frozenAt': null, 'values': serverParams },
            'steps': definition[ 'steps' ].map( ( step ) => ( { 'id': step[ 'id' ], 'kind': step[ 'kind' ], 'status': 'pending', 'startedAt': null, 'finishedAt': null, 'cache': null, 'error': null } ) ),
            'openActions': [], 'actionCount': 0, 'tasks': {}, 'costUsd': 0,
            'result': null, 'failure': null, 'resumes': [], 'redactions': { 'hits': 0, 'names': [] }, 'notes': []
        }
    }


    #redactor( { tokens } ) {
        const { entries } = this.#environmentManager
            .envEntries()
        const { secrets } = tokens
            .storeSecrets()
        const { redactor } = Redactor
            .create( { 'secrets': entries.concat( secrets ), 'minLength': workflowConfig[ 'redaction' ][ 'minLength' ], 'replacement': workflowConfig[ 'redaction' ][ 'replacement' ] } )
        return { redactor }
    }


    #openRun( { runId, tokens } ) {
        const { status, failed, state } = this
            .#readRun( { runId } )
        if( status === false ) { return { 'status': false, failed, 'state': null, 'store': null, 'redactor': null } }
        const { redactor } = tokens === null
            ? Redactor.create( { 'secrets': this.#environmentManager.envEntries().entries, 'minLength': workflowConfig[ 'redaction' ][ 'minLength' ], 'replacement': workflowConfig[ 'redaction' ][ 'replacement' ] } )
            : this.#redactor( { tokens } )
        const { store } = RunStore
            .open( { 'environmentManager': this.#environmentManager, redactor, runId } )
        return { 'status': true, 'failed': null, state, store, redactor }
    }


    #readRun( { runId } ) {
        const { pause, attempts } = workflowConfig[ 'timing' ][ 'readRetry' ]
        const read = Array
            .from( { 'length': attempts } )
            .reduce( ( found, _, index ) => {
                if( found.status === true ) { return found }
                if( index > 0 ) { Atomics.wait( Workflow.#pauseCell, 0, 0, pause ) }
                return this.#environmentManager
                    .read( { 'profile': 'runState', 'file': `${ runId }/state.json` } )
            }, { 'status': false, 'content': null } )
        if( read.status === false ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E013', 'values': { runId } } ] } ), 'state': null } }
        return { 'status': true, 'failed': null, 'state': read.content }
    }


    #readLog( { runId } ) {
        const { status, content } = this.#environmentManager
            .read( { 'profile': 'runLog', 'file': `${ runId }/progress.log` } )
        const text = status === true ? content : ''
        const complete = text.slice( 0, text.lastIndexOf( '\n' ) + 1 )
        return { 'log': complete }
    }


    async #follow( { runId, offset, next, print, until } ) {
        const { log: read } = this
            .#readLog( { runId } )
        const log = read.length < offset ? read.padEnd( offset ) : read
        const fresh = log
            .slice( offset )
            .split( '\n' )
            .filter( ( line ) => line.length > 0 && Workflow.#wakeKind( { line } ) !== null )
            .map( ( line ) => Workflow.#strip( { line } ) )
        const wanted = next === true ? fresh.slice( 0, 1 ) : fresh
        wanted.forEach( print )
        const ended = wanted.some( ( line ) => line.startsWith( 'DONE ' ) || line.startsWith( 'FAILED ' ) )
        if( ended || ( next === true && wanted.length > 0 ) ) { return { 'ended': true, 'notes': [] } }
        const { status, state } = this
            .#readRun( { runId } )
        const { stale } = status === true ? this.#stale( { state } ) : { 'stale': false }
        if( stale === true ) {
            print( `FAILED ${ runId } ${ this.#codeManager.text( { 'code': 'WFL-E029', 'values': { runId } } ).text }` )
            return { 'ended': true, 'notes': [] }
        }
        if( this.#now().getTime() > until ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'WFL-I030', 'values': { runId } } )
            print( `WATCH ${ runId } ${ entry.text }` )
            return { 'ended': false, 'notes': [ entry ] }
        }
        await this.#sleep( workflowConfig[ 'timing' ][ 'pollMs' ] )
        return this.#follow( { runId, 'offset': log.length, next, print, until } )
    }


    #watchAnswer( { runId, printed, notes } ) {
        const { result } = this
            .#success( { 'code': 'WFL-S050', 'values': { runId }, notes, 'payload': { runId, 'lines': printed } } )
        return { result, 'text': '' }
    }


    #runList() {
        const { status, errors, runs } = RunStore
            .runIds( { 'environmentManager': this.#environmentManager } )
        if( status === false ) { return Workflow.#failed( { errors } ) }
        const items = runs
            .map( ( runId ) => {
                const { state } = this.#readRun( { runId } )
                const { stale } = this.#stale( { state } )
                return { runId, 'workflow': state[ 'workflow' ][ 'name' ], 'state': stale ? 'interrupted' : state[ 'status' ], 'createdAt': state[ 'createdAt' ] }
            } )
        return this.#success( { 'code': 'WFL-S051', 'values': { 'count': items.length }, 'notes': [], 'payload': { 'runs': items } } )
    }


    #stale( { state } ) {
        if( Workflow.#terminal.includes( state[ 'status' ] ) ) { return { 'stale': false } }
        const age = this.#now().getTime() - Date.parse( state[ 'heartbeatAt' ] )
        return { 'stale': age > workflowConfig[ 'timing' ][ 'staleSeconds' ] * 1000 }
    }


    #sameSession( { state, session } ) {
        const verification = state[ 'verification' ]
        if( verification[ 'required' ] === false ) {
            if( session !== null ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E012', 'values': { 'name': state[ 'workflow' ][ 'name' ] } } ] } ) } }
            return { 'status': true, 'failed': null }
        }
        if( session === null ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E011', 'values': { 'name': state[ 'workflow' ][ 'name' ] } } ] } ) } }
        if( session !== verification[ 'sessionId' ] ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E019', 'values': { 'runId': state[ 'runId' ] } } ] } ) } }
        return { 'status': true, 'failed': null }
    }


    #resumeSession( { state, definition, experimental, session, force, runId } ) {
        const verification = state[ 'verification' ]
        if( verification[ 'required' ] === false ) { return this.#sameSession( { state, session } ) }
        if( session === null ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E011', 'values': { 'name': state[ 'workflow' ][ 'name' ] } } ] } ) } }
        if( session !== verification[ 'sessionId' ] ) {
            if( force === false ) { return { 'status': false, 'failed': this.#fail( { 'findings': [ { 'code': 'WFL-E019', 'values': { runId } } ] } ) } }
            verification[ 'sessionChanges' ] = verification[ 'sessionChanges' ].concat( [ { 'from': verification[ 'sessionId' ], 'sessionId': session, 'at': this.#now().toISOString(), 'forced': true } ] )
            verification[ 'sessionId' ] = session
            verification[ 'valid' ] = false
            return { 'status': true, 'failed': null }
        }
        const { status, failed } = this
            .#verifyStart( { definition, experimental, session, 'verb': 'resume', 'reference': runId } )
        return { status, failed }
    }


    static #resumeIndex( { definition, state, from, runId } ) {
        if( definition[ 'header' ][ 'resumable' ] !== true ) { return { 'status': false, 'findings': [ { 'code': 'WFL-E014', 'values': { runId, 'reason': 'the workflow is not resumable' } } ], 'fromIndex': null } }
        const firstOpen = state[ 'steps' ]
            .findIndex( ( step ) => step[ 'status' ] !== 'completed' && step[ 'status' ] !== 'skipped' )
        const fromIndex = from === 'next' ? firstOpen : Number( from ) - 1
        const steps = definition[ 'steps' ]
        const rows = [
            [ firstOpen === -1, 'all steps are completed' ],
            [ fromIndex < 0 || fromIndex >= steps.length, `step ${ from } does not exist` ],
            [ fromIndex > firstOpen && firstOpen !== -1, `steps before ${ fromIndex + 1 } are not all completed` ],
            [ steps.slice( Math.max( fromIndex, 0 ) ).some( ( step ) => step[ 'resumable' ] !== true ), 'a step from there on is not resumable' ]
        ]
        const broken = rows
            .find( ( [ failed ] ) => failed === true )
        if( broken !== undefined ) { return { 'status': false, 'findings': [ { 'code': 'WFL-E014', 'values': { runId, 'reason': broken[ 1 ] } } ], 'fromIndex': null } }
        return { 'status': true, 'findings': [], fromIndex }
    }


    #taskChecks( { state, definition, task, runId } ) {
        const verification = state[ 'verification' ]
        if( verification[ 'required' ] === false ) { return { 'checks': [] } }
        const step = Workflow
            .#stepOf( { definition, 'stepId': task[ 'step' ] } )
        const wanted = step[ 'verification' ][ 'checks' ]
        if( wanted.length === 0 ) { return { 'checks': [] } }
        const { status, errors, main, subagents } = this.#environmentManager
            .sessionFiles( { 'folder': verification[ 'sessionFolder' ], 'sessionId': verification[ 'sessionId' ] } )
        if( status === false ) { return { 'checks': wanted.map( ( check ) => ( { check, 'passed': false, 'detail': errors[ 0 ].text } ) ) } }
        const { subagent } = Session
            .subagentFor( { subagents, 'key': task[ 'key' ], 'prefix': workflowConfig[ 'taskPrefix' ] } )
        const expectModel = Object.hasOwn( task[ 'expect' ], 'model' ) ? task[ 'expect' ][ 'model' ] : null
        const { results } = Session
            .checks( { 'checks': wanted, main, subagent, 'key': task[ 'key' ], 'prefix': workflowConfig[ 'taskPrefix' ], 'prompt': task[ 'prompt' ], runId, 'callId': task[ 'callId' ], expectModel } )
        return { 'checks': results }
    }


    async #runInline( { runId, fromIndex } ) {
        const { result } = await this
            .run( { runId, 'from': fromIndex + 1 } )
        if( result.status === false ) { return { result } }
        const { result: final } = await this
            .result( { runId } )
        return { 'result': Object.assign( {}, final, { 'state': result.state } ) }
    }


    #detach( { runId, args } ) {
        const { path, home } = this.#environmentManager
            .workingFolder()
        const { status, pid, reason } = Detach
            .start( { args, 'cwd': path, home } )
        if( status === false ) { return this.#fail( { 'findings': [ { 'code': 'WFL-E037', 'values': { runId, reason } } ] } ) }
        const { path: runs } = this.#environmentManager
            .location( { 'name': 'runs', 'override': null } )
        const { text: folder } = this.#environmentManager
            .display( { 'path': runs } )
        return this.#success( { 'code': 'WFL-S052', 'values': { runId }, 'notes': [], 'payload': { runId, pid, 'state': 'started', 'progressFile': `${ folder }/${ runId }/progress.log` } } )
    }


    #abort( { state, store, error } ) {
        Object.assign( state, { 'status': 'failed', 'failure': { 'code': error.code, 'text': error.text }, 'finishedAt': this.#now().toISOString(), 'heartbeatAt': this.#now().toISOString() } )
        store.appendLine( { 'line': `FAILED ${ state[ 'runId' ] } ${ error.text }`, 'now': this.#now() } )
        store.writeState( { state } )
        return Workflow.#failed( { 'errors': [ error ] } )
    }


    #stateError( { state } ) {
        const failure = state[ 'failure' ]
        if( failure === null ) {
            return this.#codeManager
                .entry( { 'code': 'WFL-E033', 'values': { 'runId': state[ 'runId' ], 'state': state[ 'status' ] } } )
                .entry
        }
        return { 'code': failure[ 'code' ], 'kind': 'E', 'text': failure[ 'text' ], 'fix': null, 'cause': null }
    }


    #fail( { findings } ) {
        const entries = findings
            .map( ( finding ) => this.#codeManager.entry( finding ).entry )
        return Workflow
            .#failed( { 'errors': entries } )
    }


    #failWith( { findings, errors } ) {
        const entries = findings
            .map( ( finding ) => this.#codeManager.entry( finding ).entry )
            .concat( errors )
        return Workflow
            .#failed( { 'errors': entries } )
    }


    #success( { code, values, notes, payload } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        const result = Object
            .assign( { 'codes': notes.concat( [ entry ] ), 'status': true }, payload )
        return { result }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }


    static #useNames( { definition } ) {
        const names = definition[ 'header' ][ 'tokenAccess' ]
            .filter( ( entry ) => entry[ 'access' ] === 'use' )
            .map( ( entry ) => entry[ 'name' ] )
        return names
    }


    static #stepOf( { definition, stepId } ) {
        return definition[ 'steps' ]
            .find( ( step ) => step[ 'id' ] === stepId )
    }


    static #wakeKind( { line } ) {
        const [ , kind ] = line.split( ' ' )
        return workflowConfig[ 'lines' ][ 'wake' ].includes( kind ) ? kind : null
    }


    static #strip( { line } ) {
        return line
            .split( ' ' )
            .slice( 1 )
            .join( ' ' )
    }
}


export { Workflow }
