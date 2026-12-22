import { workflowConfig } from '../config/workflow.mjs'
import { Answer } from './Answer.mjs'
import { References } from './References.mjs'


class Kinds {
    static async toolCall( { context } ) {
        const { step } = context
        const plain = step[ 'calls' ]
            .map( ( call ) => ( { 'id': call[ 'id' ], 'tool': call[ 'tool' ], 'params': call[ 'params' ] } ) )
        const { value: calls, missing } = context
            .resolve( { 'value': plain } )
        if( missing.length > 0 ) { return Kinds.#fail( { 'code': 'WFL-E022', 'values': { 'step': step[ 'id' ], 'references': missing.join( ', ' ) } } ) }
        const settled = await Promise
            .allSettled( calls.map( ( call ) => context.callTool( { 'tool': call[ 'tool' ], 'params': call[ 'params' ], 'override': {} } ) ) )
        const outcomes = calls
            .map( ( call, index ) => {
                const item = settled[ index ]
                if( item.status === 'rejected' ) { return { 'id': call[ 'id' ], 'status': false, 'content': null, 'error': String( item.reason ) } }
                const { result } = item.value
                if( result[ 'status' ] === true ) { return { 'id': call[ 'id' ], 'status': true, 'content': result[ 'content' ], 'error': null } }
                const reason = result[ 'codes' ]
                    .filter( ( entry ) => entry.kind === 'E' )
                    .map( ( entry ) => entry.text )
                    .join( '; ' )
                return { 'id': call[ 'id' ], 'status': false, 'content': null, 'error': reason }
            } )
        const cost = step[ 'calls' ]
            .reduce( ( sum, call ) => sum + ( Object.hasOwn( call, 'costUsdMax' ) ? call[ 'costUsdMax' ] : 0 ), 0 )
        context.state[ 'costUsd' ] = context.state[ 'costUsd' ] + cost
        const failed = outcomes
            .filter( ( outcome ) => outcome.status === false )
        if( step[ 'onError' ] === 'fail' && failed.length > 0 ) {
            return Kinds.#fail( { 'code': 'WFL-E020', 'values': { 'step': step[ 'id' ], 'calls': failed.map( ( outcome ) => outcome.id ).join( ', ' ), 'reason': failed[ 0 ].error } } )
        }
        const pairs = outcomes
            .map( ( { id, status, content, error } ) => [ id, { status, content, error } ] )
        return { 'status': true, 'output': { 'calls': Object.fromEntries( pairs ) }, 'note': `${ outcomes.length - failed.length } of ${ outcomes.length } calls` }
    }


    static async compute( { context } ) {
        const { step, scope } = context
        const output = await step[ 'handler' ]( { 'input': structuredClone( scope.input ), 'cache': structuredClone( scope.cache ) } )
        const serialized = JSON.stringify( output )
        if( serialized === undefined ) { return Kinds.#fail( { 'code': 'WFL-E027', 'values': { 'step': step[ 'id' ], 'reason': 'handler returned no JSON value' } } ) }
        return { 'status': true, 'output': JSON.parse( serialized ) }
    }


    static async gate( { context } ) {
        const { step, scope, state } = context
        const runners = {
            'equals': ( item ) => {
                const { found, value } = References
                    .lookup( { 'reference': Kinds.#bare( { 'text': item[ 'value' ] } ), scope } )
                return { 'passed': found && value === item[ 'equals' ], 'label': `${ item[ 'value' ] } equals ${ JSON.stringify( item[ 'equals' ] ) }` }
            },
            'evaluate': ( item ) => {
                const output = scope.cache[ item[ 'step' ] ]
                return { 'passed': output !== undefined && output !== null && output[ 'passed' ] === true, 'label': `evaluate ${ item[ 'step' ] }` }
            },
            'money': ( item ) => ( { 'passed': state[ 'costUsd' ] <= item[ 'maxUsd' ], 'label': `money ${ state[ 'costUsd' ] } <= ${ item[ 'maxUsd' ] }` } ),
            'present': ( item ) => {
                const absent = item[ 'values' ]
                    .filter( ( reference ) => {
                        const { found, value } = References
                            .lookup( { 'reference': Kinds.#bare( { 'text': reference } ), scope } )
                        return found === false || value === null
                    } )
                return { 'passed': absent.length === 0, 'label': `present ${ item[ 'values' ].join( ', ' ) }` }
            }
        }
        const checks = step[ 'require' ]
            .map( ( item ) => runners[ item[ 'check' ] ]( item ) )
        const failed = checks
            .filter( ( check ) => check.passed === false )
        if( failed.length > 0 ) { return Kinds.#fail( { 'code': 'WFL-E023', 'values': { 'step': step[ 'id' ], 'checks': failed.map( ( check ) => check.label ).join( '; ' ) } } ) }
        return { 'status': true, 'output': { 'passed': true, 'checks': checks.map( ( check ) => check.label ) } }
    }


    static async user( { context } ) {
        const { step } = context
        const { value: question, missing } = context
            .resolve( { 'value': step[ 'question' ] } )
        if( missing.length > 0 ) { return Kinds.#fail( { 'code': 'WFL-E022', 'values': { 'step': step[ 'id' ], 'references': missing.join( ', ' ) } } ) }
        const deadline = new Date( context.now().getTime() + step[ 'timeoutMinutes' ] * 60000 ).toISOString()
        const { actionId } = context
            .openAction( { 'kind': 'ask-user', 'target': step[ 'id' ], 'details': { question, 'options': step[ 'options' ] }, deadline, 'onOpen': null } )
        const waited = await context
            .waitFor( {
                'check': async () => {
                    const { present, content } = context
                        .readInbox( { 'name': actionId } )
                    return { 'done': present, 'value': present ? content[ 'answer' ] : null }
                },
                deadline
            } )
        context.closeAction( { actionId } )
        const { finding } = Kinds
            .waitFinding( { waited, 'step': step[ 'id' ], actionId, context } )
        if( finding !== null ) { return Kinds.#fail( finding ) }
        return { 'status': true, 'output': { 'answer': waited.value } }
    }


    static async subagents( { context } ) {
        const { step, definition, state, scope } = context
        const renderings = step[ 'calls' ]
            .map( ( call ) => {
                const { value: params, missing: paramsMissing } = References
                    .resolve( { 'value': call[ 'params' ], scope } )
                const callScope = Object
                    .assign( {}, scope, { 'param': params } )
                const { value: rendered, missing: templateMissing } = References
                    .resolve( { 'value': step[ 'task' ][ 'template' ], 'scope': callScope } )
                return { call, params, rendered, 'missing': paramsMissing.concat( templateMissing ) }
            } )
        const missing = renderings
            .flatMap( ( item ) => item.missing )
        if( missing.length > 0 ) { return Kinds.#fail( { 'code': 'WFL-E022', 'values': { 'step': step[ 'id' ], 'references': Array.from( new Set( missing ) ).join( ', ' ) } } ) }
        const verification = definition[ 'header' ][ 'verification' ]
        const tasks = renderings
            .map( ( { call, params, rendered } ) => {
                const key = `${ definition[ 'header' ][ 'name' ] }-${ context.runId }-${ call[ 'id' ] }`
                const { prompt } = Kinds
                    .#prompt( { key, rendered, 'answer': step[ 'task' ][ 'answer' ], 'runId': context.runId, 'callId': call[ 'id' ], verification } )
                return { 'callId': call[ 'id' ], key, prompt, 'step': step[ 'id' ], params, 'expect': call[ 'expect' ], 'timeoutMinutes': call[ 'timeoutMinutes' ], 'status': 'pending', 'actionId': null, 'deadline': null, 'answer': null }
            } )
        tasks
            .forEach( ( task ) => { state[ 'tasks' ][ task.callId ] = task } )
        context.save()
        const limits = definition[ 'header' ][ 'limits' ]
        const parallel = Object.hasOwn( limits, 'maxParallelSubagents' ) ? limits[ 'maxParallelSubagents' ] : tasks.length
        const waited = await context
            .waitFor( { 'check': async () => Kinds.#subagentTick( { context, tasks, parallel } ), 'deadline': null } )
        tasks
            .filter( ( task ) => task.actionId !== null && task.status === 'open' )
            .forEach( ( task ) => context.closeAction( { 'actionId': task.actionId } ) )
        const { finding } = Kinds
            .waitFinding( { waited, 'step': step[ 'id' ], 'actionId': waited.value === null ? '-' : waited.value.actionId, context } )
        if( finding !== null ) { return Kinds.#fail( finding ) }
        const answerPairs = tasks
            .map( ( task ) => [ task.callId, task.answer ] )
        const output = { 'answers': Object.fromEntries( answerPairs ) }
        if( Object.hasOwn( step[ 'task' ], 'compareField' ) ) {
            const { agreed, majority } = Kinds
                .#compare( { 'answers': tasks.map( ( task ) => task.answer ), 'field': step[ 'task' ][ 'compareField' ] } )
            Object.assign( output, { agreed, majority } )
        }
        return { 'status': true, output, 'note': `${ tasks.length } of ${ tasks.length } submitted` }
    }


    static async evaluate( { context } ) {
        const { step, scope } = context
        const { status, reason, session } = context
            .sessionView()
        if( status === false ) { return Kinds.#fail( { 'code': 'WFL-E028', 'values': { 'step': step[ 'id' ], 'problems': reason } } ) }
        const pairs = step[ 'reads' ]
            .map( ( read ) => read === 'session:main' ? [ 'main', session[ 'main' ] ] : [ 'subagents', session[ 'subagents' ] ] )
        const output = await step[ 'handler' ]( { 'session': Object.fromEntries( pairs ), 'input': structuredClone( scope.input ), 'cache': structuredClone( scope.cache ), 'runId': context.runId } )
        const { problems } = Answer
            .check( { 'schema': step[ 'output' ], 'value': output, 'path': 'output' } )
        if( problems.length > 0 ) { return Kinds.#fail( { 'code': 'WFL-E028', 'values': { 'step': step[ 'id' ], 'problems': problems.join( '; ' ) } } ) }
        context.recordChecks( { 'callId': null, 'results': [ { 'check': 'custom', 'passed': output[ 'passed' ], 'detail': output[ 'passed' ] ? null : 'evaluation did not pass' } ] } )
        return { 'status': true, output, 'note': output[ 'passed' ] ? 'passed' : 'not passed' }
    }


    static waitFinding( { waited, step, actionId, context } ) {
        const findings = {
            'cancelled': { 'code': 'WFL-E026', 'values': { 'runId': context.runId } },
            'done': null,
            'overrun': { 'code': 'WFL-E025', 'values': { 'minutes': context.definition[ 'header' ][ 'limits' ][ 'runMinutes' ] } },
            'timeout': { 'code': 'WFL-E024', 'values': { step, actionId } }
        }
        if( waited.status === 'done' && waited.value !== null && waited.value[ 'late' ] === true ) {
            return { 'finding': { 'code': 'WFL-E024', 'values': { step, actionId } } }
        }
        return { 'finding': findings[ waited.status ] }
    }


    static async #subagentTick( { context, tasks, parallel } ) {
        const now = context.now()
        tasks
            .filter( ( task ) => task.status === 'open' )
            .forEach( ( task ) => {
                const { present, content } = context
                    .readInbox( { 'name': task.actionId } )
                if( present === false ) { return }
                task.status = 'submitted'
                task.submittedAt = now.toISOString()
                task.answer = content[ 'answer' ]
                context.state[ 'tasks' ][ task.callId ] = task
                context.recordChecks( { 'callId': task.callId, 'results': content[ 'checks' ] } )
                context.closeAction( { 'actionId': task.actionId } )
                const submitted = tasks.filter( ( item ) => item.status === 'submitted' ).length
                context.progress( { 'text': `${ submitted } of ${ tasks.length } submitted` } )
            } )
        const late = tasks
            .find( ( task ) => task.status === 'open' && Date.parse( task.deadline ) < now.getTime() )
        if( late !== undefined ) { return { 'done': true, 'value': { 'late': true, 'actionId': late.actionId } } }
        const openCount = tasks
            .filter( ( task ) => task.status === 'open' )
            .length
        tasks
            .filter( ( task ) => task.status === 'pending' )
            .slice( 0, Math.max( 0, parallel - openCount ) )
            .forEach( ( task ) => {
                const deadline = new Date( now.getTime() + task.timeoutMinutes * 60000 ).toISOString()
                const onOpen = ( { actionId } ) => {
                    Object.assign( task, { 'status': 'open', actionId, deadline, 'openedAt': now.toISOString() } )
                    context.state[ 'tasks' ][ task.callId ] = task
                }
                context
                    .openAction( { 'kind': 'spawn-agent', 'target': task.callId, 'details': { 'key': task.key, 'params': task.params }, deadline, onOpen } )
            } )
        const done = tasks.every( ( task ) => task.status === 'submitted' )
        return { done, 'value': null }
    }


    static #prompt( { key, rendered, answer, runId, callId, verification } ) {
        const session = verification === true ? ' --session "$CLAUDE_CODE_SESSION_ID"' : ''
        const lines = [
            `${ workflowConfig[ 'taskPrefix' ] }${ key }`,
            '',
            rendered,
            '',
            `Answer as JSON matching this schema: ${ JSON.stringify( answer ) }`,
            `Submit it with: flowmcp workflow submit ${ runId } ${ callId } '<json>'${ session }`,
            `After the submit, reply only: submitted ${ key }`
        ]
        return { 'prompt': lines.join( '\n' ) }
    }


    static #compare( { answers, field } ) {
        const values = answers
            .map( ( answer ) => answer !== null && typeof answer === 'object' ? JSON.stringify( answer[ field ] ) : JSON.stringify( null ) )
        const counts = values
            .reduce( ( acc, value ) => Object.assign( acc, { [ value ]: ( Object.hasOwn( acc, value ) ? acc[ value ] : 0 ) + 1 } ), {} )
        const [ top ] = Object
            .entries( counts )
            .sort( ( a, b ) => b[ 1 ] - a[ 1 ] )
        const agreed = Object.keys( counts ).length === 1
        const majority = top[ 1 ] * 2 > values.length ? JSON.parse( top[ 0 ] ) : null
        return { agreed, majority }
    }


    static #bare( { text } ) {
        return text.replace( /^\{\{/, '' ).replace( /\}\}$/, '' )
    }


    static #fail( finding ) {
        return { 'status': false, finding, 'output': null }
    }
}


export { Kinds }
