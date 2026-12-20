import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'

import { boot } from '../../src/boot.mjs'
import { directCalls } from './direct.mjs'
import { buildHome } from './homes.mjs'


const codePattern = /\b[A-Z]{3}-\d{3}\b/g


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
    'createResource': 'ENV-013', 'envBackup': 'ENV-013', 'envDiff': 'ENV-026', 'envRestore': 'ENV-026', 'folders': 'ENV-017',
    'inputFiles': 'ENV-025', 'list': 'ENV-017', 'prepareFolder': 'ENV-033', 'read': 'ENV-019', 'readPath': 'ENV-026',
    'remove': 'ENV-016', 'resourceTarget': 'ENV-030', 'rewritePath': 'ENV-029', 'schemaSources': 'ENV-021', 'serverParams': 'ENV-019',
    'sourceFiles': 'ENV-024', 'write': 'ENV-013', 'writeSource': 'ENV-028'
}


const failure = ( { method } ) => {
    if( Object.hasOwn( failCodes, method ) === false ) { throw new Error( `no fail code for '${ method }'` ) }
    const code = failCodes[ method ]
    const entry = { code, 'fix': null, 'severity': 'ERROR', 'text': `${ code }: test failure in ${ method }` }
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


const checkAnswer = ( { expect, result, stderr } ) => {
    const errorCodes = Array.isArray( result.errors ) ? result.errors.map( ( entry ) => entry.code ) : []
    const withoutErrors = Object
        .assign( {}, result, { 'errors': null } )
    const messageText = [ stderr, JSON.stringify( withoutErrors ) ]
        .join( '\n' )
    const messageCodes = Array
        .from( new Set( messageText.match( codePattern ) === null ? [] : messageText.match( codePattern ) ) )
    const statusProblems = expect.status === null || result.status === expect.status
        ? []
        : [ `status ${ result.status }, expected ${ expect.status }` ]
    const wantedCodes = expect.codes === null ? null : Array.from( new Set( expect.codes ) ).sort()
    const foundCodes = Array.from( new Set( errorCodes ) ).sort()
    const codeProblems = wantedCodes === null || wantedCodes.join( ',' ) === foundCodes.join( ',' )
        ? []
        : [ `codes ${ listText( { 'values': foundCodes } ).text }, expected ${ listText( { 'values': wantedCodes } ).text }` ]
    const wantedMessages = expect.messages === undefined ? [] : expect.messages
    const messageProblems = wantedMessages
        .filter( ( code ) => messageCodes.includes( code ) === false )
        .map( ( code ) => `message code ${ code } missing, found ${ listText( { 'values': messageCodes } ).text }` )
    const wantedFields = expect.fields === undefined ? [] : expect.fields
    const fieldProblems = wantedFields
        .filter( ( field ) => Object.hasOwn( result, field ) === false )
        .map( ( field ) => `field ${ field } missing` )
    return { 'problems': statusProblems.concat( codeProblems, messageProblems, fieldProblems ), errorCodes, messageCodes }
}


const runDirect = async ( { testCase } ) => {
    if( Object.hasOwn( directCalls, testCase.call ) === false ) { throw new Error( `unknown direct call '${ testCase.call }'` ) }
    const startCpu = process.cpuUsage()
    const startTime = performance.now()
    const folder = mkdtempSync( join( tmpdir(), 'flowmcp-direct-cwd-' ) )
    const { result } = await insideFolder( { folder, 'run': () => directCalls[ testCase.call ]() } )
    const seconds = ( performance.now() - startTime ) / 1000
    const cpu = process.cpuUsage( startCpu )
    const { problems, errorCodes, messageCodes } = checkAnswer( { 'expect': testCase.expect, result, 'stderr': '' } )
    const measured = { 'seconds': Math.round( seconds * 1000 ) / 1000, 'cpuSeconds': Math.round( ( cpu.user + cpu.system ) / 1000 ) / 1000 }
    return { 'ok': problems.length === 0, problems, errorCodes, messageCodes, measured, 'changes': null, 'home': null }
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
    const { problems: answerProblems, errorCodes, messageCodes } = checkAnswer( { 'expect': testCase.expect, 'result': answered.result, 'stderr': answered.stderr } )
    const { problems: fileProblems } = checkFiles( { 'expected': testCase.expect.files, changes } )
    const problems = answered.problems
        .concat( answerProblems, fileProblems )
    const measured = { 'seconds': Math.round( seconds * 1000 ) / 1000, 'cpuSeconds': Math.round( cpuSeconds * 1000 ) / 1000 }
    return { 'ok': problems.length === 0, problems, errorCodes, messageCodes, measured, changes, home }
}


export { runCase }
