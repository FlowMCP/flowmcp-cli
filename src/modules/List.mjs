import { CatalogIndex, FlowMCP } from 'flowmcp'

import { Schemas } from '../helpers/Schemas.mjs'
import { Tools } from '../helpers/Tools.mjs'
import { Tokens } from '../workflow/Tokens.mjs'
import { SchemaParts } from '../helpers/SchemaParts.mjs'


class List {
    #environmentManager
    #codeManager
    #schemas
    #stored


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#stored = null
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async list() {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const loaded = schemas
            .filter( ( schema ) => schema.loaded === true )
        const skipped = schemas
            .filter( ( schema ) => schema.loaded === false )
            .map( ( schema ) => {
                const { entry } = this.#codeManager
                    .wrap( { 'code': 'LIS-W001', 'values': { 'ref': schema.ref }, 'cause': schema.errors[ 0 ] } )
                return entry
            } )
        const perSchema = await loaded
            .reduce( ( promise, schema ) => promise.then( async ( done ) => {
                const { tools, notes } = await this.#toolsOf( { schema } )
                return { 'notes': done.notes.concat( notes ), 'tools': done.tools.concat( tools ) }
            } ), Promise.resolve( { 'notes': [], 'tools': [] } ) )
        const indexInput = loaded
            .map( ( schema ) => ( { 'file': schema.file, 'main': schema.main, 'source': schema.source } ) )
        const { index } = CatalogIndex
            .build( { 'schemas': indexInput } )
        const { warnings: collisionWarnings } = CatalogIndex
            .formatCollisionWarnings( { 'collisions': index[ 'collisions' ] } )
        const disabledCount = perSchema.tools
            .filter( ( tool ) => tool.disabled === true )
            .length
        const notes = skipped
            .concat( perSchema.notes )
            .filter( ( entry, index, all ) => all.findIndex( ( other ) => other.text === entry.text && other.cause === entry.cause ) === index )
        const { entry: success } = this.#codeManager
            .entry( { 'code': 'LIS-S003', 'values': { 'count': perSchema.tools.length, disabledCount } } )
        const result = { 'codes': notes.concat( [ success ] ), collisionWarnings, disabledCount, 'status': true, 'toolCount': perSchema.tools.length, 'tools': perSchema.tools }
        return { result }
    }


    #storedNames() {
        if( this.#stored === null ) {
            const { names } = Tokens
                .storedNamesOf( { 'environmentManager': this.#environmentManager } )
            this.#stored = names
        }
        return { 'names': this.#stored }
    }


    async #toolsOf( { schema } ) {
        const { main } = schema
        const routes = SchemaParts.of( { main } ).tools
        const required = Array.isArray( main[ 'requiredServerParams' ] ) ? main[ 'requiredServerParams' ] : []
        const { status: envRead, errors: envErrors, missing: absent } = this.#environmentManager
            .serverParams( { required } )
        const { names: stored } = this
            .#storedNames()
        const missing = ( envRead === true ? absent : required )
            .filter( ( name ) => stored.includes( name ) === false )
        const envNotes = envRead === true
            ? []
            : envErrors.map( ( cause ) => this.#codeManager.wrap( { 'code': 'LIS-W002', 'values': { 'ref': schema.ref }, cause } ).entry )
        const { sharedLists, notes: listNotes } = await this
            .#sharedListsOf( { schema } )
        const notes = envNotes
            .concat( listNotes )
        const tags = Array.isArray( main[ 'tags' ] ) ? main[ 'tags' ] : []
        const tools = Object
            .entries( routes )
            .map( ( [ routeName, route ] ) => {
                const { toolName: name } = FlowMCP
                    .buildToolName( { routeName, 'namespace': main[ 'namespace' ] } )
                const routeParameters = Array.isArray( route[ 'parameters' ] ) ? route[ 'parameters' ] : []
                const { parameters } = Tools
                    .parameters( { routeParameters, sharedLists } )
                const description = typeof route[ 'description' ] === 'string' ? route[ 'description' ] : ''
                const entry = { description, name, parameters, tags }
                if( missing.length === 0 ) { return entry }
                return Object
                    .assign( entry, { 'disabled': true, 'disabledReason': `missing ${ missing.join( ', ' ) }` } )
            } )
        return { tools, notes }
    }


    async #sharedListsOf( { schema } ) {
        const declared = Array.isArray( schema.main[ 'sharedLists' ] ) ? schema.main[ 'sharedLists' ] : []
        if( declared.length === 0 ) { return { 'sharedLists': null, 'notes': [] } }
        const { status, errors, sharedLists } = await this.#schemas
            .sharedLists( { 'main': schema.main, 'listsFolder': schema.listsFolder } )
        if( status === true ) { return { sharedLists, 'notes': [] } }
        const notes = errors
            .map( ( cause ) => this.#codeManager.wrap( { 'code': 'LIS-W002', 'values': { 'ref': schema.ref }, cause } ).entry )
        return { 'sharedLists': null, notes }
    }
}


export { List }
