import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { boot } from '../../../src/boot.mjs'
import { appConfig } from '../../../src/config/app.mjs'
import { EnvironmentManager } from '../../../src/managers/EnvironmentManager.mjs'
import { buildHome } from '../homes.mjs'
import { caught, cli, cliName, createErrorManager, fromCreate, fromErrors } from './shared.mjs'


const { errorManager } = createErrorManager()


const makeHome = ( { config } ) => {
    const home = mkdtempSync( join( tmpdir(), 'flowmcp-direct-' ) )
    const cwd = join( home, 'work' )
    mkdirSync( cwd )
    mkdirSync( join( home, '.flowmcp' ) )
    mkdirSync( join( home, 'schemas', 'providers' ), { 'recursive': true } )
    mkdirSync( join( home, 'schemas', '_lists' ), { 'recursive': true } )
    const written = config === null ? { 'schemaFolders': [ { 'name': 'fixtures', 'path': join( home, 'schemas' ) } ] } : config
    writeFileSync( join( home, '.flowmcp', 'config.json' ), JSON.stringify( written, null, 4 ) )
    return { home, cwd }
}


const makeManager = ( { config, app } ) => {
    const { home, cwd } = makeHome( { config } )
    const { status, error, environmentManager } = EnvironmentManager
        .create( { 'appConfig': app, errorManager, 'system': { cli, cwd, home, 'variables': {} } } )
    return { status, error, environmentManager, home, cwd }
}


const plainManager = () => {
    const { environmentManager, home, cwd } = makeManager( { 'config': null, 'app': appConfig } )
    return { environmentManager, home, cwd }
}


const locked = ( { path, mode, run } ) => {
    chmodSync( path, mode )
    const outcome = run()
    chmodSync( path, 0o755 )
    return outcome
}


const calls = {
    'environmentManagerCrash': () => {
        const { home, cwd } = buildHome( { 'name': 'basic', 'overlays': [] } )
        const seen = []
        const capture = ( { environmentManager } ) => {
            seen.push( environmentManager )
            return { environmentManager }
        }
        const silent = () => ( { 'status': true, 'error': null } )
        boot( { 'system': { cli, cwd, home, 'variables': {} }, cliName, 'wrapEnvironment': capture, 'progress': silent, 'lines': silent } )
        return caught( { 'run': () => seen[ 0 ].location() } )
    },
    'environmentManagerCreateValid': () => {
        const { status, error } = makeManager( { 'config': null, 'app': appConfig } )
        return fromCreate( { status, error } )
    },
    'environmentManagerSettingUnknown': () => {
        const { environmentManager } = plainManager()
        return caught( { 'run': () => environmentManager.setting( { 'key': 'nope' } ) } )
    },
    'environmentManagerVariableUnknown': () => {
        const { environmentManager } = plainManager()
        return caught( { 'run': () => environmentManager.variable( { 'name': 'UNRELATED' } ) } )
    },
    'environmentManagerLocationUnknown': () => {
        const { environmentManager } = plainManager()
        return caught( { 'run': () => environmentManager.location( { 'name': 'nope', 'override': null } ) } )
    },
    'environmentManagerOverrideUnknownLocation': () => {
        const { environmentManager } = plainManager()
        return caught( { 'run': () => environmentManager.withLocations( { 'overrides': { 'nope': 'x' }, 'settings': {} } ) } )
    },
    'environmentManagerOverrideUnknownSetting': () => {
        const { environmentManager } = plainManager()
        return caught( { 'run': () => environmentManager.withLocations( { 'overrides': {}, 'settings': { 'nope': 'x' } } ) } )
    },
    'environmentManagerOverrideValid': () => {
        const { environmentManager } = plainManager()
        return caught( { 'run': () => environmentManager.withLocations( { 'overrides': { 'gradingData': 'island' }, 'settings': { 'gradingDataDir': 'island' } } ) } )
    },
    'environmentManagerRewriteOutside': () => {
        const { environmentManager, home } = plainManager()
        writeFileSync( join( home, 'outside.mjs' ), 'export const main = {}\n' )
        const { status, errors } = environmentManager
            .rewritePath( { 'path': join( home, 'outside.mjs' ), 'content': 'x' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerRewriteMissing': () => {
        const { environmentManager, home } = plainManager()
        const { status, errors } = environmentManager
            .rewritePath( { 'path': join( home, 'schemas', 'providers', 'nope.mjs' ), 'content': 'x' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerRewriteFails': () => {
        const { environmentManager, home } = plainManager()
        const folder = join( home, 'schemas', 'providers' )
        writeFileSync( join( folder, 'a.mjs' ), 'export const main = {}\n' )
        const { status, errors } = locked( { 'path': folder, 'mode': 0o555, 'run': () => environmentManager.rewritePath( { 'path': join( folder, 'a.mjs' ), 'content': 'x' } ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerBrokenLocations': () => {
        const locations = Object
            .assign( {}, appConfig.locations, { 'loopA': { 'base': 'loopB', 'path': 'a', 'setting': null, 'variable': null }, 'loopB': { 'base': 'loopA', 'path': 'b', 'setting': null, 'variable': null }, 'lost': { 'base': 'nowhere', 'path': 'c', 'setting': null, 'variable': null } } )
        const app = Object
            .assign( {}, appConfig, { locations } )
        const { status, error } = makeManager( { 'config': null, app } )
        return fromCreate( { status, error } )
    },
    'environmentManagerReadMissing': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .read( { 'profile': 'localConfig', 'file': null } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerProfileUnknown': () => {
        const { environmentManager } = plainManager()
        return caught( { 'run': () => environmentManager.write( { 'profile': 'nope', 'file': null, 'content': {} } ) } )
    },
    'environmentManagerFileEscape': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .write( { 'profile': 'gradingData', 'file': '../../outside.json', 'content': {} } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerFolderEscape': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .remove( { 'profile': 'cache', 'folder': '../x' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerWrongContent': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .write( { 'profile': 'gradingData', 'file': 'x.json', 'content': 'text' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerWriteAndRead': () => {
        const { environmentManager } = plainManager()
        const { status: s1, errors: e1 } = environmentManager
            .write( { 'profile': 'gradingData', 'file': 'demo/state.json', 'content': { 'grade': 'A' } } )
        if( s1 === false ) { return fromErrors( { 'status': s1, 'errors': e1 } ) }
        const { status, errors } = environmentManager
            .read( { 'profile': 'gradingData', 'file': 'demo/state.json' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerBackupNoOverwrite': () => {
        const { environmentManager } = plainManager()
        environmentManager
            .write( { 'profile': 'envBackup', 'file': '2026-12-20T10-00-00.env', 'content': 'A=1\n' } )
        const { status, errors } = environmentManager
            .write( { 'profile': 'envBackup', 'file': '2026-12-20T10-00-00.env', 'content': 'A=2\n' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerWriteFails': () => {
        const { environmentManager, home } = plainManager()
        mkdirSync( join( home, '.flowmcp', 'grading', 'x.json', 'inner' ), { 'recursive': true } )
        const { status, errors } = environmentManager
            .write( { 'profile': 'gradingData', 'file': 'x.json', 'content': {} } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerBrokenProfiles': () => {
        const profiles = Object
            .assign( {}, appConfig.profiles, { 'badFormat': { 'format': 'yaml', 'location': 'cache', 'update': true, 'backup': false, 'pattern': null, 'remove': false }, 'badLocation': { 'format': 'json', 'location': 'nowhere', 'update': true, 'backup': false, 'pattern': null, 'remove': false }, 'badUpdate': { 'format': 'json', 'location': 'cache', 'update': 'yes', 'backup': false, 'pattern': null, 'remove': false }, 'badBackup': { 'format': 'json', 'location': 'cache', 'update': true, 'backup': 'no', 'pattern': null, 'remove': false }, 'backupWithoutUpdate': { 'format': 'json', 'location': 'cache', 'update': false, 'backup': true, 'pattern': null, 'remove': false }, 'badRemove': { 'format': 'json', 'location': 'cache', 'update': true, 'backup': false, 'pattern': null, 'remove': 'no' } } )
        const app = Object
            .assign( {}, appConfig, { profiles } )
        const { status, error } = makeManager( { 'config': null, app } )
        return fromCreate( { status, error } )
    },
    'environmentManagerRemoveForbidden': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .remove( { 'profile': 'envBackup', 'folder': null } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerRemoveFails': () => {
        const { environmentManager, home } = plainManager()
        const cache = join( home, '.flowmcp', 'cache' )
        mkdirSync( join( cache, 'ns' ), { 'recursive': true } )
        writeFileSync( join( cache, 'ns', 'a.json' ), '{}\n' )
        const { status, errors } = locked( { 'path': cache, 'mode': 0o555, 'run': () => environmentManager.remove( { 'profile': 'cache', 'folder': 'ns' } ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerListFails': () => {
        const { environmentManager, home } = plainManager()
        const cache = join( home, '.flowmcp', 'cache' )
        mkdirSync( cache )
        const { status, errors } = locked( { 'path': cache, 'mode': 0o000, 'run': () => environmentManager.list( { 'profile': 'cache', 'folder': null } ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerFoldersFails': () => {
        const { environmentManager, home } = plainManager()
        const grading = join( home, '.flowmcp', 'grading' )
        mkdirSync( grading )
        const { status, errors } = locked( { 'path': grading, 'mode': 0o000, 'run': () => environmentManager.folders( { 'profile': 'gradingData', 'folder': null } ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerBrokenPlaceholders': () => {
        const app = Object
            .assign( {}, appConfig, { 'envPlaceholders': [ 'TODO' ] } )
        const { status, error } = makeManager( { 'config': null, app } )
        return fromCreate( { status, error } )
    },
    'environmentManagerReadBroken': () => {
        const { environmentManager, home } = plainManager()
        mkdirSync( join( home, '.flowmcp', 'grading' ) )
        writeFileSync( join( home, '.flowmcp', 'grading', 'x.json' ), '{ broken' )
        const { status, errors } = environmentManager
            .read( { 'profile': 'gradingData', 'file': 'x.json' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerLibrariesUnreadable': () => {
        const { environmentManager, home } = plainManager()
        const modules = join( home, '.flowmcp', 'allowed-libraries', 'node_modules' )
        mkdirSync( modules, { 'recursive': true } )
        const { status, errors } = locked( { 'path': modules, 'mode': 0o000, 'run': () => environmentManager.installedLibraries() } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerSourceUnknown': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .sourceFiles( { 'source': 'nope', 'folder': 'providers', 'extensions': [ '.mjs' ] } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerSourceUnreadable': () => {
        const { environmentManager, home } = plainManager()
        const providers = join( home, 'schemas', 'providers' )
        const { status, errors } = locked( { 'path': providers, 'mode': 0o000, 'run': () => environmentManager.sourceFiles( { 'source': 'fixtures', 'folder': 'providers', 'extensions': [ '.mjs' ] } ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerInputFolderUnreadable': () => {
        const { environmentManager, home } = plainManager()
        const providers = join( home, 'schemas', 'providers' )
        const { status, errors } = locked( { 'path': providers, 'mode': 0o000, 'run': () => environmentManager.inputFiles( { 'path': providers, 'extensions': [ '.mjs' ], 'recursive': true } ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerSourceForbidden': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .writeSource( { 'source': 'fixtures', 'folder': 'providers', 'file': 'x.mjs', 'content': 'x' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerSourceWriteUnknown': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .writeSource( { 'source': 'nope', 'folder': '_lists', 'file': 'x.mjs', 'content': 'x' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerSourceWriteFails': () => {
        const { environmentManager, home } = plainManager()
        const lists = join( home, 'schemas', '_lists' )
        const { status, errors } = locked( { 'path': lists, 'mode': 0o555, 'run': () => environmentManager.writeSource( { 'source': 'fixtures', 'folder': '_lists', 'file': 'x.mjs', 'content': 'x' } ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerResourcePlace': () => {
        const { environmentManager } = plainManager()
        const { status, errors } = environmentManager
            .resourceTarget( { 'origin': 'nowhere', 'name': 'x.db', 'basis': 'flowmcp' } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerResourceCreateFails': () => {
        const { environmentManager, cwd } = plainManager()
        writeFileSync( join( cwd, '.flowmcp' ), 'not a folder\n' )
        const { status, errors } = environmentManager
            .createResource( { 'origin': 'project', 'name': 'x.db', 'basis': 'flowmcp', 'bytes': Buffer.from( 'x' ) } )
        return fromErrors( { status, errors } )
    },
    'environmentManagerPrepareFolderFails': () => {
        const { environmentManager, home } = plainManager()
        writeFileSync( join( home, '.flowmcp', 'grading' ), 'not a folder\n' )
        const { status, errors } = environmentManager
            .prepareFolder( { 'profile': 'gradingData', 'folder': 'demo' } )
        return fromErrors( { status, errors } )
    }
}


export { calls }
