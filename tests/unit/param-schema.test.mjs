import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'
import { writeFile, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { createTestHome } from '../helpers/test-home.mjs'

const { ParamSchema } = await import( '../../src/lib/ParamSchema.mjs' )
const { FlowMcpCli } = await import( '../../src/task/FlowMcpCli.mjs' )


const userParam = ( { key, primitive, options } ) => {
    const param = { 'position': { key, 'value': '{{USER_PARAM}}', 'location': 'query' }, 'z': { primitive, options } }

    return param
}

const LIMIT_PARAM = userParam( { 'key': 'limit', 'primitive': 'number()', 'options': [ 'min(1)', 'max(50)', 'default(10)' ] } )
const LANG_PARAM = userParam( { 'key': 'lang', 'primitive': 'enum(en,de)', 'options': [ 'default(en)' ] } )


describe( 'ParamSchema.apply', () => {
    it( 'fills declared defaults for omitted parameters', () => {
        const { userParams, issues } = ParamSchema.apply( {
            'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ LIMIT_PARAM, LANG_PARAM ], 'sharedLists': null, 'userParams': {}
        } )

        expect( issues ).toEqual( [] )
        expect( userParams ).toEqual( { 'limit': 10, 'lang': 'en' } )
    } )


    it( 'keeps given values and unknown keys unchanged', () => {
        const filterParam = userParam( { 'key': 'filter', 'primitive': 'object()', 'options': [] } )
        const { userParams, issues } = ParamSchema.apply( {
            'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ LIMIT_PARAM, filterParam ], 'sharedLists': null,
            'userParams': { 'limit': 5, 'filter': { 'kind': 'shop' }, 'extra': 'x' }
        } )

        expect( issues ).toEqual( [] )
        expect( userParams ).toEqual( { 'limit': 5, 'filter': { 'kind': 'shop' }, 'extra': 'x' } )
    } )


    it( 'reports values outside min/max and outside the enum', () => {
        const { issues } = ParamSchema.apply( {
            'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ LIMIT_PARAM, LANG_PARAM ], 'sharedLists': null,
            'userParams': { 'limit': 99, 'lang': 'xx' }
        } )

        expect( issues ).toHaveLength( 2 )
        expect( issues[ 0 ] ).toMatch( /^limit: / )
        expect( issues[ 1 ] ).toMatch( /^lang: / )
    } )


    it( 'checks shared-list enums after resolving them', () => {
        const colorParam = userParam( { 'key': 'color', 'primitive': 'enum({{colors:id}})', 'options': [] } )
        const sharedLists = { 'colors': [ { 'id': 'red' }, { 'id': 'blue' } ] }
        const args = { 'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ colorParam ], sharedLists }

        const { issues: accepted } = ParamSchema.apply( Object.assign( {}, args, { 'userParams': { 'color': 'red' } } ) )
        const { issues: rejected } = ParamSchema.apply( Object.assign( {}, args, { 'userParams': { 'color': 'pink' } } ) )

        expect( accepted ).toEqual( [] )
        expect( rejected ).toHaveLength( 1 )
    } )


    it( 'leaves an unresolvable enum unchecked', () => {
        const colorParam = userParam( { 'key': 'color', 'primitive': 'enum({{colors}})', 'options': [] } )
        const { userParams, issues } = ParamSchema.apply( {
            'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ colorParam ], 'sharedLists': null, 'userParams': { 'color': 'red' }
        } )

        expect( issues ).toEqual( [] )
        expect( userParams ).toEqual( { 'color': 'red' } )
    } )


    it( 'leaves an enum without values in its parentheses unchecked', () => {
        const chainParam = userParam( { 'key': 'chainId', 'primitive': 'enum()', 'options': [ 'values(1,8453)' ] } )
        const { userParams, issues } = ParamSchema.apply( {
            'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ chainParam ], 'sharedLists': null, 'userParams': { 'chainId': 8453 }
        } )

        expect( issues ).toEqual( [] )
        expect( userParams ).toEqual( { 'chainId': 8453 } )
    } )


    it( 'checks a JSON number against an enum of digit values as text and passes it on unchanged', () => {
        const chainParam = userParam( { 'key': 'chainId', 'primitive': 'enum(1,8453)', 'options': [] } )
        const args = { 'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ chainParam ], 'sharedLists': null }

        const { userParams, issues: accepted } = ParamSchema.apply( Object.assign( {}, args, { 'userParams': { 'chainId': 8453 } } ) )
        const { issues: rejected } = ParamSchema.apply( Object.assign( {}, args, { 'userParams': { 'chainId': 10 } } ) )

        expect( accepted ).toEqual( [] )
        expect( userParams ).toEqual( { 'chainId': 8453 } )
        expect( rejected ).toHaveLength( 1 )
    } )


    it( 'ignores fixed parameters that are not caller input', () => {
        const formatParam = { 'position': { 'key': 'format', 'value': 'json', 'location': 'query' }, 'z': { 'primitive': 'string()', 'options': [] } }
        const { userParams, issues } = ParamSchema.apply( {
            'namespace': 'demo', 'routeName': 'getThing', 'routeParameters': [ formatParam ], 'sharedLists': null, 'userParams': {}
        } )

        expect( issues ).toEqual( [] )
        expect( userParams ).toEqual( {} )
    } )
} )


const testHome = createTestHome( { suite: 'param-schema' } )
const SOURCE_NAME = 'paramecho'
const SOURCE_DIR = join( testHome.schemasDir, SOURCE_NAME, 'providers' )
const ENV_PATH = testHome.envPath( '.paramecho' )
const CWD = join( tmpdir(), `flowmcp-param-schema-${Date.now()}` )

const ECHO_SCHEMA = `export const main = {
    namespace: 'paramecho',
    name: 'ParamEcho',
    description: 'Echoes the parameters the handler receives',
    version: '4.0.0',
    docs: [],
    tags: [ 'test' ],
    root: 'https://example.invalid',
    requiredServerParams: [],
    headers: {},
    tools: {
        echo: {
            method: 'GET',
            description: 'Echo the received parameters',
            path: '/echo',
            parameters: [
                { position: { key: 'limit', value: '{{USER_PARAM}}', location: 'query' }, z: { primitive: 'number()', options: [ 'min(1)', 'max(50)', 'default(10)' ] } },
                { position: { key: 'lang', value: '{{USER_PARAM}}', location: 'query' }, z: { primitive: 'enum(en,de)', options: [ 'default(en)' ] } }
            ]
        }
    }
}

export const handlers = ( { sharedLists, libraries } ) => ( {
    echo: {
        executeRequest: async ( { struct, payload } ) => {
            return { struct, response: { received: payload.userParams } }
        }
    }
} )
`


describe( 'FlowMcpCli.callTool applies the parameter schema (CAL-002)', () => {
    beforeAll( async () => {
        await testHome.setup()
        await mkdir( SOURCE_DIR, { recursive: true } )
        await writeFile( ENV_PATH, '', 'utf-8' )
        await writeFile( join( SOURCE_DIR, 'echo.mjs' ), ECHO_SCHEMA, 'utf-8' )

        const registry = {
            'name': SOURCE_NAME,
            'version': '1.0.0',
            'description': 'Parameter schema test source',
            'schemaSpec': '4.0.0',
            'schemas': [ { 'namespace': SOURCE_NAME, 'file': 'echo.mjs', 'name': 'ParamEcho', 'requiredServerParams': [] } ]
        }
        await writeFile( join( SOURCE_DIR, '_registry.json' ), JSON.stringify( registry, null, 4 ), 'utf-8' )

        const globalConfig = {
            'envPath': ENV_PATH,
            'flowmcpCore': { 'version': '2.0.0', 'commit': 'abc', 'schemaSpec': '4.0.0' },
            'initialized': new Date().toISOString(),
            'sources': { [ SOURCE_NAME ]: { 'type': 'local', 'schemaCount': 1 } },
            'schemaFolders': [ { 'name': SOURCE_NAME, 'path': `~/.flowmcp/schemas/${SOURCE_NAME}` } ]
        }
        await writeFile( testHome.globalConfigPath, JSON.stringify( globalConfig, null, 4 ), 'utf-8' )

        await mkdir( join( CWD, '.flowmcp' ), { recursive: true } )
        await writeFile( join( CWD, '.flowmcp', 'config.json' ), JSON.stringify( { 'root': '~/.flowmcp' }, null, 4 ), 'utf-8' )
    } )


    afterAll( async () => {
        await rm( CWD, { recursive: true, force: true } ).catch( () => {} )
        await testHome.teardown()
    } )


    it( 'hands the declared defaults to the handler', async () => {
        const { result } = await FlowMcpCli.callTool( { 'toolName': 'echo_paramecho', 'jsonArgs': '{}', 'cwd': CWD } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'content' ][ 'received' ] ).toEqual( { 'limit': 10, 'lang': 'en' } )
    }, 15000 )


    it( 'rejects a value outside the declared range before the handler runs', async () => {
        const { result } = await FlowMcpCli.callTool( { 'toolName': 'echo_paramecho', 'jsonArgs': '{"limit":99}', 'cwd': CWD } )

        expect( result[ 'status' ] ).toBe( false )
        expect( result[ 'error' ] ).toMatch( /^CAL-002 callTool: Invalid parameter\(s\): limit: / )
    }, 15000 )
} )
