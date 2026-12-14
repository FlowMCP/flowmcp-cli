import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

import { createTestHome } from '../helpers/test-home.mjs'

const { FlowMcpCli } = await import( '../../src/task/FlowMcpCli.mjs' )


const here = dirname( fileURLToPath( import.meta.url ) )
const NOTES_SCHEMA = join( here, '..', 'fixtures', 'private', 'notes-schema.mjs' )
const EXPECTED_MESSAGES = [ 'NOTESECHO-001: nothing matched', "NOTESECHO-002: value passed on as given 'Foo'" ]

const testHome = createTestHome( { suite: 'call-success-messages' } )
const SOURCE_NAME = 'notesecho'
const SOURCE_DIR = join( testHome.schemasDir, SOURCE_NAME, 'providers' )
const ENV_PATH = testHome.envPath( '.notesecho' )
const CWD = join( tmpdir(), `flowmcp-call-success-messages-${Date.now()}` )


describe( 'messages of a successful call reach the caller', () => {
    beforeAll( async () => {
        await testHome.setup()
        await mkdir( SOURCE_DIR, { recursive: true } )
        await writeFile( ENV_PATH, '', 'utf-8' )
        await writeFile( join( SOURCE_DIR, 'notes.mjs' ), await readFile( NOTES_SCHEMA, 'utf-8' ), 'utf-8' )

        const registry = {
            'name': SOURCE_NAME,
            'version': '1.0.0',
            'description': 'Success messages test source',
            'schemaSpec': '4.0.0',
            'schemas': [ { 'namespace': SOURCE_NAME, 'file': 'notes.mjs', 'name': 'NotesEcho', 'requiredServerParams': [] } ]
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


    it( 'call returns the INFO and WARNING messages next to the content', async () => {
        const { result } = await FlowMcpCli.callTool( { 'toolName': 'echo_notesecho', 'jsonArgs': '{}', 'cwd': CWD } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'content' ] ).toEqual( { 'ok': true } )
        expect( result[ 'messages' ] ).toEqual( EXPECTED_MESSAGES )
    }, 15000 )


    it( 'private call returns the INFO and WARNING messages next to the content', async () => {
        const { result } = await FlowMcpCli.privateCall( {
            'schemaPath': NOTES_SCHEMA, 'toolName': 'echo_notesecho', 'jsonArgs': '{}', 'listsDir': null, 'cwd': CWD
        } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'content' ] ).toEqual( { 'ok': true } )
        expect( result[ 'messages' ] ).toEqual( EXPECTED_MESSAGES )
    }, 15000 )
} )
