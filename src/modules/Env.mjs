import { Schemas } from '../helpers/Schemas.mjs'


class Env {
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    backup() {
        const stamp = new Date()
            .toISOString()
            .replace( /:/g, '-' )
        const { status, errors, source, backup } = this.#environmentManager
            .envBackup( { stamp } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        if( source === null ) { return this.#fail( { 'code': 'KEY-E001', 'values': {} } ) }
        const { entry } = this.#codeManager
            .entry( { 'code': 'KEY-S004', 'values': { backup } } )
        return { 'result': { backup, 'codes': [ entry ], source, 'status': true } }
    }


    diff( { file } ) {
        const { status, errors, onlyInBackup, onlyInCurrent, valueDiffKeys } = this.#environmentManager
            .envDiff( { 'path': file } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const { entry } = this.#codeManager
            .entry( { 'code': 'KEY-S005', 'values': { 'changed': onlyInBackup.length + onlyInCurrent.length + valueDiffKeys.length } } )
        return { 'result': { 'codes': [ entry ], onlyInBackup, onlyInCurrent, 'status': true, valueDiffKeys } }
    }


    async doctor( { fixTemplate, schema, strict } ) {
        const { status, errors, required, notes } = await this
            .#required( { schema } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const { status: s2, errors: e2, missing } = this.#environmentManager
            .serverParams( { required } )
        if( s2 === false ) { return { 'result': { 'codes': notes.concat( e2 ), 'status': false } } }
        const { filled: present, empty, sources } = this.#environmentManager
            .envKeyNames()
        const filled = required
            .filter( ( key ) => missing.includes( key ) === false )
        const unused = present
            .concat( empty )
            .filter( ( key ) => required.includes( key ) === false )
            .sort()
        const template = fixTemplate === true ? missing.map( ( key ) => `${ key }=` ).join( '\n' ) : null
        const failed = strict === true && missing.length > 0
        const { entry } = failed === true
            ? this.#codeManager.entry( { 'code': 'KEY-E002', 'values': { 'count': missing.length } } )
            : this.#codeManager.entry( { 'code': 'KEY-S006', 'values': { 'filled': filled.length, 'missing': missing.length, 'unused': unused.length } } )
        const result = { 'codes': notes.concat( [ entry ] ), filled, missing, required, sources, 'status': failed === false, template, unused }
        return { result }
    }


    restore( { file } ) {
        const { status, errors, restored } = this.#environmentManager
            .envRestore( { 'path': file } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const { entry } = this.#codeManager
            .entry( { 'code': 'KEY-S007', 'values': { restored } } )
        return { 'result': { 'codes': [ entry ], restored, 'status': true } }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return { 'result': { 'codes': [ entry ], 'status': false } }
    }


    async #required( { schema } ) {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'status': false, errors, 'required': [], 'notes': [] } }
        const notes = schemas
            .filter( ( item ) => item.loaded === false )
            .map( ( item ) => this.#codeManager.wrap( { 'code': 'KEY-W008', 'values': { 'ref': item.ref }, 'cause': item.errors[ 0 ] } ).entry )
        const required = schemas
            .filter( ( item ) => item.loaded === true && ( schema === null || item.main[ 'namespace' ] === schema ) )
            .flatMap( ( item ) => Array.isArray( item.main[ 'requiredServerParams' ] ) ? item.main[ 'requiredServerParams' ] : [] )
            .filter( ( key, index, all ) => all.indexOf( key ) === index )
            .sort()
        return { 'status': true, 'errors': [], required, notes }
    }
}


export { Env }
