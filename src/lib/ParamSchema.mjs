import { FlowMCP } from 'flowmcp'


// The MCP path hands a tool's zod shape (core FlowMCP.prepareServerTool) to the MCP SDK, which
// fills declared defaults and checks min/max/enum before a handler runs. `flowmcp call` and
// `flowmcp private call` passed the parsed JSON straight to FlowMCP.fetch, so handlers saw no
// defaults and unchecked values. ParamSchema applies the same zod definitions on the CLI side.
//
// Scope, deliberately narrow:
// - Only user parameters (`{{USER_PARAM}}`) with a `z` block are checked; fixed values such as
//   `format: 'json'` are not caller input.
// - An enum whose shared-list token cannot be resolved, or whose parentheses carry no values
//   (`enum()` with the values elsewhere), stays unchecked (no false rejection).
// - Enum values are strings; a JSON number is checked as its text (`1` against `enum(1,8453)`).
// - Zod is used to check, and its output is taken only where a declared default filled an
//   omitted value. A given value is passed on unchanged: core maps `object()` to `z.object( {} )`,
//   whose output would drop every key.
class ParamSchema {
    static apply( { namespace, routeName, routeParameters, sharedLists, userParams } ) {
        const { parameters } = ParamSchema.#checkableParameters( { routeParameters, sharedLists } )

        if( parameters.length === 0 ) {
            return { userParams, 'issues': [] }
        }

        const probeMain = {
            namespace,
            'tools': {
                [ routeName ]: { 'description': routeName, parameters }
            }
        }
        const { zod } = FlowMCP.prepareServerTool( { 'main': probeMain, 'handlerMap': {}, 'serverParams': {}, routeName } )
        const enumKeys = parameters
            .filter( ( { z } ) => z[ 'primitive' ].startsWith( 'enum(' ) )
            .map( ( { position } ) => position[ 'key' ] )

        const { filled, issues } = Object.entries( zod )
            .reduce( ( acc, [ key, zodType ] ) => {
                const given = userParams[ key ]
                // Enum values are strings (`enum(1,8453)`); a JSON number 1 means the value '1'.
                const probe = enumKeys.includes( key ) && typeof given === 'number' ? String( given ) : given
                const parsed = zodType.safeParse( probe )

                if( !parsed[ 'success' ] ) {
                    const detail = parsed[ 'error' ][ 'issues' ]
                        .map( ( issue ) => issue[ 'message' ] )
                        .join( ', ' )
                    acc[ 'issues' ].push( `${key}: ${detail}` )

                    return acc
                }

                if( given === undefined && parsed[ 'data' ] !== undefined ) {
                    acc[ 'filled' ][ key ] = parsed[ 'data' ]
                }

                return acc
            }, { 'filled': {}, 'issues': [] } )

        const merged = Object.assign( {}, userParams, filled )

        return { 'userParams': merged, issues }
    }


    static #checkableParameters( { routeParameters, sharedLists } ) {
        const parameters = routeParameters
            .filter( ( param ) => {
                const { position, z } = param
                const isUserParam = position !== undefined && position[ 'value' ] === '{{USER_PARAM}}'
                const hasPrimitive = z !== undefined && typeof z[ 'primitive' ] === 'string'

                return isUserParam && hasPrimitive
            } )
            .map( ( param ) => {
                const { position, z } = param
                const { primitive: declared } = z
                const options = Array.isArray( z[ 'options' ] ) ? z[ 'options' ] : []

                if( !declared.includes( '{{' ) ) {
                    return ParamSchema.#unlessEmptyEnum( { position, primitive: declared, options } )
                }

                if( sharedLists === null || sharedLists === undefined ) {
                    return null
                }

                const { result: primitive } = FlowMCP.interpolateEnum( { 'template': declared, sharedLists } )

                if( primitive.includes( '{{' ) ) {
                    return null
                }

                return ParamSchema.#unlessEmptyEnum( { position, primitive, options } )
            } )
            .filter( ( param ) => param !== null )

        return { parameters }
    }


    // `enum()` without values inside the parentheses carries its values elsewhere (non-canonical
    // forms such as `values(...)` options or a separate `enum` key). Core would build `z.enum( [ '' ] )`
    // and reject every value, so such a parameter stays unchecked.
    static #unlessEmptyEnum( { position, primitive, options } ) {
        const isEmptyEnum = primitive.startsWith( 'enum(' ) && primitive.slice( 5, -1 ).trim() === ''

        if( isEmptyEnum ) {
            return null
        }

        return { position, 'z': { primitive, options } }
    }
}


export { ParamSchema }
