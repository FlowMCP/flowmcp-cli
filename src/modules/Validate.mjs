import { basename } from 'node:path'

import { MainValidator, MetaGenerator } from 'flowmcp'

import { Schemas } from '../helpers/Schemas.mjs'


class Validate {
    static #extensions = [ '.js', '.mjs' ]
    static #maxTools = 8
    #environmentManager
    #errorManager
    #schemas


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        this.#schemas = new Schemas( { errorManager, environmentManager } )
        Object.freeze( this )
    }


    checkSchema( { main, file } ) {
        return this
            .#checkMain( { main, file } )
    }


    schemas() {
        const { status, errors, sources } = this.#schemas
            .sources()
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        const shown = sources
            .map( ( source ) => {
                const schemas = source.schemas
                    .map( ( schema ) => ( { 'file': schema.file, 'ref': schema.ref } ) )
                return { 'name': source.name, 'schemaCount': schemas.length, schemas }
            } )
        return { 'result': { 'messages': [], 'sources': shown, 'status': true } }
    }


    async validate( { schemaPath } ) {
        const { status, errors, kind, files } = this.#environmentManager
            .inputFiles( { 'path': schemaPath, 'extensions': Validate.#extensions, 'recursive': false } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        if( kind === 'folder' && files.length === 0 ) {
            const { text: folder } = this.#environmentManager
                .display( { 'path': schemaPath } )
            const { entry } = this.#errorManager
                .entry( { 'code': 'VLD-002', 'values': { folder } } )
            return { 'result': { 'errors': [ entry ], 'messages': [], 'status': false } }
        }
        const results = await files
            .reduce( ( promise, filePath ) => promise.then( async ( done ) => {
                const { report } = await this
                    .#checkFile( { filePath } )
                return done.concat( [ report ] )
            } ), Promise.resolve( [] ) )
        const passed = results
            .filter( ( report ) => report.status === true )
            .length
        const failed = results.length - passed
        const summary = { failed, passed, results, 'total': results.length }
        if( failed === 0 ) { return { 'result': Object.assign( summary, { 'messages': [], 'status': true } ) } }
        const { entry } = this.#errorManager
            .entry( { 'code': 'VLD-001', 'values': { failed, 'total': results.length } } )
        return { 'result': Object.assign( summary, { 'errors': [ entry ], 'messages': [], 'status': false } ) }
    }


    async #checkFile( { filePath } ) {
        const file = basename( filePath )
        const { status, errors, main } = await this.#schemas
            .load( { filePath, 'bustCache': false } )
        if( status === false ) {
            const messages = errors
                .map( ( entry ) => entry.text )
            return { 'report': { file, messages, 'namespace': file, 'resources': 0, 'skills': 0, 'status': false, 'tools': 0 } }
        }
        const { report } = this
            .#checkMain( { main, file } )
        return { report }
    }


    #checkMain( { main, file } ) {
        const count = ( value ) => value === undefined || value === null ? 0 : Object.keys( value ).length
        const namespace = typeof main[ 'namespace' ] === 'string' ? main[ 'namespace' ] : 'unknown'
        const tools = main[ 'tools' ] !== undefined && main[ 'tools' ] !== null ? count( main[ 'tools' ] ) : count( main[ 'routes' ] )
        const resources = count( main[ 'resources' ] )
        const skills = Array.isArray( main[ 'skills' ] ) ? main[ 'skills' ].length : 0
        const base = { file, namespace, resources, skills, tools }
        const version = main[ 'version' ] === undefined ? '' : String( main[ 'version' ] )
        if( version.startsWith( '4.' ) === false ) {
            const { text } = this.#errorManager
                .text( { 'code': 'VLD-003', 'values': { 'version': version.length > 0 ? version : 'missing' } } )
            return { 'report': Object.assign( base, { 'messages': [ text ], 'status': false } ) }
        }
        const { consistency } = this
            .#consistency( { main, tools } )
        try {
            const { enriched } = Validate
                .#withMeta( { main } )
            const { status, messages, warnings } = MainValidator
                .validate( { 'main': enriched } )
            const all = consistency
                .concat( Array.isArray( messages ) ? messages : [] )
            const ok = status === true && consistency.length === 0
            return { 'report': Object.assign( base, { 'messages': all, 'status': ok, 'warnings': Array.isArray( warnings ) ? warnings : [] } ) }
        } catch( error ) {
            const { text } = this.#errorManager
                .text( { 'code': 'VLD-007', 'values': { file, 'reason': error.message } } )
            return { 'report': Object.assign( base, { 'messages': consistency.concat( [ text ] ), 'status': false } ) }
        }
    }


    #consistency( { main, tools } ) {
        const routes = main[ 'routes' ] === undefined || main[ 'routes' ] === null ? 0 : Object.keys( main[ 'routes' ] ).length
        const skills = Array.isArray( main[ 'skills' ] ) ? main[ 'skills' ].length : 0
        const problems = []
            .concat( routes > 0 ? [ { 'code': 'VLD-004', 'values': {} } ] : [] )
            .concat( skills > 0 ? [ { 'code': 'VLD-005', 'values': {} } ] : [] )
            .concat( tools > Validate.#maxTools ? [ { 'code': 'VLD-006', 'values': { 'count': tools, 'max': Validate.#maxTools } } ] : [] )
        const consistency = problems
            .map( ( { code, values } ) => {
                const { text } = this.#errorManager
                    .text( { code, values } )
                return text
            } )
        return { consistency }
    }


    static #withMeta( { main } ) {
        if( main[ 'tools' ] === undefined || main[ 'tools' ] === null || typeof main[ 'tools' ] !== 'object' ) { return { 'enriched': main } }
        const pairs = Object
            .entries( main[ 'tools' ] )
            .map( ( [ name, tool ] ) => {
                if( tool !== null && tool[ 'meta' ] !== undefined ) { return [ name, tool ] }
                const { meta } = MetaGenerator
                    .generate( { tool, 'toolName': name } )
                return [ name, Object.assign( {}, tool, { meta } ) ]
            } )
        const tools = Object
            .fromEntries( pairs )
        return { 'enriched': Object.assign( {}, main, { tools } ) }
    }
}


export { Validate }
