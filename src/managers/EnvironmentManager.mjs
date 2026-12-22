import { closeSync, existsSync, ftruncateSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve } from 'node:path'

import CipherDatabase from 'better-sqlite3-multiple-ciphers'


class EnvironmentManager {
    static #roots = [ 'cwd', 'home' ]
    static #formats = [ 'json', 'text' ]
    static #folderLocations = [ 'allowedLibraries', 'cache', 'envBackups', 'globalFolder', 'gradingData', 'gradingExport', 'localFolder', 'resources' ]
    static #folderName = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/
    static #folderPath = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/
    static #writableSourceFolders = [ '_lists' ]
    static #sourceFileName = /^[A-Za-z0-9][A-Za-z0-9_-]*\.mjs$/
    static #resourceName = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/
    static #resourceOrigins = [ 'global', 'inline', 'project' ]
    static #sessionId = /^[A-Za-z0-9-]{8,64}$/
    static #tokenColumns = [ 'name', 'login', 'access_token', 'refresh_token', 'token_type', 'scope', 'account', 'expires_at', 'obtained_at' ]
    #cli
    #envPlaceholders
    #codeManager
    #locations
    #paths
    #profiles
    #requestTimeout
    #settings
    #system
    #variables


    constructor( { envPlaceholders, codeManager, locations, paths, profiles, requestTimeout, settings, system, variables } ) {
        this.#envPlaceholders = Object.freeze( envPlaceholders )
        this.#cli = Object.freeze( { 'name': system.cli.name, 'version': system.cli.version } )
        this.#codeManager = codeManager
        this.#locations = Object.freeze( locations )
        this.#paths = Object.freeze( paths )
        this.#profiles = Object.freeze( profiles )
        this.#requestTimeout = Object.freeze( requestTimeout )
        this.#settings = Object.freeze( settings )
        this.#system = Object.freeze( { 'cwd': system.cwd, 'home': system.home, 'piped': system.stdin === 'piped', 'inherited': Object.freeze( Object.assign( {}, system.variables ) ) } )
        this.#variables = Object.freeze( variables )
        Object.freeze( this )
    }


    static create( { appConfig, codeManager, system } ) {
        const { findings: locationFindings } = EnvironmentManager
            .#checkLocations( { 'locations': appConfig.locations } )
        const { findings: profileFindings } = EnvironmentManager
            .#checkProfiles( { 'profiles': appConfig.profiles, 'locations': appConfig.locations } )
        const { findings: placeholderFindings } = EnvironmentManager
            .#checkPlaceholders( { 'envPlaceholders': appConfig.envPlaceholders } )
        const shapeFindings = [ locationFindings, profileFindings, placeholderFindings ].flat()
        if( shapeFindings.length > 0 ) {
            const { error } = codeManager.answer( { 'findings': shapeFindings, 'notes': [] } )
            return { 'status': false, error, 'environmentManager': null }
        }
        const { variables } = EnvironmentManager
            .#pickVariables( { 'names': appConfig.variables, 'source': system.variables } )
        const { paths: firstPaths } = EnvironmentManager
            .#resolveAll( { 'locations': appConfig.locations, system, variables, 'settings': {} } )
        const { files, findings: readFindings } = EnvironmentManager
            .#readConfigFiles( { 'paths': firstPaths, system } )
        const { settings, findings: typeFindings } = EnvironmentManager
            .#collectSettings( { 'declared': appConfig.settings, files, 'paths': firstPaths, system } )
        const { findings: timeoutFindings } = EnvironmentManager
            .#checkRequestTimeout( { 'spec': appConfig.requestTimeout, settings } )
        const findings = readFindings.concat( typeFindings, timeoutFindings )
        if( findings.length > 0 ) {
            const { error } = codeManager.answer( { findings, 'notes': [] } )
            return { 'status': false, error, 'environmentManager': null }
        }
        const { paths } = EnvironmentManager
            .#resolveAll( { 'locations': appConfig.locations, system, variables, settings } )
        const environmentManager = new EnvironmentManager( { 'envPlaceholders': appConfig.envPlaceholders, codeManager, 'locations': appConfig.locations, paths, 'profiles': appConfig.profiles, 'requestTimeout': appConfig.requestTimeout, settings, system, variables } )
        return { 'status': true, 'error': null, environmentManager }
    }


    allowed( { path } ) {
        const { path: target } = EnvironmentManager
            .#expand( { 'value': path, 'relativeTo': this.#system.cwd, 'home': this.#system.home } )
        const { folders } = this.#allowedFolders()
        const allowed = folders
            .some( ( folder ) => {
                const { inside } = EnvironmentManager
                    .#inside( { folder, target } )
                return inside
            } )
        return { allowed }
    }


    cli() {
        return { 'name': this.#cli.name, 'version': this.#cli.version }
    }


    envBackup( { stamp } ) {
        const sources = [ 'envFile', 'localEnvFile' ]
            .filter( ( profile ) => existsSync( this.#paths[ this.#profiles[ profile ].location ] ) )
        if( sources.length === 0 ) { return { 'status': true, 'errors': [], 'source': null, 'backup': null } }
        const [ profile ] = sources
        const { status: s1, errors: e1, content } = this
            .read( { profile, 'file': null } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'source': null, 'backup': null } }
        const { status, errors, path } = this
            .write( { 'profile': 'envBackup', 'file': `${ stamp }.env`, content } )
        if( status === false ) { return { 'status': false, errors, 'source': null, 'backup': null } }
        const { text: source } = this
            .display( { 'path': this.#paths[ this.#profiles[ profile ].location ] } )
        const { text: backup } = this
            .display( { path } )
        return { 'status': true, 'errors': [], source, backup }
    }


    envRestore( { path } ) {
        const { status: s1, errors: e1, content } = this
            .readPath( { path, 'format': 'text' } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'restored': null } }
        const { status, errors, path: target } = this
            .write( { 'profile': 'envFile', 'file': null, content } )
        if( status === false ) { return { 'status': false, errors, 'restored': null } }
        const { text: restored } = this
            .display( { 'path': target } )
        return { 'status': true, 'errors': [], restored }
    }


    envDiff( { path } ) {
        const { status: s1, errors: e1, content } = this
            .readPath( { path, 'format': 'text' } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'onlyInBackup': [], 'onlyInCurrent': [], 'valueDiffKeys': [] } }
        const { status, errors, values: current } = this.#readEnv()
        if( status === false ) { return { 'status': false, errors, 'onlyInBackup': [], 'onlyInCurrent': [], 'valueDiffKeys': [] } }
        const { values: backup } = EnvironmentManager
            .#parseEnv( { 'text': content } )
        const currentKeys = Object
            .keys( current )
            .sort()
        const backupKeys = Object
            .keys( backup )
            .sort()
        const onlyInCurrent = currentKeys
            .filter( ( key ) => Object.hasOwn( backup, key ) === false )
        const onlyInBackup = backupKeys
            .filter( ( key ) => Object.hasOwn( current, key ) === false )
        const valueDiffKeys = currentKeys
            .filter( ( key ) => Object.hasOwn( backup, key ) && current[ key ] !== backup[ key ] )
        return { 'status': true, 'errors': [], onlyInBackup, onlyInCurrent, valueDiffKeys }
    }


    envEntries() {
        const { status, errors, values } = this.#readEnv()
        if( status === false ) { return { 'status': false, errors, 'entries': [] } }
        const entries = Object
            .entries( values )
            .filter( ( [ , value ] ) => this.#isFilled( { value } ).filled )
            .map( ( [ name, value ] ) => ( { name, value } ) )
        return { 'status': true, 'errors': [], entries }
    }


    envKeyNames() {
        const { status, errors, values, sources } = this.#readEnv()
        if( status === false ) { return { 'status': false, errors, 'empty': [], 'filled': [], sources } }
        const names = Object
            .keys( values )
            .sort()
        const filled = names
            .filter( ( name ) => this.#isFilled( { 'value': values[ name ] } ).filled )
        const empty = names
            .filter( ( name ) => filled.includes( name ) === false )
        return { 'status': true, 'errors': [], empty, filled, sources }
    }


    display( { path } ) {
        return EnvironmentManager
            .#displayStatic( { path, 'home': this.#system.home } )
    }


    exists( { path } ) {
        const { path: target } = EnvironmentManager
            .#expand( { 'value': path, 'relativeTo': this.#system.cwd, 'home': this.#system.home } )
        return { 'exists': existsSync( target ), 'path': target }
    }


    folders( { profile, folder } ) {
        const { status: s1, errors: e1, path } = this.#folderTarget( { profile, folder } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'exists': false, 'folders': [] } }
        if( existsSync( path ) === false ) { return { 'status': true, 'errors': [], 'exists': false, 'folders': [] } }
        try {
            const folders = readdirSync( path, { 'withFileTypes': true } )
                .filter( ( entry ) => entry.isDirectory() )
                .map( ( entry ) => entry.name )
                .sort()
            return { 'status': true, 'errors': [], 'exists': true, folders }
        } catch( error ) {
            const { text: shown } = this.display( { path } )
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E017', 'values': { profile, 'file': shown, 'reason': error.message } } )
            return { 'status': false, 'errors': [ entry ], 'exists': true, 'folders': [] }
        }
    }


    inputFiles( { path, extensions, recursive } ) {
        const { path: target } = EnvironmentManager
            .#expand( { 'value': path, 'relativeTo': this.#system.cwd, 'home': this.#system.home } )
        const { text: shown } = this
            .display( { 'path': target } )
        if( existsSync( target ) === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E025', 'values': { 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'kind': null, 'files': [] }
        }
        try {
            if( statSync( target ).isFile() ) { return { 'status': true, 'errors': [], 'kind': 'file', 'files': [ target ] } }
            const files = readdirSync( target, { 'withFileTypes': true, recursive } )
                .filter( ( entry ) => entry.isFile() && extensions.some( ( extension ) => entry.name.endsWith( extension ) ) )
                .map( ( entry ) => join( entry.parentPath, entry.name ) )
                .sort()
            return { 'status': true, 'errors': [], 'kind': 'folder', files }
        } catch( error ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E026', 'values': { 'file': shown, 'reason': error.message } } )
            return { 'status': false, 'errors': [ entry ], 'kind': null, 'files': [] }
        }
    }


    installedLibraries() {
        const base = this.#paths[ 'allowedLibraries' ]
        const folder = join( base, 'node_modules' )
        if( existsSync( folder ) === false ) { return { 'status': true, 'errors': [], base, 'installed': [] } }
        const { status, names, reason } = EnvironmentManager
            .#packageNames( { folder } )
        if( status === false ) {
            const { text: shown } = this
                .display( { 'path': folder } )
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E020', 'values': { 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], base, 'installed': [] }
        }
        return { 'status': true, 'errors': [], base, 'installed': names }
    }


    isInitialized() {
        const initialized = this.#settings[ 'initialized' ] !== null
        return { initialized }
    }


    list( { profile, folder } ) {
        const { status: s1, errors: e1, path, spec } = this.#folderTarget( { profile, folder } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'exists': false, 'files': [] } }
        if( existsSync( path ) === false ) { return { 'status': true, 'errors': [], 'exists': false, 'files': [] } }
        const { status, files, reason } = EnvironmentManager
            .#walkFiles( { 'root': path, 'pattern': spec.pattern } )
        if( status === false ) {
            const { text: shown } = this.display( { path } )
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E017', 'values': { profile, 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'exists': true, 'files': [] }
        }
        return { 'status': true, 'errors': [], 'exists': true, files }
    }


    location( { name, override } ) {
        if( Object.hasOwn( this.#paths, name ) === false ) {
            this.#codeManager.fail( { 'findings': [ { 'code': 'ENV-E005', 'values': { name } } ] } )
        }
        if( override !== null ) { return { 'path': resolve( this.#system.cwd, override ) } }
        return { 'path': this.#paths[ name ] }
    }


    prepareFolder( { profile, folder } ) {
        const { status: s1, errors: e1, path } = this.#folderTarget( { profile, folder } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'path': null } }
        try {
            mkdirSync( path, { 'recursive': true } )
            return { 'status': true, 'errors': [], path }
        } catch( error ) {
            const { text: shown } = this.display( { path } )
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E033', 'values': { 'file': shown, 'reason': error.message } } )
            return { 'status': false, 'errors': [ entry ], 'path': null }
        }
    }


    read( { profile, file } ) {
        const { status: s1, errors: e1, path, spec } = this.#target( { profile, file } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'content': null } }
        const { text: shown } = this.display( { path } )
        if( existsSync( path ) === false ) {
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E008', 'values': { 'location': profile, 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'content': null }
        }
        const { status, content, reason } = EnvironmentManager
            .#load( { path, 'format': spec.format } )
        if( status === false ) {
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E019', 'values': { profile, 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'content': null }
        }
        return { 'status': true, 'errors': [], content }
    }


    rewritePath( { path, content } ) {
        const { path: target } = EnvironmentManager
            .#expand( { 'value': path, 'relativeTo': this.#system.cwd, 'home': this.#system.home } )
        const { text: shown } = this
            .display( { 'path': target } )
        const { allowed } = this
            .allowed( { 'path': target } )
        if( allowed === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E006', 'values': { 'file': shown } } )
            return { 'status': false, 'errors': [ entry ] }
        }
        if( existsSync( target ) === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E025', 'values': { 'file': shown } } )
            return { 'status': false, 'errors': [ entry ] }
        }
        const { status, reason, backup } = EnvironmentManager
            .#put( { 'path': target, 'format': 'text', content, 'update': true, 'backup': true } )
        if( status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E029', 'values': { 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'backup': null }
        }
        const { text: backupShown } = this
            .display( { 'path': backup } )
        return { 'status': true, 'errors': [], 'backup': backupShown }
    }


    readPath( { path, format } ) {
        const { path: target } = EnvironmentManager
            .#expand( { 'value': path, 'relativeTo': this.#system.cwd, 'home': this.#system.home } )
        const { text: shown } = this
            .display( { 'path': target } )
        if( existsSync( target ) === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E025', 'values': { 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'content': null, 'path': target }
        }
        const { status, content, reason } = EnvironmentManager
            .#load( { 'path': target, format } )
        if( status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E026', 'values': { 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'content': null, 'path': target }
        }
        return { 'status': true, 'errors': [], content, 'path': target }
    }


    readStdin() {
        if( this.#system.piped === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E040', 'values': { 'reason': 'nothing is piped to the command' } } )
            return { 'status': false, 'errors': [ entry ], 'text': null }
        }
        try {
            const text = readFileSync( 0, 'utf8' )
            return { 'status': true, 'errors': [], text }
        } catch( error ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E040', 'values': { 'reason': error.message } } )
            return { 'status': false, 'errors': [ entry ], 'text': null }
        }
    }


    remove( { profile, folder } ) {
        const { status: s1, errors: e1, path, spec } = this.#folderTarget( { profile, folder } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'removed': false } }
        if( spec.remove === false ) {
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E015', 'values': { profile } } )
            return { 'status': false, 'errors': [ entry ], 'removed': false }
        }
        if( existsSync( path ) === false ) { return { 'status': true, 'errors': [], 'removed': false } }
        const { status, reason } = EnvironmentManager
            .#erase( { path, 'root': this.#paths[ spec.location ] } )
        if( status === false ) {
            const { text: shown } = this.display( { path } )
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E016', 'values': { profile, 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'removed': false }
        }
        return { 'status': true, 'errors': [], 'removed': true }
    }


    resourceTarget( { origin, name, basis } ) {
        if( EnvironmentManager.#resourceOrigins.includes( origin ) === false || EnvironmentManager.#resourceName.test( String( name ) ) === false || EnvironmentManager.#folderName.test( basis ) === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E030', 'values': { 'origin': String( origin ), 'name': String( name ) } } )
            return { 'status': false, 'errors': [ entry ], 'path': null, 'exists': false }
        }
        const roots = { 'global': join( this.#system.home, `.${ basis }`, 'resources' ), 'inline': join( this.#system.cwd, 'resources' ), 'project': join( this.#system.cwd, `.${ basis }`, 'resources' ) }
        const path = join( roots[ origin ], name )
        return { 'status': true, 'errors': [], path, 'exists': existsSync( path ) }
    }


    missingDatabases( { resources, schemaDir, basis } ) {
        const sqlite = Object
            .entries( resources === undefined || resources === null ? {} : resources )
            .filter( ( [ , definition ] ) => definition !== null && typeof definition === 'object' && definition[ 'source' ] === 'sqlite' )
        const missing = sqlite
            .map( ( [ resourceName, definition ] ) => {
                const { path } = this
                    .#databasePath( { definition, schemaDir, basis } )
                if( path !== null && existsSync( path ) ) { return null }
                const { text: shown } = path === null ? { 'text': String( definition[ 'name' ] ) } : this.display( { path } )
                return { resourceName, 'file': shown }
            } )
            .filter( ( item ) => item !== null )
        return { missing }
    }


    createResource( { origin, name, basis, bytes } ) {
        const { status: s1, errors: e1, path } = this
            .resourceTarget( { origin, name, basis } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'path': null } }
        const { text: shown } = this
            .display( { path } )
        const { status, conflict, reason } = EnvironmentManager
            .#create( { path, 'data': bytes } )
        if( conflict === true ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E012', 'values': { 'profile': 'resource', 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'path': null }
        }
        if( status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E013', 'values': { 'profile': 'resource', 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'path': null }
        }
        return { 'status': true, 'errors': [], path }
    }


    schemaSources() {
        const raw = this.#settings[ 'schemaFolders' ]
        if( raw === null ) { return { 'status': true, 'errors': [], 'sources': [] } }
        const invalid = raw
            .map( ( entry, index ) => ( { entry, index } ) )
            .filter( ( { entry } ) => entry === null || typeof entry !== 'object' || typeof entry[ 'name' ] !== 'string' || entry[ 'name' ].length === 0 || typeof entry[ 'path' ] !== 'string' || entry[ 'path' ].length === 0 )
        if( invalid.length > 0 ) {
            const errors = invalid
                .map( ( { index } ) => {
                    const { entry } = this.#codeManager
                        .entry( { 'code': 'ENV-E021', 'values': { index } } )
                    return entry
                } )
            return { 'status': false, errors, 'sources': [] }
        }
        const names = raw
            .map( ( entry ) => entry[ 'name' ] )
        const doubled = names
            .filter( ( name, index ) => names.indexOf( name ) !== index )
        if( doubled.length > 0 ) {
            const unique = Array
                .from( new Set( doubled ) )
                .join( ', ' )
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E022', 'values': { 'names': unique } } )
            return { 'status': false, 'errors': [ entry ], 'sources': [] }
        }
        const sources = raw
            .map( ( entry ) => {
                const { path } = EnvironmentManager
                    .#expand( { 'value': entry[ 'path' ], 'relativeTo': this.#paths[ 'globalFolder' ], 'home': this.#system.home } )
                return { 'name': entry[ 'name' ], path }
            } )
        return { 'status': true, 'errors': [], sources }
    }


    sourceFiles( { source, folder, extensions } ) {
        const { status: s1, errors: e1, sources } = this
            .schemaSources()
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'exists': false, 'files': [], 'root': null } }
        const match = sources
            .find( ( entry ) => entry.name === source )
        if( match === undefined ) {
            const available = sources
                .map( ( entry ) => entry.name )
                .join( ', ' )
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E023', 'values': { source, available } } )
            return { 'status': false, 'errors': [ entry ], 'exists': false, 'files': [], 'root': null }
        }
        const root = join( match.path, folder )
        if( existsSync( root ) === false ) { return { 'status': true, 'errors': [], 'exists': false, 'files': [], root } }
        const { status, files, reason } = EnvironmentManager
            .#walkFiles( { root, 'pattern': null } )
        if( status === false ) {
            const { text: shown } = this
                .display( { 'path': root } )
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E024', 'values': { 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'exists': true, 'files': [], root }
        }
        const names = files
            .map( ( file ) => file.name )
            .filter( ( name ) => name.split( '/' ).every( ( part ) => part.startsWith( '_' ) === false ) )
            .filter( ( name ) => extensions.some( ( extension ) => name.endsWith( extension ) ) )
        return { 'status': true, 'errors': [], 'exists': true, 'files': names, root }
    }


    serverParams( { required } ) {
        const { status, errors, values, sources } = this.#readEnv()
        if( status === false ) { return { 'status': false, errors, 'missing': required, 'serverParams': {}, sources } }
        const present = required
            .filter( ( name ) => Object.hasOwn( values, name ) && this.#isFilled( { 'value': values[ name ] } ).filled )
        const paramPairs = present
            .map( ( name ) => [ name, values[ name ] ] )
        const serverParams = Object
            .fromEntries( paramPairs )
        const missing = required
            .filter( ( name ) => present.includes( name ) === false )
        return { 'status': true, 'errors': [], missing, serverParams, sources }
    }


    requestTimeout() {
        const configured = this.#settings[ this.#requestTimeout.setting ]
        const fromSetting = configured !== null
        return { 'value': fromSetting ? configured : this.#requestTimeout.default, 'source': fromSetting ? 'config' : 'default' }
    }


    sessionFiles( { folder, sessionId } ) {
        const { path: base } = EnvironmentManager
            .#expand( { 'value': folder, 'relativeTo': this.#paths[ 'globalFolder' ], 'home': this.#system.home } )
        const { text: shownBase } = this
            .display( { 'path': base } )
        if( EnvironmentManager.#sessionId.test( sessionId ) === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E038', 'values': { 'folder': shownBase, sessionId, 'found': 0 } } )
            return { 'status': false, 'errors': [ entry ], 'main': null, 'subagents': [] }
        }
        try {
            const matches = readdirSync( base, { 'withFileTypes': true } )
                .filter( ( entry ) => entry.isDirectory() )
                .map( ( entry ) => join( base, entry.name, `${ sessionId }.jsonl` ) )
                .filter( ( path ) => existsSync( path ) )
            if( matches.length !== 1 ) {
                const { entry } = this.#codeManager
                    .entry( { 'code': 'ENV-E038', 'values': { 'folder': shownBase, sessionId, 'found': matches.length } } )
                return { 'status': false, 'errors': [ entry ], 'main': null, 'subagents': [] }
            }
            const [ mainPath ] = matches
            const subFolder = join( dirname( mainPath ), sessionId, 'subagents' )
            const subagents = existsSync( subFolder ) === false
                ? []
                : readdirSync( subFolder )
                    .filter( ( name ) => name.startsWith( 'agent-' ) && name.endsWith( '.jsonl' ) )
                    .sort()
                    .map( ( name ) => ( { name, 'text': readFileSync( join( subFolder, name ), 'utf8' ) } ) )
            const { text: shownMain } = this
                .display( { 'path': mainPath } )
            const main = { 'file': shownMain, 'text': readFileSync( mainPath, 'utf8' ) }
            return { 'status': true, 'errors': [], main, subagents }
        } catch( error ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E039', 'values': { 'folder': shownBase, 'reason': error.message } } )
            return { 'status': false, 'errors': [ entry ], 'main': null, 'subagents': [] }
        }
    }


    setting( { key } ) {
        if( Object.hasOwn( this.#settings, key ) === false ) {
            this.#codeManager.fail( { 'findings': [ { 'code': 'ENV-E002', 'values': { key } } ] } )
        }
        return { 'value': this.#settings[ key ] }
    }


    tokenStore( { file, key, create } ) {
        const { path } = EnvironmentManager
            .#expand( { 'value': file, 'relativeTo': this.#paths[ 'globalFolder' ], 'home': this.#system.home } )
        const { text: shown } = this
            .display( { path } )
        const exists = existsSync( path )
        if( create === false && exists === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E035', 'values': { 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'store': null, 'file': shown }
        }
        if( create === true && exists === true ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E036', 'values': { 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'store': null, 'file': shown }
        }
        const { status, database, reason } = EnvironmentManager
            .#openStore( { path, key, create } )
        if( status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E037', 'values': { 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'store': null, 'file': shown }
        }
        const { store } = EnvironmentManager
            .#storeApi( { database } )
        return { 'status': true, 'errors': [], store, 'file': shown }
    }


    variable( { name } ) {
        if( Object.hasOwn( this.#variables, name ) === false ) {
            this.#codeManager.fail( { 'findings': [ { 'code': 'ENV-E003', 'values': { name } } ] } )
        }
        return { 'value': this.#variables[ name ] }
    }


    withLocations( { overrides, settings } ) {
        const unknown = Object
            .keys( overrides )
            .filter( ( name ) => Object.hasOwn( this.#locations, name ) === false )
        if( unknown.length > 0 ) {
            this.#codeManager.fail( { 'findings': [ { 'code': 'ENV-E005', 'values': { 'name': unknown[ 0 ] } } ] } )
        }
        const unknownSettings = Object
            .keys( settings )
            .filter( ( key ) => Object.hasOwn( this.#settings, key ) === false )
        if( unknownSettings.length > 0 ) {
            this.#codeManager.fail( { 'findings': [ { 'code': 'ENV-E002', 'values': { 'key': unknownSettings[ 0 ] } } ] } )
        }
        const nextSettings = Object
            .assign( {}, this.#settings, settings )
        const locationPairs = Object
            .entries( this.#locations )
            .map( ( [ name, spec ] ) => {
                const value = Object.hasOwn( overrides, name ) ? overrides[ name ] : null
                if( value === null ) { return [ name, spec ] }
                return [ name, { 'base': 'cwd', 'path': value, 'setting': null, 'variable': null } ]
            } )
        const locations = Object
            .fromEntries( locationPairs )
        const system = { 'cli': this.#cli, 'cwd': this.#system.cwd, 'home': this.#system.home }
        const { paths } = EnvironmentManager
            .#resolveAll( { locations, system, 'variables': this.#variables, 'settings': nextSettings } )
        const environmentManager = new EnvironmentManager( { 'envPlaceholders': this.#envPlaceholders, 'codeManager': this.#codeManager, locations, paths, 'profiles': this.#profiles, 'requestTimeout': this.#requestTimeout, 'settings': nextSettings, system, 'variables': this.#variables } )
        return { environmentManager }
    }


    workingFolder() {
        return { 'path': this.#system.cwd, 'home': this.#system.home }
    }


    childEnvironment( { home } ) {
        const env = Object
            .assign( {}, this.#system.inherited, { 'HOME': home } )
        return { env }
    }


    writeSource( { source, folder, file, content } ) {
        if( EnvironmentManager.#writableSourceFolders.includes( folder ) === false || EnvironmentManager.#sourceFileName.test( file ) === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E027', 'values': { 'file': `${ source }/${ folder }/${ file }` } } )
            return { 'status': false, 'errors': [ entry ], 'path': null }
        }
        const { status: s1, errors: e1, sources } = this
            .schemaSources()
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'path': null } }
        const match = sources
            .find( ( entry ) => entry.name === source )
        if( match === undefined ) {
            const available = sources
                .map( ( entry ) => entry.name )
                .join( ', ' )
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E023', 'values': { source, available } } )
            return { 'status': false, 'errors': [ entry ], 'path': null }
        }
        const path = join( match.path, folder, file )
        const { status, reason } = EnvironmentManager
            .#put( { path, 'format': 'text', content, 'update': true, 'backup': true } )
        if( status === false ) {
            const { text: shown } = this
                .display( { path } )
            const { entry } = this.#codeManager
                .entry( { 'code': 'ENV-E028', 'values': { 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'path': null }
        }
        return { 'status': true, 'errors': [], path }
    }


    write( { profile, file, content } ) {
        const { status: s1, errors: e1, path, spec } = this.#target( { profile, file } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'path': null } }
        const { text: shown } = this.display( { path } )
        const { kind } = EnvironmentManager
            .#kindOf( { 'value': content } )
        const fits = spec.format === 'json' ? ( kind === 'object' || kind === 'array' ) : kind === 'string'
        if( fits === false ) {
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E011', 'values': { profile, 'expected': spec.format, 'found': kind } } )
            return { 'status': false, 'errors': [ entry ], 'path': null }
        }
        const { status, conflict, reason, action, backup } = EnvironmentManager
            .#put( { path, 'format': spec.format, content, 'update': spec.update, 'backup': spec.backup } )
        if( conflict === true ) {
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E012', 'values': { profile, 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'path': null, 'action': null, 'backup': null }
        }
        if( status === false ) {
            const { entry } = this.#codeManager.entry( { 'code': 'ENV-E013', 'values': { profile, 'file': shown, reason } } )
            return { 'status': false, 'errors': [ entry ], 'path': null, 'action': null, backup }
        }
        return { 'status': true, 'errors': [], path, action, backup }
    }


    #databasePath( { definition, schemaDir, basis } ) {
        const database = definition[ 'database' ]
        if( typeof database === 'string' && database.length > 0 ) {
            if( isAbsolute( database ) ) { return { 'path': database } }
            if( database.startsWith( '~/' ) ) { return { 'path': join( this.#system.home, database.slice( 2 ) ) } }
            return { 'path': resolve( this.#system.cwd, database ) }
        }
        const name = definition[ 'name' ]
        if( typeof name !== 'string' || EnvironmentManager.#resourceName.test( name ) === false ) { return { 'path': null } }
        const origin = definition[ 'origin' ]
        if( origin === 'inline' ) { return { 'path': typeof schemaDir === 'string' && isAbsolute( schemaDir ) ? join( schemaDir, 'resources', name ) : null } }
        if( origin === 'project' ) { return { 'path': join( this.#system.cwd, `.${ basis }`, 'resources', name ) } }
        if( origin === 'global' ) { return { 'path': join( this.#system.home, `.${ basis }`, 'resources', name ) } }
        return { 'path': null }
    }


    #allowedFolders() {
        const fixed = EnvironmentManager.#folderLocations
            .map( ( name ) => this.#paths[ name ] )
        if( this.#settings[ 'schemaFolders' ] === null ) { return { 'folders': fixed } }
        const fromSettings = this.#settings[ 'schemaFolders' ]
            .filter( ( entry ) => entry !== null && typeof entry === 'object' && typeof entry[ 'path' ] === 'string' )
            .map( ( entry ) => {
                const { path } = EnvironmentManager
                    .#expand( { 'value': entry[ 'path' ], 'relativeTo': this.#paths[ 'globalFolder' ], 'home': this.#system.home } )
                return path
            } )
        return { 'folders': fixed.concat( fromSettings ) }
    }


    #isFilled( { value } ) {
        const trimmed = value.trim()
        if( trimmed.length === 0 ) { return { 'filled': false } }
        const lowered = trimmed.toLowerCase()
        const placeholder = this.#envPlaceholders
            .some( ( pattern ) => lowered.includes( pattern ) )
        return { 'filled': placeholder === false }
    }


    #readEnv() {
        const files = [ [ 'global', 'envFile' ], [ 'local', 'localEnvFile' ] ]
            .map( ( [ scope, profile ] ) => {
                const path = this.#paths[ this.#profiles[ profile ].location ]
                if( existsSync( path ) === false ) { return { scope, 'values': {}, 'source': null, 'entry': null } }
                const { status, errors, content } = this.read( { profile, 'file': null } )
                if( status === false ) { return { scope, 'values': {}, 'source': null, 'entry': errors[ 0 ] } }
                const { values } = EnvironmentManager
                    .#parseEnv( { 'text': content } )
                const { text: source } = this.display( { path } )
                return { scope, values, source, 'entry': null }
            } )
        const errors = files
            .filter( ( file ) => file.entry !== null )
            .map( ( file ) => file.entry )
        if( errors.length > 0 ) { return { 'status': false, errors, 'values': {}, 'sources': { 'global': null, 'local': null } } }
        const [ globalFile, localFile ] = files
        const values = Object
            .assign( {}, globalFile.values, localFile.values )
        return { 'status': true, 'errors': [], values, 'sources': { 'global': globalFile.source, 'local': localFile.source } }
    }


    #folderTarget( { profile, folder } ) {
        if( Object.hasOwn( this.#profiles, profile ) === false ) {
            this.#codeManager.fail( { 'findings': [ { 'code': 'ENV-E009', 'values': { profile } } ] } )
        }
        const spec = this.#profiles[ profile ]
        const base = this.#paths[ spec.location ]
        if( folder === null ) { return { 'status': true, 'errors': [], 'path': base, spec } }
        const named = typeof folder === 'string' && EnvironmentManager.#folderPath.test( folder )
        if( named === false ) { return this.#rejectFile( { profile, 'file': folder, spec } ) }
        return { 'status': true, 'errors': [], 'path': join( base, folder ), spec }
    }


    #target( { profile, file } ) {
        if( Object.hasOwn( this.#profiles, profile ) === false ) {
            this.#codeManager.fail( { 'findings': [ { 'code': 'ENV-E009', 'values': { profile } } ] } )
        }
        const spec = this.#profiles[ profile ]
        const base = this.#paths[ spec.location ]
        if( spec.pattern === null && file === null ) { return { 'status': true, 'errors': [], 'path': base, spec } }
        const named = typeof file === 'string' && spec.pattern !== null && new RegExp( spec.pattern ).test( file )
        if( named === false ) { return this.#rejectFile( { profile, file, spec } ) }
        const path = resolve( base, file )
        const { inside } = EnvironmentManager
            .#inside( { 'folder': base, 'target': path } )
        if( inside === false || path === base ) { return this.#rejectFile( { profile, file, spec } ) }
        return { 'status': true, 'errors': [], path, spec }
    }


    #rejectFile( { profile, file, spec } ) {
        const { entry } = this.#codeManager.entry( { 'code': 'ENV-E010', 'values': { profile, 'file': String( file ) } } )
        return { 'status': false, 'errors': [ entry ], 'path': null, spec }
    }


    static #checkLocations( { locations } ) {
        const findings = Object
            .keys( locations )
            .map( ( name ) => {
                const { problem } = EnvironmentManager
                    .#walkBase( { name, locations, 'seen': [] } )
                return problem
            } )
            .filter( ( problem ) => problem !== null )
            .map( ( problem ) => ( { 'code': 'ENV-E007', 'values': problem } ) )
        return { findings }
    }


    static #checkPlaceholders( { envPlaceholders } ) {
        const valid = Array.isArray( envPlaceholders ) && envPlaceholders.every( ( item ) => typeof item === 'string' && item.length > 0 && item === item.toLowerCase() )
        if( valid ) { return { 'findings': [] } }
        return { 'findings': [ { 'code': 'ENV-E018', 'values': { 'problem': 'must be a list of non-empty lower-case texts' } } ] }
    }


    static #checkProfiles( { profiles, locations } ) {
        const findings = Object
            .entries( profiles )
            .map( ( [ profile, spec ] ) => {
                if( Object.hasOwn( locations, spec.location ) === false ) { return { profile, 'problem': `unknown location '${ spec.location }'` } }
                if( EnvironmentManager.#formats.includes( spec.format ) === false ) { return { profile, 'problem': `unknown format '${ spec.format }'` } }
                if( typeof spec.update !== 'boolean' ) { return { profile, 'problem': 'update must be true or false' } }
                if( typeof spec.backup !== 'boolean' ) { return { profile, 'problem': 'backup must be true or false' } }
                if( spec.backup === true && spec.update === false ) { return { profile, 'problem': 'backup needs update' } }
                if( typeof spec.remove !== 'boolean' ) { return { profile, 'problem': 'remove must be true or false' } }
                return null
            } )
            .filter( ( problem ) => problem !== null )
            .map( ( problem ) => ( { 'code': 'ENV-E014', 'values': problem } ) )
        return { findings }
    }


    static #checkRequestTimeout( { spec, settings } ) {
        const value = settings[ spec.setting ]
        if( value === null ) { return { 'findings': [] } }
        if( Number.isInteger( value ) && value > 0 ) { return { 'findings': [] } }
        return { 'findings': [ { 'code': 'ENV-E034', 'values': { 'key': spec.setting, value } } ] }
    }


    static #collectSettings( { declared, files, paths, system } ) {
        const entries = Object
            .entries( declared )
            .map( ( [ key, spec ] ) => {
                const data = files[ spec.file ]
                const present = data !== null && Object.hasOwn( data, key ) && data[ key ] !== null
                const value = present ? data[ key ] : null
                const { kind } = EnvironmentManager
                    .#kindOf( { value } )
                const wrong = present && kind !== spec.type
                return { key, value, wrong, 'expected': spec.type, 'found': kind, 'file': spec.file }
            } )
        const settingPairs = entries
            .map( ( entry ) => [ entry.key, entry.wrong ? null : entry.value ] )
        const settings = Object
            .fromEntries( settingPairs )
        const findings = entries
            .filter( ( entry ) => entry.wrong )
            .map( ( entry ) => {
                const { text: file } = EnvironmentManager
                    .#displayStatic( { 'path': paths[ entry.file ], 'home': system.home } )
                return { 'code': 'ENV-E004', 'values': { 'key': entry.key, 'expected': entry.expected, 'found': entry.found, file } }
            } )
        return { settings, findings }
    }


    static #displayStatic( { path, home } ) {
        if( path === home ) { return { 'text': '~' } }
        if( path.startsWith( `${ home }/` ) === false ) { return { 'text': path } }
        return { 'text': `~${ path.slice( home.length ) }` }
    }


    static #erase( { path, root } ) {
        try {
            if( lstatSync( path ).isSymbolicLink() ) { return { 'status': false, 'reason': 'is a link, left unchanged' } }
            const { inside } = EnvironmentManager
                .#inside( { 'folder': realpathSync( root ), 'target': realpathSync( path ) } )
            if( inside === false ) { return { 'status': false, 'reason': 'lies outside its folder, left unchanged' } }
            rmSync( path, { 'recursive': true } )
            return { 'status': true, 'reason': null }
        } catch( error ) {
            return { 'status': false, 'reason': error.message }
        }
    }


    static #expand( { value, relativeTo, home } ) {
        if( value === '~' ) { return { 'path': home } }
        if( value.startsWith( '~/' ) ) { return { 'path': join( home, value.slice( 2 ) ) } }
        if( isAbsolute( value ) ) { return { 'path': value } }
        return { 'path': resolve( relativeTo, value ) }
    }


    static #inside( { folder, target } ) {
        const rest = relative( folder, target )
        const inside = rest === '' || ( rest.startsWith( '..' ) === false && isAbsolute( rest ) === false )
        return { inside }
    }


    static #kindOf( { value } ) {
        if( Array.isArray( value ) ) { return { 'kind': 'array' } }
        if( value === null ) { return { 'kind': 'null' } }
        return { 'kind': typeof value }
    }


    static #load( { path, format } ) {
        try {
            const text = readFileSync( path, 'utf8' )
            const content = format === 'json' ? JSON.parse( text ) : text
            return { 'status': true, content, 'reason': null }
        } catch( error ) {
            return { 'status': false, 'content': null, 'reason': error.message }
        }
    }


    static #packageNames( { folder } ) {
        const isFolder = ( entry ) => entry.isDirectory() || entry.isSymbolicLink()
        try {
            const top = readdirSync( folder, { 'withFileTypes': true } )
                .filter( ( entry ) => isFolder( entry ) && entry.name.startsWith( '.' ) === false )
            const plain = top
                .filter( ( entry ) => entry.name.startsWith( '@' ) === false )
                .map( ( entry ) => entry.name )
            const scoped = top
                .filter( ( entry ) => entry.name.startsWith( '@' ) )
                .flatMap( ( scope ) => {
                    const inner = readdirSync( join( folder, scope.name ), { 'withFileTypes': true } )
                        .filter( ( entry ) => isFolder( entry ) )
                        .map( ( entry ) => `${ scope.name }/${ entry.name }` )
                    return inner
                } )
            const names = plain
                .concat( scoped )
                .sort()
            return { 'status': true, names, 'reason': null }
        } catch( error ) {
            return { 'status': false, 'names': [], 'reason': error.message }
        }
    }


    static #openStore( { path, key, create } ) {
        const escaped = key.replaceAll( "'", "''" )
        try {
            if( create === true ) { mkdirSync( dirname( path ), { 'recursive': true } ) }
            const database = new CipherDatabase( path, { 'fileMustExist': create === false } )
            database.pragma( `key='${ escaped }'` )
            try {
                database.prepare( 'SELECT count(*) AS n FROM sqlite_master' ).get()
                database.exec( 'CREATE TABLE IF NOT EXISTS tokens ( name TEXT PRIMARY KEY, login TEXT NOT NULL, access_token TEXT NOT NULL, refresh_token TEXT, token_type TEXT, scope TEXT, account TEXT, expires_at TEXT, obtained_at TEXT NOT NULL )' )
            } catch( error ) {
                database.close()
                throw error
            }
            return { 'status': true, database, 'reason': null }
        } catch( error ) {
            return { 'status': false, 'database': null, 'reason': error.message }
        }
    }


    static #storeApi( { database } ) {
        const toInfo = ( row ) => ( {
            'name': row[ 'name' ], 'login': row[ 'login' ], 'scope': row[ 'scope' ], 'account': row[ 'account' ],
            'expiresAt': row[ 'expires_at' ], 'obtainedAt': row[ 'obtained_at' ], 'hasRefresh': row[ 'refresh_token' ] !== null
        } )
        const select = database
            .prepare( `SELECT ${ EnvironmentManager.#tokenColumns.join( ', ' ) } FROM tokens WHERE name = ?` )
        const all = database
            .prepare( `SELECT ${ EnvironmentManager.#tokenColumns.join( ', ' ) } FROM tokens ORDER BY name` )
        const upsert = database
            .prepare( `INSERT OR REPLACE INTO tokens ( ${ EnvironmentManager.#tokenColumns.join( ', ' ) } ) VALUES ( ${ EnvironmentManager.#tokenColumns.map( () => '?' ).join( ', ' ) } )` )
        const store = Object.freeze( {
            'close': () => {
                database.close()
                return { 'closed': true }
            },
            'info': ( { name } ) => {
                const row = select.get( name )
                return { 'info': row === undefined ? null : toInfo( row ) }
            },
            'list': () => {
                const infos = all
                    .all()
                    .map( toInfo )
                return { infos }
            },
            'put': ( { name, login, access, refresh, tokenType, scope, account, expiresAt, obtainedAt } ) => {
                upsert.run( name, login, access, refresh, tokenType, scope, account, expiresAt, obtainedAt )
                return { 'stored': true }
            },
            'secret': ( { name } ) => {
                const row = select.get( name )
                if( row === undefined ) { return { 'access': null, 'refresh': null } }
                return { 'access': row[ 'access_token' ], 'refresh': row[ 'refresh_token' ] }
            }
        } )
        return { store }
    }


    static #parseEnv( { text } ) {
        const valuePairs = text
            .split( '\n' )
            .filter( ( line ) => line.includes( '=' ) && line.trimStart().startsWith( '#' ) === false )
            .map( ( line ) => {
                const cut = line.indexOf( '=' )
                return [ line.slice( 0, cut ).trim(), line.slice( cut + 1 ).trim() ]
            } )
        const values = Object
            .fromEntries( valuePairs )
        return { values }
    }


    static #pickVariables( { names, source } ) {
        const variablePairs = names
            .map( ( name ) => {
                const raw = source[ name ]
                const value = typeof raw === 'string' && raw.length > 0 ? raw : null
                return [ name, value ]
            } )
        const variables = Object
            .fromEntries( variablePairs )
        return { variables }
    }


    static #readConfigFiles( { paths, system } ) {
        const results = [ 'globalConfig', 'localConfig' ]
            .map( ( location ) => {
                const path = paths[ location ]
                if( existsSync( path ) === false ) { return { location, 'data': null, 'finding': null } }
                const { status, content, reason } = EnvironmentManager
                    .#load( { path, 'format': 'json' } )
                if( status === true ) { return { location, 'data': content, 'finding': null } }
                const { text: file } = EnvironmentManager
                    .#displayStatic( { path, 'home': system.home } )
                return { location, 'data': null, 'finding': { 'code': 'ENV-E001', 'values': { location, file, reason } } }
            } )
        const filePairs = results
            .map( ( result ) => [ result.location, result.data ] )
        const files = Object
            .fromEntries( filePairs )
        const findings = results
            .filter( ( result ) => result.finding !== null )
            .map( ( result ) => result.finding )
        return { files, findings }
    }


    static #resolveAll( { locations, system, variables, settings } ) {
        const pathPairs = Object
            .keys( locations )
            .map( ( name ) => {
                const { path } = EnvironmentManager
                    .#resolveOne( { name, locations, system, variables, settings } )
                return [ name, path ]
            } )
        const paths = Object
            .fromEntries( pathPairs )
        return { paths }
    }


    static #resolveOne( { name, locations, system, variables, settings } ) {
        if( EnvironmentManager.#roots.includes( name ) ) { return { 'path': system[ name ] } }
        const spec = locations[ name ]
        const fromVariable = spec.variable !== null && variables[ spec.variable ] !== null
        if( fromVariable ) { return { 'path': resolve( system.cwd, variables[ spec.variable ] ) } }
        const fromSetting = spec.setting !== null && typeof settings[ spec.setting ] === 'string'
        if( fromSetting ) {
            const { path: globalFolder } = EnvironmentManager
                .#resolveOne( { 'name': 'globalFolder', locations, system, variables, settings } )
            return EnvironmentManager
                .#expand( { 'value': settings[ spec.setting ], 'relativeTo': globalFolder, 'home': system.home } )
        }
        const { path: basePath } = EnvironmentManager
            .#resolveOne( { 'name': spec.base, locations, system, variables, settings } )
        return { 'path': resolve( basePath, spec.path ) }
    }


    static #put( { path, format, content, update, backup } ) {
        const data = format === 'json' ? JSON.stringify( content, null, 4 ) + '\n' : content
        const exists = existsSync( path )
        if( exists === false ) { return EnvironmentManager.#create( { path, data } ) }
        if( update === false ) { return { 'status': false, 'conflict': true, 'reason': 'file already exists', 'action': null, 'backup': null } }
        const { regular } = EnvironmentManager
            .#regular( { path } )
        if( regular === false ) { return { 'status': false, 'conflict': false, 'reason': 'not a regular file, left unchanged', 'action': null, 'backup': null } }
        const { status, reason, backupPath } = backup === true
            ? EnvironmentManager.#backup( { path } )
            : { 'status': true, 'reason': null, 'backupPath': null }
        if( status === false ) { return { 'status': false, 'conflict': false, reason, 'action': null, 'backup': null } }
        return EnvironmentManager
            .#update( { path, data, backupPath } )
    }


    static #create( { path, data } ) {
        try {
            mkdirSync( dirname( path ), { 'recursive': true } )
            writeFileSync( path, data, { 'flag': 'wx' } )
            return { 'status': true, 'conflict': false, 'reason': null, 'action': 'created', 'backup': null }
        } catch( error ) {
            const conflict = error.code === 'EEXIST'
            return { 'status': false, conflict, 'reason': error.message, 'action': null, 'backup': null }
        }
    }


    static #backup( { path } ) {
        try {
            const prefix = `${ basename( path ) }.backup-`
            const numbers = readdirSync( dirname( path ) )
                .filter( ( name ) => name.startsWith( prefix ) )
                .map( ( name ) => name.slice( prefix.length ).match( /^(\d+)-/ ) )
                .filter( ( match ) => match !== null )
                .map( ( match ) => Number( match[ 1 ] ) )
            const next = numbers.reduce( ( highest, number ) => Math.max( highest, number ), 0 ) + 1
            const stamp = new Date()
                .toISOString()
                .replace( /\.\d{3}Z$/, 'Z' )
                .replaceAll( ':', '-' )
            const backupPath = `${ path }.backup-${ String( next ).padStart( 3, '0' ) }-${ stamp }`
            writeFileSync( backupPath, readFileSync( path ), { 'flag': 'wx' } )
            return { 'status': true, 'reason': null, backupPath }
        } catch( error ) {
            return { 'status': false, 'reason': `backup failed, file left unchanged: ${ error.message }`, 'backupPath': null }
        }
    }


    static #regular( { path } ) {
        try {
            return { 'regular': lstatSync( path ).isFile() }
        } catch {
            return { 'regular': false }
        }
    }


    static #update( { path, data, backupPath } ) {
        try {
            const handle = openSync( path, 'r+' )
            try {
                ftruncateSync( handle, 0 )
                writeFileSync( handle, data )
            } finally {
                closeSync( handle )
            }
            return { 'status': true, 'conflict': false, 'reason': null, 'action': 'updated', 'backup': backupPath }
        } catch( error ) {
            return { 'status': false, 'conflict': false, 'reason': error.message, 'action': null, 'backup': backupPath }
        }
    }


    static #walkFiles( { root, pattern } ) {
        try {
            const files = readdirSync( root, { 'recursive': true, 'withFileTypes': true } )
                .filter( ( entry ) => entry.isFile() )
                .map( ( entry ) => {
                    const full = join( entry.parentPath, entry.name )
                    const name = relative( root, full )
                    return { name, 'size': statSync( full ).size }
                } )
                .filter( ( file ) => pattern === null || new RegExp( pattern ).test( file.name ) )
                .sort( ( a, b ) => a.name.localeCompare( b.name ) )
            return { 'status': true, files, 'reason': null }
        } catch( error ) {
            return { 'status': false, 'files': [], 'reason': error.message }
        }
    }


    static #walkBase( { name, locations, seen } ) {
        if( EnvironmentManager.#roots.includes( name ) ) { return { 'problem': null } }
        if( seen.includes( name ) ) { return { 'problem': { 'name': seen[ 0 ], 'base': name } } }
        if( Object.hasOwn( locations, name ) === false ) { return { 'problem': { 'name': seen[ seen.length - 1 ], 'base': name } } }
        return EnvironmentManager
            .#walkBase( { 'name': locations[ name ].base, locations, 'seen': seen.concat( [ name ] ) } )
    }
}


export { EnvironmentManager }
