import { describe, it, expect, beforeAll, afterAll, jest } from '@jest/globals'
import { writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

import { createTestHome } from '../helpers/test-home.mjs'

const { FlowMcpCli } = await import( '../../src/task/FlowMcpCli.mjs' )


// `skill show` and skill hits in `search`. Namespace skills are files
// <folder>/skills/<name>.mjs inside a schemaFolders[] source (spec 4.3.0, chapter 14).
// Nothing is run: placeholders stay as written, prefill calls are listed, not executed.
const testHome = createTestHome( { suite: 'skill-cmd' } )
const SCHEMAS_DIR = testHome.schemasDir

const GLOBAL_CONFIG = {
    'envPath': join( testHome.globalConfigDir, '.env' ),
    'flowmcpCore': { 'version': '2.0.0', 'commit': 'abc123', 'schemaSpec': '4.0.0' },
    'initialized': '2026-12-15T12:00:00.000Z',
    'schemaFolders': [
        { 'name': 'skilltest', 'path': '~/.flowmcp/schemas/skilltest' },
        { 'name': 'othersrc', 'path': '~/.flowmcp/schemas/othersrc' }
    ]
}

const DEMO_SCHEMA = [
    'export const main = {',
    '    namespace: \'demo\',',
    '    name: \'Demo Items\',',
    '    description: \'Demo schema for skill tests\',',
    '    version: \'4.0.0\',',
    '    docs: [],',
    '    tags: [ \'demo\' ],',
    '    root: \'https://example.com\',',
    '    requiredServerParams: [],',
    '    headers: {},',
    '    tools: {',
    '        getItem: { method: \'GET\', description: \'Get one item\', path: \'/item\', parameters: [], tests: [ { _description: \'item\' } ] },',
    '        listItems: { method: \'GET\', description: \'List items\', path: \'/items\', parameters: [], tests: [ { _description: \'items\' } ] }',
    '    }',
    '}',
    ''
].join( '\n' )

const ITEM_REPORT_SKILL = [
    'const content = `',
    '## Step 1',
    '',
    'Call {{tool:getItem}} for {{input:itemId}}.',
    'Then call {{tool:demo/tool/listItems}} and compare with {{tool:missingTool}}.',
    'The current list: {{prefill:demo/tool/listItems}}',
    '`',
    '',
    'export const skill = {',
    '    name: \'item-report\',',
    '    version: \'flowmcp/4.0.0\',',
    '    type: \'namespace\',',
    '    description: \'Report on one demo item.\',',
    '    whenToUse: \'When a demo item needs a short report.\',',
    '    requires: { tools: [ \'getItem\' ], resources: [], external: [ \'shell\' ] },',
    '    input: [',
    '        { key: \'itemId\', type: \'string\', description: \'Item id\', required: true },',
    '        { key: \'size\', type: \'enum\', description: \'Report size\', required: false, values: [ \'small\', \'large\' ] }',
    '    ],',
    '    output: \'A short Markdown report.\',',
    '    prefill: [ { tool: \'demo/tool/listItems\', params: { limit: 5 } } ],',
    '    content',
    '}',
    ''
].join( '\n' )

const BROKEN_SKILL = [
    'const home = process.env.HOME',
    'const content = `## Broken`',
    'export const skill = { name: \'broken\', version: \'flowmcp/4.0.0\', type: \'namespace\', description: \'x\', whenToUse: \'x\', output: \'x\', content }',
    ''
].join( '\n' )

const GUIDE_SKILL = [
    'const content = `',
    '## Guide',
    '',
    'Read this before you start.',
    '`',
    '',
    'export const skill = {',
    '    name: \'only-guide\',',
    '    version: \'flowmcp/4.0.0\',',
    '    type: \'namespace\',',
    '    description: \'A guide without any tool.\',',
    '    whenToUse: \'When a zebrafinch question comes up.\',',
    '    content',
    '}',
    ''
].join( '\n' )

const twinSkill = ( { label } ) => [
    'const content = `',
    `## Twin from ${label}`,
    '`',
    '',
    'export const skill = {',
    '    name: \'twin\',',
    '    version: \'flowmcp/4.0.0\',',
    '    type: \'namespace\',',
    `    description: 'Twin skill in ${label}.',`,
    '    whenToUse: \'Never.\',',
    '    output: \'Nothing.\',',
    '    content',
    '}',
    ''
].join( '\n' )


beforeAll( async () => {
    await testHome.setup()
    await writeFile( testHome.globalConfigPath, JSON.stringify( GLOBAL_CONFIG, null, 4 ), 'utf-8' )

    const skilltest = join( SCHEMAS_DIR, 'skilltest', 'providers' )
    await mkdir( join( skilltest, 'demo', 'skills' ), { recursive: true } )
    await mkdir( join( skilltest, 'guide', 'skills' ), { recursive: true } )
    await mkdir( join( skilltest, 'shared', 'skills' ), { recursive: true } )
    await writeFile( join( skilltest, 'demo', 'demo.mjs' ), DEMO_SCHEMA, 'utf-8' )
    await writeFile( join( skilltest, 'demo', 'skills', 'item-report.mjs' ), ITEM_REPORT_SKILL, 'utf-8' )
    await writeFile( join( skilltest, 'demo', 'skills', 'broken.mjs' ), BROKEN_SKILL, 'utf-8' )
    await writeFile( join( skilltest, 'guide', 'skills', 'only-guide.mjs' ), GUIDE_SKILL, 'utf-8' )
    await writeFile( join( skilltest, 'shared', 'skills', 'twin.mjs' ), twinSkill( { 'label': 'skilltest' } ), 'utf-8' )

    const othersrc = join( SCHEMAS_DIR, 'othersrc', 'providers' )
    await mkdir( join( othersrc, 'shared', 'skills' ), { recursive: true } )
    await writeFile( join( othersrc, 'shared', 'skills', 'twin.mjs' ), twinSkill( { 'label': 'othersrc' } ), 'utf-8' )
} )


afterAll( async () => {
    await testHome.teardown()
} )


describe( 'FlowMcpCli.skillShow — one skill', () => {
    it( 'returns the skill with its id, source and file', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/item-report' } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'id' ] ).toBe( 'demo/skill/item-report' )
        expect( result[ 'source' ] ).toBe( 'skilltest' )
        expect( result[ 'file' ] ).toBe( 'demo/skills/item-report.mjs' )
        expect( result[ 'whenToUse' ] ).toBe( 'When a demo item needs a short report.' )
    } )


    it( 'keeps the text exactly as written — no placeholder is replaced', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/item-report' } )

        expect( result[ 'content' ] ).toContain( 'Call {{tool:getItem}} for {{input:itemId}}.' )
        expect( result[ 'content' ] ).toContain( '{{prefill:demo/tool/listItems}}' )
    } )


    it( 'maps bare and namespace-qualified tool references to CLI names', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/item-report' } )
        const byRef = Object.fromEntries( result[ 'tools' ].map( ( entry ) => [ entry[ 'ref' ], entry ] ) )

        expect( byRef[ 'getItem' ][ 'toolName' ] ).toBe( 'get_item_demo' )
        expect( byRef[ 'demo/tool/listItems' ][ 'toolName' ] ).toBe( 'list_items_demo' )
    } )


    it( 'keeps an unknown tool reference in the list with SKL-011', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/item-report' } )
        const missing = result[ 'tools' ].find( ( entry ) => entry[ 'ref' ] === 'missingTool' )

        expect( missing[ 'toolName' ] ).toBe( null )
        expect( missing[ 'problem' ] ).toContain( 'SKL-011' )
        expect( result[ 'messages' ].some( ( message ) => message.startsWith( 'SKL-011' ) ) ).toBe( true )
    } )


    it( 'lists prefill calls with their call command but does not run them', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/item-report' } )
        const [ entry ] = result[ 'prefill' ]

        expect( result[ 'prefill' ].length ).toBe( 1 )
        expect( entry[ 'toolName' ] ).toBe( 'list_items_demo' )
        expect( entry[ 'call' ] ).toBe( 'flowmcp call list_items_demo \'{"limit":5}\'' )
    } )


    it( 'accepts the spec id form <namespace>/skill/<name>', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/skill/item-report' } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'name' ] ).toBe( 'item-report' )
    } )


    it( 'accepts a <source>: prefix', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'skilltest:demo/item-report' } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'source' ] ).toBe( 'skilltest' )
    } )


    it( 'shows a skill from a folder without any schema', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'guide/only-guide' } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'tools' ] ).toEqual( [] )
        expect( result[ 'prefill' ] ).toEqual( [] )
    } )
} )


describe( 'FlowMcpCli.skillShow — namespace listing and errors', () => {
    it( 'lists the skills of a namespace and reports a file that does not load (SKL-004)', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo' } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'skillCount' ] ).toBe( 1 )
        expect( result[ 'skills' ][ 0 ][ 'show' ] ).toBe( 'flowmcp skill show demo/item-report' )
        expect( result[ 'messages' ].some( ( message ) => message.startsWith( 'SKL-004' ) && message.includes( 'broken' ) ) ).toBe( true )
    } )


    it( 'names all available skills when the skill is unknown (SKL-009)', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/nope' } )

        expect( result[ 'status' ] ).toBe( false )
        expect( result[ 'code' ] ).toBe( 'SKL-009' )
        expect( result[ 'fix' ] ).toContain( 'item-report' )
    } )


    it( 'reports a namespace without skills (SKL-008)', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'nowhere/report' } )

        expect( result[ 'status' ] ).toBe( false )
        expect( result[ 'code' ] ).toBe( 'SKL-008' )
    } )


    it( 'rejects a missing or malformed reference (SKL-007)', async () => {
        const { result: missing } = await FlowMcpCli.skillShow( { 'ref': undefined } )
        const { result: malformed } = await FlowMcpCli.skillShow( { 'ref': 'demo/tool/item-report' } )

        expect( missing[ 'code' ] ).toBe( 'SKL-007' )
        expect( malformed[ 'code' ] ).toBe( 'SKL-007' )
    } )


    it( 'asks for a source when the skill exists in two sources (SKL-010)', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'shared/twin' } )

        expect( result[ 'code' ] ).toBe( 'SKL-010' )
        expect( result[ 'fix' ] ).toContain( 'skilltest:shared/twin' )
        expect( result[ 'fix' ] ).toContain( 'othersrc:shared/twin' )
    } )


    it( 'picks the source named in the prefix', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'othersrc:shared/twin' } )

        expect( result[ 'status' ] ).toBe( true )
        expect( result[ 'content' ] ).toContain( 'Twin from othersrc' )
    } )
} )


describe( 'FlowMcpCli.skillText — Markdown output', () => {
    it( 'renders header, input, tools, prefill and the unchanged text', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'demo/item-report' } )
        const { text } = FlowMcpCli.skillText( { result } )

        expect( text.startsWith( '# item-report' ) ).toBe( true )
        expect( text ).toContain( '- ID: `demo/skill/item-report`' )
        expect( text ).toContain( '- External: shell' )
        expect( text ).toContain( '| size | enum (small, large) | no | Report size |' )
        expect( text ).toContain( '| `getItem` | `get_item_demo` |' )
        expect( text ).toContain( '| `missingTool` | not found (SKL-011) |' )
        expect( text ).toContain( '`flowmcp call list_items_demo \'{"limit":5}\'`' )
        expect( text ).toContain( 'Call {{tool:getItem}} for {{input:itemId}}.' )
    } )


    it( 'marks an empty required field instead of printing a blank', async () => {
        const { result } = await FlowMcpCli.skillShow( { 'ref': 'guide/only-guide' } )
        const { text } = FlowMcpCli.skillText( { result } )

        expect( text ).toContain( '- Output: (not set)' )
    } )
} )


describe( 'FlowMcpCli.search — skills as hits', () => {
    it( 'finds a skill by a word in whenToUse and points to skill show', async () => {
        const stderrSpy = jest.spyOn( process.stderr, 'write' ).mockImplementation( () => true )
        const { result } = await FlowMcpCli.search( { 'query': 'zebrafinch' } )
        stderrSpy.mockRestore()

        const hit = result[ 'tools' ].find( ( entry ) => entry[ 'name' ] === 'only-guide' )

        expect( hit[ 'type' ] ).toBe( 'skill' )
        expect( hit[ 'show' ] ).toBe( 'flowmcp skill show guide/only-guide' )
        expect( hit[ 'specId' ] ).toBe( 'guide/skill/only-guide' )
        expect( hit[ 'call' ] ).toBeUndefined()
    } )


    it( 'reports a skill file that does not load on stderr (SKL-004)', async () => {
        const written = []
        const stderrSpy = jest.spyOn( process.stderr, 'write' ).mockImplementation( ( chunk ) => {
            written.push( String( chunk ) )

            return true
        } )
        await FlowMcpCli.search( { 'query': 'demo' } )
        stderrSpy.mockRestore()

        expect( written.some( ( line ) => line.startsWith( 'SKL-004' ) && line.includes( 'broken' ) ) ).toBe( true )
    } )


    it( 'still returns tools with a call command', async () => {
        const stderrSpy = jest.spyOn( process.stderr, 'write' ).mockImplementation( () => true )
        const { result } = await FlowMcpCli.search( { 'query': 'item' } )
        stderrSpy.mockRestore()

        const tool = result[ 'tools' ].find( ( entry ) => entry[ 'name' ] === 'get_item_demo' )

        expect( tool[ 'type' ] ).toBe( 'tool' )
        expect( tool[ 'call' ] ).toBe( 'flowmcp call get_item_demo' )
    } )
} )
