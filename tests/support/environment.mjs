import { test } from 'node:test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { appConfig } from '../../src/config/app.mjs'
import { CacheEntry } from '../../src/helpers/CacheEntry.mjs'
import { EnvironmentManager } from '../../src/managers/EnvironmentManager.mjs'
import { cli, createCodeManager } from './direct/shared.mjs'


const makeHome = ( { config } ) => {
    const home = mkdtempSync( join( tmpdir(), 'envm-home-' ) )
    const cwd = mkdtempSync( join( tmpdir(), 'envm-cwd-' ) )
    if( config !== null ) {
        mkdirSync( join( home, '.flowmcp' ) )
        writeFileSync( join( home, '.flowmcp', 'config.json' ), config )
    }
    return { home, cwd }
}


const thrownAnswer = ( { run } ) => {
    try {
        run()
        return { 'answer': null }
    } catch( error ) {
        return { 'answer': error.answer }
    }
}


const environmentChecks = ( { check } ) => {
    const { codeManager } = createCodeManager()
    const empty = makeHome( { 'config': null } )
    const { status: s1, environmentManager: plain } = EnvironmentManager.create( { appConfig, codeManager, 'system': { cli, 'cwd': empty.cwd, 'home': empty.home, 'variables': {} } } )
    check( { 'label': 'no config file: create ok', 'ok': s1 === true } )
    check( { 'label': 'no config file: not initialized', 'ok': plain.isInitialized().initialized === false } )
    check( { 'label': 'globalFolder = home/.flowmcp', 'ok': plain.location( { 'name': 'globalFolder', 'override': null } ).path === join( empty.home, '.flowmcp' ) } )
    check( { 'label': 'gradingExport default = grading/_exports', 'ok': plain.location( { 'name': 'gradingExport', 'override': null } ).path === join( empty.home, '.flowmcp', 'grading', '_exports' ) } )
    check( { 'label': 'setting absent = null', 'ok': plain.setting( { 'key': 'envPath' } ).value === null } )
    check( { 'label': 'workingFolder = cwd', 'ok': plain.workingFolder().path === empty.cwd } )
    const missing = plain.read( { 'profile': 'globalConfig', 'file': null } )
    check( { 'label': 'read missing file -> ENV-E008', 'ok': missing.status === false && missing.errors[ 0 ].code === 'FMC:R-CLI:ENV-E008' } )
    check( { 'label': 'display hides home', 'ok': missing.errors[ 0 ].text.includes( empty.home ) === false } )
    check( { 'label': 'manager is frozen', 'ok': Object.isFrozen( plain ) } )
    const config = JSON.stringify( { 'initialized': '2026-12-20', 'gradingDataDir': 'my-grading', 'allowedLibrariesPath': '~/libs', 'schemaFolders': [ { 'name': 'a', 'path': '/data/schemas' } ] } )
    const full = makeHome( { config } )
    const { status: s2, environmentManager: env } = EnvironmentManager.create( { appConfig, codeManager, 'system': { cli, 'cwd': full.cwd, 'home': full.home, 'variables': { 'FLOWMCP_RESOURCES': 'res', 'UNRELATED': 'x' } } } )
    check( { 'label': 'valid config: create ok', 'ok': s2 === true } )
    const { env: childEnv } = env
        .childEnvironment( { 'home': '/sample/home' } )
    check( { 'label': 'child environment keeps every variable and sets HOME', 'ok': childEnv[ 'UNRELATED' ] === 'x' && childEnv[ 'HOME' ] === '/sample/home' } )
    check( { 'label': 'initialized', 'ok': env.isInitialized().initialized === true } )
    check( { 'label': 'setting relative to globalFolder', 'ok': env.location( { 'name': 'gradingData', 'override': null } ).path === join( full.home, '.flowmcp', 'my-grading' ) } )
    check( { 'label': 'export follows data setting', 'ok': env.location( { 'name': 'gradingExport', 'override': null } ).path === join( full.home, '.flowmcp', 'my-grading', '_exports' ) } )
    check( { 'label': '~ expanded', 'ok': env.location( { 'name': 'allowedLibraries', 'override': null } ).path === join( full.home, 'libs' ) } )
    check( { 'label': 'variable beats default, relative to cwd', 'ok': env.location( { 'name': 'resources', 'override': null } ).path === join( full.cwd, 'res' ) } )
    check( { 'label': 'override beats all', 'ok': env.location( { 'name': 'gradingData', 'override': 'flag-dir' } ).path === join( full.cwd, 'flag-dir' ) } )
    check( { 'label': 'only declared variables', 'ok': env.variable( { 'name': 'FLOWMCP_RESOURCES' } ).value === 'res' } )
    check( { 'label': 'allowed inside schema folder', 'ok': env.allowed( { 'path': '/data/schemas/x/y.mjs' } ).allowed === true } )
    check( { 'label': 'not allowed outside', 'ok': env.allowed( { 'path': '/etc/passwd' } ).allowed === false } )
    check( { 'label': 'read globalConfig', 'ok': env.read( { 'profile': 'globalConfig', 'file': null } ).content.initialized === '2026-12-20' } )
    const { answer: a1 } = thrownAnswer( { 'run': () => env.setting( { 'key': 'nope' } ) } )
    check( { 'label': 'unknown setting throws ENV-E002', 'ok': a1 !== null && a1.codes[ 0 ].code === 'FMC:R-CLI:ENV-E002' } )
    const { answer: a2 } = thrownAnswer( { 'run': () => env.variable( { 'name': 'UNRELATED' } ) } )
    check( { 'label': 'undeclared variable throws ENV-E003', 'ok': a2 !== null && a2.codes[ 0 ].code === 'FMC:R-CLI:ENV-E003' } )
    const { answer: a3 } = thrownAnswer( { 'run': () => env.location( { 'name': 'nope', 'override': null } ) } )
    check( { 'label': 'unknown location throws ENV-E005', 'ok': a3 !== null && a3.codes[ 0 ].code === 'FMC:R-CLI:ENV-E005' } )
    const { answer: a4 } = thrownAnswer( { 'run': () => env.write( { 'profile': 'nope', 'file': null, 'content': {} } ) } )
    check( { 'label': 'unknown profile throws ENV-E009', 'ok': a4 !== null && a4.codes[ 0 ].code === 'FMC:R-CLI:ENV-E009' } )
    const written = env.write( { 'profile': 'gradingData', 'file': 'sample/state.json', 'content': { 'grade': 'A' } } )
    check( { 'label': 'write grading file in sub folder', 'ok': written.status === true && JSON.parse( readFileSync( written.path, 'utf8' ) ).grade === 'A' } )
    check( { 'label': 'read it back', 'ok': env.read( { 'profile': 'gradingData', 'file': 'sample/state.json' } ).content.grade === 'A' } )
    const escape = env.write( { 'profile': 'gradingData', 'file': '../../outside.json', 'content': {} } )
    check( { 'label': 'path escape -> ENV-E010', 'ok': escape.status === false && escape.errors[ 0 ].code === 'FMC:R-CLI:ENV-E010' } )
    const badName = env.write( { 'profile': 'gradingData', 'file': 'notes.txt', 'content': {} } )
    check( { 'label': 'name outside pattern -> ENV-E010', 'ok': badName.status === false && badName.errors[ 0 ].code === 'FMC:R-CLI:ENV-E010' } )
    const fileForFixed = env.write( { 'profile': 'globalConfig', 'file': 'other.json', 'content': {} } )
    check( { 'label': 'file name for a fixed file -> ENV-E010', 'ok': fileForFixed.status === false && fileForFixed.errors[ 0 ].code === 'FMC:R-CLI:ENV-E010' } )
    const wrongType = env.write( { 'profile': 'gradingData', 'file': 'x.json', 'content': 'text' } )
    check( { 'label': 'text into json profile -> ENV-E011', 'ok': wrongType.status === false && wrongType.errors[ 0 ].code === 'FMC:R-CLI:ENV-E011' } )
    const backup = env.write( { 'profile': 'envBackup', 'file': '2026-12-20T10-00-00.env', 'content': 'A=1\n' } )
    check( { 'label': 'write env backup', 'ok': backup.status === true } )
    const again = env.write( { 'profile': 'envBackup', 'file': '2026-12-20T10-00-00.env', 'content': 'A=2\n' } )
    check( { 'label': 'no overwrite -> ENV-E012', 'ok': again.status === false && again.errors[ 0 ].code === 'FMC:R-CLI:ENV-E012' && readFileSync( backup.path, 'utf8' ) === 'A=1\n' } )
    const envFile = env.write( { 'profile': 'envFile', 'file': null, 'content': 'B=1\n' } )
    check( { 'label': 'env file written once', 'ok': envFile.status === true && existsSync( envFile.path ) } )
    const envAgain = env.write( { 'profile': 'envFile', 'file': null, 'content': 'B=2\n' } )
    check( { 'label': 'env file never overwritten -> ENV-E012', 'ok': envAgain.status === false && envAgain.errors[ 0 ].code === 'FMC:R-CLI:ENV-E012' } )
    check( { 'label': 'cli name and version from the start', 'ok': env.cli().name === 'flowmcp' && env.cli().version === '0.0.0-test' } )
    const noEnv = plain.serverParams( { 'required': [ 'B' ] } )
    check( { 'label': 'no .env at all -> no error, key missing', 'ok': noEnv.status === true && noEnv.missing.join( ',' ) === 'B' && noEnv.sources.global === null } )
    mkdirSync( join( full.cwd, '.flowmcp' ), { 'recursive': true } )
    writeFileSync( join( full.cwd, '.flowmcp', '.env' ), '# local\nC=local-c\nB=local-b\nD=your_key_here\nE=\n' )
    const params = env.serverParams( { 'required': [ 'B', 'C', 'D', 'E', 'F' ] } )
    check( { 'label': 'serverParams: local beats global', 'ok': params.serverParams[ 'B' ] === 'local-b' && params.serverParams[ 'C' ] === 'local-c' } )
    check( { 'label': 'serverParams: placeholder, empty and absent are missing', 'ok': params.missing.join( ',' ) === 'D,E,F' } )
    check( { 'label': 'serverParams: sources shown with ~', 'ok': params.sources.global.startsWith( '~' ) && params.sources.local === join( full.cwd, '.flowmcp', '.env' ) } )
    const names = env.envKeyNames()
    check( { 'label': 'envKeyNames: names only, filled and empty', 'ok': names.filled.join( ',' ) === 'B,C' && names.empty.join( ',' ) === 'D,E' && JSON.stringify( names ).includes( 'local-b' ) === false } )
    const noCache = env.list( { 'profile': 'cache', 'folder': null } )
    check( { 'label': 'list missing folder -> exists false, no error', 'ok': noCache.status === true && noCache.exists === false && noCache.files.length === 0 } )
    env.write( { 'profile': 'cache', 'file': 'ns1/a.json', 'content': { 'meta': {} } } )
    env.write( { 'profile': 'cache', 'file': 'ns1/deep/b.json', 'content': { 'meta': {} } } )
    env.write( { 'profile': 'cache', 'file': 'ns2/c.json', 'content': { 'meta': {} } } )
    const listed = env.list( { 'profile': 'cache', 'folder': null } )
    check( { 'label': 'list finds files in sub folders, sorted', 'ok': listed.files.map( ( f ) => f.name ).join( ',' ) === 'ns1/a.json,ns1/deep/b.json,ns2/c.json' } )
    check( { 'label': 'list one folder', 'ok': env.list( { 'profile': 'cache', 'folder': 'ns1' } ).files.length === 2 } )
    const badFolder = env.remove( { 'profile': 'cache', 'folder': '../x' } )
    check( { 'label': 'remove with a path -> ENV-E010', 'ok': badFolder.status === false && badFolder.errors[ 0 ].code === 'FMC:R-CLI:ENV-E010' } )
    const notAllowed = env.remove( { 'profile': 'envBackup', 'folder': null } )
    check( { 'label': 'remove where the profile forbids it -> ENV-E015', 'ok': notAllowed.status === false && notAllowed.errors[ 0 ].code === 'FMC:R-CLI:ENV-E015' && existsSync( backup.path ) } )
    const removedOne = env.remove( { 'profile': 'cache', 'folder': 'ns1' } )
    check( { 'label': 'remove one folder', 'ok': removedOne.removed === true && env.list( { 'profile': 'cache', 'folder': null } ).files.length === 1 } )
    const removedNone = env.remove( { 'profile': 'cache', 'folder': 'ns1' } )
    check( { 'label': 'remove a missing folder -> removed false, no error', 'ok': removedNone.status === true && removedNone.removed === false } )
    const configPath = join( full.home, '.flowmcp', 'config.json' )
    const before = readFileSync( configPath, 'utf8' )
    const update1 = env.write( { 'profile': 'globalConfig', 'file': null, 'content': { 'initialized': '2026-12-21' } } )
    const backupName = /^config\.json\.backup-001-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z$/
    check( { 'label': 'update keeps a numbered, stamped backup with the old content', 'ok': update1.action === 'updated' && backupName.test( update1.backup.split( '/' ).pop() ) && readFileSync( update1.backup, 'utf8' ) === before } )
    const update2 = env.write( { 'profile': 'globalConfig', 'file': null, 'content': { 'initialized': '2026-12-22' } } )
    check( { 'label': 'second update -> backup 002, backup 001 untouched', 'ok': update2.backup.includes( '.backup-002-' ) && readFileSync( update1.backup, 'utf8' ) === before } )
    const backupsAfter = readdirSync( join( full.home, '.flowmcp' ) ).filter( ( name ) => name.startsWith( 'config.json.backup-' ) )
    check( { 'label': 'no temp file, no rename leftovers', 'ok': backupsAfter.length === 2 && readdirSync( join( full.home, '.flowmcp' ) ).some( ( name ) => name.endsWith( '.tmp' ) ) === false } )
    const created = env.write( { 'profile': 'gradingData', 'file': 'sample/new.json', 'content': { 'a': 1 } } )
    check( { 'label': 'write to an empty place -> created, no backup', 'ok': created.action === 'created' && created.backup === null } )
    const outsideFile = join( empty.cwd, 'outside-sample.json' )
    writeFileSync( outsideFile, '{"keep":true}\n' )
    symlinkSync( outsideFile, join( full.home, '.flowmcp', 'my-grading', 'sample', 'linked.json' ) )
    const throughLink = env.write( { 'profile': 'gradingData', 'file': 'sample/linked.json', 'content': { 'keep': false } } )
    check( { 'label': 'update through a link -> refused, target untouched', 'ok': throughLink.status === false && throughLink.errors[ 0 ].code === 'FMC:R-CLI:ENV-E013' && readFileSync( outsideFile, 'utf8' ) === '{"keep":true}\n' } )
    const outsideFolder = mkdtempSync( join( tmpdir(), 'envm-outside-' ) )
    writeFileSync( join( outsideFolder, 'keep.json' ), '{}\n' )
    symlinkSync( outsideFolder, join( full.home, '.flowmcp', 'cache', 'linked' ) )
    const removeLink = env.remove( { 'profile': 'cache', 'folder': 'linked' } )
    check( { 'label': 'remove a link -> refused, link target untouched', 'ok': removeLink.status === false && removeLink.errors[ 0 ].code === 'FMC:R-CLI:ENV-E016' && existsSync( join( outsideFolder, 'keep.json' ) ) } )
    const resource1 = env.createResource( { 'origin': 'project', 'name': 'sample.db', 'basis': 'flowmcp', 'bytes': Buffer.from( 'first' ) } )
    const resource2 = env.createResource( { 'origin': 'project', 'name': 'sample.db', 'basis': 'flowmcp', 'bytes': Buffer.from( 'second' ) } )
    check( { 'label': 'resource created once, second create -> ENV-E012, content kept', 'ok': resource1.status === true && resource2.status === false && resource2.errors[ 0 ].code === 'FMC:R-CLI:ENV-E012' && readFileSync( resource1.path, 'utf8' ) === 'first' } )
    const brokenPlaceholders = EnvironmentManager.create( { 'appConfig': Object.assign( {}, appConfig, { 'envPlaceholders': [ 'TODO' ] } ), codeManager, 'system': { cli, 'cwd': full.cwd, 'home': full.home, 'variables': {} } } )
    check( { 'label': 'placeholders not lower case -> ENV-E018', 'ok': brokenPlaceholders.status === false && brokenPlaceholders.error.codes[ 0 ].code === 'FMC:R-CLI:ENV-E018' } )
    const first = CacheEntry.key( { 'namespace': 'ns', 'routeName': 'r', 'userParams': { 'b': 2, 'a': 1 } } ).key
    const second = CacheEntry.key( { 'namespace': 'ns', 'routeName': 'r', 'userParams': { 'a': 1, 'b': 2 } } ).key
    check( { 'label': 'CacheEntry.key ignores the order of params', 'ok': first === second && first.startsWith( 'ns/r/' ) } )
    const { entry: cached } = CacheEntry.create( { 'data': { 'x': 1 }, 'ttl': 60, 'now': 0 } )
    check( { 'label': 'CacheEntry expires after ttl', 'ok': CacheEntry.isExpired( { 'meta': cached.meta, 'now': 59000 } ).expired === false && CacheEntry.isExpired( { 'meta': cached.meta, 'now': 60000 } ).expired === true } )
    const brokenJson = makeHome( { 'config': '{ broken' } )
    const { status: s3, error: e3 } = EnvironmentManager.create( { appConfig, codeManager, 'system': { cli, 'cwd': brokenJson.cwd, 'home': brokenJson.home, 'variables': {} } } )
    check( { 'label': 'broken JSON -> ENV-E001', 'ok': s3 === false && e3.codes[ 0 ].code === 'FMC:R-CLI:ENV-E001' } )
    const wrongTypes = makeHome( { 'config': JSON.stringify( { 'initialized': true, 'schemaFolders': 'x' } ) } )
    const { status: s4, error: e4 } = EnvironmentManager.create( { appConfig, codeManager, 'system': { cli, 'cwd': wrongTypes.cwd, 'home': wrongTypes.home, 'variables': {} } } )
    check( { 'label': 'wrong types -> ENV-E004 twice', 'ok': s4 === false && e4.codes.length === 2 && e4.codes.every( ( e ) => e.code === 'FMC:R-CLI:ENV-E004' ) } )
    const brokenShape = {
        'envPlaceholders': [],
        'locations': {
            'a': { 'base': 'b', 'path': 'x', 'setting': null, 'variable': null },
            'b': { 'base': 'a', 'path': 'y', 'setting': null, 'variable': null },
            'c': { 'base': 'zzz', 'path': 'z', 'setting': null, 'variable': null }
        },
        'profiles': { 'p': { 'format': 'yaml', 'location': 'c', 'update': true, 'backup': false, 'pattern': null, 'remove': false }, 'q': { 'format': 'json', 'location': 'none', 'update': true, 'backup': false, 'pattern': null, 'remove': false } },
        'settings': {},
        'variables': []
    }
    const { status: s5, error: e5 } = EnvironmentManager.create( { 'appConfig': brokenShape, codeManager, 'system': { cli, 'cwd': '/tmp', 'home': '/tmp', 'variables': {} } } )
    check( { 'label': 'cycle, unknown base, bad profiles -> ENV-E007 and ENV-E014', 'ok': s5 === false && e5.codes.map( ( e ) => e.code ).join( ',' ) === [ 'ENV-E007', 'ENV-E007', 'ENV-E007', 'ENV-E014', 'ENV-E014' ].map( ( code ) => `FMC:R-CLI:${ code }` ).join( ',' ) } )
    return { 'status': true }
}


const runEnvironment = () => {
    test( 'environment manager: detail checks', () => {
        const results = []
        const check = ( { label, ok } ) => {
            results.push( { label, ok } )
            return { ok }
        }
        environmentChecks( { check } )
        const failed = results
            .filter( ( row ) => row.ok === false )
            .map( ( row ) => row.label )
        if( failed.length > 0 ) { throw new Error( `${ failed.length }/${ results.length } failed:\n${ failed.join( '\n' ) }` ) }
    } )
    return { 'status': true }
}


export { runEnvironment }
