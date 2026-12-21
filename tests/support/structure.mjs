import { describe, test } from 'node:test'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

import { testConfig } from '../config/tests.mjs'
import { callsByGroup, directCalls, directGroups } from './direct.mjs'
import { builders } from './homes.mjs'


const overlayFolder = resolve( import.meta.dirname, '../fixtures/overlays' )
const caseFolder = resolve( import.meta.dirname, '../config/cases' )
const directFolder = resolve( import.meta.dirname, 'direct' )
const keyOrder = [ 'id', 'kind', 'home', 'overlays', 'variables', 'argv', 'fault', 'call', 'expect', 'proves', 'cost', 'blocked' ]
const expectOrder = [ 'status', 'codes', 'fields', 'files' ]
const costOrder = [ 'seconds', 'cpuSeconds', 'network' ]
const homeKinds = [ 'command', 'fault', 'live', 'process', 'package' ]
const faultKinds = [ 'fault', 'package' ]
const packageModes = [ 'value', 'throw', 'missing', 'unavailable' ]
const sourceFolder = resolve( import.meta.dirname, '../../src' )
const writerFile = join( 'managers', 'EnvironmentManager.mjs' )
const tokenStoreCall = "new CipherDatabase( path, { 'fileMustExist': create === false } )"
const fsImport =/from\s+['"](node:)?fs(\/promises)?['"]|require\(\s*['"](node:)?fs/
const readOnlyCommands = [ 'call', 'list', 'prompt list', 'prompt search', 'prompt show', 'schema-check', 'schemas', 'search', 'selection list', 'selection show', 'selection validate', 'skill show', 'status' ]
const groups = Object
    .keys( testConfig.modules )
    .concat( Object.keys( testConfig.shared ) )
const cases = Object
    .entries( testConfig.handlers )
    .flatMap( ( [ handler, list ] ) => list.map( ( testCase ) => ( { handler, testCase } ) ) )


const kebab = ( { name } ) => {
    const text = name
        .replace( /([a-z])([A-Z])/g, '$1-$2' )
        .toLowerCase()
    return { text }
}


const camel = ( { name } ) => {
    const text = name.charAt( 0 ).toLowerCase() + name.slice( 1 )
    return { text }
}


const inOrder = ( { keys, order } ) => {
    const known = keys
        .every( ( key ) => order.includes( key ) )
    const positions = keys
        .map( ( key ) => order.indexOf( key ) )
    const sorted = positions
        .every( ( position, index ) => index === 0 || positions[ index - 1 ] < position )
    return { 'ok': known && sorted }
}


const failWith = ( { problems } ) => {
    if( problems.length === 0 ) { return { 'status': true } }
    throw new Error( problems.join( '\n' ) )
}


const fileNames = () => {
    const caseFiles = readdirSync( caseFolder )
        .map( ( file ) => file.replace( /\.mjs$/, '' ) )
    const directFiles = readdirSync( directFolder )
        .map( ( file ) => file.replace( /\.mjs$/, '' ) )
        .filter( ( name ) => name !== 'shared' )
    const unknown = caseFiles
        .concat( directFiles )
        .filter( ( name ) => groups.includes( name ) === false )
        .map( ( name ) => `unknown group file: ${ name }` )
    const notLoaded = directFiles
        .filter( ( name ) => directGroups.includes( name ) === false )
        .map( ( name ) => `direct file not loaded: ${ name }` )
    return failWith( { 'problems': unknown.concat( notLoaded ) } )
}


const caseIds = () => {
    const ids = cases
        .map( ( { testCase } ) => testCase.id )
    const doubled = ids
        .filter( ( id, index ) => ids.indexOf( id ) !== index )
        .map( ( id ) => `doubled id: ${ id }` )
    const wrong = cases
        .filter( ( { testCase } ) => testCase.id.startsWith( `${ kebab( { 'name': testCase.group } ).text }-` ) === false )
        .map( ( { testCase } ) => `id without group prefix: ${ testCase.group } ${ testCase.id }` )
    return failWith( { 'problems': doubled.concat( wrong ) } )
}


const keyOrders = () => {
    const problems = cases
        .filter( ( { testCase } ) => {
            const keys = Object
                .keys( testCase )
                .filter( ( key ) => key !== 'group' )
            const caseOk = inOrder( { keys, 'order': keyOrder } ).ok
            const expectOk = inOrder( { 'keys': Object.keys( testCase.expect ), 'order': expectOrder } ).ok
            const costOk = Object.keys( testCase.cost ).join( ',' ) === costOrder.join( ',' )
            return caseOk === false || expectOk === false || costOk === false
        } )
        .map( ( { testCase } ) => `key order: ${ testCase.id }` )
    return failWith( { problems } )
}


const kindKeys = () => {
    const problems = cases
        .flatMap( ( { testCase } ) => {
            const has = ( key ) => Object.hasOwn( testCase, key )
            const rows = homeKinds.includes( testCase.kind )
                ? [
                    [ has( 'home' ) === false || Object.hasOwn( builders, testCase.home ) === false, 'home missing or unknown' ],
                    [ has( 'argv' ) === false, 'argv missing' ],
                    [ has( 'call' ), 'call not allowed' ],
                    [ has( 'proves' ), 'proves only for kind direct' ],
                    [ Object.hasOwn( testCase.expect, 'files' ) === false, 'expect.files missing' ],
                    [ faultKinds.includes( testCase.kind ) && has( 'fault' ) === false, 'fault missing' ],
                    [ faultKinds.includes( testCase.kind ) === false && has( 'fault' ), 'fault only for kind fault or package' ],
                    [ testCase.kind === 'package' && has( 'fault' ) && ( typeof testCase.fault.member !== 'string' || packageModes.includes( testCase.fault.mode ) === false ), 'package fault needs member and a known mode' ],
                    [ testCase.kind === 'package' && has( 'fault' ) && testCase.fault.mode === 'value' && Object.hasOwn( testCase.fault, 'value' ) === false, 'package fault of mode value needs value' ],
                    [ testCase.kind === 'live' && testCase.cost.network === false && testCase.home !== 'development', 'live needs the development home or network' ]
                ]
                : [
                    [ testCase.kind !== 'direct', `unknown kind ${ testCase.kind }` ],
                    [ has( 'call' ) === false || Object.hasOwn( directCalls, testCase.call ) === false, 'call missing or unknown' ],
                    [ [ 'home', 'overlays', 'variables', 'argv', 'fault' ].some( has ), 'direct has no home, overlays, variables, argv or fault' ],
                    [ Object.hasOwn( testCase.expect, 'files' ), 'direct has no expect.files' ],
                    [ has( 'proves' ) && ( Array.isArray( testCase.proves ) === false || testCase.proves.length === 0 ), 'proves must be a non-empty list' ]
                ]
            return rows
                .filter( ( [ broken ] ) => broken === true )
                .map( ( [ , problem ] ) => `${ testCase.id }: ${ problem }` )
        } )
    return failWith( { problems } )
}


const overlayNames = () => {
    const folders = existsSync( overlayFolder ) ? readdirSync( overlayFolder ) : []
    const used = new Set( cases.flatMap( ( { testCase } ) => testCase.overlays === undefined ? [] : testCase.overlays ) )
    const prefixes = groups
        .map( ( name ) => `${ kebab( { name } ).text }-` )
    const wrongName = folders
        .filter( ( folder ) => prefixes.some( ( prefix ) => folder.startsWith( prefix ) ) === false )
        .map( ( folder ) => `overlay without group prefix: ${ folder }` )
    const unused = folders
        .filter( ( folder ) => used.has( folder ) === false )
        .map( ( folder ) => `overlay not used: ${ folder }` )
    const missing = Array
        .from( used )
        .filter( ( folder ) => folders.includes( folder ) === false )
        .map( ( folder ) => `overlay missing: ${ folder }` )
    return failWith( { 'problems': wrongName.concat( unused, missing ) } )
}


const callNames = () => {
    const used = new Set( cases.map( ( { testCase } ) => testCase.call ) )
    const wrongName = Object
        .entries( callsByGroup )
        .flatMap( ( [ group, names ] ) => names.map( ( name ) => ( { group, name } ) ) )
        .filter( ( { group, name } ) => name.startsWith( camel( { 'name': group } ).text ) === false )
        .map( ( { group, name } ) => `call without group prefix: ${ group } ${ name }` )
    const unused = Object
        .keys( directCalls )
        .filter( ( name ) => used.has( name ) === false )
        .map( ( name ) => `call not used: ${ name }` )
    return failWith( { 'problems': wrongName.concat( unused ) } )
}


const sourceFiles = () => {
    const walk = ( folder ) => readdirSync( folder, { 'withFileTypes': true } )
        .flatMap( ( entry ) => {
            const full = join( folder, entry.name )
            if( entry.isDirectory() ) { return walk( full ) }
            return entry.name.endsWith( '.mjs' ) ? [ full ] : []
        } )
    const files = walk( sourceFolder )
        .map( ( path ) => ( { 'name': relative( sourceFolder, path ), 'text': readFileSync( path, 'utf8' ) } ) )
    return { files }
}


const oneWriter = () => {
    const { files } = sourceFiles()
    const problems = files
        .filter( ( { name, text } ) => name !== writerFile && fsImport.test( text ) )
        .map( ( { name } ) => `imports the file system outside the writer: ${ name }` )
    return failWith( { problems } )
}


const databaseInMemory = () => {
    const { files } = sourceFiles()
    const problems = files
        .flatMap( ( { name, text } ) => {
            const calls = text.match( /new [A-Za-z]*Database\(\s*[^)]*\)/g )
            if( calls === null ) { return [] }
            return calls
                .filter( ( call ) => /new [A-Za-z]*Database\(\s*':memory:'\s*\)/.test( call ) === false )
                .filter( ( call ) => ( name === writerFile && call === tokenStoreCall ) === false )
                .map( ( call ) => `database opened on a path: ${ name }: ${ call }` )
        } )
    return failWith( { problems } )
}


const realFolderReadOnly = () => {
    const problems = cases
        .filter( ( { testCase } ) => testCase.home === 'development' )
        .filter( ( { testCase } ) => {
            const [ command, sub ] = testCase.argv
            const readOnly = readOnlyCommands.includes( command ) || readOnlyCommands.includes( `${ command } ${ sub }` )
            const gradingDry = command === 'grading' && testCase.argv.includes( '--no-save' )
            return readOnly === false && gradingDry === false
        } )
        .map( ( { testCase } ) => `${ testCase.id }: may write into the real schema folder (${ testCase.argv.slice( 0, 2 ).join( ' ' ) })` )
    return failWith( { problems } )
}


const binExecutable = () => {
    const manifest = JSON.parse( readFileSync( resolve( sourceFolder, '..', 'package.json' ), 'utf8' ) )
    const problems = Object
        .entries( manifest[ 'bin' ] )
        .filter( ( [ , file ] ) => ( statSync( resolve( sourceFolder, '..', file ) ).mode & 0o111 ) === 0 )
        .map( ( [ name, file ] ) => `bin '${ name }' (${ file }) is not executable` )
    return failWith( { problems } )
}


const runStructure = () => {
    describe( 'structure', () => {
        test( 'R1 case and direct files are named after a group', fileNames )
        test( 'R2 case ids are unique and start with their group', caseIds )
        test( 'R3 keys of case, expect and cost stand in the one order', keyOrders )
        test( 'R4 every kind carries exactly its keys', kindKeys )
        test( 'R5 overlays are named <group>-<purpose> and all used', overlayNames )
        test( 'R6 direct calls start with their group and all are used', callNames )
        test( 'R7 only the environment manager touches the file system', oneWriter )
        test( 'R8 databases are built in memory only, except the encrypted token store of the environment manager', databaseInMemory )
        test( 'R9 cases on the real schema folder only read', realFolderReadOnly )
        test( 'R10 every bin file of the package is executable', binExecutable )
    } )
    return { 'status': true }
}


export { runStructure }
