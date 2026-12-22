import Database from 'better-sqlite3'

import { Schemas } from '../helpers/Schemas.mjs'
import { SchemaParts } from '../helpers/SchemaParts.mjs'


class Resource {
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async resourceCreate( { schemaPath, autoConfirm, basis } ) {
        const { status: s1, errors: e1, kind, files } = this.#environmentManager
            .inputFiles( { 'path': schemaPath, 'extensions': [ '.js', '.mjs' ], 'recursive': false } )
        if( s1 === false ) { return Resource.#failed( { 'errors': e1 } ) }
        if( kind !== 'file' ) { return this.#fail( { 'code': 'RSC-E001', 'values': { 'file': schemaPath } } ) }
        const { status: s2, errors: e2, module } = await this.#schemas
            .importFile( { 'filePath': files[ 0 ], 'profile': 'schema' } )
        if( s2 === false ) { return Resource.#failed( { 'errors': e2 } ) }
        if( module[ 'main' ] === undefined || module[ 'main' ] === null ) { return this.#fail( { 'code': 'RSC-E002', 'values': { 'file': schemaPath } } ) }
        const resources = SchemaParts.of( { 'main': module[ 'main' ] } ).resources
        const fileBased = Object
            .entries( resources )
            .filter( ( [ , definition ] ) => definition[ 'source' ] === 'sqlite' && definition[ 'mode' ] === 'file-based' )
        if( fileBased.length === 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'RSC-S005', 'values': { 'created': 0, 'planned': 0, 'skipped': 0 } } )
            const { entry: note } = this.#codeManager
                .entry( { 'code': 'RSC-I004', 'values': {} } )
            return { 'result': { 'codes': [ note, entry ], 'created': 0, 'failed': 0, 'results': [], 'skipped': 0, 'status': true } }
        }
        const outcomes = fileBased
            .map( ( [ resourceName, definition ] ) => this.#createOne( { resourceName, definition, basis, autoConfirm } ) )
        const results = outcomes
            .map( ( outcome ) => outcome.report )
        const errors = outcomes
            .filter( ( outcome ) => outcome.error !== null )
            .map( ( outcome ) => outcome.error )
        const count = ( action ) => results
            .filter( ( report ) => report.action === action )
            .length
        const { notes } = this
            .#hint( { 'show': autoConfirm === false } )
        const failed = count( 'failed' )
        const { entry: success } = this.#codeManager
            .entry( { 'code': 'RSC-S005', 'values': { 'created': count( 'created' ), 'planned': count( 'planned' ), 'skipped': count( 'skipped' ) } } )
        const codes = failed === 0
            ? notes.concat( [ success ] )
            : notes.concat( errors )
        const result = { codes, 'created': count( 'created' ), failed, 'planned': count( 'planned' ), results, 'skipped': count( 'skipped' ), 'status': failed === 0 }
        return { result }
    }


    #createOne( { resourceName, definition, basis, autoConfirm } ) {
        const { status, errors, path, exists } = this.#environmentManager
            .resourceTarget( { 'origin': definition[ 'origin' ], 'name': definition[ 'name' ], basis } )
        if( status === false ) { return { 'report': { 'action': 'failed', 'dbPath': null, 'reason': errors[ 0 ].text, resourceName }, 'error': errors[ 0 ] } }
        const { text: dbPath } = this.#environmentManager
            .display( { path } )
        if( exists === true ) { return { 'report': { 'action': 'skipped', dbPath, 'reason': 'database already exists', resourceName }, 'error': null } }
        if( autoConfirm === false ) { return { 'report': { 'action': 'planned', dbPath, resourceName }, 'error': null } }
        const { statements } = Resource
            .#createStatements( { definition } )
        const { bytes, error: buildError } = Resource
            .#buildInMemory( { statements } )
        if( buildError !== null ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'RSC-E003', 'values': { 'resource': resourceName, 'reason': buildError } } )
            return { 'report': { 'action': 'failed', dbPath, 'reason': entry.text, resourceName }, 'error': entry }
        }
        const { status: created, errors: createErrors } = this.#environmentManager
            .createResource( { 'origin': definition[ 'origin' ], 'name': definition[ 'name' ], basis, bytes } )
        if( created === false ) { return { 'report': { 'action': 'failed', dbPath, 'reason': createErrors[ 0 ].text, resourceName }, 'error': createErrors[ 0 ] } }
        return { 'report': { 'action': 'created', dbPath, resourceName, 'tables': statements.length }, 'error': null }
    }


    static #buildInMemory( { statements } ) {
        try {
            const database = new Database( ':memory:' )
            statements
                .forEach( ( sql ) => database.exec( sql ) )
            const bytes = database
                .serialize()
            database.close()
            return { bytes, 'error': null }
        } catch( error ) {
            return { 'bytes': null, 'error': error.message }
        }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return Resource
            .#failed( { 'errors': [ entry ] } )
    }


    #hint( { show } ) {
        if( show === false ) { return { 'notes': [] } }
        const { entry } = this.#codeManager
            .entry( { 'code': 'RSC-I006', 'values': {} } )
        return { 'notes': [ entry ] }
    }


    static #createStatements( { definition } ) {
        const queries = SchemaParts.queriesOf( { 'resource': definition } ).queries
        if( queries[ 'getSchema' ] !== undefined && typeof queries[ 'getSchema' ][ 'sql' ] === 'string' ) { return { 'statements': [] } }
        const statements = Object
            .values( queries )
            .filter( ( query ) => typeof query[ 'sql' ] === 'string' )
            .map( ( query ) => {
                const table = query[ 'sql' ].match( /FROM\s+(\w+)/i )
                const parameters = Array.isArray( query[ 'parameters' ] ) ? query[ 'parameters' ] : []
                const columns = parameters
                    .filter( ( param ) => param[ 'position' ] !== undefined && typeof param[ 'position' ][ 'key' ] === 'string' )
                    .map( ( param ) => {
                        const primitive = SchemaParts.paramOf( { param } ).z[ 'primitive' ]
                        return `${ param[ 'position' ][ 'key' ] } ${ primitive.startsWith( 'number' ) ? 'INTEGER' : 'TEXT' }`
                    } )
                return { columns, 'table': table === null ? null : table[ 1 ] }
            } )
            .filter( ( item ) => item.table !== null )
            .filter( ( item, index, all ) => all.findIndex( ( other ) => other.table === item.table ) === index )
            .filter( ( item ) => item.columns.length > 0 )
            .map( ( item ) => `CREATE TABLE IF NOT EXISTS ${ item.table } (${ item.columns.join( ', ' ) })` )
        return { statements }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }
}


export { Resource }
