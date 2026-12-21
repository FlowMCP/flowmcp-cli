import { dirname } from 'node:path'

import { FlowMCP, ResourceDatabaseManager } from 'flowmcp'

import { ParamSchema } from '../helpers/ParamSchema.mjs'
import { Schemas } from '../helpers/Schemas.mjs'


class PrivateSchema {
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async call( { jsonArgs, schemaPath, toolName, listsDir } ) {
        const userParams = jsonArgs === null ? {} : jsonArgs
        const { status: s1, errors: e1, kind, files } = this.#environmentManager
            .inputFiles( { 'path': schemaPath, 'extensions': [ '.mjs' ], 'recursive': false } )
        if( s1 === false ) { return PrivateSchema.#failed( { 'errors': e1 } ) }
        if( kind !== 'file' ) { return this.#fail( { 'code': 'PRV-E002', 'values': { 'file': schemaPath } } ) }
        const [ filePath ] = files
        const { status: s2, errors: e2, folder } = this
            .#listsFolder( { listsDir } )
        if( s2 === false ) { return PrivateSchema.#failed( { 'errors': e2 } ) }
        const { status: s3, errors: e3, loaded } = await this.#schemas
            .pipeline( { filePath, 'listsFolder': folder } )
        if( s3 === false ) { return PrivateSchema.#failed( { 'errors': e3 } ) }
        const { main, handlerMap, resourceHandlerMap, libraries } = loaded
        const { status: s4, match } = PrivateSchema
            .#matchTool( { main, toolName } )
        if( s4 === false ) { return this.#fail( { 'code': 'PRV-E007', 'values': { 'tool': toolName, 'namespace': main[ 'namespace' ], 'available': match.available } } ) }
        const required = Array.isArray( main[ 'requiredServerParams' ] ) ? main[ 'requiredServerParams' ] : []
        const { status: s5, errors: e5, missing, serverParams } = this.#environmentManager
            .serverParams( { required } )
        if( s5 === false ) { return PrivateSchema.#failed( { 'errors': e5 } ) }
        if( missing.length > 0 ) { return this.#fail( { 'code': 'PRV-E008', 'values': { 'tool': toolName, 'keys': missing.join( ', ' ) } } ) }
        if( match.kind === 'resource' ) { return this.#resource( { main, resourceHandlerMap, libraries, match, userParams, 'schemaDir': dirname( filePath ) } ) }
        const { userParams: params, issues } = ParamSchema
            .apply( { 'namespace': main[ 'namespace' ], 'routeName': match.routeName, 'routeParameters': main[ 'tools' ][ match.routeName ][ 'parameters' ], 'sharedLists': loaded[ 'sharedLists' ], userParams } )
        if( issues.length > 0 ) { return this.#fail( { 'code': 'PRV-E011', 'values': { 'tool': toolName, 'issues': issues.join( '; ' ) } } ) }
        const { value: timeout } = this.#environmentManager
            .requestTimeout()
        try {
            const struct = await FlowMCP
                .fetch( { main, handlerMap, 'userParams': params, serverParams, 'routeName': match.routeName, timeout } )
            const messages = Array.isArray( struct[ 'messages' ] ) ? struct[ 'messages' ] : []
            if( struct[ 'status' ] === false ) { return this.#fail( { 'code': 'PRV-E009', 'values': { 'tool': match.wireName, 'reason': messages.length > 0 ? messages.join( '; ' ) : 'API call failed' } } ) }
            return this.#answered( { 'content': struct[ 'data' ], messages, 'toolName': match.wireName } )
        } catch( error ) {
            return this.#fail( { 'code': 'PRV-E009', 'values': { 'tool': match.wireName, 'reason': error.message } } )
        }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return PrivateSchema
            .#failed( { 'errors': [ entry ] } )
    }


    #listsFolder( { listsDir } ) {
        if( listsDir === null ) { return { 'status': true, 'errors': [], 'folder': null } }
        const { status, errors, kind } = this.#environmentManager
            .inputFiles( { 'path': listsDir, 'extensions': [ '.mjs' ], 'recursive': false } )
        if( status === false ) { return { 'status': false, errors, 'folder': null } }
        if( kind !== 'folder' ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'PRV-E005', 'values': { 'folder': listsDir } } )
            return { 'status': false, 'errors': [ entry ], 'folder': null }
        }
        const { path } = this.#environmentManager
            .exists( { 'path': listsDir } )
        return { 'status': true, 'errors': [], 'folder': path }
    }


    async #resource( { main, resourceHandlerMap, libraries, match, userParams, schemaDir } ) {
        const schemaRef = main[ 'namespace' ]
        const { resourceName, queryName, wireName } = match
        const { basisFolder } = ResourceDatabaseManager
            .getBasisFolder()
        const { missing } = this.#environmentManager
            .missingDatabases( { 'resources': main[ 'resources' ], schemaDir, 'basis': basisFolder } )
        if( missing.length > 0 ) {
            const reason = missing
                .map( ( item ) => `database of '${ item.resourceName }' not found at ${ item.file }; the CLI never creates it here, run resource create first` )
                .join( '; ' )
            return this.#fail( { 'code': 'PRV-E010', 'values': { 'tool': wireName, reason } } )
        }
        try {
            await FlowMCP
                .initializeResourceDbs( { 'resources': main[ 'resources' ], schemaRef, schemaDir } )
            const handlerMap = resourceHandlerMap !== undefined && Object.hasOwn( resourceHandlerMap, resourceName ) ? resourceHandlerMap[ resourceName ] : {}
            const { struct } = await FlowMCP
                .executeResource( { 'resourceDefinition': main[ 'resources' ][ resourceName ], resourceName, queryName, userParams, handlerMap, schemaRef, libraries } )
            const messages = Array.isArray( struct[ 'messages' ] ) ? struct[ 'messages' ] : []
            if( struct[ 'status' ] === false ) { return this.#fail( { 'code': 'PRV-E010', 'values': { 'tool': wireName, 'reason': messages.length > 0 ? messages.join( '; ' ) : 'Resource query failed' } } ) }
            return this.#answered( { 'content': struct[ 'data' ], messages, 'toolName': wireName } )
        } catch( error ) {
            return this.#fail( { 'code': 'PRV-E010', 'values': { 'tool': wireName, 'reason': error.message } } )
        }
    }


    #answered( { content, messages, toolName } ) {
        const notes = messages
            .map( ( message ) => this.#codeManager.entry( { 'code': 'PRV-I012', 'values': { 'tool': toolName, 'message': String( message ) } } ).entry )
        const { entry } = this.#codeManager
            .entry( { 'code': 'PRV-S013', 'values': { 'tool': toolName } } )
        return { 'result': { 'codes': notes.concat( [ entry ] ), content, 'status': true, toolName } }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }


    static #matchTool( { main, toolName } ) {
        const namespace = main[ 'namespace' ]
        const tools = Object
            .keys( main[ 'tools' ] === undefined ? {} : main[ 'tools' ] )
            .map( ( routeName ) => {
                const { toolName: wireName } = FlowMCP
                    .buildToolName( { routeName, namespace } )
                return { 'kind': 'tool', 'queryName': null, 'resourceName': null, routeName, wireName }
            } )
        const queries = Object
            .entries( main[ 'resources' ] === undefined ? {} : main[ 'resources' ] )
            .flatMap( ( [ resourceName, resource ] ) => Object
                .keys( resource[ 'queries' ] === undefined ? {} : resource[ 'queries' ] )
                .map( ( queryName ) => ( { 'kind': 'resource', queryName, resourceName, 'routeName': null, 'wireName': `${ queryName }_${ namespace }` } ) ) )
        const all = tools
            .concat( queries )
        const found = all
            .find( ( item ) => item.wireName === toolName || item.routeName === toolName || item.queryName === toolName )
        if( found !== undefined ) { return { 'status': true, 'match': found } }
        const available = all.length > 0 ? all.map( ( item ) => item.wireName ).join( ', ' ) : 'none'
        return { 'status': false, 'match': { available } }
    }
}


export { PrivateSchema }
