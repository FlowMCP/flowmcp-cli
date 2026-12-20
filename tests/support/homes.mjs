import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { homedir, tmpdir } from 'node:os'


const fixtures = resolve( import.meta.dirname, '../fixtures' )
const developmentLibraries = join( homedir(), '.flowmcp', 'allowed-libraries' )


const developmentFolder = () => {
    const configFile = join( homedir(), '.flowmcp', 'config.json' )
    if( existsSync( configFile ) === false ) { return { 'path': null } }
    const { schemaFolders } = JSON.parse( readFileSync( configFile, 'utf8' ) )
    const folder = [].concat( schemaFolders === undefined ? [] : schemaFolders )
        .find( ( entry ) => entry.name === 'development' )
    return { 'path': folder === undefined ? null : folder.path }
}


const writeConfig = ( { home, schemaPath, librariesPath } ) => {
    const config = {
        'initialized': '2026-12-20T00:00:00.000Z',
        'envPath': join( home, '.flowmcp', '.env' ),
        'schemaFolders': [ { 'name': 'fixtures', 'path': schemaPath } ]
    }
    if( librariesPath !== null ) { config[ 'allowedLibrariesPath' ] = librariesPath }
    writeFileSync( join( home, '.flowmcp', 'config.json' ), JSON.stringify( config, null, 4 ) )
    return { config }
}


const envFileName = ( { file } ) => {
    const stem = basename( file ).slice( 0, -'.envfile'.length )
    const name = stem === 'dot' ? '.env' : `${ stem }.env`
    return { 'path': join( dirname( file ), name ) }
}


const activateEnvFiles = ( { home } ) => {
    const files = readdirSync( home, { 'recursive': true } )
        .filter( ( file ) => file.endsWith( '.envfile' ) )
    files
        .forEach( ( file ) => {
            const { path } = envFileName( { file } )
            renameSync( join( home, file ), join( home, path ) )
        } )
    return { 'activated': files.length }
}


const basic = ( { home } ) => {
    cpSync( join( fixtures, 'files' ), join( home, 'fixtures' ), { 'recursive': true } )
    mkdirSync( join( home, '.flowmcp', '.env-backups' ), { 'recursive': true } )
    cpSync( join( fixtures, 'flowmcp', 'dot.envfile' ), join( home, '.flowmcp', 'dot.envfile' ) )
    cpSync( join( fixtures, 'flowmcp', '.env-backups', 'fixture.envfile' ), join( home, '.flowmcp', '.env-backups', 'fixture.envfile' ) )
    writeConfig( { home, 'schemaPath': join( home, 'fixtures', 'v4.0.0' ), 'librariesPath': null } )
    return { home }
}


const builders = {
    'empty': ( { home } ) => {
        return { home }
    },
    'keys-only': ( { home } ) => {
        cpSync( join( fixtures, 'flowmcp', 'dot.envfile' ), join( home, 'keys.envfile' ) )
        return { home }
    },
    'basic': basic,
    'local-groups': ( { home } ) => {
        basic( { home } )
        mkdirSync( join( home, 'work', '.flowmcp' ), { 'recursive': true } )
        const local = { 'groups': { 'old': { 'tools': [ 'fixtures/demo/demo.mjs::echo', 'fixtures/demo/demo.mjs', 'demo/tool/echo' ] } } }
        writeFileSync( join( home, 'work', '.flowmcp', 'config.json' ), JSON.stringify( local, null, 4 ) )
        return { home }
    },
    'cache-filled': ( { home } ) => {
        basic( { home } )
        cpSync( join( fixtures, 'flowmcp', 'cache' ), join( home, '.flowmcp', 'cache' ), { 'recursive': true } )
        return { home }
    },
    'catalogs': basic,
    'grading-island': ( { home } ) => {
        basic( { home } )
        cpSync( join( fixtures, 'grading' ), join( home, '.flowmcp', 'grading' ), { 'recursive': true } )
        return { home }
    },
    'development': ( { home } ) => {
        basic( { home } )
        const { path } = developmentFolder()
        if( path === null ) { throw new Error( "test home 'development' needs a schema folder named 'development' in the real global config" ) }
        const schemaPath = path.startsWith( '~/' ) ? join( homedir(), path.slice( 2 ) ) : path
        writeConfig( { home, schemaPath, 'librariesPath': developmentLibraries } )
        return { home }
    }
}


const buildHome = ( { name, overlays } ) => {
    const home = mkdtempSync( join( tmpdir(), 'flowmcp-case-' ) )
    const cwd = join( home, 'work' )
    mkdirSync( cwd )
    if( Object.hasOwn( builders, name ) === false ) { throw new Error( `unknown test home '${ name }'` ) }
    builders[ name ]( { home } )
    overlays
        .forEach( ( overlay ) => {
            const source = join( fixtures, 'overlays', overlay )
            if( existsSync( source ) === false ) { throw new Error( `unknown overlay '${ overlay }'` ) }
            cpSync( source, home, { 'recursive': true } )
        } )
    activateEnvFiles( { home } )
    return { home, cwd }
}


export { buildHome, builders }
