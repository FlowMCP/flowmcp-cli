import { basename } from 'node:path'

import { MainValidator, MetaGenerator } from 'flowmcp'

import { Schemas } from '../helpers/Schemas.mjs'
import { Defaults } from '../helpers/Defaults.mjs'


class Validate {
    static #defaults = { 'main': { 'version': '' } }
    static #extensions = [ '.js', '.mjs' ]
    static #maxTools = 8
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    checkSchema( { main, file } ) {
        return this
            .#checkMain( { main, file } )
    }


    schemas() {
        const { status, errors, sources } = this.#schemas
            .sources()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const shown = sources
            .map( ( source ) => {
                const schemas = source.schemas
                    .map( ( schema ) => ( { 'file': schema.file, 'ref': schema.ref } ) )
                return { 'name': source.name, 'schemaCount': schemas.length, schemas }
            } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'VLD-S008', 'values': { 'count': shown.length } } )
        return { 'result': { 'codes': [ entry ], 'sources': shown, 'status': true } }
    }


    async validate( { schemaPath } ) {
        const { status, errors, kind, files } = this.#environmentManager
            .inputFiles( { 'path': schemaPath, 'extensions': Validate.#extensions, 'recursive': false } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        if( kind === 'folder' && files.length === 0 ) {
            const { text: folder } = this.#environmentManager
                .display( { 'path': schemaPath } )
            const { entry } = this.#codeManager
                .entry( { 'code': 'VLD-E002', 'values': { folder } } )
            return { 'result': { 'codes': [ entry ], 'status': false } }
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
        const { entry } = failed === 0
            ? this.#codeManager.entry( { 'code': 'VLD-S009', 'values': { passed, 'total': results.length } } )
            : this.#codeManager.entry( { 'code': 'VLD-E001', 'values': { failed, 'total': results.length } } )
        const fileCodes = results
            .flatMap( ( report ) => report.codes )
        return { 'result': Object.assign( summary, { 'codes': fileCodes.concat( [ entry ] ), 'status': failed === 0 } ) }
    }


    async #checkFile( { filePath } ) {
        const file = basename( filePath )
        const { status, errors, main } = await this.#schemas
            .load( { filePath, 'bustCache': false } )
        if( status === false ) {
            const messages = errors
                .map( ( entry ) => entry.text )
            return { 'report': { 'codes': errors, file, messages, 'namespace': file, 'resources': 0, 'skills': 0, 'status': false, 'tools': 0 } }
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
        const version = String( Defaults.of( { 'source': main, 'defaults': Validate.#defaults.main } ).version )
        if( version.startsWith( '4.' ) === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'VLD-E003', 'values': { 'version': version.length > 0 ? version : 'missing' } } )
            return { 'report': Object.assign( base, { 'codes': [ entry ], 'messages': [ entry.text ], 'status': false } ) }
        }
        const { consistency } = this
            .#consistency( { main, tools } )
        const consistencyTexts = consistency
            .map( ( entry ) => entry.text )
        try {
            const { enriched } = Validate
                .#withMeta( { main } )
            const { status, messages, warnings } = MainValidator
                .validate( { 'main': enriched } )
            const all = consistencyTexts
                .concat( Array.isArray( messages ) ? messages : [] )
            const ok = status === true && consistency.length === 0
            return { 'report': Object.assign( base, { 'codes': consistency, 'messages': all, 'status': ok, 'warnings': Array.isArray( warnings ) ? warnings : [] } ) }
        } catch( error ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'VLD-E007', 'values': { file, 'reason': error.message } } )
            return { 'report': Object.assign( base, { 'codes': consistency.concat( [ entry ] ), 'messages': consistencyTexts.concat( [ entry.text ] ), 'status': false } ) }
        }
    }


    #consistency( { main, tools } ) {
        const routes = main[ 'routes' ] === undefined || main[ 'routes' ] === null ? 0 : Object.keys( main[ 'routes' ] ).length
        const skills = Array.isArray( main[ 'skills' ] ) ? main[ 'skills' ].length : 0
        const problems = []
            .concat( routes > 0 ? [ { 'code': 'VLD-E004', 'values': {} } ] : [] )
            .concat( skills > 0 ? [ { 'code': 'VLD-E005', 'values': {} } ] : [] )
            .concat( tools > Validate.#maxTools ? [ { 'code': 'VLD-E006', 'values': { 'count': tools, 'max': Validate.#maxTools } } ] : [] )
        const consistency = problems
            .map( ( { code, values } ) => {
                const { entry } = this.#codeManager
                    .entry( { code, values } )
                return entry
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
