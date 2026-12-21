import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'

import { boot } from '../../src/boot.mjs'
import { directCalls } from './direct.mjs'
import { buildHome } from './homes.mjs'


const codePattern = /\b[A-Z]{3}-[EWIS]\d{3}\b/g
const fullPattern = /^FMC:R-CLI:([A-Z][A-Z0-9]{1,11}-[EWIS][0-9]{3})$/


const listText = ( { values } ) => {
    const text = values.length === 0 ? 'none' : values.join( ',' )
    return { text }
}


const snapshot = ( { home } ) => {
    const walk = ( folder ) => readdirSync( folder )
        .flatMap( ( name ) => {
            const full = join( folder, name )
            if( statSync( full ).isDirectory() ) { return walk( full ) }
            const hash = createHash( 'sha256' )
                .update( readFileSync( full ) )
                .digest( 'hex' )
            return [ [ relative( home, full ), hash ] ]
        } )
    return { 'files': Object.fromEntries( walk( home ) ) }
}


const fileChanges = ( { before, after } ) => {
    const added = Object
        .keys( after )
        .filter( ( path ) => Object.hasOwn( before, path ) === false )
    const removed = Object
        .keys( before )
        .filter( ( path ) => Object.hasOwn( after, path ) === false )
    const changed = Object
        .keys( after )
        .filter( ( path ) => Object.hasOwn( before, path ) && before[ path ] !== after[ path ] )
    return { added, removed, changed }
}


const matches = ( { pattern, path } ) => {
    const expression = new RegExp( `^${ pattern.split( '<stamp>' ).map( ( part ) => part.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) ).join( '[^/]+' ) }$` )
    return expression.test( path )
}


const failCodes = {
    'createResource': 'ENV-E013', 'envBackup': 'ENV-E013', 'envDiff': 'ENV-E026', 'envRestore': 'ENV-E026', 'folders': 'ENV-E017',
    'inputFiles': 'ENV-E025', 'list': 'ENV-E017', 'prepareFolder': 'ENV-E033', 'read': 'ENV-E019', 'readPath': 'ENV-E026',
    'remove': 'ENV-E016', 'resourceTarget': 'ENV-E030', 'rewritePath': 'ENV-E029', 'schemaSources': 'ENV-E021', 'serverParams': 'ENV-E019',
    'sourceFiles': 'ENV-E024', 'write': 'ENV-E013', 'writeSource': 'ENV-E028'
}


const failure = ( { method } ) => {
    if( Object.hasOwn( failCodes, method ) === false ) { throw new Error( `no fail code for '${ method }'` ) }
    const code = failCodes[ method ]
    const full = `FMC:R-CLI:${ code }`
    const entry = { 'code': full, 'kind': 'E', 'text': `${ full }: test failure in ${ method }`, 'fix': null, 'cause': null }
    return { 'status': false, 'errors': [ entry ] }
}


const faultWrap = ( { fault } ) => {
    if( fault === null ) { return ( { environmentManager } ) => ( { environmentManager } ) }
    const mode = fault.mode === undefined ? 'throw' : fault.mode
    const nth = fault.nth === undefined ? 1 : fault.nth
    const seen = { 'calls': 0 }
    const wrapOne = ( { environmentManager } ) => {
        const wrapped = new Proxy( environmentManager, {
            'get': ( target, name ) => {
                if( name === fault.method && mode === 'fail' ) {
                    return ( input ) => {
                        seen.calls = seen.calls + 1
                        if( seen.calls !== nth ) { return Reflect.get( target, name ).call( target, input ) }
                        return failure( { 'method': fault.method } )
                    }
                }
                if( name === fault.method ) { return () => { throw new Error( `test fault in ${ fault.method }` ) } }
                if( name === 'withLocations' ) {
                    return ( input ) => {
                        const created = Reflect.get( target, name ).call( target, input )
                        return Object.assign( {}, created, wrapOne( { 'environmentManager': created.environmentManager } ) )
                    }
                }
                const value = Reflect.get( target, name )
                if( typeof value !== 'function' ) { return value }
                return value.bind( target )
            }
        } )
        return { 'environmentManager': wrapped }
    }
    return wrapOne
}


const checkFiles = ( { expected, changes } ) => {
    if( expected === undefined ) { return { 'problems': [] } }
    if( expected === 'unchanged' ) {
        const touched = changes.added.concat( changes.removed, changes.changed )
        return { 'problems': touched.length === 0 ? [] : [ `files changed: ${ touched.join( ', ' ) }` ] }
    }
    const problems = [ 'added', 'removed', 'changed' ]
        .flatMap( ( kind ) => {
            const wanted = expected[ kind ] === undefined ? [] : expected[ kind ]
            const found = changes[ kind ]
            const missing = wanted
                .filter( ( pattern ) => found.some( ( path ) => matches( { pattern, path } ) ) === false )
                .map( ( pattern ) => `expected ${ kind }: ${ pattern }` )
            const extra = found
                .filter( ( path ) => wanted.some( ( pattern ) => matches( { pattern, path } ) ) === false )
                .map( ( path ) => `unexpected ${ kind }: ${ path }` )
            return missing.concat( extra )
        } )
    return { problems }
}


const shortOf = ( { entry } ) => {
    const match = typeof entry.code === 'string' ? entry.code.match( fullPattern ) : null
    const own = match === null ? `not-full-form:${ String( entry.code ) }` : match[ 1 ]
    const hasCause = entry.cause !== null && typeof entry.cause === 'object'
    if( hasCause === false ) { return { 'short': own } }
    return { 'short': `${ own }<${ shortOf( { 'entry': entry.cause } ).short }` }
}


const checkAnswer = ( { expect, result, stderr } ) => {
    const answerCodes = Array.isArray( result.codes ) ? result.codes.map( ( entry ) => shortOf( { entry } ).short ) : []
    const messageCodes = Array
        .from( new Set( stderr.match( codePattern ) === null ? [] : stderr.match( codePattern ) ) )
    const statusProblems = expect.status === null || result.status === expect.status
        ? []
        : [ `status ${ result.status }, expected ${ expect.status }` ]
    const wantedCodes = expect.codes === null ? null : Array.from( new Set( expect.codes ) ).sort()
    const foundCodes = Array.from( new Set( answerCodes ) ).sort()
    const codeProblems = wantedCodes === null || wantedCodes.join( ',' ) === foundCodes.join( ',' )
        ? []
        : [ `codes ${ listText( { 'values': foundCodes } ).text }, expected ${ listText( { 'values': wantedCodes } ).text }` ]
    const payload = result.result !== null && typeof result.result === 'object' ? result.result : {}
    const wantedFields = expect.fields === undefined ? [] : expect.fields
    const fieldProblems = wantedFields
        .filter( ( field ) => Object.hasOwn( payload, field ) === false )
        .map( ( field ) => `field ${ field } missing` )
    return { 'problems': statusProblems.concat( codeProblems, fieldProblems ), answerCodes, messageCodes }
}


const checkProves = ( { testCase, proven } ) => {
    if( Object.hasOwn( testCase, 'proves' ) === false ) { return { 'problems': [] } }
    const wanted = Array
        .from( new Set( testCase.proves ) )
        .sort()
    const same = wanted.join( ',' ) === proven.join( ',' )
    const problems = same ? [] : [ `proves ${ listText( { 'values': proven } ).text }, expected ${ listText( { 'values': wanted } ).text }` ]
    return { problems }
}


const runDirect = async ( { testCase } ) => {
    if( Object.hasOwn( directCalls, testCase.call ) === false ) { throw new Error( `unknown direct call '${ testCase.call }'` ) }
    const startCpu = process.cpuUsage()
    const startTime = performance.now()
    const folder = mkdtempSync( join( tmpdir(), 'flowmcp-direct-cwd-' ) )
    const { result } = await insideFolder( { folder, 'run': () => directCalls[ testCase.call ]() } )
    const seconds = ( performance.now() - startTime ) / 1000
    const cpu = process.cpuUsage( startCpu )
    const { problems: answerProblems, answerCodes, messageCodes } = checkAnswer( { 'expect': testCase.expect, result, 'stderr': '' } )
    const verdictPayload = result.result !== null && typeof result.result === 'object' ? result.result : {}
    const failedChecks = Array.isArray( verdictPayload.failed ) ? verdictPayload.failed : []
    const proven = Array.isArray( verdictPayload.proven ) ? verdictPayload.proven : []
    const checkProblems = answerProblems.length === 0 ? [] : answerProblems.concat( failedChecks.map( ( label ) => `failed check: ${ label }` ) )
    const { problems: proofProblems } = checkProves( { testCase, proven } )
    const problems = checkProblems.concat( proofProblems )
    const measured = { 'seconds': Math.round( seconds * 1000 ) / 1000, 'cpuSeconds': Math.round( ( cpu.user + cpu.system ) / 1000 ) / 1000 }
    return { 'ok': problems.length === 0, problems, answerCodes, messageCodes, proven, measured, 'changes': null, 'home': null }
}


const entry = resolve( import.meta.dirname, '../../src/index.mjs' )
const packageFaultHook = resolve( import.meta.dirname, 'packageFault.mjs' )


const childEnvironment = ( { home, variables, packageFault } ) => {
    const base = { 'HOME': home, 'PATH': process.env.PATH }
    const coverage = Object.hasOwn( process.env, 'NODE_V8_COVERAGE' )
        ? { 'NODE_V8_COVERAGE': process.env.NODE_V8_COVERAGE }
        : {}
    const faulted = packageFault === null
        ? {}
        : { 'FLOWMCP_TEST_PACKAGE_FAULT': JSON.stringify( packageFault ) }
    const environment = Object
        .assign( {}, base, coverage, faulted, variables )
    return { environment }
}


const startProcess = ( { argv, cwd, environment, packageFault } ) => {
    const preload = packageFault === null
        ? []
        : [ '--import', packageFaultHook ]
    const started = new Promise( ( resolveRun ) => {
        execFile( process.execPath, preload.concat( [ entry ], argv ), { cwd, 'env': environment, 'encoding': 'utf8' }, ( thrown, stdout, stderr ) => {
            const exitCode = thrown === null ? 0 : thrown.code
            resolveRun( { stdout, stderr, exitCode } )
        } )
    } )
    return started
}


const insideFolder = async ( { folder, run } ) => {
    const before = process.cwd()
    process.chdir( folder )
    try {
        return await run()
    } finally {
        process.chdir( before )
    }
}


const inProcessAnswer = async ( { system, fault, argv } ) => {
    const silent = () => ( { 'status': true, 'error': null } )
    const answered = await insideFolder( {
        'folder': system.cwd,
        'run': async () => {
            const { status, error, executionManager } = boot( { system, 'cliName': 'flowmcp', 'wrapEnvironment': faultWrap( { fault } ), 'progress': silent, 'lines': silent } )
            if( status === false ) { return { 'result': error, 'stderr': '', 'problems': [] } }
            const { result, output } = await executionManager
                .answer( { argv } )
            return { result, 'stderr': output.stderr, 'problems': [] }
        }
    } )
    return answered
}


const parseOutput = ( { stdout } ) => {
    const parsed = Promise
        .resolve()
        .then( () => ( { 'result': JSON.parse( stdout ), 'problems': [] } ) )
        .catch( () => ( { 'result': { 'status': null }, 'problems': [ 'stdout is not JSON' ] } ) )
    return parsed
}


const processAnswer = async ( { home, cwd, argv, variables, packageFault } ) => {
    const { environment } = childEnvironment( { home, variables, packageFault } )
    const { stdout, stderr, exitCode } = await startProcess( { argv, cwd, environment, packageFault } )
    const spellings = Array
        .from( new Set( [ home, realpathSync( home ) ] ) )
    const visible = spellings
        .filter( ( spelling ) => stdout.includes( spelling ) || stderr.includes( spelling ) )
    const { result, problems: parseProblems } = await parseOutput( { stdout } )
    const wantedExit = result.status === true ? 0 : 1
    const exitProblems = exitCode === wantedExit ? [] : [ `exit code ${ exitCode }, expected ${ wantedExit }` ]
    const homeProblems = visible
        .map( ( spelling ) => `home path visible in output: ${ spelling === home ? 'HOME' : 'real path of HOME' }` )
    return { result, stderr, 'problems': parseProblems.concat( exitProblems, homeProblems ) }
}


const runCase = async ( { testCase } ) => {
    if( testCase.kind === 'direct' ) { return runDirect( { testCase } ) }
    const overlays = testCase.overlays === undefined ? [] : testCase.overlays
    const { home, cwd } = buildHome( { 'name': testCase.home, overlays } )
    const argv = testCase.argv
        .map( ( word ) => word.split( '@home' ).join( home ) )
    const given = testCase.variables === undefined ? {} : testCase.variables
    const variablePairs = Object
        .entries( given )
        .map( ( [ key, value ] ) => [ key, value.split( '@home' ).join( home ) ] )
    const variables = Object
        .fromEntries( variablePairs )
    const system = { 'cli': { 'name': 'flowmcp', 'version': '0.0.0-test' }, cwd, home, variables }
    const fault = testCase.fault === undefined ? null : testCase.fault
    const before = snapshot( { home } ).files
    const startCpu = process.cpuUsage()
    const startTime = performance.now()
    const ownProcess = testCase.kind === 'process' || testCase.kind === 'package'
    const packageFault = testCase.kind === 'package' ? fault : null
    const answered = ownProcess === true
        ? await processAnswer( { home, cwd, argv, variables, packageFault } )
        : await inProcessAnswer( { system, fault, argv } )
    const seconds = ( performance.now() - startTime ) / 1000
    const cpu = process.cpuUsage( startCpu )
    const cpuSeconds = ( cpu.user + cpu.system ) / 1e6
    const after = snapshot( { home } ).files
    const changes = fileChanges( { before, after } )
    const { problems: answerProblems, answerCodes, messageCodes } = checkAnswer( { 'expect': testCase.expect, 'result': answered.result, 'stderr': answered.stderr } )
    const { problems: fileProblems } = checkFiles( { 'expected': testCase.expect.files, changes } )
    const problems = answered.problems
        .concat( answerProblems, fileProblems )
    const measured = { 'seconds': Math.round( seconds * 1000 ) / 1000, 'cpuSeconds': Math.round( cpuSeconds * 1000 ) / 1000 }
    return { 'ok': problems.length === 0, problems, answerCodes, messageCodes, 'proven': null, measured, changes, home }
}


export { runCase }
