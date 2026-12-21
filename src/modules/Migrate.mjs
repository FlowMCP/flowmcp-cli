import { Schemas } from '../helpers/Schemas.mjs'


class Migrate {
    static #extensions = [ '.js', '.mjs' ]
    static #routesKey = /(?<![\w$])(['"]?)routes\1(\s*:)/g
    static #versionV2 = /(['"]?version['"]?)\s*:\s*['"]2\.\d+\.\d+['"]/
    static #versionV3 = /(['"]?version['"]?)\s*:\s*['"]3\.\d+\.\d+['"]/
    static #skillsStart = /,?\s*['"]?skills['"]?\s*:\s*\{/
    static #listPath = /[/\\]_lists[/\\]/
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async migrate( { schemaPath, all, dryRun } ) {
        if( schemaPath === null && all === false ) { return this.#fail( { 'code': 'MIG-E001', 'values': {} } ) }
        const { path: cwd } = this.#environmentManager
            .workingFolder()
        const target = schemaPath === null ? cwd : schemaPath
        const { status, errors, kind, files } = this.#environmentManager
            .inputFiles( { 'path': target, 'extensions': Migrate.#extensions, 'recursive': true } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        if( all === true && kind !== 'folder' ) { return this.#fail( { 'code': 'MIG-E002', 'values': { 'path': target } } ) }
        const results = files
            .map( ( filePath ) => {
                const { report } = this
                    .#migrateFile( { filePath, dryRun } )
                return report
            } )
        const count = ( action ) => results
            .filter( ( report ) => report.action === action )
            .length
        const failed = count( 'failed' )
        const { entry } = failed === 0
            ? this.#codeManager.entry( { 'code': 'MIG-S005', 'values': { 'migrated': count( 'migrated' ), 'skipped': count( 'skipped' ), 'mode': dryRun === true ? 'dry run' : 'written' } } )
            : this.#codeManager.entry( { 'code': 'MIG-E003', 'values': { failed } } )
        const result = { 'codes': [ entry ], dryRun, failed, 'migrated': count( 'migrated' ), results, 'skipped': count( 'skipped' ), 'status': failed === 0, 'total': results.length }
        return { result }
    }


    async migrateConfig( { dryRun, isGlobal } ) {
        const scope = isGlobal === true ? 'global' : 'local'
        const profile = isGlobal === true ? 'globalConfig' : 'localConfig'
        const { status, errors, content } = this.#environmentManager
            .read( { profile, 'file': null } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const { path } = this.#environmentManager
            .location( { 'name': profile, 'override': null } )
        const { text: configPath } = this.#environmentManager
            .display( { path } )
        const base = { 'backup': null, configPath, dryRun, scope, 'status': true }
        const groups = content[ 'groups' ]
        if( groups === undefined || groups === null || typeof groups !== 'object' ) {
            return this
                .#configResult( { 'result': Object.assign( base, { 'changes': [], 'entriesFailed': 0, 'entriesMigrated': 0, 'entriesSkipped': 0, 'groupsProcessed': 0 } ) } )
        }
        const processed = await Object
            .entries( groups )
            .reduce( ( promise, [ groupName, group ] ) => promise.then( async ( done ) => {
                const { tools, changes } = await this
                    .#migrateGroup( { groupName, group } )
                return { 'changes': done.changes.concat( changes ), 'groups': Object.assign( done.groups, { [ groupName ]: tools } ) }
            } ), Promise.resolve( { 'changes': [], 'groups': {} } ) )
        const count = ( action ) => processed.changes
            .filter( ( change ) => change.action === action )
            .length
        const summary = { 'changes': processed.changes, 'entriesFailed': count( 'failed' ), 'entriesMigrated': count( 'migrated' ), 'entriesSkipped': count( 'skipped' ), 'groupsProcessed': Object.keys( groups ).length }
        const unchanged = processed.changes
            .every( ( change ) => change.action === 'skipped' )
        if( dryRun === true || unchanged === true ) {
            return this
                .#configResult( { 'result': Object.assign( base, summary ) } )
        }
        const groupPairs = Object
            .entries( groups )
            .map( ( [ name, group ] ) => {
                const next = Object
                    .assign( {}, group, { 'tools': processed.groups[ name ] === null ? group[ 'tools' ] : processed.groups[ name ] } )
                delete next[ 'schemas' ]
                return [ name, next ]
            } )
        const nextGroups = Object
            .fromEntries( groupPairs )
        const { status: written, errors: writeErrors, backup: backupPath } = this.#environmentManager
            .write( { profile, 'file': null, 'content': Object.assign( {}, content, { 'groups': nextGroups } ) } )
        if( written === false ) { return { 'result': { 'codes': writeErrors, 'status': false } } }
        const { text: backup } = this.#environmentManager
            .display( { 'path': backupPath } )
        return this
            .#configResult( { 'result': Object.assign( base, summary, { backup } ) } )
    }


    #configResult( { result } ) {
        if( result.entriesFailed === 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'MIG-S006', 'values': { 'scope': result.scope, 'mode': result.dryRun === true ? 'dry run' : 'written' } } )
            return { 'result': Object.assign( result, { 'codes': [ entry ] } ) }
        }
        const { entry } = this.#codeManager
            .entry( { 'code': 'MIG-E004', 'values': { 'failed': result.entriesFailed } } )
        return { 'result': Object.assign( result, { 'codes': [ entry ], 'status': false } ) }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return { 'result': { 'codes': [ entry ], 'status': false } }
    }


    async #migrateEntry( { groupName, entry } ) {
        const { ref: fromObject } = Migrate
            .#refOf( { entry } )
        const ref = typeof entry === 'string' ? entry : fromObject
        if( ref === null ) { return { 'tools': [ entry ], 'change': { 'action': 'failed', 'from': JSON.stringify( entry ), 'group': groupName, 'reason': 'entry has no tool reference', 'to': [] } } }
        const slashes = ref.split( '/' ).length - 1
        const [ refBase ] = ref
            .split( '::' )
        const schemaFile = Migrate.#extensions
            .some( ( extension ) => refBase.endsWith( extension ) )
        if( ref.includes( '::' ) === false && schemaFile === false && slashes >= 2 ) { return { 'tools': [ ref ], 'change': { 'action': 'skipped', 'from': ref, 'group': groupName, 'to': [ ref ] } } }
        const separator = ref.indexOf( '::' )
        const schemaRef = separator === -1 ? ref : ref.slice( 0, separator )
        const routeName = separator === -1 ? null : ref.slice( separator + 2 )
        const failed = ( reason ) => ( { 'tools': [ ref ], 'change': { 'action': 'failed', 'from': ref, 'group': groupName, reason, 'to': [] } } )
        const { status: resolved, reason: notFound, filePath } = this
            .#locate( { schemaRef } )
        if( resolved === false ) { return failed( notFound ) }
        const { status: loaded, errors: loadErrors, main } = await this.#schemas
            .load( { filePath, 'bustCache': false } )
        if( loaded === false ) { return failed( loadErrors[ 0 ].text ) }
        const namespace = main[ 'namespace' ]
        if( typeof namespace !== 'string' || namespace.length === 0 ) { return failed( `schema ${ schemaRef } has no namespace` ) }
        if( routeName !== null ) {
            const specId = `${ namespace }/tool/${ routeName }`
            return { 'tools': [ specId ], 'change': { 'action': 'migrated', 'from': ref, 'group': groupName, 'to': [ specId ] } }
        }
        const routes = main[ 'tools' ] !== undefined ? main[ 'tools' ] : main[ 'routes' ]
        if( routes === undefined || Object.keys( routes ).length === 0 ) { return failed( `schema ${ schemaRef } has no tools to expand` ) }
        const ids = Object
            .keys( routes )
            .map( ( name ) => `${ namespace }/tool/${ name }` )
        return { 'tools': ids, 'change': { 'action': 'migrated', 'from': ref, 'group': groupName, 'to': ids } }
    }


    #locate( { schemaRef } ) {
        const { status, errors, sources } = this.#schemas
            .sources()
        if( status === false ) { return { 'status': false, 'reason': errors[ 0 ].text, 'filePath': null } }
        const hits = sources
            .flatMap( ( source ) => {
                const matching = source.schemas
                    .filter( ( entry ) => entry.file === schemaRef || `${ source.name }/${ entry.file }` === schemaRef )
                const found = matching
                    .map( ( entry ) => ( { 'filePath': entry.filePath, 'source': source.name } ) )
                return found
            } )
        if( hits.length === 1 ) { return { 'status': true, 'reason': null, 'filePath': hits[ 0 ].filePath } }
        if( hits.length === 0 ) { return { 'status': false, 'reason': `schema ${ schemaRef } not found in any schema source`, 'filePath': null } }
        const names = hits
            .map( ( hit ) => hit.source )
            .join( ', ' )
        return { 'status': false, 'reason': `schema ${ schemaRef } found in several sources (${ names }); write <source>/${ schemaRef }`, 'filePath': null }
    }


    #migrateFile( { filePath, dryRun } ) {
        const { text: file } = this.#environmentManager
            .display( { 'path': filePath } )
        if( Migrate.#listPath.test( filePath ) ) {
            const { text: reason } = this.#codeManager
                .message( { 'key': 'migrate.listSkipped', 'values': {} } )
            return { 'report': { 'action': 'skipped', file, reason } }
        }
        const { status, errors, content } = this.#environmentManager
            .readPath( { 'path': filePath, 'format': 'text' } )
        if( status === false ) { return { 'report': { 'action': 'failed', file, 'reason': errors[ 0 ].text } } }
        const hasRoutes = new RegExp( Migrate.#routesKey.source ).test( content )
        const hasV2 = Migrate.#versionV2.test( content )
        const hasV3 = Migrate.#versionV3.test( content )
        const { block } = Migrate
            .#skillsBlock( { 'source': content } )
        const hasSkills = block !== null && ( hasV2 === true || hasV3 === true )
        const changes = []
            .concat( hasRoutes === true ? [ 'routes -> tools' ] : [] )
            .concat( hasV2 === true ? [ 'version 2.x.x -> 3.0.0' ] : [] )
            .concat( hasV3 === true ? [ 'version 3.x.x -> 4.0.0' ] : [] )
            .concat( hasSkills === true ? [ 'remove main.skills (v4 forbids)' ] : [] )
        if( changes.length === 0 ) {
            const { text: reason } = this.#codeManager
                .message( { 'key': 'migrate.nothing', 'values': {} } )
            return { 'report': { 'action': 'skipped', file, reason } }
        }
        if( dryRun === true ) {
            const { text: reason } = this.#codeManager
                .message( { 'key': 'migrate.dryRun', 'values': { 'changes': changes.join( ', ' ) } } )
            return { 'report': { 'action': 'migrated', file, reason } }
        }
        const step1 = hasRoutes === true ? content.replace( Migrate.#routesKey, '$1tools$1$2' ) : content
        const step2 = hasV2 === true ? step1.replace( Migrate.#versionV2, `$1: '3.0.0'` ) : step1
        const step3 = hasV3 === true ? step2.replace( Migrate.#versionV3, `$1: '4.0.0'` ) : step2
        const { block: fresh } = Migrate
            .#skillsBlock( { 'source': step3 } )
        const updated = hasSkills === true && fresh !== null ? step3.slice( 0, fresh.start ) + step3.slice( fresh.end ) : step3
        const { status: written, errors: writeErrors, backup } = this.#environmentManager
            .rewritePath( { 'path': filePath, 'content': updated } )
        if( written === false ) { return { 'report': { 'action': 'failed', file, 'reason': writeErrors[ 0 ].text } } }
        const key = hasSkills === true ? 'migrate.doneSkills' : 'migrate.done'
        const { text: reason } = this.#codeManager
            .message( { key, 'values': { 'version': hasV3 === true || hasSkills === true ? 'v4' : 'v3' } } )
        return { 'report': { 'action': 'migrated', backup, file, reason } }
    }


    async #migrateGroup( { groupName, group } ) {
        const entries = Array.isArray( group[ 'tools' ] ) ? group[ 'tools' ] : group[ 'schemas' ]
        if( Array.isArray( entries ) === false ) { return { 'tools': null, 'changes': [] } }
        const migrated = await entries
            .reduce( ( promise, entry ) => promise.then( async ( done ) => {
                const { tools, change } = await this
                    .#migrateEntry( { groupName, entry } )
                return { 'changes': done.changes.concat( [ change ] ), 'tools': done.tools.concat( tools ) }
            } ), Promise.resolve( { 'changes': [], 'tools': [] } ) )
        return migrated
    }


    static #refOf( { entry } ) {
        if( typeof entry === 'string' || entry === null || typeof entry !== 'object' ) { return { 'ref': null } }
        if( typeof entry[ 'toolRef' ] === 'string' ) { return { 'ref': entry[ 'toolRef' ] } }
        if( typeof entry[ 'ref' ] === 'string' ) { return { 'ref': entry[ 'ref' ] } }
        return { 'ref': null }
    }


    static #skillsBlock( { source } ) {
        const match = source.match( Migrate.#skillsStart )
        if( match === null ) { return { 'block': null } }
        const start = match.index
        const open = source.indexOf( '{', start + match[ 0 ].length - 1 )
        const scan = Array
            .from( source.slice( open ) )
            .reduce( ( state, char, offset ) => {
                if( state.end !== null ) { return state }
                const depth = char === '{' ? state.depth + 1 : char === '}' ? state.depth - 1 : state.depth
                const end = char === '}' && depth === 0 ? open + offset + 1 : null
                return { depth, end }
            }, { 'depth': 0, 'end': null } )
        if( scan.end === null ) { return { 'block': null } }
        return { 'block': { 'end': scan.end, start } }
    }
}


export { Migrate }
