import { Schemas } from '../helpers/Schemas.mjs'
import { SchemaParts } from '../helpers/SchemaParts.mjs'
import { Defaults } from '../helpers/Defaults.mjs'


class Lists {
    static #defaults = { 'param': { 'position': { 'key': 'unknown' }, 'z': {} } }
    static #listsFolder = '_lists'
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async listSharedLists( { listName } ) {
        const { status, errors, lists, skipped } = await this
            .#collect()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        if( listName === null ) {
            const shown = lists
                .map( ( list ) => ( { 'description': list.description, 'entryCount': list.entries.length, 'fields': list.fields, 'name': list.name, 'source': list.source } ) )
            const { entry } = this.#codeManager
                .entry( { 'code': 'SLS-S007', 'values': { 'count': shown.length } } )
            return { 'result': { 'codes': skipped.concat( [ entry ] ), 'listCount': shown.length, 'lists': shown, 'status': true } }
        }
        const target = lists
            .find( ( list ) => list.name === listName )
        if( target === undefined ) {
            const available = lists
                .map( ( list ) => list.name )
                .join( ', ' )
            return this.#fail( { 'code': 'SLS-E001', 'values': { 'list': listName, available } } )
        }
        const { entry } = this.#codeManager
            .entry( { 'code': 'SLS-S008', 'values': { 'list': target.name, 'count': target.entries.length } } )
        const result = { 'codes': skipped.concat( [ entry ] ), 'data': target.entries, 'description': target.description, 'entryCount': target.entries.length, 'fields': target.fields, 'name': target.name, 'source': target.source, 'status': true }
        return { result }
    }


    async listsAddEntry( { jsonEntry, listName } ) {
        const name = listName.endsWith( '.mjs' ) ? listName.slice( 0, -4 ) : listName
        if( jsonEntry === null || typeof jsonEntry !== 'object' || Array.isArray( jsonEntry ) ) { return this.#fail( { 'code': 'SLS-E002', 'values': {} } ) }
        const { status, errors, lists } = await this
            .#collect()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const target = lists
            .find( ( list ) => list.name === name )
        if( target === undefined ) {
            const available = lists
                .map( ( list ) => list.name )
                .join( ', ' )
            return this.#fail( { 'code': 'SLS-E001', 'values': { 'list': name, available } } )
        }
        const { problem } = Lists
            .#shapeProblem( { target, 'entry': jsonEntry } )
        if( problem !== null ) { return this.#fail( problem ) }
        const entries = target.entries
            .concat( [ jsonEntry ] )
        const content = `export const list = ${ JSON.stringify( { 'meta': target.meta, entries }, null, 4 ) }\n`
        const { status: written, errors: writeErrors, path } = this.#environmentManager
            .writeSource( { 'source': target.source, 'folder': Lists.#listsFolder, 'file': `${ name }.mjs`, content } )
        if( written === false ) { return { 'result': { 'codes': writeErrors, 'status': false } } }
        const { text: listFile } = this.#environmentManager
            .display( { path } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'SLS-S010', 'values': { 'list': name, 'count': entries.length } } )
        const result = { 'codes': [ entry ], 'entryAdded': jsonEntry, listFile, 'listName': name, 'status': true, 'totalEntries': entries.length }
        return { result }
    }


    async listsRefs( { alias } ) {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const matching = schemas
            .filter( ( schema ) => schema.loaded === true )
            .map( ( schema ) => {
                const { references } = Lists
                    .#references( { 'main': schema.main, alias } )
                const name = typeof schema.main[ 'name' ] === 'string' ? schema.main[ 'name' ] : schema.file
                return { 'file': schema.file, 'namespace': schema.main[ 'namespace' ], references, 'schemaName': name, 'source': schema.source }
            } )
            .filter( ( item ) => item.references.length > 0 )
        const { entry } = this.#codeManager
            .entry( { 'code': 'SLS-S011', 'values': { alias, 'count': matching.length } } )
        return { 'result': { alias, 'codes': [ entry ], 'schemaCount': matching.length, 'schemas': matching, 'status': true } }
    }


    async #collect() {
        const { status, errors, files } = this.#schemas
            .listFiles()
        if( status === false ) { return { 'status': false, errors, 'lists': [], 'skipped': [] } }
        const loaded = await files
            .filter( ( file ) => file.file.endsWith( '.mjs' ) && file.file.includes( '/' ) === false )
            .reduce( ( promise, file ) => promise.then( async ( done ) => {
                const { status: ok, errors: importErrors, module } = await this.#schemas
                    .importFile( { 'filePath': file.filePath, 'profile': 'list' } )
                if( ok === false ) {
                    const { entry } = this.#codeManager
                        .wrap( { 'code': 'SLS-W009', 'values': { 'file': file.file }, 'cause': importErrors[ 0 ] } )
                    return { 'lists': done.lists, 'skipped': done.skipped.concat( [ entry ] ) }
                }
                const list = Object
                    .values( module )
                    .find( ( value ) => value !== null && typeof value === 'object' && value[ 'meta' ] !== undefined && Array.isArray( value[ 'entries' ] ) )
                if( list === undefined ) { return done }
                const meta = list[ 'meta' ]
                const fields = Array.isArray( meta[ 'fields' ] ) ? meta[ 'fields' ] : []
                const item = {
                    'description': typeof meta[ 'description' ] === 'string' ? meta[ 'description' ] : '',
                    'entries': list[ 'entries' ], 'fieldSpecs': fields, 'fields': fields.map( ( field ) => field[ 'key' ] ),
                    meta, 'name': file.file.slice( 0, -4 ), 'source': file.source
                }
                return { 'lists': done.lists.concat( [ item ] ), 'skipped': done.skipped }
            } ), Promise.resolve( { 'lists': [], 'skipped': [] } ) )
        return { 'status': true, 'errors': [], 'lists': loaded.lists, 'skipped': loaded.skipped }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return { 'result': { 'codes': [ entry ], 'status': false } }
    }


    static #references( { main, alias } ) {
        const tools = SchemaParts.of( { main } ).tools
        const references = Object
            .entries( tools )
            .flatMap( ( [ toolName, tool ] ) => {
                const parameters = Array.isArray( tool[ 'parameters' ] ) ? tool[ 'parameters' ] : []
                return parameters
                    .filter( ( param ) => {
                        const position = Defaults.of( { 'source': param, 'defaults': Lists.#defaults.param } ).position
                        const z = Defaults.of( { 'source': param, 'defaults': Lists.#defaults.param } ).z
                        const texts = [ position[ 'value' ], z[ 'primitive' ] ]
                            .concat( Array.isArray( z[ 'options' ] ) ? z[ 'options' ] : [] )
                        return texts.some( ( text ) => typeof text === 'string' && text.includes( alias ) )
                    } )
                    .map( ( param ) => ( { 'parameter': Defaults.of( { 'source': param, 'defaults': Lists.#defaults.param } ).position[ 'key' ], 'tool': toolName } ) )
            } )
        return { references }
    }


    static #shapeProblem( { target, entry } ) {
        const keys = Object
            .keys( entry )
        if( target.fields.length > 0 ) {
            const required = target.fieldSpecs
                .filter( ( field ) => field[ 'optional' ] !== true )
                .map( ( field ) => field[ 'key' ] )
            const missing = required
                .filter( ( key ) => keys.includes( key ) === false )
            if( missing.length > 0 ) { return { 'problem': { 'code': 'SLS-E003', 'values': { 'missing': missing.join( ', ' ), 'required': required.join( ', ' ) } } } }
            const unknown = keys
                .filter( ( key ) => target.fields.includes( key ) === false )
            if( unknown.length > 0 ) { return { 'problem': { 'code': 'SLS-E004', 'values': { 'unknown': unknown.join( ', ' ), 'known': target.fields.join( ', ' ) } } } }
            return { 'problem': null }
        }
        if( target.entries.length === 0 ) { return { 'problem': null } }
        const reference = Object
            .keys( target.entries[ 0 ] )
            .sort()
        const missing = reference
            .filter( ( key ) => keys.includes( key ) === false )
        const extra = keys
            .filter( ( key ) => reference.includes( key ) === false )
        if( missing.length === 0 && extra.length === 0 ) { return { 'problem': null } }
        return { 'problem': { 'code': 'SLS-E005', 'values': { 'missing': missing.length > 0 ? missing.join( ', ' ) : 'none', 'extra': extra.length > 0 ? extra.join( ', ' ) : 'none', 'keys': reference.join( ', ' ) } } }
    }
}


export { Lists }
