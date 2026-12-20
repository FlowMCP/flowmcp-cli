class ErrorManager {
    static #codePattern = /^[A-Z]{3,4}-\d{3}$/
    static #fields = [ 'action', 'detail', 'message', 'severity' ]
    static #severities = [ 'ERROR', 'WARNING', 'INFO' ]
    static #foreignSeverity = 'ERROR'
    static #ownCodes = [ 'ERR-001', 'ERR-002', 'ERR-003', 'ERR-004', 'ERR-010', 'ERR-011', 'ERR-012', 'ERR-013', 'ERR-014', 'ERR-015', 'ERR-016' ]
    static #bootstrap = 'ERR-000: error codes of the ErrorManager missing'
    static #exitCodes = { 'failure': 1, 'success': 0 }
    static #textKeyPattern = /^[a-z][A-Za-z0-9]*$/
    #errorCodes
    #constants
    #texts


    constructor( { errorCodes, constants, texts } ) {
        this.#errorCodes = Object.freeze( errorCodes )
        this.#constants = Object.freeze( constants )
        this.#texts = Object.freeze( texts )
        Object.freeze( this )
    }


    static create( { errorCodes, texts, constants } ) {
        const missingOwn = ErrorManager.#ownCodes
            .filter( ( code ) => errorCodes === null || typeof errorCodes !== 'object' || Object.hasOwn( errorCodes, code ) === false )
        if( missingOwn.length > 0 ) {
            const text = `${ ErrorManager.#bootstrap }: ${ missingOwn.join( ', ' ) }`
            const entry = { 'code': 'ERR-000', 'fix': null, 'severity': 'ERROR', text }
            const error = { 'defaults': {}, 'errors': [ entry ], 'hint': null, 'messages': [ text ], 'status': false }
            return { 'status': false, error, 'errorManager': null }
        }
        const { flat, findings: textFindings } = ErrorManager
            .#flattenTexts( { texts } )
        const errorManager = new ErrorManager( { errorCodes, constants, 'texts': flat } )
        const { findings: codeFindings } = errorManager.#checkCodes()
        const findings = codeFindings.concat( textFindings )
        if( findings.length > 0 ) {
            const { error } = errorManager.answer( { findings, 'notes': [] } )
            return { 'status': false, error, 'errorManager': null }
        }
        return { 'status': true, 'error': null, errorManager }
    }


    static render( { error } ) {
        return { 'stdout': JSON.stringify( error, null, 4 ) + '\n', 'stderr': '', 'exitCode': ErrorManager.#exitCodes.failure }
    }


    answer( { findings, notes } ) {
        const errors = findings
            .map( ( { code, values } ) => this.entry( { code, values } ).entry )
        const noteTexts = notes
            .map( ( note ) => this.text( note ).text )
        const messages = errors
            .map( ( { text } ) => text )
            .concat( noteTexts )
        const error = { 'defaults': {}, errors, 'hint': null, messages, 'status': false }
        return { 'status': false, error }
    }


    entry( { code, values } ) {
        const { code: effectiveCode, severity, text, action } = this.text( { code, values } )
        return { 'entry': { 'code': effectiveCode, 'fix': action, severity, text } }
    }


    exitCode( { failed } ) {
        return { 'exitCode': failed === true ? ErrorManager.#exitCodes.failure : ErrorManager.#exitCodes.success }
    }


    fail( { findings } ) {
        const { error } = this.answer( { findings, 'notes': [] } )
        const thrown = new Error( error.messages.join( '\n' ) )
        thrown.answer = error
        throw thrown
    }


    fill( { template, values, label } ) {
        if( typeof template !== 'string' ) { return { 'text': this.text( { 'code': 'ERR-004', 'values': { label } } ).text } }
        const { names } = this.placeholdersOf( { template } )
        const missing = names
            .find( ( name ) => values[ name ] === undefined || values[ name ] === null )
        if( missing !== undefined ) { return { 'text': this.text( { 'code': 'ERR-002', 'values': { 'placeholder': missing, 'code': label } } ).text } }
        const surplus = Object
            .keys( values )
            .find( ( key ) => names.includes( key ) === false )
        if( surplus !== undefined ) { return { 'text': this.text( { 'code': 'ERR-003', 'values': { 'key': surplus, 'code': label } } ).text } }
        return ErrorManager
            .#fill( { template, 'filled': Object.assign( {}, this.#constants, values ) } )
    }


    foreignEntry( { code, fix, text } ) {
        return { 'entry': { code, fix, 'severity': ErrorManager.#foreignSeverity, 'text': text === null ? code : text } }
    }


    has( { code } ) {
        return { 'known': typeof code === 'string' && Object.hasOwn( this.#errorCodes, code ) }
    }


    message( { key, values } ) {
        if( Object.hasOwn( this.#texts, key ) === false ) {
            this.fail( { 'findings': [ { 'code': 'ERR-016', 'values': { 'key': String( key ) } } ] } )
        }
        return this.fill( { 'template': this.#texts[ key ], values, 'label': key } )
    }


    placeholders( { code } ) {
        const { known } = this.has( { code } )
        if( known === false ) { return { 'names': [] } }
        const { detail, action } = this.#errorCodes[ code ]
        const names = [ detail, action ]
            .filter( ( template ) => template !== null )
            .map( ( template ) => this.placeholdersOf( { template } ).names )
            .flat()
            .filter( ( name, index, all ) => all.indexOf( name ) === index )
        return { names }
    }


    placeholdersOf( { template } ) {
        if( typeof template !== 'string' ) { return { 'names': [] } }
        const names = Array
            .from( template.matchAll( /\{([A-Za-z]+)\}/g ) )
            .map( ( match ) => match[ 1 ] )
            .filter( ( name, index, all ) => all.indexOf( name ) === index && Object.hasOwn( this.#constants, name ) === false )
        return { names }
    }


    text( { code, values } ) {
        const { finding } = this.#checkCall( { code, values } )
        const effective = finding === null ? { code, values } : finding
        const { severity, message, detail, action } = this.#errorCodes[ effective.code ]
        const filled = Object
            .assign( {}, this.#constants, effective.values )
        const { text: detailText } = ErrorManager
            .#fill( { 'template': detail, filled } )
        const { text: actionText } = ErrorManager
            .#fill( { 'template': action, filled } )
        return { 'code': effective.code, severity, 'text': `${ effective.code }: ${ message }${ detailText }`, 'action': action === null ? null : actionText }
    }


    #checkCall( { code, values } ) {
        const { known } = this.has( { code } )
        if( known === false ) { return { 'finding': { 'code': 'ERR-001', 'values': { 'code': String( code ) } } } }
        const { detail, action } = this.#errorCodes[ code ]
        const placeholders = [ detail, action ]
            .filter( ( template ) => template !== null )
            .map( ( template ) => this.placeholdersOf( { template } ).names )
            .flat()
        const missing = placeholders
            .find( ( name ) => values[ name ] === undefined || values[ name ] === null )
        if( missing !== undefined ) { return { 'finding': { 'code': 'ERR-002', 'values': { 'placeholder': missing, code } } } }
        const surplus = Object
            .keys( values )
            .find( ( key ) => placeholders.includes( key ) === false )
        if( surplus !== undefined ) { return { 'finding': { 'code': 'ERR-003', 'values': { 'key': surplus, code } } } }
        return { 'finding': null }
    }


    #checkCodes() {
        const findings = Object
            .entries( this.#errorCodes )
            .map( ( [ code, entry ] ) => {
                if( ErrorManager.#codePattern.test( code ) === false ) { return [ { 'code': 'ERR-010', 'values': { code } } ] }
                const found = Object
                    .keys( entry )
                const exact = found.length === ErrorManager.#fields.length && found.every( ( key, index ) => key === ErrorManager.#fields[ index ] )
                if( exact === false ) { return [ { 'code': 'ERR-011', 'values': { code, 'expected': ErrorManager.#fields.join( ', ' ), 'found': found.join( ', ' ) } } ] }
                const fieldFindings = [ 'action', 'detail' ]
                    .filter( ( field ) => entry[ field ] !== null && ( typeof entry[ field ] !== 'string' || entry[ field ].length === 0 ) )
                    .map( ( field ) => ( { 'code': 'ERR-014', 'values': { code, field } } ) )
                const severityValid = ErrorManager.#severities.includes( entry.severity )
                const severityFindings = severityValid ? [] : [ { 'code': 'ERR-012', 'values': { code, 'severity': String( entry.severity ) } } ]
                const messageValid = typeof entry.message === 'string' && entry.message.length > 0 && /\{[A-Za-z]+\}/.test( entry.message ) === false
                const messageFindings = messageValid ? [] : [ { 'code': 'ERR-013', 'values': { code } } ]
                return [ fieldFindings, severityFindings, messageFindings ].flat()
            } )
            .flat()
        return { findings }
    }


    static #flattenTexts( { texts } ) {
        const isObject = ( value ) => value !== null && typeof value === 'object' && Array.isArray( value ) === false
        if( isObject( texts ) === false ) {
            return { 'flat': {}, 'findings': [ { 'code': 'ERR-015', 'values': { 'key': 'texts', 'problem': 'must be an object of modules' } } ] }
        }
        const rows = Object
            .entries( texts )
            .map( ( [ area, entries ] ) => {
                if( ErrorManager.#textKeyPattern.test( area ) === false || isObject( entries ) === false ) {
                    return [ { 'key': area, 'text': null, 'problem': 'module must be a lowerCamel name with an object of texts' } ]
                }
                const inner = Object
                    .entries( entries )
                    .map( ( [ name, entry ] ) => {
                        const key = `${ area }.${ name }`
                        if( ErrorManager.#textKeyPattern.test( name ) === false ) { return { key, 'text': null, 'problem': 'name must be lowerCamel' } }
                        const { keys } = ErrorManager
                            .#keyList( { 'value': entry } )
                        const shaped = keys === 'text'
                        if( shaped === false ) { return { key, 'text': null, 'problem': 'expected exactly the key text' } }
                        const valid = typeof entry[ 'text' ] === 'string' && entry[ 'text' ].length > 0
                        if( valid === false ) { return { key, 'text': null, 'problem': 'text must be a non-empty string' } }
                        return { key, 'text': entry[ 'text' ], 'problem': null }
                    } )
                return inner
            } )
            .flat()
        const textPairs = rows
            .filter( ( row ) => row.problem === null )
            .map( ( row ) => [ row.key, row.text ] )
        const flat = Object
            .fromEntries( textPairs )
        const findings = rows
            .filter( ( row ) => row.problem !== null )
            .map( ( row ) => ( { 'code': 'ERR-015', 'values': { 'key': row.key, 'problem': row.problem } } ) )
        return { flat, findings }
    }


    static #keyList( { value } ) {
        const isObject = value !== null && typeof value === 'object' && Array.isArray( value ) === false
        if( isObject === false ) { return { 'keys': '' } }
        const keys = Object
            .keys( value )
            .join( ',' )
        return { keys }
    }


    static #fill( { template, filled } ) {
        if( template === null ) { return { 'text': '' } }
        const text = Object
            .entries( filled )
            .reduce( ( current, [ key, value ] ) => current.replaceAll( `{${ key }}`, String( value ) ), template )
        return { text }
    }
}


export { ErrorManager }
