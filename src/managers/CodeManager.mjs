class CodeManager {
    static #shortPattern = /^([A-Z][A-Z0-9]{1,11})-([EWIS])([0-9]{3})$/
    static #fields = [ 'action', 'detail', 'message' ]
    static #originKeys = [ 'id', 'kind', 'project' ]
    static #originPatterns = { 'id': /^[A-Z][A-Z0-9]{1,31}$/, 'kind': /^[RX]$/, 'project': /^[A-Z]{3}$/ }
    static #ownCodes = [ 'COD-E001', 'COD-E002', 'COD-E003', 'COD-E004', 'COD-E010', 'COD-E011', 'COD-E012', 'COD-E013', 'COD-E014', 'COD-E015', 'COD-E016' ]
    static #bootstrap = { 'prefix': 'FMC:R-CLI:', 'code': 'FMC:R-CLI:COD-E000', 'text': 'FMC:R-CLI:COD-E000: codes of the CodeManager missing' }
    static #exitCodes = { 'failure': 1, 'success': 0 }
    static #textKeyPattern = /^[a-z][A-Za-z0-9]*$/
    #entries
    #prefix
    #constants
    #texts


    constructor( { entries, prefix, constants, texts } ) {
        this.#entries = Object.freeze( entries )
        this.#prefix = prefix
        this.#constants = Object.freeze( constants )
        this.#texts = Object.freeze( texts )
        Object.freeze( this )
    }


    static create( { codes, texts, constants } ) {
        const { usable, entries } = CodeManager
            .#entriesOf( { codes } )
        const missingOwn = CodeManager.#ownCodes
            .filter( ( code ) => usable === false || Object.hasOwn( entries, code ) === false )
        if( missingOwn.length > 0 ) {
            const text = `${ CodeManager.#bootstrap.text }: ${ missingOwn.join( ', ' ) }`
            const entry = { 'code': CodeManager.#bootstrap.code, 'kind': 'E', text, 'fix': null, 'cause': null }
            const error = { 'status': false, 'codes': [ entry ], 'result': null }
            return { 'status': false, error, 'codeManager': null }
        }
        const { flat, findings: textFindings } = CodeManager
            .#flattenTexts( { texts } )
        const { prefix: declared, findings: originFindings } = CodeManager
            .#prefixOf( { 'origin': codes.origin } )
        const prefix = originFindings.length === 0 ? declared : CodeManager.#bootstrap.prefix
        const codeManager = new CodeManager( { entries, prefix, constants, 'texts': flat } )
        const { findings: codeFindings } = codeManager.#checkCodes()
        const findings = originFindings.concat( codeFindings, textFindings )
        if( findings.length > 0 ) {
            const { error } = codeManager.answer( { findings, 'notes': [] } )
            return { 'status': false, error, 'codeManager': null }
        }
        return { 'status': true, 'error': null, codeManager }
    }


    static render( { error } ) {
        return { 'stdout': JSON.stringify( error, null, 4 ) + '\n', 'stderr': '', 'exitCode': CodeManager.#exitCodes.failure }
    }


    answer( { findings, notes } ) {
        const codes = findings
            .concat( notes )
            .map( ( { code, values } ) => this.entry( { code, values } ).entry )
        const error = { 'status': false, codes, 'result': null }
        return { 'status': false, error }
    }


    entry( { code, values } ) {
        const { code: full, kind, text, action } = this.text( { code, values } )
        return { 'entry': { 'code': full, kind, text, 'fix': action, 'cause': null } }
    }


    wrap( { code, values, cause } ) {
        const { entry } = this.entry( { code, values } )
        return { 'entry': Object.assign( entry, { cause } ) }
    }


    exitCode( { failed } ) {
        return { 'exitCode': failed === true ? CodeManager.#exitCodes.failure : CodeManager.#exitCodes.success }
    }


    fail( { findings } ) {
        const { error } = this.answer( { findings, 'notes': [] } )
        const thrown = new Error( error.codes.map( ( entry ) => entry.text ).join( '\n' ) )
        thrown.answer = error
        throw thrown
    }


    fill( { template, values, label } ) {
        if( typeof template !== 'string' ) { return { 'text': this.text( { 'code': 'COD-E004', 'values': { label } } ).text } }
        const { names } = this.placeholdersOf( { template } )
        const missing = names
            .find( ( name ) => values[ name ] === undefined || values[ name ] === null )
        if( missing !== undefined ) { return { 'text': this.text( { 'code': 'COD-E002', 'values': { 'placeholder': missing, 'code': label } } ).text } }
        const surplus = Object
            .keys( values )
            .find( ( key ) => names.includes( key ) === false )
        if( surplus !== undefined ) { return { 'text': this.text( { 'code': 'COD-E003', 'values': { 'key': surplus, 'code': label } } ).text } }
        return CodeManager
            .#fill( { template, 'filled': Object.assign( {}, this.#constants, values ) } )
    }


    full( { code } ) {
        return { 'code': `${ this.#prefix }${ code }` }
    }


    has( { code } ) {
        return { 'known': typeof code === 'string' && Object.hasOwn( this.#entries, code ) }
    }


    kindOf( { code } ) {
        const match = typeof code === 'string' ? code.match( CodeManager.#shortPattern ) : null
        return { 'kind': match === null ? null : match[ 2 ] }
    }


    message( { key, values } ) {
        if( Object.hasOwn( this.#texts, key ) === false ) {
            this.fail( { 'findings': [ { 'code': 'COD-E016', 'values': { 'key': String( key ) } } ] } )
        }
        return this.fill( { 'template': this.#texts[ key ], values, 'label': key } )
    }


    placeholders( { code } ) {
        const { known } = this.has( { code } )
        if( known === false ) { return { 'names': [] } }
        const { detail, action } = this.#entries[ code ]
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
        const { message, detail, action } = this.#entries[ effective.code ]
        const filled = Object
            .assign( {}, this.#constants, effective.values )
        const { text: detailText } = CodeManager
            .#fill( { 'template': detail, filled } )
        const { text: actionText } = CodeManager
            .#fill( { 'template': action, filled } )
        const { code: full } = this.full( { 'code': effective.code } )
        const { kind } = this.kindOf( { 'code': effective.code } )
        return { 'code': full, kind, 'text': `${ full }: ${ message }${ detailText }`, 'action': action === null ? null : actionText }
    }


    #checkCall( { code, values } ) {
        const { known } = this.has( { code } )
        if( known === false ) { return { 'finding': { 'code': 'COD-E001', 'values': { 'code': String( code ) } } } }
        const { detail, action } = this.#entries[ code ]
        const placeholders = [ detail, action ]
            .filter( ( template ) => template !== null )
            .map( ( template ) => this.placeholdersOf( { template } ).names )
            .flat()
        const missing = placeholders
            .find( ( name ) => values[ name ] === undefined || values[ name ] === null )
        if( missing !== undefined ) { return { 'finding': { 'code': 'COD-E002', 'values': { 'placeholder': missing, code } } } }
        const surplus = Object
            .keys( values )
            .find( ( key ) => placeholders.includes( key ) === false )
        if( surplus !== undefined ) { return { 'finding': { 'code': 'COD-E003', 'values': { 'key': surplus, code } } } }
        return { 'finding': null }
    }


    #checkCodes() {
        const findings = Object
            .entries( this.#entries )
            .map( ( [ code, entry ] ) => {
                if( CodeManager.#shortPattern.test( code ) === false ) { return [ { 'code': 'COD-E010', 'values': { code } } ] }
                const isObject = entry !== null && typeof entry === 'object' && Array.isArray( entry ) === false
                const found = isObject ? Object.keys( entry ) : []
                const exact = found.length === CodeManager.#fields.length && found.every( ( key, index ) => key === CodeManager.#fields[ index ] )
                if( exact === false ) { return [ { 'code': 'COD-E011', 'values': { code, 'expected': CodeManager.#fields.join( ', ' ), 'found': found.join( ', ' ) } } ] }
                const fieldFindings = [ 'action', 'detail' ]
                    .filter( ( field ) => entry[ field ] !== null && ( typeof entry[ field ] !== 'string' || entry[ field ].length === 0 ) )
                    .map( ( field ) => ( { 'code': 'COD-E014', 'values': { code, field } } ) )
                const messageValid = typeof entry.message === 'string' && entry.message.length > 0 && /\{[A-Za-z]+\}/.test( entry.message ) === false
                const messageFindings = messageValid ? [] : [ { 'code': 'COD-E013', 'values': { code } } ]
                return fieldFindings.concat( messageFindings )
            } )
            .flat()
        return { findings }
    }


    static #entriesOf( { codes } ) {
        const isObject = ( value ) => value !== null && typeof value === 'object' && Array.isArray( value ) === false
        if( isObject( codes ) === false || isObject( codes.entries ) === false ) { return { 'usable': false, 'entries': {} } }
        return { 'usable': true, 'entries': codes.entries }
    }


    static #prefixOf( { origin } ) {
        const isObject = origin !== null && typeof origin === 'object' && Array.isArray( origin ) === false
        const keys = isObject ? Object.keys( origin ).join( ',' ) : ''
        if( keys !== CodeManager.#originKeys.join( ',' ) ) {
            return { 'prefix': '', 'findings': [ { 'code': 'COD-E012', 'values': { 'problem': `keys must be ${ CodeManager.#originKeys.join( ', ' ) }, found ${ keys === '' ? 'none' : keys }` } } ] }
        }
        const findings = CodeManager.#originKeys
            .filter( ( key ) => typeof origin[ key ] !== 'string' || CodeManager.#originPatterns[ key ].test( origin[ key ] ) === false )
            .map( ( key ) => ( { 'code': 'COD-E012', 'values': { 'problem': `${ key } '${ String( origin[ key ] ) }' does not match ${ CodeManager.#originPatterns[ key ] }` } } ) )
        return { 'prefix': `${ origin.project }:${ origin.kind }-${ origin.id }:`, findings }
    }


    static #flattenTexts( { texts } ) {
        const isObject = ( value ) => value !== null && typeof value === 'object' && Array.isArray( value ) === false
        if( isObject( texts ) === false ) {
            return { 'flat': {}, 'findings': [ { 'code': 'COD-E015', 'values': { 'key': 'texts', 'problem': 'must be an object of modules' } } ] }
        }
        const rows = Object
            .entries( texts )
            .map( ( [ area, entries ] ) => {
                if( CodeManager.#textKeyPattern.test( area ) === false || isObject( entries ) === false ) {
                    return [ { 'key': area, 'text': null, 'problem': 'module must be a lowerCamel name with an object of texts' } ]
                }
                const inner = Object
                    .entries( entries )
                    .map( ( [ name, entry ] ) => {
                        const key = `${ area }.${ name }`
                        if( CodeManager.#textKeyPattern.test( name ) === false ) { return { key, 'text': null, 'problem': 'name must be lowerCamel' } }
                        const { keys } = CodeManager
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
            .map( ( row ) => ( { 'code': 'COD-E015', 'values': { 'key': row.key, 'problem': row.problem } } ) )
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


export { CodeManager }
