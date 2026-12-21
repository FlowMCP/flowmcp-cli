import { Answer } from './Answer.mjs'


class Definition {
    static #topKeys = [ 'header', 'input', 'result', 'steps' ]
    static #tokenName = /^[A-Z][A-Z0-9_]*$/
    static #toolId = /^([a-z][a-z0-9-]*:)?[a-z][a-z0-9-]*\/tool\/[A-Za-z][A-Za-z0-9_-]*$/
    static #envReference = /^\{\{env:[A-Z][A-Z0-9_]*\}\}$/
    static #providerUrl = /^(https:\/\/[^\s]+|http:\/\/(127\.0\.0\.1|localhost)(:[0-9]{2,5})?(\/[^\s]*)?)$/
    static #kindKeys = {
        'commit': [],
        'compute': [ 'handler' ],
        'evaluate': [ 'reads', 'handler', 'output' ],
        'exchange': [],
        'gate': [ 'require', 'onFail' ],
        'receive': [ 'route' ],
        'subagents': [ 'task', 'calls' ],
        'toolCall': [ 'calls', 'onError' ],
        'user': [ 'question', 'options', 'timeoutMinutes' ],
        'verify': []
    }


    static check( { workflow, source, workflowConfig } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        if( isObject( workflow ) === false || isObject( workflow[ 'header' ] ) === false ) {
            return Definition.#answer( { 'findings': [ Definition.#problem( { 'name': '?', 'problem': 'export const workflow = { header, input, steps, result } is missing' } ) ], workflow } )
        }
        const header = workflow[ 'header' ]
        const name = typeof header[ 'name' ] === 'string' ? header[ 'name' ] : '?'
        const unknownTop = Object
            .keys( workflow )
            .filter( ( key ) => Definition.#topKeys.includes( key ) === false && ( source === 'template' && key === 'login' ) === false )
            .map( ( key ) => Definition.#problem( { name, 'problem': `unknown key '${ key }' (allowed: ${ Definition.#topKeys.join( ', ' ) })` } ) )
        const { findings: headerFindings } = Definition
            .#headerFindings( { header, name, source, workflowConfig } )
        if( headerFindings.length > 0 ) { return Definition.#answer( { 'findings': unknownTop.concat( headerFindings ), workflow } ) }
        const { findings: inputFindings } = Definition
            .#inputFindings( { 'input': workflow[ 'input' ], name, workflowConfig } )
        const { findings: stepFindings } = Definition
            .#stepsFindings( { 'steps': workflow[ 'steps' ], header, name, workflowConfig } )
        const { findings: resultFindings } = Definition
            .#resultFindings( { workflow, name, source } )
        return Definition
            .#answer( { 'findings': unknownTop.concat( inputFindings, stepFindings, resultFindings ), workflow } )
    }


    static fromTemplate( { loginName, entry, oauthConfig, workflowConfig } ) {
        const supported = oauthConfig[ 'supported' ]
        if( supported.includes( entry[ 'template' ] ) === false ) {
            return { 'status': false, 'findings': [ { 'code': 'OAU-E001', 'values': { 'login': loginName, 'template': entry[ 'template' ], 'supported': supported.join( ', ' ) } } ], 'definition': null }
        }
        const template = oauthConfig[ 'templates' ][ entry[ 'template' ] ]
        const { findings, params, sources } = Definition
            .#templateParams( { loginName, 'given': entry[ 'params' ], template, oauthConfig } )
        if( findings.length > 0 ) { return { 'status': false, findings, 'definition': null } }
        const workflow = {
            'header': Object.assign( {
                'format': workflowConfig[ 'format' ],
                'formatVersion': workflowConfig[ 'formatVersions' ][ 0 ],
                'name': `login-${ loginName }`,
                'version': template[ 'version' ],
                'description': template[ 'description' ],
                'tokenAccess': [ { 'name': params[ 'provides' ], 'access': 'write' } ]
            }, template[ 'header' ] ),
            'input': [],
            'steps': template[ 'steps' ].map( ( step ) => Object.assign( {}, step ) ),
            'result': null,
            'login': { 'name': loginName, 'template': entry[ 'template' ], params, sources }
        }
        return Definition
            .check( { workflow, 'source': 'template', workflowConfig } )
    }


    static #answer( { findings, workflow } ) {
        if( findings.length > 0 ) { return { 'status': false, findings, 'definition': null } }
        return { 'status': true, 'findings': [], 'definition': workflow }
    }


    static #problem( { name, problem } ) {
        return { 'code': 'WFL-E005', 'values': { name, problem } }
    }


    static #headerFindings( { header, name, source, workflowConfig } ) {
        const fields = workflowConfig[ 'headerFields' ]
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const missing = fields
            .filter( ( key ) => Object.hasOwn( header, key ) === false )
            .map( ( key ) => Definition.#problem( { name, 'problem': `header.${ key } is required` } ) )
        const unknown = Object
            .keys( header )
            .filter( ( key ) => fields.includes( key ) === false )
            .map( ( key ) => Definition.#problem( { name, 'problem': `unknown header key '${ key }'` } ) )
        if( missing.length > 0 || unknown.length > 0 ) { return { 'findings': missing.concat( unknown ) } }
        const harness = header[ 'harness' ]
        const harnessNamed = isObject( harness ) && Object.keys( harness ).join( ',' ) === 'name' && Object.hasOwn( workflowConfig[ 'harnesses' ], harness[ 'name' ] )
        const rows = [
            [ header[ 'format' ] !== workflowConfig[ 'format' ], `header.format must be '${ workflowConfig[ 'format' ] }'` ],
            [ workflowConfig[ 'formatVersions' ].includes( header[ 'formatVersion' ] ) === false, `header.formatVersion must be one of ${ workflowConfig[ 'formatVersions' ].join( ', ' ) }` ],
            [ typeof header[ 'name' ] !== 'string' || new RegExp( workflowConfig[ 'namePattern' ] ).test( header[ 'name' ] ) === false, 'header.name must be lower case with dashes' ],
            [ typeof header[ 'version' ] !== 'string' || header[ 'version' ].length === 0, 'header.version must be a text' ],
            [ typeof header[ 'description' ] !== 'string' || header[ 'description' ].length === 0, 'header.description must be a text' ],
            [ workflowConfig[ 'types' ].includes( header[ 'type' ] ) === false, `header.type must be one of ${ workflowConfig[ 'types' ].join( ', ' ) }` ],
            [ typeof header[ 'verification' ] !== 'boolean', 'header.verification must be true or false' ],
            [ typeof header[ 'resumable' ] !== 'boolean', 'header.resumable must be true or false' ],
            [ harness !== 'any' && harnessNamed === false, `header.harness must be 'any' or { name } with one of ${ Object.keys( workflowConfig[ 'harnesses' ] ).join( ', ' ) }` ],
            [ header[ 'verification' ] === true && harnessNamed === false, 'header.verification true needs a named harness' ]
        ]
        const plain = rows
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , problem ] ) => Definition.#problem( { name, problem } ) )
        const { findings: limitFindings } = Definition
            .#limitFindings( { 'limits': header[ 'limits' ], name, workflowConfig } )
        const { findings: accessFindings } = Definition
            .#accessFindings( { 'tokenAccess': header[ 'tokenAccess' ], name, source, workflowConfig } )
        const typed = [
            [ header[ 'type' ] === 'benchmark' && header[ 'verification' ] !== true, { 'code': 'WFL-E006', 'values': { name } } ],
            [ header[ 'type' ] === 'login' && source !== 'template', Definition.#problem( { name, 'problem': 'type login comes only from the login templates of the CLI' } ) ]
        ]
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , finding ] ) => finding )
        return { 'findings': plain.concat( limitFindings, accessFindings, typed ) }
    }


    static #limitFindings( { limits, name, workflowConfig } ) {
        if( limits === null || typeof limits !== 'object' || Array.isArray( limits ) ) {
            return { 'findings': [ Definition.#problem( { name, 'problem': 'header.limits must be an object with runMinutes' } ) ] }
        }
        const spec = workflowConfig[ 'limits' ]
        const unknown = Object
            .keys( limits )
            .filter( ( key ) => Object.hasOwn( spec, key ) === false )
            .map( ( key ) => Definition.#problem( { name, 'problem': `unknown limit '${ key }' (allowed: ${ Object.keys( spec ).join( ', ' ) })` } ) )
        const missing = Object.hasOwn( limits, 'runMinutes' ) ? [] : [ Definition.#problem( { name, 'problem': 'header.limits.runMinutes is required' } ) ]
        const ranges = Object
            .entries( limits )
            .filter( ( [ key ] ) => Object.hasOwn( spec, key ) )
            .filter( ( [ key, value ] ) => typeof value !== 'number' || value < spec[ key ][ 'min' ] || value > spec[ key ][ 'max' ] )
            .map( ( [ key ] ) => Definition.#problem( { name, 'problem': `header.limits.${ key } must be a number from ${ spec[ key ][ 'min' ] } to ${ spec[ key ][ 'max' ] }` } ) )
        return { 'findings': unknown.concat( missing, ranges ) }
    }


    static #accessFindings( { tokenAccess, name, source, workflowConfig } ) {
        if( Array.isArray( tokenAccess ) === false ) {
            return { 'findings': [ Definition.#problem( { name, 'problem': 'header.tokenAccess must be a list of { name, access }' } ) ] }
        }
        const shape = tokenAccess
            .filter( ( entry ) => entry === null || typeof entry !== 'object' || Object.keys( entry ).sort().join( ',' ) !== 'access,name' || typeof entry[ 'name' ] !== 'string' || Definition.#tokenName.test( entry[ 'name' ] ) === false || workflowConfig[ 'access' ].includes( entry[ 'access' ] ) === false )
            .map( () => Definition.#problem( { name, 'problem': `header.tokenAccess entries need name (UPPER_CASE) and access (${ workflowConfig[ 'access' ].join( ' or ' ) })` } ) )
        if( shape.length > 0 ) { return { 'findings': shape.slice( 0, 1 ) } }
        const names = tokenAccess
            .map( ( entry ) => entry[ 'name' ] )
        const doubled = names
            .filter( ( item, index ) => names.indexOf( item ) !== index )
            .map( ( item ) => Definition.#problem( { name, 'problem': `header.tokenAccess names '${ item }' twice` } ) )
        const writes = tokenAccess
            .filter( ( entry ) => entry[ 'access' ] === 'write' && source !== 'template' )
            .map( ( entry ) => ( { 'code': 'WFL-E009', 'values': { name, 'token': entry[ 'name' ] } } ) )
        return { 'findings': doubled.concat( writes ) }
    }


    static #inputFindings( { input, name, workflowConfig } ) {
        if( Array.isArray( input ) === false ) { return { 'findings': [ Definition.#problem( { name, 'problem': 'input must be a list' } ) ] } }
        const keyPattern = new RegExp( workflowConfig[ 'idPattern' ] )
        const findings = input
            .filter( ( entry ) => {
                const valid = entry !== null && typeof entry === 'object'
                    && Object.keys( entry ).sort().join( ',' ) === 'description,key,required,type'
                    && typeof entry[ 'key' ] === 'string' && keyPattern.test( entry[ 'key' ] )
                    && workflowConfig[ 'inputTypes' ].includes( entry[ 'type' ] )
                    && typeof entry[ 'required' ] === 'boolean'
                    && typeof entry[ 'description' ] === 'string'
                return valid === false
            } )
            .map( () => Definition.#problem( { name, 'problem': `input entries need key, type (${ workflowConfig[ 'inputTypes' ].join( ', ' ) }), required and description` } ) )
        return { 'findings': findings.slice( 0, 1 ) }
    }


    static #resultFindings( { workflow, name, source } ) {
        if( source === 'template' ) { return { 'findings': [] } }
        const result = workflow[ 'result' ]
        const ids = Array.isArray( workflow[ 'steps' ] ) ? workflow[ 'steps' ].map( ( step ) => step !== null && typeof step === 'object' ? step[ 'id' ] : null ) : []
        const valid = result !== null && typeof result === 'object' && Object.keys( result ).join( ',' ) === 'step' && ids.includes( result[ 'step' ] )
        if( valid ) { return { 'findings': [] } }
        return { 'findings': [ Definition.#problem( { name, 'problem': 'result must be { step: <id of a step> }' } ) ] }
    }


    static #stepsFindings( { steps, header, name, workflowConfig } ) {
        if( Array.isArray( steps ) === false || steps.length === 0 ) { return { 'findings': [ Definition.#problem( { name, 'problem': 'steps must be a non-empty list' } ) ] } }
        const ids = steps
            .map( ( step ) => step !== null && typeof step === 'object' ? step[ 'id' ] : null )
        const doubled = ids
            .filter( ( id, index ) => ids.indexOf( id ) !== index )
            .map( ( id ) => Definition.#problem( { name, 'problem': `step id '${ id }' is used twice` } ) )
        const each = steps
            .flatMap( ( step, index ) => Definition.#stepFindings( { step, index, steps, header, name, workflowConfig } ).findings )
        return { 'findings': doubled.concat( each ) }
    }


    static #stepFindings( { step, index, steps, header, name, workflowConfig } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const label = isObject( step ) && typeof step[ 'id' ] === 'string' ? step[ 'id' ] : `#${ index + 1 }`
        const say = ( problem ) => Definition.#problem( { name, 'problem': `step ${ label }: ${ problem }` } )
        if( isObject( step ) === false || Object.hasOwn( workflowConfig[ 'kinds' ], step[ 'kind' ] ) === false ) {
            return { 'findings': [ say( `kind must be one of ${ Object.keys( workflowConfig[ 'kinds' ] ).join( ', ' ) }` ) ] }
        }
        const kind = workflowConfig[ 'kinds' ][ step[ 'kind' ] ]
        if( kind[ 'types' ].includes( header[ 'type' ] ) === false ) {
            return { 'findings': [ { 'code': 'WFL-E008', 'values': { name, 'step': label, 'kind': step[ 'kind' ], 'type': header[ 'type' ] } } ] }
        }
        const allowed = workflowConfig[ 'stepFields' ]
            .concat( Definition.#kindKeys[ step[ 'kind' ] ], [ 'when' ] )
        const unknown = Object
            .keys( step )
            .filter( ( key ) => allowed.includes( key ) === false )
            .map( ( key ) => say( `unknown key '${ key }'` ) )
        const missing = workflowConfig[ 'stepFields' ]
            .concat( Definition.#kindKeys[ step[ 'kind' ] ] )
            .filter( ( key ) => Object.hasOwn( step, key ) === false )
            .map( ( key ) => say( `${ key } is required` ) )
        if( unknown.length > 0 || missing.length > 0 ) { return { 'findings': unknown.concat( missing ) } }
        const checks = isObject( step[ 'verification' ] ) && Array.isArray( step[ 'verification' ][ 'checks' ] ) ? step[ 'verification' ][ 'checks' ] : null
        const rows = [
            [ typeof step[ 'id' ] !== 'string' || new RegExp( workflowConfig[ 'idPattern' ] ).test( step[ 'id' ] ) === false, say( 'id must be camelCase' ) ],
            [ workflowConfig[ 'progressModes' ].includes( step[ 'progress' ] ) === false, say( `progress must be one of ${ workflowConfig[ 'progressModes' ].join( ', ' ) }` ) ],
            [ typeof step[ 'resumable' ] !== 'boolean', say( 'resumable must be true or false' ) ],
            [ step[ 'resumable' ] === true && kind[ 'resumable' ] === false, say( `kind ${ step[ 'kind' ] } can never be resumed` ) ],
            [ checks === null || Object.keys( step[ 'verification' ] ).join( ',' ) !== 'checks', say( 'verification must be { checks: [ ... ] }' ) ],
            [ checks !== null && checks.some( ( check ) => kind[ 'checks' ].includes( check ) === false ), say( `checks allowed for ${ step[ 'kind' ] }: ${ kind[ 'checks' ].join( ', ' ) || 'none' }` ) ],
            [ Object.hasOwn( step, 'when' ) && ( isObject( step[ 'when' ] ) === false || Object.keys( step[ 'when' ] ).sort().join( ',' ) !== 'equals,value' ), say( 'when must be { value, equals }' ) ]
        ]
        const plain = rows
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , finding ] ) => finding )
        const contradiction = header[ 'verification' ] === false && checks !== null && checks.length > 0
            ? [ { 'code': 'WFL-E007', 'values': { name, 'step': label } } ]
            : []
        const { problems } = Definition
            .#kindProblems( { step, steps, index, header, workflowConfig } )
        return { 'findings': plain.concat( contradiction, problems.map( say ) ) }
    }


    static #kindProblems( { step, steps, index, header, workflowConfig } ) {
        const checkers = {
            'commit': () => [],
            'compute': () => typeof step[ 'handler' ] === 'function' ? [] : [ 'handler must be a function' ],
            'evaluate': () => Definition.#evaluateProblems( { step, header, workflowConfig } ),
            'exchange': () => [],
            'gate': () => Definition.#gateProblems( { step, steps, index, workflowConfig } ),
            'receive': () => typeof step[ 'route' ] === 'string' && step[ 'route' ].startsWith( '/' ) ? [] : [ 'route must start with /' ],
            'subagents': () => Definition.#subagentProblems( { step, workflowConfig } ),
            'toolCall': () => Definition.#toolCallProblems( { step } ),
            'user': () => Definition.#userProblems( { step, workflowConfig } ),
            'verify': () => []
        }
        return { 'problems': checkers[ step[ 'kind' ] ]() }
    }


    static #toolCallProblems( { step } ) {
        const calls = step[ 'calls' ]
        if( Array.isArray( calls ) === false || calls.length === 0 ) { return [ 'calls must be a non-empty list' ] }
        const shape = calls
            .filter( ( call ) => {
                const keys = call !== null && typeof call === 'object' ? Object.keys( call ) : []
                const valid = [ 'id', 'tool', 'params' ].every( ( key ) => keys.includes( key ) )
                    && keys.every( ( key ) => [ 'id', 'tool', 'params', 'costUsdMax' ].includes( key ) )
                    && typeof call[ 'id' ] === 'string'
                    && typeof call[ 'tool' ] === 'string' && Definition.#toolId.test( call[ 'tool' ] )
                    && call[ 'params' ] !== null && typeof call[ 'params' ] === 'object' && Array.isArray( call[ 'params' ] ) === false
                    && ( Object.hasOwn( call, 'costUsdMax' ) === false || ( typeof call[ 'costUsdMax' ] === 'number' && call[ 'costUsdMax' ] >= 0 ) )
                return valid === false
            } )
            .map( () => 'calls need id, tool (<namespace>/tool/<name>), params and optional costUsdMax' )
        const ids = calls
            .map( ( call ) => call !== null && typeof call === 'object' ? call[ 'id' ] : null )
        const doubled = ids
            .filter( ( id, position ) => ids.indexOf( id ) !== position )
            .map( ( id ) => `call id '${ id }' is used twice` )
        const onError = [ 'continue', 'fail' ].includes( step[ 'onError' ] ) ? [] : [ 'onError must be fail or continue' ]
        return shape.slice( 0, 1 ).concat( doubled, onError )
    }


    static #userProblems( { step, workflowConfig } ) {
        const { min, max } = workflowConfig[ 'waitMinutes' ]
        const rows = [
            [ typeof step[ 'question' ] !== 'string' || step[ 'question' ].length === 0, 'question must be a text' ],
            [ Array.isArray( step[ 'options' ] ) === false || step[ 'options' ].length < 2 || step[ 'options' ].some( ( option ) => typeof option !== 'string' ), 'options must be a list of at least two texts' ],
            [ typeof step[ 'timeoutMinutes' ] !== 'number' || step[ 'timeoutMinutes' ] < min || step[ 'timeoutMinutes' ] > max, `timeoutMinutes must be from ${ min } to ${ max }` ]
        ]
        return rows
            .filter( ( [ broken ] ) => broken )
            .map( ( [ , problem ] ) => problem )
    }


    static #subagentProblems( { step, workflowConfig } ) {
        const task = step[ 'task' ]
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        if( isObject( task ) === false || typeof task[ 'template' ] !== 'string' || isObject( task[ 'answer' ] ) === false ) {
            return [ 'task must be { template, answer, compareField? }' ]
        }
        const taskKeys = Object
            .keys( task )
            .filter( ( key ) => [ 'template', 'answer', 'compareField' ].includes( key ) === false )
            .map( ( key ) => `task: unknown key '${ key }'` )
        const { problems: answerProblems } = Answer
            .schemaProblems( { 'schema': task[ 'answer' ], 'path': 'task.answer' } )
        const compare = Object.hasOwn( task, 'compareField' ) && ( task[ 'answer' ][ 'type' ] !== 'object' || Object.hasOwn( task[ 'answer' ][ 'properties' ], task[ 'compareField' ] ) === false )
            ? [ 'task.compareField must name a property of task.answer' ]
            : []
        const { min, max } = workflowConfig[ 'waitMinutes' ]
        const calls = Array.isArray( step[ 'calls' ] ) ? step[ 'calls' ] : []
        const callProblems = calls.length === 0
            ? [ 'calls must be a non-empty list' ]
            : calls
                .filter( ( call ) => {
                    const valid = isObject( call )
                        && Object.keys( call ).sort().join( ',' ) === 'expect,id,params,timeoutMinutes'
                        && typeof call[ 'id' ] === 'string' && new RegExp( workflowConfig[ 'idPattern' ] ).test( call[ 'id' ] )
                        && isObject( call[ 'params' ] ) && isObject( call[ 'expect' ] )
                        && typeof call[ 'timeoutMinutes' ] === 'number' && call[ 'timeoutMinutes' ] >= min && call[ 'timeoutMinutes' ] <= max
                    return valid === false
                } )
                .map( () => `calls need id (camelCase), params, expect and timeoutMinutes (${ min } to ${ max })` )
                .slice( 0, 1 )
        return taskKeys.concat( answerProblems, compare, callProblems )
    }


    static #evaluateProblems( { step, header, workflowConfig } ) {
        const reads = step[ 'reads' ]
        const rows = [
            [ header[ 'verification' ] !== true, 'evaluate reads the session and needs header.verification true' ],
            [ Array.isArray( reads ) === false || reads.length === 0 || reads.some( ( item ) => workflowConfig[ 'evaluateReads' ].includes( item ) === false ), `reads must list some of ${ workflowConfig[ 'evaluateReads' ].join( ', ' ) }` ],
            [ typeof step[ 'handler' ] !== 'function', 'handler must be a function' ]
        ]
        const plain = rows
            .filter( ( [ broken ] ) => broken )
            .map( ( [ , problem ] ) => problem )
        const { problems } = Answer
            .schemaProblems( { 'schema': step[ 'output' ], 'path': 'output' } )
        const passed = problems.length === 0 && ( step[ 'output' ][ 'type' ] !== 'object' || Object.hasOwn( step[ 'output' ][ 'properties' ], 'passed' ) === false || step[ 'output' ][ 'properties' ][ 'passed' ][ 'type' ] !== 'boolean' )
            ? [ 'output must be an object with a boolean property passed' ]
            : []
        return plain.concat( problems, passed )
    }


    static #gateProblems( { step, steps, index, workflowConfig } ) {
        const before = steps
            .slice( 0, index )
            .filter( ( item ) => item !== null && typeof item === 'object' )
        const evaluateIds = before
            .filter( ( item ) => item[ 'kind' ] === 'evaluate' )
            .map( ( item ) => item[ 'id' ] )
        const requireList = Array.isArray( step[ 'require' ] ) ? step[ 'require' ] : []
        const rules = {
            'equals': ( item ) => Object.keys( item ).sort().join( ',' ) === 'check,equals,value' && typeof item[ 'value' ] === 'string',
            'evaluate': ( item ) => Object.keys( item ).sort().join( ',' ) === 'check,step' && evaluateIds.includes( item[ 'step' ] ),
            'money': ( item ) => Object.keys( item ).sort().join( ',' ) === 'check,maxUsd' && typeof item[ 'maxUsd' ] === 'number' && item[ 'maxUsd' ] >= 0,
            'present': ( item ) => Object.keys( item ).sort().join( ',' ) === 'check,values' && Array.isArray( item[ 'values' ] ) && item[ 'values' ].length > 0 && item[ 'values' ].every( ( value ) => typeof value === 'string' )
        }
        const listProblem = requireList.length === 0 ? [ 'require must be a non-empty list' ] : []
        const itemProblems = requireList
            .filter( ( item ) => item === null || typeof item !== 'object' || workflowConfig[ 'gateChecks' ].includes( item[ 'check' ] ) === false || rules[ item[ 'check' ] ]( item ) === false )
            .map( () => 'require entries: { check: present, values } · { check: equals, value, equals } · { check: evaluate, step: <earlier evaluate step> } · { check: money, maxUsd }' )
            .slice( 0, 1 )
        const onFail = step[ 'onFail' ] === 'stop-with-code' ? [] : [ 'onFail must be stop-with-code' ]
        return listProblem.concat( itemProblems, onFail )
    }


    static #templateParams( { loginName, given, template, oauthConfig } ) {
        const { required, optional } = template[ 'params' ]
        const unknown = Object
            .keys( given )
            .filter( ( key ) => Object.hasOwn( required, key ) === false && Object.hasOwn( optional, key ) === false )
            .map( ( param ) => ( { 'code': 'OAU-E002', 'values': { 'login': loginName, param, 'allowed': Object.keys( required ).concat( Object.keys( optional ) ).join( ', ' ) } } ) )
        const missing = Object
            .keys( required )
            .filter( ( key ) => Object.hasOwn( given, key ) === false )
            .map( ( param ) => ( { 'code': 'OAU-E003', 'values': { 'login': loginName, param } } ) )
        if( unknown.length > 0 || missing.length > 0 ) { return { 'findings': unknown.concat( missing ), 'params': null, 'sources': null } }
        const specs = Object
            .assign( {}, required, optional )
        const pairs = Object
            .entries( specs )
            .map( ( [ key, spec ] ) => [ key, Object.hasOwn( given, key ) ? given[ key ] : spec[ 'default' ] ] )
        const params = Object
            .fromEntries( pairs )
        const sourcePairs = Object
            .keys( specs )
            .map( ( key ) => [ key, Object.hasOwn( given, key ) ? 'entry' : 'template' ] )
        const sources = Object
            .fromEntries( sourcePairs )
        const typeFindings = Object
            .entries( specs )
            .filter( ( [ key, spec ] ) => Object.hasOwn( given, key ) && Definition.#paramFits( { spec, 'value': given[ key ], oauthConfig } ) === false )
            .map( ( [ param, spec ] ) => ( { 'code': 'OAU-E004', 'values': { 'login': loginName, param, 'expected': spec[ 'type' ] === 'enum' ? spec[ 'values' ].join( ' | ' ) : spec[ 'type' ] } } ) )
        if( typeFindings.length > 0 ) { return { 'findings': typeFindings, 'params': null, 'sources': null } }
        const { findings: ruleFindings } = Definition
            .#paramRules( { loginName, params } )
        return { 'findings': ruleFindings, params, sources }
    }


    static #paramFits( { spec, value, oauthConfig } ) {
        const isText = typeof value === 'string' && value.length > 0
        const fits = {
            'boolean': () => typeof value === 'boolean',
            'enum': () => spec[ 'values' ].includes( value ),
            'envReference': () => isText && Definition.#envReference.test( value ),
            'integer': () => Number.isInteger( value ) && value >= spec[ 'min' ] && value <= spec[ 'max' ],
            'port': () => Number.isInteger( value ) && value >= 1024 && value <= 65535,
            'providerUrl': () => isText && Definition.#providerUrl.test( value ),
            'quirks': () => value !== null && typeof value === 'object' && Array.isArray( value ) === false && Object.entries( value ).every( ( [ key, item ] ) => oauthConfig[ 'quirks' ].includes( key ) && typeof item === 'string' ),
            'serverParamName': () => isText && Definition.#tokenName.test( value ),
            'string': () => isText,
            'stringList': () => Array.isArray( value ) && value.length > 0 && value.every( ( item ) => typeof item === 'string' && item.length > 0 ),
            'toolId': () => isText && Definition.#toolId.test( value )
        }
        return fits[ spec[ 'type' ] ]()
    }


    static #paramRules( { loginName, params } ) {
        const auth = params[ 'clientAuth' ]
        const secret = params[ 'clientSecret' ]
        const rows = [
            [ [ 'body', 'basic' ].includes( auth ) && secret === null, { 'code': 'OAU-E005', 'values': { 'login': loginName, 'rule': `clientAuth ${ auth } needs clientSecret as {{env:NAME}}` } } ],
            [ auth === 'none' && secret !== null, { 'code': 'OAU-E005', 'values': { 'login': loginName, 'rule': 'clientAuth none forbids clientSecret' } } ],
            [ auth === 'none' && params[ 'pkce' ] === 'none', { 'code': 'OAU-E005', 'values': { 'login': loginName, 'rule': 'clientAuth none needs pkce S256' } } ],
            [ params[ 'redirect' ] !== 'loopback-any-port' && params[ 'port' ] === null, { 'code': 'OAU-E005', 'values': { 'login': loginName, 'rule': `redirect ${ params[ 'redirect' ] } needs port` } } ],
            [ params[ 'redirect' ] === 'https' && params[ 'redirectUrl' ] === null, { 'code': 'OAU-E005', 'values': { 'login': loginName, 'rule': 'redirect https needs redirectUrl' } } ],
            [ params[ 'redirect' ] !== 'https' && params[ 'redirectUrl' ] !== null, { 'code': 'OAU-E005', 'values': { 'login': loginName, 'rule': 'redirectUrl only with redirect https' } } ]
        ]
        const findings = rows
            .filter( ( [ broken ] ) => broken )
            .map( ( [ , finding ] ) => finding )
        return { findings }
    }
}


export { Definition }
