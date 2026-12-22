import { FlowMCP, IdResolver, ResourceDatabaseManager } from 'flowmcp'

import { CacheEntry } from '../helpers/CacheEntry.mjs'
import { ParamSchema } from '../helpers/ParamSchema.mjs'
import { Schemas } from '../helpers/Schemas.mjs'
import { Tools } from '../helpers/Tools.mjs'
import { workflowConfig } from '../config/workflow.mjs'
import { Redactor } from '../workflow/Redactor.mjs'
import { Tokens } from '../workflow/Tokens.mjs'
import { SchemaParts } from '../helpers/SchemaParts.mjs'
import { Defaults } from '../helpers/Defaults.mjs'


class Call {
    static #defaults = { 'route': { 'preload': null } }
    static #authMarkers = [ 'HTTP 401', 'HTTP 403' ]
    #environmentManager
    #codeManager
    #folders
    #loaded
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#folders = {}
        this.#loaded = null
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async callListTools() {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const loaded = schemas
            .filter( ( schema ) => schema.loaded === true )
        const skipped = schemas
            .filter( ( schema ) => schema.loaded === false )
            .map( ( schema ) => this.#codeManager.wrap( { 'code': 'CAL-W014', 'values': { 'ref': schema.ref }, 'cause': schema.errors[ 0 ] } ).entry )
        const tools = loaded
            .flatMap( ( schema ) => {
                const { entries } = Tools
                    .entries( { schema } )
                return entries
                    .map( ( entry ) => ( { 'description': entry.description, 'namespace': entry.namespace, 'routeName': entry.routeName, 'source': schema.source, 'toolName': entry.toolName, 'type': entry.type } ) )
            } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'CAL-S015', 'values': { 'count': tools.length } } )
        const result = { 'codes': skipped.concat( [ entry ] ), 'status': true, 'toolCount': tools.length, tools }
        return { result }
    }


    async callTool( { toolName, jsonArgs, noCache, refresh } ) {
        const userParams = jsonArgs === null ? {} : jsonArgs
        const { status: s1, errors: e1, name, source } = this
            .#target( { toolName } )
        if( s1 === false ) { return Call.#failed( { 'errors': e1 } ) }
        const { status: s2, errors: e2, match } = await this
            .#find( { name, source } )
        if( s2 === false ) { return Call.#failed( { 'errors': e2 } ) }
        if( match.kind === 'resource' ) { return this.#callResource( { match, userParams } ) }
        const { main, routeName } = match
        const required = Array.isArray( main[ 'requiredServerParams' ] ) ? main[ 'requiredServerParams' ] : []
        const { status: s3, errors: e3, missing, serverParams, redactor } = await this
            .#serverParams( { required } )
        if( s3 === false ) { return Call.#failed( { 'errors': e3 } ) }
        if( missing.length > 0 ) {
            const { file } = this
                .#envFile()
            return this.#fail( { 'code': 'CAL-E008', 'values': { 'tool': toolName, 'keys': missing.join( ', ' ), file } } )
        }
        const { status: s4, errors: e4, params } = await this
            .#checkParams( { match, toolName, userParams } )
        if( s4 === false ) { return Call.#failed( { 'errors': e4 } ) }
        const route = main[ 'tools' ][ routeName ]
        const preload = Defaults.of( { 'source': route, 'defaults': Call.#defaults.route } ).preload
        const cacheable = preload !== null && preload[ 'enabled' ] === true && noCache === false
        const { key } = CacheEntry
            .key( { 'namespace': main[ 'namespace' ], routeName, 'userParams': params } )
        if( cacheable === true && refresh === false ) {
            const { hit } = this
                .#cached( { key } )
            if( hit !== null ) {
                const { entry: fromCache } = this.#codeManager
                    .entry( { 'code': 'CAL-I016', 'values': { 'expiresAt': hit.cache.expiresAt } } )
                return this.#answered( { 'content': hit.data, 'messages': [], 'notes': [ fromCache ], 'toolName': match.toolName, 'extra': { 'cache': hit.cache } } )
            }
        }
        const { status: s5, errors: e5, handlerMap } = await this.#schemas
            .handlers( { main, 'handlersFn': match.handlersFn, 'listsFolder': match.listsFolder } )
        if( s5 === false ) { return Call.#failed( { 'errors': e5 } ) }
        const { value: timeout } = this.#environmentManager
            .requestTimeout()
        const fetched = await FlowMCP
            .fetch( { main, handlerMap, 'userParams': params, serverParams, routeName, timeout } )
        const answered = redactor === null ? fetched : redactor.value( { 'value': fetched } ).value
        const messages = Array.isArray( answered[ 'messages' ] ) ? answered[ 'messages' ] : []
        if( answered[ 'status' ] === false ) { return this.#fetchFailed( { messages, required, toolName: match.toolName } ) }
        const content = answered[ 'data' ] !== undefined && answered[ 'data' ] !== null ? answered[ 'data' ] : answered
        if( cacheable === false || messages.length > 0 ) {
            return this.#answered( { content, messages, 'notes': [], 'toolName': match.toolName, 'extra': {} } )
        }
        const { entry } = CacheEntry
            .create( { 'data': content, 'ttl': preload[ 'ttl' ], 'now': Date.now() } )
        const { status: stored, errors: storeErrors } = this.#environmentManager
            .write( { 'profile': 'cache', 'file': key, 'content': entry } )
        const cache = { 'expiresAt': entry.meta[ 'expiresAt' ], 'hit': false, stored }
        const notes = storeErrors
            .map( ( cause ) => this.#codeManager.wrap( { 'code': 'CAL-W017', 'values': { 'tool': match.toolName }, cause } ).entry )
        return this.#answered( { content, messages, notes, 'toolName': match.toolName, 'extra': { cache } } )
    }


    async toolExample( { toolName } ) {
        const { status: s1, name, source } = this
            .#target( { toolName } )
        if( s1 === false ) { return { 'example': null } }
        const { status, match } = await this
            .#find( { name, source } )
        if( status === false || match.kind !== 'tool' ) { return { 'example': null } }
        const { main, routeName } = match
        const { sharedLists } = await this
            .#sharedLists( { match } )
        const { routeParameters } = Call
            .#routeParameters( { main, routeName } )
        const { parameters } = Tools
            .parameters( { routeParameters, sharedLists } )
        const { requiredParams } = Tools
            .parameterDetails( { main, routeName } )
        const pairs = requiredParams
            .map( ( param ) => [ param.key, param.examples.length > 0 ? param.examples[ 0 ] : `<${ param.key }>` ] )
        const params = Object
            .fromEntries( pairs )
        const description = typeof main[ 'tools' ][ routeName ][ 'description' ] === 'string' ? main[ 'tools' ][ routeName ][ 'description' ] : ''
        return { 'example': { description, params, parameters } }
    }


    #answered( { content, messages, notes, toolName, extra } ) {
        const fromSchema = messages
            .map( ( message ) => this.#codeManager.entry( { 'code': 'CAL-I018', 'values': { 'tool': toolName, 'message': String( message ) } } ).entry )
        const { entry } = this.#codeManager
            .entry( { 'code': 'CAL-S019', 'values': { 'tool': toolName } } )
        const result = Object
            .assign( { 'codes': fromSchema.concat( notes, [ entry ] ), content, 'status': true, toolName }, extra )
        return { result }
    }


    async #callResource( { match, userParams } ) {
        const { main, resourceName, queryName } = match
        const { status, errors, resourceHandlerMap, libraries } = await this.#schemas
            .handlers( { main, 'handlersFn': match.handlersFn, 'listsFolder': match.listsFolder } )
        if( status === false ) { return Call.#failed( { errors } ) }
        const schemaRef = main[ 'namespace' ]
        const { basisFolder } = ResourceDatabaseManager
            .getBasisFolder()
        const { missing } = this.#environmentManager
            .missingDatabases( { 'resources': main[ 'resources' ], 'schemaDir': null, 'basis': basisFolder } )
        if( missing.length > 0 ) {
            const reason = missing
                .map( ( item ) => `database of '${ item.resourceName }' not found at ${ item.file }; the CLI never creates it here, run resource create first` )
                .join( '; ' )
            return this.#fail( { 'code': 'CAL-E012', 'values': { 'tool': match.toolName, reason } } )
        }
        try {
            await FlowMCP
                .initializeResourceDbs( { 'resources': main[ 'resources' ], schemaRef } )
            const handlerMap = Object.hasOwn( resourceHandlerMap, resourceName ) ? resourceHandlerMap[ resourceName ] : {}
            const { struct } = await FlowMCP
                .executeResource( { 'resourceDefinition': main[ 'resources' ][ resourceName ], resourceName, queryName, userParams, handlerMap, schemaRef, libraries } )
            if( struct[ 'status' ] === false ) {
                return this.#fail( { 'code': 'CAL-E012', 'values': { 'tool': match.toolName, 'reason': struct[ 'messages' ].join( '; ' ) } } )
            }
            return this.#answered( { 'content': struct[ 'data' ], 'messages': struct[ 'messages' ], 'notes': [], 'toolName': match.toolName, 'extra': {} } )
        } catch( error ) {
            return this.#fail( { 'code': 'CAL-E012', 'values': { 'tool': match.toolName, 'reason': error.message } } )
        }
    }


    #cached( { key } ) {
        const { status, content } = this.#environmentManager
            .read( { 'profile': 'cache', 'file': key } )
        if( status === false ) { return { 'hit': null } }
        const { expired } = CacheEntry
            .isExpired( { 'meta': content[ 'meta' ], 'now': Date.now() } )
        if( expired === true ) { return { 'hit': null } }
        return { 'hit': { 'cache': { 'expiresAt': content[ 'meta' ][ 'expiresAt' ], 'fetchedAt': content[ 'meta' ][ 'fetchedAt' ], 'hit': true }, 'data': content[ 'data' ] } }
    }


    async #checkParams( { match, toolName, userParams } ) {
        const { main, routeName } = match
        const { sharedLists } = await this
            .#sharedLists( { match } )
        const { routeParameters } = Call
            .#routeParameters( { main, routeName } )
        const { parameters } = Tools
            .parameters( { routeParameters, sharedLists } )
        const expected = JSON.stringify( parameters )
        const missing = Object
            .entries( parameters )
            .filter( ( [ key, definition ] ) => definition[ 'required' ] === true && userParams[ key ] === undefined )
            .map( ( [ key ] ) => key )
        if( missing.length > 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'CAL-E009', 'values': { 'tool': toolName, 'params': missing.join( ', ' ), expected } } )
            return { 'status': false, 'errors': [ entry ], 'params': null }
        }
        const { userParams: params, issues } = ParamSchema
            .apply( { 'namespace': main[ 'namespace' ], routeName, routeParameters, sharedLists, userParams } )
        if( issues.length > 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'CAL-E002', 'values': { 'tool': toolName, 'issues': issues.join( '; ' ) } } )
            return { 'status': false, 'errors': [ entry ], 'params': null }
        }
        return { 'status': true, 'errors': [], params }
    }


    #envFile() {
        const { path } = this.#environmentManager
            .location( { 'name': 'envFile', 'override': null } )
        const { text: file } = this.#environmentManager
            .display( { path } )
        return { file }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return Call
            .#failed( { 'errors': [ entry ] } )
    }


    #fetchFailed( { messages, required, toolName } ) {
        const reason = messages.length > 0 ? messages.join( '; ' ) : 'no message from the API'
        const auth = messages
            .some( ( message ) => Call.#authMarkers.some( ( marker ) => String( message ).includes( marker ) ) )
        if( auth === true && required.length > 0 ) {
            const { file } = this
                .#envFile()
            return this.#fail( { 'code': 'CAL-E011', 'values': { 'tool': toolName, reason, 'keys': required.join( ', ' ), file } } )
        }
        if( auth === true ) { return this.#fail( { 'code': 'CAL-E013', 'values': { 'tool': toolName, reason } } ) }
        return this.#fail( { 'code': 'CAL-E010', 'values': { 'tool': toolName, reason } } )
    }


    async #find( { name, source } ) {
        const { status: folderStatus, errors: folderErrors, match: near } = await this
            .#findInFolder( { name, source } )
        if( folderStatus === false ) { return { 'status': false, 'errors': folderErrors, 'match': null } }
        if( near !== null ) { return { 'status': true, 'errors': [], 'match': near } }
        const { status, errors, schemas } = await this
            .#loadedSchemas()
        if( status === false ) { return { 'status': false, errors, 'match': null } }
        const candidates = schemas
            .filter( ( schema ) => schema.loaded === true && ( source === null || schema.source === source ) )
        if( source !== null && candidates.length === 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'CAL-E006', 'values': { source } } )
            return { 'status': false, 'errors': [ entry ], 'match': null }
        }
        const { match } = Call
            .#match( { 'schemas': candidates, name } )
        if( match !== null ) { return { 'status': true, 'errors': [], match } }
        const { entry } = this.#codeManager
            .entry( { 'code': 'CAL-E007', 'values': { 'tool': name } } )
        return { 'status': false, 'errors': [ entry ], 'match': null }
    }


    async #findInFolder( { name, source } ) {
        const cut = name.lastIndexOf( '_' )
        if( cut === -1 ) { return { 'status': true, 'errors': [], 'match': null } }
        const folder = name.slice( cut + 1 )
        const { status, errors, schemas } = await this
            .#folderSchemas( { folder } )
        if( status === false ) { return { 'status': false, errors, 'match': null } }
        const candidates = schemas
            .filter( ( schema ) => schema.loaded === true && ( source === null || schema.source === source ) )
        const { match } = Call
            .#match( { 'schemas': candidates, name } )
        return { 'status': true, 'errors': [], match }
    }


    async #folderSchemas( { folder } ) {
        if( Object.hasOwn( this.#folders, folder ) ) { return this.#folders[ folder ] }
        const loaded = await this.#schemas
            .loadFolder( { folder } )
        if( loaded.status === true ) { this.#folders[ folder ] = loaded }
        return loaded
    }


    async #loadedSchemas() {
        if( this.#loaded !== null ) { return this.#loaded }
        const loaded = await this.#schemas
            .loadAll()
        if( loaded.status === true ) { this.#loaded = loaded }
        return loaded
    }


    async #sharedLists( { match } ) {
        const declared = Array.isArray( match.main[ 'sharedLists' ] ) ? match.main[ 'sharedLists' ] : []
        if( declared.length === 0 ) { return { 'sharedLists': null } }
        const { status, sharedLists } = await this.#schemas
            .sharedLists( { 'main': match.main, 'listsFolder': match.listsFolder } )
        return { 'sharedLists': status === true ? sharedLists : null }
    }


    async #serverParams( { required } ) {
        const { tokens, findings } = Tokens
            .create( { 'environmentManager': this.#environmentManager, 'now': () => new Date() } )
        if( tokens === null ) {
            const errors = findings
                .map( ( finding ) => this.#codeManager.entry( finding ).entry )
            return { 'status': false, errors, 'missing': [], 'serverParams': {}, 'redactor': null }
        }
        const { status, errors, findings: found, missing, serverParams } = await tokens
            .serverParams( { required, 'refresh': true } )
        const problems = found
            .map( ( finding ) => this.#codeManager.entry( finding ).entry )
        if( status === false || problems.length > 0 ) { return { 'status': false, 'errors': errors.concat( problems ), 'missing': [], 'serverParams': {}, 'redactor': null } }
        const secrets = required
            .filter( ( name ) => tokens.loginFor( { name } ).login !== null && Object.hasOwn( serverParams, name ) )
            .map( ( name ) => ( { name, 'value': serverParams[ name ] } ) )
        if( secrets.length === 0 ) { return { 'status': true, 'errors': [], missing, serverParams, 'redactor': null } }
        const { redactor } = Redactor
            .create( { secrets, 'minLength': workflowConfig[ 'redaction' ][ 'minLength' ], 'replacement': workflowConfig[ 'redaction' ][ 'replacement' ] } )
        return { 'status': true, 'errors': [], missing, serverParams, redactor }
    }


    #target( { toolName } ) {
        const isSpec = toolName.includes( '/' ) && toolName.includes( '::' ) === false && toolName.endsWith( '.mjs' ) === false
        if( isSpec === false ) { return { 'status': true, 'errors': [], 'name': toolName, 'source': null } }
        const { valid, namespace, type, name: routeName, source } = IdResolver
            .parseSpecId( { 'specId': toolName } )
        const reject = ( code ) => {
            const values = code === 'CAL-E003' ? { 'tool': toolName } : { 'tool': toolName, type }
            const { entry } = this.#codeManager
                .entry( { code, values } )
            return { 'status': false, 'errors': [ entry ], 'name': null, 'source': null }
        }
        if( valid !== true ) { return reject( 'CAL-E003' ) }
        if( type === 'schema' ) { return reject( 'CAL-E004' ) }
        if( type !== 'tool' ) { return reject( 'CAL-E005' ) }
        const { toolName: name } = FlowMCP
            .buildToolName( { routeName, namespace } )
        const own = source === undefined || source === null ? null : source
        return { 'status': true, 'errors': [], name, 'source': own }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }


    static #match( { schemas, name } ) {
        const tools = schemas
            .flatMap( ( schema ) => {
                const routes = SchemaParts.of( { 'main': schema.main } ).tools
                return Object
                    .keys( routes )
                    .map( ( routeName ) => {
                        const { toolName } = FlowMCP
                            .buildToolName( { routeName, 'namespace': schema.main[ 'namespace' ] } )
                        return { 'kind': 'tool', routeName, schema, toolName }
                    } )
            } )
        const tool = tools
            .find( ( item ) => item.toolName === name )
        if( tool !== undefined ) { return Call.#matchOf( { 'item': tool } ) }
        const queries = schemas
            .flatMap( ( schema ) => {
                const resources = SchemaParts.of( { 'main': schema.main } ).resources
                return Object
                    .entries( resources )
                    .flatMap( ( [ resourceName, resource ] ) => Object
                        .keys( SchemaParts.queriesOf( { resource } ).queries )
                        .map( ( queryName ) => ( { 'kind': 'resource', queryName, resourceName, schema, 'toolName': `${ queryName }_${ schema.main[ 'namespace' ] }` } ) ) )
            } )
        const query = queries
            .find( ( item ) => item.toolName === name )
        if( query !== undefined ) { return Call.#matchOf( { 'item': query } ) }
        return { 'match': null }
    }


    static #matchOf( { item } ) {
        const { schema } = item
        const match = Object
            .assign( {}, item, { 'handlersFn': schema.handlersFn, 'listsFolder': schema.listsFolder, 'main': schema.main } )
        return { match }
    }


    static #routeParameters( { main, routeName } ) {
        const parameters = main[ 'tools' ][ routeName ][ 'parameters' ]
        return { 'routeParameters': Array.isArray( parameters ) ? parameters : [] }
    }
}


export { Call }
