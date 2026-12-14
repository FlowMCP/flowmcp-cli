import { describe, it, expect, afterEach, beforeEach, jest } from '@jest/globals'
import { mkdtemp } from 'node:fs/promises'
import { join, dirname, basename } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

import { FlowMcpCli } from '../../src/task/FlowMcpCli.mjs'
import { SchemaLoader } from 'flowmcp'
import { ModuleRegistry } from '../../src/lib/ModuleRegistry.mjs'
import * as realGrading from 'flowmcp-grading'
import { seedGradingSchemaFolder } from '../helpers/seed-grading-source.mjs'


const here = dirname( fileURLToPath( import.meta.url ) )
const perfFixture = join( here, '..', 'integration', 'fixtures', 'grading-perfprobe' )


// Memo 119 P1 / PRD-1.1 — Performance guard for the O(N^2) -> O(matched) resolver
// fix (commit 7d6463c, PR #110). `#resolveSchemasForTarget` is expected to COMPILE
// (#loadSchema -> dynamic import) only the file(s) that declare the target
// namespace; all other files are excluded by the cheap regex namespace probe.
//
// #loadSchema is a private static method and cannot be spied directly, but every compile
// goes through core SchemaLoader.load (scan, then import()). The test counts those calls
// per file. The fixture set is 1 target ('perfprobe', target.mjs) + 3 decoys (distinct
// namespaces). Asserting only target.mjs is loaded — at most twice — is the faithful perf
// guarantee: if the regex narrowing regressed to compile-everything, the decoys would be
// loaded too. (The fixtures used to log their own evaluation via node:fs and
// process.env; core now rejects such files on every load path, so they stay clean.)


function gradingWithStubbedPretest() {
    const stub = {
        run: async ( params ) => ( {
            ok: true,
            passedDownloadable: 2,
            required: 2,
            toolsBelowThreshold: [],
            perTool: {},
            schemaDir: null,
            summaryPath: join( params.gradingDataDir, 'providers', params.namespace, params.toolName, 'summary.json' ),
            results: [
                { 'primitive': 'tool', 'name': 'getThing', 'status': true, 'hasData': true, 'working': true, 'error': null },
                { 'primitive': 'tool', 'name': 'getThing', 'status': true, 'hasData': true, 'working': true, 'error': null }
            ],
            stopReason: null,
            errors: []
        } ),
        getVersion: () => ( { version: 'stub' } )
    }

    return { ...realGrading, DataPretest: stub }
}


async function freshCwd() {
    return mkdtemp( join( tmpdir(), 'grading-perf-cwd-' ) )
}


describe( 'gradingDeterministic — perf guard (compile only the target namespace)', () => {
    let loadSpy = null

    beforeEach( () => {
        loadSpy = jest.spyOn( SchemaLoader, 'load' )
    } )

    afterEach( () => {
        ModuleRegistry.inject( { grading: null } )
        loadSpy.mockRestore()
    } )

    it( 'compiles only the target file, never the decoys (<=2 compiles, 0 decoys)', async () => {
        await seedGradingSchemaFolder( { providerFixture: perfFixture, namespace: 'perfprobe', sourceName: 'perfprobe-src' } )

        const cwd = await freshCwd()
        ModuleRegistry.inject( { grading: gradingWithStubbedPretest() } )

        const { result } = await FlowMcpCli.gradingDeterministic( { cwd, target: 'perfprobe/target', gradingDataDir: '.flowmcp/grading', withKeys: false, only: null, dryRun: true, json: true } )

        expect( result.validate.status ).toBe( true )

        const compiled = loadSpy.mock.calls
            .map( ( [ args ] ) => basename( args[ 'filePath' ] ) )
            .filter( ( file ) => [ 'target.mjs', 'decoyone.mjs', 'decoytwo.mjs', 'decoythree.mjs' ].includes( file ) )

        const decoys = compiled
            .filter( ( file ) => file !== 'target.mjs' )
        const targetCompiles = compiled
            .filter( ( file ) => file === 'target.mjs' )

        // The resolver must NOT compile any decoy file (would prove O(N) regression).
        expect( decoys ).toEqual( [] )
        // The target is compiled once (resolver), at most twice — never O(N).
        expect( targetCompiles.length ).toBeGreaterThanOrEqual( 1 )
        expect( targetCompiles.length ).toBeLessThanOrEqual( 2 )
    } )
} )
