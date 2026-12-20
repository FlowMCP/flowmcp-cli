import { FlowMCP } from 'flowmcp'


class ParamSchema {
    static #userParam = '{{USER_PARAM}}'


    static apply( { namespace, routeName, routeParameters, sharedLists, userParams } ) {
        const { parameters } = ParamSchema
            .#checkable( { routeParameters, sharedLists } )
        if( parameters.length === 0 ) { return { userParams, 'issues': [] } }
        const main = { namespace, 'tools': { [ routeName ]: { 'description': routeName, parameters } } }
        const { zod } = FlowMCP
            .prepareServerTool( { main, 'handlerMap': {}, 'serverParams': {}, routeName } )
        const enumKeys = parameters
            .filter( ( param ) => param[ 'z' ][ 'primitive' ].startsWith( 'enum(' ) )
            .map( ( param ) => param[ 'position' ][ 'key' ] )
        const checked = Object
            .entries( zod )
            .map( ( [ key, zodType ] ) => {
                const given = userParams[ key ]
                const probe = enumKeys.includes( key ) && typeof given === 'number' ? String( given ) : given
                const parsed = zodType.safeParse( probe )
                return { given, key, parsed }
            } )
        const issues = checked
            .filter( ( item ) => item.parsed[ 'success' ] === false )
            .map( ( item ) => {
                const detail = item.parsed[ 'error' ][ 'issues' ]
                    .map( ( issue ) => issue[ 'message' ] )
                    .join( ', ' )
                return `${ item.key }: ${ detail }`
            } )
        const filledPairs = checked
            .filter( ( item ) => item.parsed[ 'success' ] === true && item.given === undefined && item.parsed[ 'data' ] !== undefined )
            .map( ( item ) => [ item.key, item.parsed[ 'data' ] ] )
        const filled = Object
            .fromEntries( filledPairs )
        const merged = Object
            .assign( {}, userParams, filled )
        return { 'userParams': merged, issues }
    }


    static #checkable( { routeParameters, sharedLists } ) {
        const parameters = routeParameters
            .filter( ( param ) => {
                const isUser = param[ 'position' ] !== undefined && param[ 'position' ][ 'value' ] === ParamSchema.#userParam
                const hasPrimitive = param[ 'z' ] !== undefined && typeof param[ 'z' ][ 'primitive' ] === 'string'
                return isUser && hasPrimitive
            } )
            .map( ( param ) => {
                const { position, z } = param
                const options = Array.isArray( z[ 'options' ] ) ? z[ 'options' ] : []
                const { primitive } = ParamSchema
                    .#resolved( { 'declared': z[ 'primitive' ], sharedLists } )
                if( primitive === null ) { return null }
                const isEmptyEnum = primitive.startsWith( 'enum(' ) && primitive.slice( 5, -1 ).trim() === ''
                if( isEmptyEnum === true ) { return null }
                return { position, 'z': { primitive, options } }
            } )
            .filter( ( param ) => param !== null )
        return { parameters }
    }


    static #resolved( { declared, sharedLists } ) {
        if( declared.includes( '{{' ) === false ) { return { 'primitive': declared } }
        if( sharedLists === null ) { return { 'primitive': null } }
        const { result } = FlowMCP
            .interpolateEnum( { 'template': declared, sharedLists } )
        if( result.includes( '{{' ) ) { return { 'primitive': null } }
        return { 'primitive': result }
    }
}


export { ParamSchema }
