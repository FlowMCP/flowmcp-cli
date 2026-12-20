import { Schemas } from '../helpers/Schemas.mjs'


class Env {
    #environmentManager
    #errorManager
    #schemas


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        this.#schemas = new Schemas( { errorManager, environmentManager } )
        Object.freeze( this )
    }


    backup() {
        const stamp = new Date()
            .toISOString()
            .replace( /:/g, '-' )
        const { status, errors, source, backup } = this.#environmentManager
            .envBackup( { stamp } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        if( source === null ) { return this.#fail( { 'code': 'KEY-001', 'values': {} } ) }
        return { 'result': { backup, 'messages': [], source, 'status': true } }
    }


    diff( { file } ) {
        const { status, errors, onlyInBackup, onlyInCurrent, valueDiffKeys } = this.#environmentManager
            .envDiff( { 'path': file } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        return { 'result': { 'messages': [], onlyInBackup, onlyInCurrent, 'status': true, valueDiffKeys } }
    }


    async doctor( { fixTemplate, schema, strict } ) {
        const { status, errors, required, notes } = await this
            .#required( { schema } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        const { status: s2, errors: e2, missing } = this.#environmentManager
            .serverParams( { required } )
        if( s2 === false ) { return { 'result': { 'errors': e2, 'messages': notes, 'status': false } } }
        const { filled: present, empty, sources } = this.#environmentManager
            .envKeyNames()
        const filled = required
            .filter( ( key ) => missing.includes( key ) === false )
        const unused = present
            .concat( empty )
            .filter( ( key ) => required.includes( key ) === false )
            .sort()
        const { text: summary } = this.#errorManager
            .message( { 'key': 'env.summary', 'values': { 'filled': filled.length, 'missing': missing.length, 'unused': unused.length } } )
        const template = fixTemplate === true ? missing.map( ( key ) => `${ key }=` ).join( '\n' ) : null
        const result = { filled, 'messages': notes.concat( [ summary ] ), missing, required, sources, 'status': true, template, unused }
        if( strict === false || missing.length === 0 ) { return { result } }
        const { entry } = this.#errorManager
            .entry( { 'code': 'KEY-002', 'values': { 'count': missing.length } } )
        return { 'result': Object.assign( result, { 'errors': [ entry ], 'status': false } ) }
    }


    restore( { file } ) {
        const { status, errors, restored } = this.#environmentManager
            .envRestore( { 'path': file } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        return { 'result': { 'messages': [], restored, 'status': true } }
    }


    #fail( { code, values } ) {
        const { entry } = this.#errorManager
            .entry( { code, values } )
        return { 'result': { 'errors': [ entry ], 'messages': [], 'status': false } }
    }


    async #required( { schema } ) {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'status': false, errors, 'required': [], 'notes': [] } }
        const notes = schemas
            .filter( ( item ) => item.loaded === false )
            .map( ( item ) => item.errors[ 0 ].text )
        const required = schemas
            .filter( ( item ) => item.loaded === true && ( schema === null || item.main[ 'namespace' ] === schema ) )
            .flatMap( ( item ) => Array.isArray( item.main[ 'requiredServerParams' ] ) ? item.main[ 'requiredServerParams' ] : [] )
            .filter( ( key, index, all ) => all.indexOf( key ) === index )
            .sort()
        return { 'status': true, 'errors': [], required, notes }
    }
}


export { Env }
