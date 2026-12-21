import { Guard } from '../helpers/Guard.mjs'


class HandlerManager {
    static #sections = [ 'handlers', 'hints', 'requirementChecks', 'valueSources' ]
    static #crashCodes = { 'handlers': 'CMD-E080', 'hints': 'CMD-E081', 'requirementChecks': 'CMD-E082', 'valueSources': 'CMD-E083' }
    static #entryKeys = [ 'code', 'kind', 'text', 'fix', 'cause' ]
    static #outputNeeds = { 'interactive': [], 'json': [], 'jsonWithSummary': [ 'summary' ], 'text': [ 'text' ], 'textUnlessJson': [] }
    static #usedCodes = [ 'CMD-E054', 'CMD-E055', 'CMD-E059', 'CMD-E060', 'CMD-E062', 'CMD-E065', 'CMD-E066', 'CMD-E069', 'CMD-E080', 'CMD-E081', 'CMD-E082', 'CMD-E083', 'CMD-E084' ]
    #config
    #modules
    #commandManager
    #codeManager
    #environmentManager
    #cliName


    constructor( { handlerConfig, modules, commandManager, codeManager, environmentManager, cliName } ) {
        this.#config = handlerConfig
        this.#modules = modules
        this.#commandManager = commandManager
        this.#codeManager = codeManager
        this.#environmentManager = environmentManager
        this.#cliName = cliName
        Object.freeze( this )
    }


    static create( { handlerConfig, moduleClasses, crashOwners, commandManager, codeManager, environmentManager, progress, lines } ) {
        const catalog = commandManager.catalog()
        const { modules, findings: moduleFindings } = HandlerManager
            .#createModules( { moduleClasses, crashOwners, codeManager, environmentManager, progress, lines } )
        if( moduleFindings.length > 0 ) {
            const { error } = codeManager.answer( { 'findings': moduleFindings, 'notes': [] } )
            return { 'status': false, error, 'handlerManager': null }
        }
        const { view } = HandlerManager
            .#strict( { 'values': modules, 'label': 'modules', codeManager } )
        const handlerManager = new HandlerManager( { handlerConfig, 'modules': view, commandManager, codeManager, environmentManager, 'cliName': catalog.cliName } )
        const { findings } = handlerManager.#checkAgainst( { catalog } )
        if( findings.length > 0 ) {
            const { error } = codeManager.answer( { findings, 'notes': [] } )
            return { 'status': false, error, 'handlerManager': null }
        }
        return { 'status': true, 'error': null, handlerManager }
    }


    async explain( { error, explain } ) {
        const { error: filled } = await this.#fillExamples( { error, 'examples': explain.examples } )
        if( explain.hint === null ) { return { 'status': false, 'error': filled } }
        const { status, error: hintError, response } = await this.#invoke( {
            'kind': 'hints', 'name': explain.hint, 'output': null,
            'payload': { 'args': explain.args, 'context': this.#context( { 'withHelp': false } ) }
        } )
        if( status === false ) {
            return { 'status': false, 'error': Object.assign( {}, filled, { 'codes': filled.codes.concat( hintError.codes ) } ) }
        }
        const noteEntries = response.notes
            .map( ( note ) => this.#codeManager.entry( note ).entry )
        const result = response.hint === null ? null : { 'hint': response.hint }
        const explained = Object.assign( {}, filled, { 'codes': filled.codes.concat( noteEntries ), result } )
        return { 'status': false, 'error': explained }
    }


    async run( { input } ) {
        const { status: s1, error: e1 } = await this.#checkSources( { input } )
        if( s1 === false ) { return { 'status': false, 'error': e1, 'response': null } }
        const { status: s2, error: e2 } = await this.#checkRequirements( { input } )
        if( s2 === false ) { return { 'status': false, 'error': e2, 'response': null } }
        return this.#invoke( {
            'kind': 'handlers', 'name': input.path.join( ' ' ), 'output': input.output,
            'payload': { 'args': input.args, 'context': this.#context( { 'withHelp': true } ), 'flags': input.flags }
        } )
    }


    #context( { withHelp } ) {
        const base = { 'cliName': this.#cliName, 'environment': this.#environmentManager }
        if( withHelp === false ) { return Object.freeze( base ) }
        const renderHelp = ( { path } ) => this.#commandManager.renderHelp( { path } )
        const withHelpContext = Object
            .assign( base, { renderHelp } )
        return Object
            .freeze( withHelpContext )
    }


    async #invoke( { kind, name, output, payload } ) {
        const callback = this.#config[ kind ][ name ]
        const call = Object
            .assign( {}, payload, { 'modules': this.#modules } )
        const { thrown, response } = await Promise
            .resolve()
            .then( () => callback( call ) )
            .then( ( answer ) => ( { 'thrown': null, 'response': answer } ) )
            .catch( ( caught ) => ( { 'thrown': caught, 'response': null } ) )
        if( thrown !== null ) {
            return this.#crashed( { kind, name, thrown } )
        }
        const { problems } = HandlerManager
            .#checkAnswer( { kind, output, response } )
        if( problems.length > 0 ) {
            const { error } = this.#codeManager.answer( { 'findings': [ { 'code': 'CMD-E084', 'values': { kind, name, 'problems': problems.join( '; ' ) } } ], 'notes': [] } )
            return { 'status': false, error, 'response': null }
        }
        return { 'status': true, 'error': null, response }
    }


    #crashed( { kind, name, thrown } ) {
        const isEnvelope = typeof thrown === 'object' && Object.hasOwn( thrown, 'answer' )
        if( isEnvelope ) { return { 'status': false, 'error': thrown.answer, 'response': null } }
        const reason = thrown instanceof Error ? thrown.message : String( thrown )
        const { error } = this.#codeManager.answer( { 'findings': [ { 'code': HandlerManager.#crashCodes[ kind ], 'values': { name, reason } } ], 'notes': [] } )
        return { 'status': false, error, 'response': null }
    }


    async #fillExamples( { error, examples } ) {
        if( examples.length === 0 ) { return { error } }
        const pairCalls = examples
            .map( async ( { placeholder, source } ) => {
                const { status, response } = await this.#invoke( { 'kind': 'valueSources', 'name': source, 'output': null, 'payload': { 'context': this.#context( { 'withHelp': false } ) } } )
                const usable = status === true && response.errors.length === 0 && response.values.length > 0
                return [ placeholder, usable ? response.values[ 0 ] : placeholder ]
            } )
        const pairs = await Promise
            .all( pairCalls )
        const marker = 'Example: '
        const codes = error.codes
            .map( ( entry ) => {
                const cut = entry.fix === null ? -1 : entry.fix.lastIndexOf( marker )
                if( cut === -1 ) { return entry }
                const head = entry.fix.slice( 0, cut + marker.length )
                const example = pairs
                    .reduce( ( current, [ placeholder, value ] ) => current.split( placeholder ).join( value ), entry.fix.slice( cut + marker.length ) )
                return Object
                    .assign( {}, entry, { 'fix': head + example } )
            } )
        return { 'error': Object.assign( {}, error, { codes } ) }
    }


    async #checkSources( { input } ) {
        const resultCalls = input.sources
            .map( async ( field ) => {
                const { status, error, response } = await this.#invoke( { 'kind': 'valueSources', 'name': field.source, 'output': null, 'payload': { 'context': this.#context( { 'withHelp': false } ) } } )
                if( status === false ) { return { 'failed': error, 'miss': null } }
                if( response.errors.length > 0 ) { return { 'failed': this.#sourceFailure( { 'errors': response.errors } ).error, 'miss': null } }
                const given = Array.isArray( field.value ) ? field.value : [ field.value ]
                const bad = given
                    .find( ( item ) => response.values.includes( item ) === false )
                if( bad === undefined ) { return { 'failed': null, 'miss': null } }
                return { 'failed': null, 'miss': { field, 'value': bad, 'allowed': response.values } }
            } )
        const results = await Promise
            .all( resultCalls )
        const failed = results
            .find( ( item ) => item.failed !== null )
        if( failed !== undefined ) { return { 'status': false, 'error': failed.failed } }
        const found = results
            .find( ( item ) => item.miss !== null )
        if( found === undefined ) { return { 'status': true, 'error': null } }
        const { error, examples } = this.#commandManager
            .reject( found.miss )
        const { error: filled } = await this.#fillExamples( { error, examples } )
        return { 'status': false, 'error': filled }
    }


    #sourceFailure( { errors } ) {
        return { 'error': { 'status': false, 'codes': errors, 'result': null } }
    }


    async #checkRequirements( { input } ) {
        const outcome = await input.requires
            .reduce( async ( previous, requirement ) => {
                const found = await previous
                if( found !== null ) { return found }
                const { status, error, response } = await this.#invoke( { 'kind': 'requirementChecks', 'name': requirement.key, 'output': null, 'payload': { 'context': this.#context( { 'withHelp': false } ) } } )
                if( status === false ) { return { error } }
                if( response.ok === true ) { return null }
                return this.#codeManager.answer( { 'findings': [ { 'code': requirement.code, 'values': {} } ], 'notes': [] } )
            }, Promise.resolve( null ) )
        if( outcome === null ) { return { 'status': true, 'error': null } }
        return { 'status': false, 'error': outcome.error }
    }


    #checkAgainst( { catalog } ) {
        const codeFindings = HandlerManager.#usedCodes
            .filter( ( code ) => this.#codeManager.has( { code } ).known === false )
            .map( ( code ) => ( { 'code': 'COD-E001', 'values': { code } } ) )
        const sections = Object
            .keys( this.#config )
        if( sections.join( ',' ) !== HandlerManager.#sections.join( ',' ) ) {
            const found = sections.length === 0 ? 'nothing' : sections.join( ', ' )
            return { 'findings': codeFindings.concat( [ { 'code': 'CMD-E066', 'values': { 'path': 'handlerConfig', 'expected': HandlerManager.#sections.join( ', ' ), found } } ] ) }
        }
        const { handlers, hints, requirementChecks, valueSources } = this.#config
        const handlerKeys = Object
            .keys( handlers )
        const withoutHandler = catalog.runnable
            .filter( ( path ) => handlerKeys.includes( path ) === false )
            .map( ( path ) => ( { 'code': 'CMD-E054', 'values': { path } } ) )
        const withoutNode = handlerKeys
            .filter( ( path ) => catalog.runnable.includes( path ) === false )
            .map( ( path ) => ( { 'code': 'CMD-E055', 'values': { path } } ) )
        const hintFindings = catalog.hints
            .filter( ( { hint } ) => Object.hasOwn( hints, hint ) === false )
            .map( ( { hint, path } ) => ( { 'code': 'CMD-E059', 'values': { hint, path } } ) )
        const sourceFindings = catalog.sources
            .filter( ( { source } ) => Object.hasOwn( valueSources, source ) === false )
            .map( ( { base, source, type } ) => ( { 'code': 'CMD-E062', 'values': { type, base, source } } ) )
        const requirementFindings = catalog.requirements
            .filter( ( { requirement } ) => Object.hasOwn( requirementChecks, requirement ) === false )
            .map( ( { requirement, path } ) => ( { 'code': 'CMD-E065', 'values': { requirement, path } } ) )
        return { 'findings': [ codeFindings, withoutHandler, withoutNode, hintFindings, sourceFindings, requirementFindings ].flat() }
    }


    static #checkAnswer( { kind, output, response } ) {
        const isObject = ( value ) => value !== null && typeof value === 'object' && Array.isArray( value ) === false
        const isText = ( value ) => value === null || typeof value === 'string'
        const expected = { 'handlers': [ 'result', 'summary', 'text' ], 'hints': [ 'hint', 'notes' ], 'requirementChecks': [ 'ok' ], 'valueSources': [ 'errors', 'values' ] }[ kind ]
        if( isObject( response ) === false ) {
            return { 'problems': [ `expected an object { ${ expected.join( ', ' ) } }, found ${ JSON.stringify( response ) }` ] }
        }
        const found = Object
            .keys( response )
        if( found.join( ',' ) !== expected.join( ',' ) ) {
            return { 'problems': [ `expected the keys ${ expected.join( ', ' ) }, found ${ found.length === 0 ? 'none' : found.join( ', ' ) }` ] }
        }
        const rules = {
            'handlers': () => {
                const rows = HandlerManager
                    .#handlerRules( { response, output, isObject, isText } )
                return rows
            },
            'hints': () => [
                [ response.hint !== null && isObject( response.hint ) === false, 'hint must be an object or null' ],
                [ Array.isArray( response.notes ) === false, 'notes must be an array' ],
                [ Array.isArray( response.notes ) && response.notes.some( ( note ) => HandlerManager.#keyList( { 'value': note } ).keys !== 'code,values' ), 'every note must be { code, values }' ]
            ],
            'requirementChecks': () => [
                [ typeof response.ok !== 'boolean', 'ok must be true or false' ]
            ],
            'valueSources': () => [
                [ Array.isArray( response.errors ) === false || response.errors.some( ( entry ) => HandlerManager.#keyList( { 'value': entry } ).keys !== HandlerManager.#entryKeys.join( ',' ) ), `errors must be an array of { ${ HandlerManager.#entryKeys.join( ', ' ) } }` ],
                [ Array.isArray( response.values ) === false || response.values.some( ( value ) => typeof value !== 'string' ), 'values must be an array of strings' ]
            ]
        }
        const problems = rules[ kind ]()
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , problem ] ) => problem )
        return { problems }
    }


    static #handlerRules( { response, output, isObject, isText } ) {
        const { result, summary, text } = response
        const outputRules = HandlerManager.#outputNeeds[ output ]
            .map( ( key ) => [ response[ key ] === null, `output '${ output }' needs ${ key }, found null` ] )
        const textRules = [
            [ isText( summary ) === false, 'summary must be a string or null' ],
            [ isText( text ) === false, 'text must be a string or null' ]
        ]
        if( isObject( result ) === false ) { return textRules.concat( [ [ true, 'result must be an object' ] ], outputRules ) }
        const expectedEntry = HandlerManager.#entryKeys
            .join( ',' )
        const codes = Array.isArray( result[ 'codes' ] ) ? result[ 'codes' ] : null
        const entriesValid = codes !== null && codes
            .every( ( entry ) => HandlerManager.#keyList( { 'value': entry } ).keys === expectedEntry )
        const kinds = entriesValid === true
            ? codes.map( ( entry ) => entry.kind )
            : []
        const resultRules = [
            [ typeof result[ 'status' ] !== 'boolean', 'result.status must be true or false' ],
            [ entriesValid === false, `result.codes must be an array of { ${ HandlerManager.#entryKeys.join( ', ' ) } }` ],
            [ [ 'errors', 'messages', 'defaults', 'hint', 'result' ].some( ( key ) => Object.hasOwn( result, key ) ), 'result must not carry errors, messages, defaults, hint or result' ],
            [ result[ 'status' ] === true && kinds.includes( 'E' ), 'with status true, result.codes must not carry a code of kind E' ],
            [ result[ 'status' ] === true && entriesValid === true && kinds.includes( 'S' ) === false, 'with status true, result.codes must carry at least one success code (kind S)' ],
            [ result[ 'status' ] === false && entriesValid === true && kinds.includes( 'E' ) === false, 'with status false, result.codes must carry at least one code of kind E' ]
        ]
        return textRules.concat( resultRules, outputRules )
    }


    static #createModules( { moduleClasses, crashOwners, codeManager, environmentManager, progress, lines } ) {
        const created = Object
            .entries( moduleClasses )
            .map( ( [ className, { moduleClass, crashCode } ] ) => {
                const key = className.charAt( 0 ).toLowerCase() + className.slice( 1 )
                if( codeManager.has( { 'code': crashCode } ).known === false ) {
                    return { key, 'instance': null, 'finding': { 'code': 'COD-E001', 'values': { 'code': crashCode } } }
                }
                try {
                    const plain = new moduleClass( { codeManager, environmentManager, progress, lines } )
                    const { instance } = Guard
                        .wrap( { 'target': plain, crashCode, codeManager, 'owners': crashOwners } )
                    return { key, instance, 'finding': null }
                } catch( error ) {
                    return { key, 'instance': null, 'finding': { 'code': 'CMD-E069', 'values': { 'name': className, 'reason': error.message } } }
                }
            } )
        const modulePairs = created
            .map( ( { key, instance } ) => [ key, instance ] )
        const modules = Object
            .fromEntries( modulePairs )
        const findings = created
            .filter( ( { finding } ) => finding !== null )
            .map( ( { finding } ) => finding )
        return { modules, findings }
    }


    static #strict( { values, label, codeManager } ) {
        const copy = Object
            .assign( {}, values )
        const frozen = Object
            .freeze( copy )
        const view = new Proxy( frozen, {
            'get': ( target, name ) => {
                const known = typeof name === 'symbol' || name in target || name === 'then' || name === 'toJSON'
                if( known ) { return Reflect.get( target, name ) }
                const available = Object
                    .keys( target )
                    .join( ', ' )
                codeManager.fail( { 'findings': [ { 'code': 'CMD-E060', 'values': { 'name': String( name ), label, available } } ] } )
            }
        } )
        return { view }
    }


    static #keyList( { value } ) {
        const isObject = value !== null && typeof value === 'object' && Array.isArray( value ) === false
        if( isObject === false ) { return { 'keys': '' } }
        const keys = Object
            .keys( value )
            .join( ',' )
        return { keys }
    }
}


export { HandlerManager }
