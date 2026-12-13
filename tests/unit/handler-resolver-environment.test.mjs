import { describe, it, expect, beforeEach, afterEach } from '@jest/globals'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { HandlerResolver } from '../../src/lib/HandlerResolver.mjs'


// The CLI hands core the schema main and the resources folder; core freezes main,
// builds the environment manager and calls the handler factory exactly once with it.

const createMain = () => ( {
    'namespace': 'envtest',
    'requiredLibraries': [],
    'sharedLists': [],
    'tools': {
        'ping': { 'method': 'GET', 'description': 'ping', 'parameters': [] },
        'pong': { 'method': 'GET', 'description': 'pong', 'parameters': [] }
    }
} )

const createConfig = () => ( {
    'errorCodes': { 'ENVTEST-001': { 'severity': 'ERROR', 'message': 'test failure' } },
    'resources': { 'db': 'sub/data.db' },
    'settings': { 'limit': 5 }
} )

const FILE_PATH = '/tmp/does-not-exist/schema.mjs'


describe( 'HandlerResolver — resources folder and environment manager', () => {
    let savedResources

    beforeEach( () => {
        savedResources = process.env.FLOWMCP_RESOURCES
    } )

    afterEach( () => {
        if( savedResources === undefined ) { delete process.env.FLOWMCP_RESOURCES }
        else { process.env.FLOWMCP_RESOURCES = savedResources }
    } )


    it( 'resourcesFolder() uses FLOWMCP_RESOURCES when it is set', () => {
        process.env.FLOWMCP_RESOURCES = '/srv/flowmcp-resources'
        const { resourcesFolder } = HandlerResolver.resourcesFolder()

        expect( resourcesFolder ).toBe( '/srv/flowmcp-resources' )
    } )


    it( 'resourcesFolder() falls back to ~/.flowmcp/resources', () => {
        delete process.env.FLOWMCP_RESOURCES
        const { resourcesFolder } = HandlerResolver.resourcesFolder()

        expect( resourcesFolder ).toBe( join( homedir(), '.flowmcp', 'resources' ) )
    } )


    it( 'calls the factory once with an environment manager and resolves resources against the folder', async () => {
        process.env.FLOWMCP_RESOURCES = '/srv/flowmcp-resources'
        const main = createMain()
        const calls = []
        const handlersFn = ( { environmentManager } ) => {
            calls.push( environmentManager )
            const { resourcesManager, settingsManager } = environmentManager.createManagers( { config: createConfig() } )
            const resources = resourcesManager.import()
            const settings = settingsManager.import()

            return {
                'ping': {
                    'executeRequest': async ( { struct } ) => {
                        struct.data = { 'db': resources.db, 'limit': settings.limit }

                        return { struct }
                    }
                }
            }
        }

        const { handlerMap } = await HandlerResolver.resolve( { main, handlersFn, filePath: FILE_PATH } )
        const struct = { 'status': true, 'messages': [], 'data': null }
        await handlerMap.ping.executeRequest( { struct, payload: { 'userParams': {} } } )

        expect( calls ).toHaveLength( 1 )
        expect( typeof calls[ 0 ].createManagers ).toBe( 'function' )
        expect( Object.keys( handlerMap ).sort() ).toEqual( [ 'ping', 'pong' ] )
        expect( handlerMap.pong.executeRequest ).toBeNull()
        expect( struct.data ).toEqual( { 'db': '/srv/flowmcp-resources/sub/data.db', 'limit': 5 } )
    } )


    it( 'freezes main', async () => {
        const main = createMain()
        await HandlerResolver.resolve( { main, handlersFn: () => ( {} ), filePath: FILE_PATH } )

        expect( Object.isFrozen( main ) ).toBe( true )
        expect( Object.isFrozen( main.tools.ping ) ).toBe( true )
    } )


    it( 'surfaces a coded environment manager failure instead of degrading to empty handlers', async () => {
        const main = createMain()
        const handlersFn = ( { environmentManager } ) => {
            environmentManager.createManagers( { config: { 'errorCodes': {}, 'resources': {}, 'settings': {} } } )

            return {}
        }

        await expect(
            HandlerResolver.resolve( { main, handlersFn, filePath: FILE_PATH } )
        ).rejects.toThrow( /^ENVM-010/ )
    } )
} )
