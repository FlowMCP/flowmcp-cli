import { workflowConfig } from '../config/workflow.mjs'
import { Call } from '../modules/Call.mjs'
import { Kinds } from './Kinds.mjs'
import { LoginKinds } from './LoginKinds.mjs'
import { References } from './References.mjs'
import { RunStore } from './RunStore.mjs'
import { Session } from './Session.mjs'


class Engine {
    static #commandLimit = 60
    #environmentManager
    #codeManager
    #definition
    #store
    #redactor
    #tokens
    #state
    #frozen
    #slots
    #now
    #sleep
    #deadline
    #heartbeat
    #finish


    constructor( { environmentManager, codeManager, definition, store, redactor, tokens, state, frozen, finish, now, sleep } ) {
        this.#finish = finish
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#definition = definition
        this.#store = store
        this.#redactor = redactor
        this.#tokens = tokens
        this.#state = state
        this.#frozen = frozen
        this.#slots = new Map()
        this.#now = now
        this.#sleep = sleep
        this.#deadline = null
        this.#heartbeat = null
    }


    static create( { environmentManager, codeManager, definition, store, redactor, tokens, state, frozen, finish, now, sleep } ) {
        const engine = new Engine( { environmentManager, codeManager, definition, store, redactor, tokens, state, frozen, finish, now, sleep } )
        return { engine }
    }


    async run( { fromIndex, pid } ) {
        const runMinutes = this.#definition[ 'header' ][ 'limits' ][ 'runMinutes' ]
        this.#deadline = this.#now().getTime() + runMinutes * 60000
        this.#state[ 'status' ] = 'running'
        this.#state[ 'pid' ] = pid
        const resumed = fromIndex > 0 || this.#state[ 'resumes' ].length > 0
        this.#line( { 'text': resumed ? `RUN ${ this.#state[ 'runId' ] } resumed at step ${ fromIndex + 1 }` : `RUN ${ this.#state[ 'runId' ] } started ${ this.#definition[ 'header' ][ 'name' ] } ${ this.#definition[ 'header' ][ 'version' ] }` } )
        this.#save()
        this.#heartbeat = setInterval( () => this.#save(), workflowConfig[ 'timing' ][ 'heartbeatSeconds' ] * 1000 )
        const { cache } = this
            .#cacheBefore( { fromIndex } )
        const steps = this.#definition[ 'steps' ]
        const outcome = await steps
            .reduce( async ( previous, step, index ) => {
                const done = await previous
                if( done.stopped === true || index < fromIndex ) { return done }
                return this.#runStep( { step, index, 'scope': { 'input': this.#state[ 'input' ], cache } } )
            }, Promise.resolve( { 'stopped': false, 'finding': null } ) )
        clearInterval( this.#heartbeat )
        if( outcome.stopped === true ) { return this.#finishFailed( { 'finding': outcome.finding } ) }
        return await this.#finishDone( { cache } )
    }


    #cacheBefore( { fromIndex } ) {
        const cache = {}
        this.#definition[ 'steps' ]
            .slice( 0, fromIndex )
            .forEach( ( step, index ) => {
                const entry = this.#state[ 'steps' ][ index ]
                if( entry[ 'status' ] !== 'completed' ) { return }
                const { status, content } = this.#store
                    .readStep( { 'position': index + 1, 'stepId': step[ 'id' ] } )
                if( status === true ) { cache[ step[ 'id' ] ] = content[ 'output' ] }
            } )
        return { cache }
    }


    async #runStep( { step, index, scope } ) {
        const entry = this.#state[ 'steps' ][ index ]
        const total = this.#definition[ 'steps' ].length
        const label = `STEP ${ index + 1 }/${ total } ${ step[ 'id' ] }`
        if( this.#cancelled() ) { return { 'stopped': true, 'finding': { 'code': 'WFL-E026', 'values': { 'runId': this.#state[ 'runId' ] } } } }
        if( this.#now().getTime() > this.#deadline ) { return { 'stopped': true, 'finding': { 'code': 'WFL-E025', 'values': { 'minutes': this.#definition[ 'header' ][ 'limits' ][ 'runMinutes' ] } } } }
        if( Object.hasOwn( step, 'when' ) ) {
            const { found, value } = References
                .lookup( { 'reference': step[ 'when' ][ 'value' ].replace( /^\{\{|\}\}$/g, '' ), scope } )
            if( found === false || value !== step[ 'when' ][ 'equals' ] ) {
                Object.assign( entry, { 'status': 'skipped', 'finishedAt': this.#now().toISOString() } )
                this.#lineFor( { step, 'text': `${ label }: skipped` } )
                this.#save()
                return { 'stopped': false, 'finding': null }
            }
        }
        Object.assign( entry, { 'status': 'running', 'startedAt': this.#now().toISOString(), 'error': null } )
        this.#lineFor( { step, 'text': `${ label }: start` } )
        this.#save()
        const context = this.#context( { step, index, scope } )
        const runner = Object.hasOwn( Kinds, step[ 'kind' ] ) ? Kinds[ step[ 'kind' ] ] : LoginKinds[ step[ 'kind' ] ]
        const result = await runner( { context } )
            .catch( ( thrown ) => ( { 'status': false, 'finding': { 'code': 'WFL-E027', 'values': { 'step': step[ 'id' ], 'reason': thrown instanceof Error ? thrown.message : String( thrown ) } }, 'output': null } ) )
        if( result.status === false ) {
            const { entry: failed } = this.#codeManager
                .entry( result.finding )
            Object.assign( entry, { 'status': 'failed', 'finishedAt': this.#now().toISOString(), 'error': failed.text } )
            this.#lineFor( { step, 'text': `${ label }: failed` } )
            this.#save()
            return { 'stopped': true, 'finding': result.finding }
        }
        scope.cache[ step[ 'id' ] ] = result.output
        const { file } = RunStore
            .stepFile( { 'position': index + 1, 'stepId': step[ 'id' ] } )
        this.#store.writeStep( { 'position': index + 1, 'stepId': step[ 'id' ], 'content': { 'stepId': step[ 'id' ], 'kind': step[ 'kind' ], 'output': result.output, 'finishedAt': this.#now().toISOString() } } )
        Object.assign( entry, { 'status': 'completed', 'finishedAt': this.#now().toISOString(), 'cache': file } )
        this.#lineFor( { step, 'text': `${ label }: ok${ result.note === undefined ? '' : ` (${ result.note })` }` } )
        this.#save()
        return { 'stopped': false, 'finding': null }
    }


    #context( { step, index, scope } ) {
        const context = {
            step, index, scope,
            'definition': this.#definition,
            'runId': this.#state[ 'runId' ],
            'state': this.#state,
            'slots': this.#slots,
            'redactor': this.#redactor,
            'tokens': this.#tokens,
            'environmentManager': this.#environmentManager,
            'now': () => this.#now(),
            'resolve': ( { value } ) => References.resolve( { value, scope } ),
            'line': ( { text } ) => this.#line( { text } ),
            'progress': ( { text } ) => this.#lineFor( { step, 'text': `STEP ${ index + 1 }/${ this.#definition[ 'steps' ].length } ${ step[ 'id' ] }: ${ text }` } ),
            'openAction': ( { kind, target, details, deadline, onOpen } ) => this.#openAction( { step, kind, target, details, deadline, onOpen } ),
            'closeAction': ( { actionId } ) => this.#closeAction( { actionId } ),
            'waitFor': ( { check, deadline } ) => this.#waitFor( { check, deadline } ),
            'readInbox': ( { name } ) => this.#store.readInbox( { name } ),
            'cancelled': () => this.#cancelled(),
            'callTool': ( { tool, params, override } ) => this.#callTool( { tool, params, override } ),
            'recordChecks': ( { callId, results } ) => this.#recordChecks( { step, callId, results } ),
            'sessionView': () => this.#sessionView( { 'files': this.#readSession().files } ),
            'save': () => this.#save()
        }
        return context
    }


    #openAction( { step, kind, target, details, deadline, onOpen } ) {
        this.#state[ 'actionCount' ] = this.#state[ 'actionCount' ] + 1
        const actionId = `a-${ String( this.#state[ 'actionCount' ] ).padStart( 2, '0' ) }`
        this.#state[ 'openActions' ].push( { 'id': actionId, kind, 'step': step[ 'id' ], target, details, 'since': this.#now().toISOString(), deadline } )
        this.#state[ 'status' ] = 'waiting'
        if( onOpen !== null ) { onOpen( { actionId } ) }
        this.#line( { 'text': `ACTION ${ actionId } ${ kind } ${ target }` } )
        this.#save()
        return { actionId }
    }


    #closeAction( { actionId } ) {
        this.#state[ 'openActions' ] = this.#state[ 'openActions' ]
            .filter( ( action ) => action[ 'id' ] !== actionId )
        this.#state[ 'status' ] = this.#state[ 'openActions' ].length === 0 ? 'running' : 'waiting'
        this.#save()
        return { 'closed': true }
    }


    async #waitFor( { check, deadline } ) {
        const result = await check()
        if( result.done === true ) { return { 'status': 'done', 'value': result.value } }
        if( this.#cancelled() ) { return { 'status': 'cancelled', 'value': null } }
        const now = this.#now().getTime()
        if( now > this.#deadline ) { return { 'status': 'overrun', 'value': null } }
        if( deadline !== null && now > Date.parse( deadline ) ) { return { 'status': 'timeout', 'value': result.value } }
        await this.#sleep( workflowConfig[ 'timing' ][ 'pollMs' ] )
        return this.#waitFor( { check, deadline } )
    }


    async #callTool( { tool, params, override } ) {
        const call = new Call( { 'codeManager': this.#codeManager, 'environmentManager': this.#frozenEnvironment( { override } ) } )
        const { result } = await call
            .callTool( { 'toolName': tool, 'jsonArgs': params, 'noCache': true, 'refresh': false } )
        return { result }
    }


    #frozenEnvironment( { override } ) {
        const environmentManager = this.#environmentManager
        const values = Object
            .assign( {}, this.#frozen, override )
        const allowed = this.#definition[ 'header' ][ 'tokenAccess' ]
            .filter( ( entry ) => entry[ 'access' ] === 'use' )
            .map( ( entry ) => entry[ 'name' ] )
            .concat( Object.keys( override ) )
        const codeManager = this.#codeManager
        const serverParams = ( { required } ) => {
            const denied = required
                .filter( ( name ) => allowed.includes( name ) === false )
            if( denied.length > 0 ) {
                const { entry } = codeManager
                    .entry( { 'code': 'WFL-E021', 'values': { 'tokens': denied.join( ', ' ) } } )
                return { 'status': false, 'errors': [ entry ], 'missing': required, 'serverParams': {}, 'sources': {} }
            }
            const present = required
                .filter( ( name ) => Object.hasOwn( values, name ) )
            const pairs = present
                .map( ( name ) => [ name, values[ name ] ] )
            return { 'status': true, 'errors': [], 'missing': required.filter( ( name ) => present.includes( name ) === false ), 'serverParams': Object.fromEntries( pairs ), 'sources': { 'global': 'frozen at start', 'local': null } }
        }
        const setting = ( { key } ) => key === 'experimental' ? { 'value': null } : environmentManager.setting( { key } )
        const proxy = new Proxy( environmentManager, {
            'get': ( target, name ) => {
                if( name === 'serverParams' ) { return serverParams }
                if( name === 'setting' ) { return setting }
                const value = Reflect.get( target, name )
                return typeof value === 'function' ? value.bind( target ) : value
            }
        } )
        return proxy
    }


    #recordChecks( { step, callId, results } ) {
        const verification = this.#state[ 'verification' ]
        const current = Object.hasOwn( verification[ 'steps' ], step[ 'id' ] ) ? verification[ 'steps' ][ step[ 'id' ] ] : { 'checks': step[ 'verification' ][ 'checks' ], 'results': [] }
        const tagged = results
            .map( ( result ) => Object.assign( { callId }, result ) )
        current[ 'results' ] = current[ 'results' ].concat( tagged )
        verification[ 'steps' ][ step[ 'id' ] ] = current
        this.#save()
        return { 'recorded': tagged.length }
    }


    #readSession() {
        const verification = this.#state[ 'verification' ]
        const files = this.#environmentManager
            .sessionFiles( { 'folder': verification[ 'sessionFolder' ], 'sessionId': verification[ 'sessionId' ] } )
        return { files }
    }


    #sessionView( { files } ) {
        const harness = this.#definition[ 'header' ][ 'harness' ][ 'name' ]
        const { status, errors, main, subagents } = files
        if( status === false ) { return { 'status': false, 'reason': errors[ 0 ].text, 'session': null, harness } }
        const { session } = Session
            .view( { main, subagents } )
        return { 'status': true, 'reason': null, session, harness }
    }


    #agentUsage( { files } ) {
        const { status, main, subagents } = files
        if( status === false ) { return { 'usage': null, 'commands': null } }
        const prefix = workflowConfig[ 'taskPrefix' ]
        const rows = Object
            .values( this.#state[ 'tasks' ] )
            .map( ( task ) => ( { 'callId': task[ 'callId' ], 'step': task[ 'step' ], 'subagent': Session.subagentFor( { subagents, 'key': task[ 'key' ], prefix } ).subagent } ) )
            .filter( ( row ) => row.subagent !== null )
            .map( ( row ) => Object.assign( { 'callId': row.callId, 'step': row.step, 'agentId': Session.agentIdOf( { 'name': row.subagent.name } ).agentId }, Session.usageOf( { 'text': row.subagent.text } ).usage ) )
        const { commands } = Session
            .commandsOf( { 'text': main.text, 'from': this.#state[ 'createdAt' ], 'to': this.#now().toISOString(), 'limit': Engine.#commandLimit } )
        const { total } = Engine
            .#usageTotal( { rows } )
        const stepIds = Array
            .from( new Set( rows.map( ( row ) => row.step ) ) )
        const steps = Object
            .fromEntries( stepIds.map( ( stepId ) => [ stepId, Engine.#usageTotal( { 'rows': rows.filter( ( row ) => row.step === stepId ) } ).total ] ) )
        const tasks = rows
            .map( ( row ) => ( { 'callId': row.callId, 'step': row.step, 'agentId': row.agentId, 'turns': row.turns, 'startContext': row.startContext, 'endContext': row.endContext, 'inputTokens': row.inputTokens, 'outputTokens': row.outputTokens, 'cacheReadTokens': row.cacheReadTokens, 'cacheWriteTokens': row.cacheWriteTokens } ) )
        const usage = Object
            .assign( total, { steps, tasks } )
        return { usage, commands }
    }


    static #usageTotal( { rows } ) {
        const sum = ( field ) => rows
            .reduce( ( total, row ) => total + row[ field ], 0 )
        const models = Array
            .from( new Set( rows.flatMap( ( row ) => row.models ) ) )
            .sort()
        const total = { 'agents': rows.length, 'inputTokens': sum( 'inputTokens' ), 'outputTokens': sum( 'outputTokens' ), 'cacheReadTokens': sum( 'cacheReadTokens' ), 'cacheWriteTokens': sum( 'cacheWriteTokens' ), models }
        return { total }
    }


    async #finishDone( { cache } ) {
        const verification = this.#state[ 'verification' ]
        if( verification[ 'required' ] === true ) {
            const { files } = this
                .#readSession()
            const { passed, reasons } = this
                .#verifyAtEnd( { files } )
            verification[ 'atEnd' ] = { 'check': 'session-validated', 'status': passed ? 'passed' : 'failed', reasons, 'at': this.#now().toISOString() }
            verification[ 'valid' ] = passed && verification[ 'valid' ] !== false
            this.#line( { 'text': `VERIFY session-validated ${ passed ? 'passed' : 'failed' }` } )
            const { usage, commands } = this
                .#agentUsage( { files } )
            this.#state[ 'usage' ] = usage
            this.#state[ 'commands' ] = commands
        }
        const resultStep = this.#definition[ 'result' ]
        const output = resultStep === null ? cache[ this.#definition[ 'steps' ][ this.#definition[ 'steps' ].length - 1 ][ 'id' ] ] : cache[ resultStep[ 'step' ] ]
        this.#state[ 'result' ] = {
            'output': output === undefined ? null : output,
            'verification': verification[ 'required' ] === true ? { 'valid': verification[ 'valid' ], 'atEnd': verification[ 'atEnd' ][ 'status' ] } : null,
            'redactions': this.#redactor.hits()
        }
        this.#state[ 'finishedAt' ] = this.#now().toISOString()
        if( this.#finish !== null ) {
            const { status, entry, measurement } = await this.#finish( { 'state': this.#state } )
            if( status === false ) { return this.#finishWith( { entry } ) }
            this.#state[ 'measurement' ] = measurement
        }
        this.#state[ 'status' ] = 'completed'
        this.#line( { 'text': `DONE ${ this.#state[ 'runId' ] }` } )
        this.#save()
        return { 'status': 'completed' }
    }


    #finishWith( { entry } ) {
        this.#state[ 'status' ] = 'failed'
        this.#state[ 'failure' ] = { 'code': entry.code, 'text': entry.text }
        this.#state[ 'openActions' ] = []
        this.#line( { 'text': `FAILED ${ this.#state[ 'runId' ] } ${ entry.text }` } )
        this.#save()
        return { 'status': 'failed' }
    }


    #finishFailed( { finding } ) {
        const { entry } = this.#codeManager
            .entry( finding )
        const cancelled = finding[ 'code' ] === 'WFL-E026'
        this.#state[ 'status' ] = cancelled ? 'cancelled' : 'failed'
        this.#state[ 'failure' ] = { 'code': entry.code, 'text': entry.text }
        this.#state[ 'openActions' ] = []
        this.#state[ 'finishedAt' ] = this.#now().toISOString()
        this.#line( { 'text': `FAILED ${ this.#state[ 'runId' ] } ${ entry.text }` } )
        this.#save()
        return { 'status': this.#state[ 'status' ] }
    }


    #verifyAtEnd( { files } ) {
        const verification = this.#state[ 'verification' ]
        const { status, reason, session } = this
            .#sessionView( { files } )
        const { records } = this
            .#recheck( { verification, files } )
        verification[ 'steps' ] = records
        const stepReasons = Object
            .entries( records )
            .flatMap( ( [ stepId, record ] ) => record[ 'results' ]
                .filter( ( result ) => result[ 'passed' ] === false )
                .map( ( result ) => `${ stepId }${ result[ 'callId' ] === null ? '' : `/${ result[ 'callId' ] }` }: ${ result[ 'check' ] } ${ result[ 'detail' ] }` ) )
        const sessionReasons = status === false ? [ reason ] : []
        const changes = verification[ 'sessionChanges' ]
            .filter( ( change ) => change[ 'forced' ] === true )
            .map( ( change ) => `session changed to ${ change[ 'sessionId' ] } with --force` )
        const reasons = sessionReasons.concat( stepReasons, changes )
        return { 'passed': reasons.length === 0 && session !== null, reasons }
    }


    #recheck( { verification, files } ) {
        const { status, main, subagents } = files
        if( status === false ) { return { 'records': verification[ 'steps' ] } }
        const tasks = this.#state[ 'tasks' ]
        const prefix = workflowConfig[ 'taskPrefix' ]
        const runId = this.#state[ 'runId' ]
        const pairs = Object
            .entries( verification[ 'steps' ] )
            .map( ( [ stepId, record ] ) => {
                const results = record[ 'results' ]
                    .map( ( result ) => {
                        const callId = result[ 'callId' ]
                        if( callId === null || !Object.hasOwn( tasks, callId ) ) { return result }
                        const task = tasks[ callId ]
                        const expectModel = task[ 'expect' ] !== null && typeof task[ 'expect' ] === 'object' && Object.hasOwn( task[ 'expect' ], 'model' ) ? task[ 'expect' ][ 'model' ] : null
                        const { subagent } = Session
                            .subagentFor( { subagents, 'key': task[ 'key' ], prefix } )
                        const { results: fresh } = Session
                            .checks( { 'checks': [ result[ 'check' ] ], main, subagent, 'key': task[ 'key' ], prefix, 'prompt': task[ 'prompt' ], runId, callId, expectModel } )
                        return Object.assign( { callId }, fresh[ 0 ] )
                    } )
                return [ stepId, Object.assign( {}, record, { results } ) ]
            } )
        return { 'records': Object.fromEntries( pairs ) }
    }


    #cancelled() {
        const { present } = this.#store
            .hasInbox( { 'name': `cancel-${ this.#state[ 'resumes' ].length }` } )
        return present
    }


    #line( { text } ) {
        this.#store.appendLine( { 'line': text, 'now': this.#now() } )
        return { 'written': true }
    }


    #lineFor( { step, text } ) {
        if( step[ 'progress' ] === 'silent' ) { return { 'written': false } }
        return this.#line( { text } )
    }


    #save() {
        this.#state[ 'heartbeatAt' ] = this.#now().toISOString()
        this.#state[ 'redactions' ] = this.#redactor.hits()
        this.#store.writeState( { 'state': this.#state } )
        return { 'saved': true }
    }
}


export { Engine }
