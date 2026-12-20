import { FlowMCP } from 'flowmcp'


class Tools {
    static #userParam = '{{USER_PARAM}}'
    static #listTemplate = /\{\{(\w+):(\w+)\}\}/


    static entries( { schema } ) {
        const { main, ref } = schema
        const namespace = main[ 'namespace' ]
        const tags = Array.isArray( main[ 'tags' ] ) ? main[ 'tags' ] : []
        const schemaName = typeof main[ 'name' ] === 'string' ? main[ 'name' ] : ''
        const routes = main[ 'tools' ] === undefined ? {} : main[ 'tools' ]
        const resources = main[ 'resources' ] === undefined ? {} : main[ 'resources' ]
        const tools = Object
            .entries( routes )
            .map( ( [ routeName, route ] ) => {
                const { toolName } = FlowMCP
                    .buildToolName( { routeName, namespace } )
                const description = typeof route[ 'description' ] === 'string' ? route[ 'description' ] : ''
                return { description, namespace, 'ref': ref, routeName, schemaName, tags, toolName, 'type': 'tool' }
            } )
        const queries = Object
            .entries( resources )
            .flatMap( ( [ , resource ] ) => {
                const fallback = typeof resource[ 'description' ] === 'string' ? resource[ 'description' ] : ''
                const items = Object
                    .entries( resource[ 'queries' ] === undefined ? {} : resource[ 'queries' ] )
                    .map( ( [ queryName, query ] ) => {
                        const description = typeof query[ 'description' ] === 'string' ? query[ 'description' ] : fallback
                        return { description, namespace, 'ref': ref, 'routeName': queryName, schemaName, tags, 'toolName': `${ queryName }_${ namespace }`, 'type': 'resource' }
                    } )
                return items
            } )
        return { 'entries': tools.concat( queries ) }
    }


    static example( { cliName, toolName, requiredParams } ) {
        const parts = requiredParams
            .map( ( param ) => {
                const { key, type, examples } = param
                if( type === 'number' ) { return `"${ key }":1` }
                if( type === 'boolean' ) { return `"${ key }":true` }
                if( examples.length > 0 ) { return `"${ key }":"${ examples[ 0 ] }"` }
                return `"${ key }":"<${ key }>"`
            } )
        if( parts.length === 0 ) { return { 'example': `${ cliName } call ${ toolName }` } }
        return { 'example': `${ cliName } call ${ toolName } '{${ parts.join( ',' ) }}'` }
    }


    static meta( { main, routeName } ) {
        const route = Tools
            .#route( { main, routeName } )
        const method = typeof route[ 'method' ] === 'string' ? route[ 'method' ].toUpperCase() : 'GET'
        const serverParams = Array.isArray( main[ 'requiredServerParams' ] ) ? main[ 'requiredServerParams' ] : []
        const tags = Array.isArray( main[ 'tags' ] ) ? main[ 'tags' ] : []
        const cached = tags
            .some( ( tag ) => tag.startsWith( 'cacheTtl' ) )
        const flags = [
            method === 'GET' ? 'Read-only' : method,
            serverParams.length > 0 ? 'API-Key required' : 'No API-Key'
        ]
            .concat( cached === true ? [ 'Cached' ] : [] )
        return { 'meta': flags.join( ' | ' ) }
    }


    static parameterDetails( { main, routeName } ) {
        const route = Tools
            .#route( { main, routeName } )
        const parameters = Array.isArray( route[ 'parameters' ] ) ? route[ 'parameters' ] : []
        const details = parameters
            .filter( ( param ) => param[ 'position' ][ 'value' ] === Tools.#userParam )
            .map( ( param ) => {
                const { detail } = Tools
                    .#detailOf( { param } )
                return detail
            } )
        const requiredParams = details
            .filter( ( detail ) => detail.optional === false )
        const optionalParams = details
            .filter( ( detail ) => detail.optional === true )
        return { requiredParams, optionalParams }
    }


    static parameters( { routeParameters, sharedLists } ) {
        const pairs = routeParameters
            .filter( ( param ) => param[ 'position' ][ 'value' ] === Tools.#userParam )
            .map( ( param ) => {
                const { key } = param[ 'position' ]
                if( param[ 'z' ] === undefined ) { return [ key, { 'required': true, 'type': 'string' } ] }
                const { entry } = Tools
                    .#parameterOf( { 'z': param[ 'z' ], sharedLists } )
                return [ key, entry ]
            } )
        const parameters = Object
            .fromEntries( pairs )
        return { parameters }
    }


    static #detailOf( { param } ) {
        const key = param[ 'position' ][ 'key' ]
        const primitive = param[ 'z' ] === undefined ? 'string()' : param[ 'z' ][ 'primitive' ]
        const options = param[ 'z' ] === undefined || Array.isArray( param[ 'z' ][ 'options' ] ) === false ? [] : param[ 'z' ][ 'options' ]
        const optional = options
            .some( ( option ) => option.startsWith( 'optional' ) )
        const typeMatch = primitive.match( /^(\w+)\(/ )
        const type = typeMatch === null ? 'string' : typeMatch[ 1 ]
        if( primitive.startsWith( 'enum(' ) === false ) { return { 'detail': { 'examples': [], key, 'list': null, optional, type } } }
        const inner = primitive.slice( 5, -1 )
        const template = inner.match( Tools.#listTemplate )
        if( template !== null ) {
            const list = template[ 1 ]
                .replace( /([a-z0-9])([A-Z])/g, '$1-$2' )
                .toLowerCase()
            return { 'detail': { 'examples': [], key, list, optional, type } }
        }
        const examples = inner
            .split( ',' )
            .map( ( value ) => value.trim().replace( /^'|'$/g, '' ) )
            .filter( ( value ) => value.length > 0 )
        return { 'detail': { examples, key, 'list': null, optional, type } }
    }


    static #parameterOf( { z, sharedLists } ) {
        const { primitive } = z
        const options = Array.isArray( z[ 'options' ] ) ? z[ 'options' ] : []
        const optional = options
            .some( ( option ) => option === 'optional()' )
        const defaultOption = options
            .find( ( option ) => option.startsWith( 'default(' ) )
        const entry = { 'required': optional === false && defaultOption === undefined }
        if( primitive.startsWith( 'enum(' ) ) {
            const { filled } = Tools
                .#interpolate( { primitive, sharedLists } )
            entry[ 'type' ] = 'enum'
            entry[ 'values' ] = filled
                .slice( 5, -1 )
                .split( ',' )
                .map( ( value ) => value.trim() )
                .filter( ( value ) => value.length > 0 )
        } else if( primitive.startsWith( 'number(' ) ) {
            entry[ 'type' ] = 'number'
        } else if( primitive.startsWith( 'boolean(' ) ) {
            entry[ 'type' ] = 'boolean'
        } else if( primitive.startsWith( 'array(' ) ) {
            entry[ 'type' ] = 'array'
        } else {
            entry[ 'type' ] = 'string'
        }
        if( defaultOption !== undefined ) {
            const inner = defaultOption.slice( 8, -1 )
            const parsed = Number( inner )
            entry[ 'default' ] = Number.isNaN( parsed ) ? inner : parsed
        }
        return { entry }
    }


    static #interpolate( { primitive, sharedLists } ) {
        if( primitive.includes( '{{' ) === false || sharedLists === null ) { return { 'filled': primitive } }
        const { result } = FlowMCP
            .interpolateEnum( { 'template': primitive, sharedLists } )
        return { 'filled': result }
    }


    static #route( { main, routeName } ) {
        const routes = main[ 'tools' ] === undefined ? {} : main[ 'tools' ]
        return Object.hasOwn( routes, routeName ) ? routes[ routeName ] : {}
    }
}


export { Tools }
