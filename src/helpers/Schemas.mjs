import { dirname, join } from 'node:path'

import { FlowMCP, LibraryLoader, Pipeline, ResourceDatabaseManager, ScannedImport, SchemaLoader } from 'flowmcp'


class Schemas {
    static #extensions = [ '.js', '.mjs' ]
    static #folders = { 'lists': '_lists', 'prompts': 'prompts', 'providers': 'providers', 'selections': 'selections', 'skills': 'skills' }
    static #corePattern = /^([A-Z]{3,4}-(?:\d{3}|[A-Z]+))\b[:\s]*(.*)$/s
    #environmentManager
    #errorManager


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        Object.freeze( this )
    }


    async handlers( { main, handlersFn, listsFolder } ) {
        const { status: s1, errors: e1, sharedLists } = await this
            .sharedLists( { main, listsFolder } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'handlerMap': {}, 'libraries': {}, 'resourceHandlerMap': {} } }
        const { status: s2, errors: e2, libraries } = await this
            .#libraries( { main } )
        if( s2 === false ) { return { 'status': false, 'errors': e2, 'handlerMap': {}, 'libraries': {}, 'resourceHandlerMap': {} } }
        if( handlersFn === null ) { return { 'status': true, 'errors': [], 'handlerMap': {}, libraries, 'resourceHandlerMap': {} } }
        const { path: resourcesFolder } = this.#environmentManager
            .location( { 'name': 'resources', 'override': null } )
        const routeNames = Object
            .keys( main[ 'tools' ] === undefined ? {} : main[ 'tools' ] )
        const resources = main[ 'resources' ] === undefined ? {} : main[ 'resources' ]
        try {
            const { handlerMap, resourceHandlerMap } = FlowMCP
                .createHandlers( { handlersFn, main, sharedLists, libraries, routeNames, resources, resourcesFolder } )
            return { 'status': true, 'errors': [], handlerMap, libraries, resourceHandlerMap }
        } catch( error ) {
            const { entries } = this
                .#coreEntries( { error, 'code': 'SCH-006', 'values': { 'namespace': main[ 'namespace' ] } } )
            return { 'status': false, 'errors': entries, 'handlerMap': {}, 'libraries': {}, 'resourceHandlerMap': {} }
        }
    }


    async importFile( { filePath, profile } ) {
        try {
            const { module } = await ScannedImport
                .load( { filePath, profile } )
            return { 'status': true, 'errors': [], module }
        } catch( error ) {
            const { text: file } = this.#environmentManager
                .display( { 'path': filePath } )
            const { entries } = this
                .#coreEntries( { error, 'code': 'SCH-001', 'values': { file } } )
            return { 'status': false, 'errors': entries, 'module': null }
        }
    }


    listFiles() {
        return this
            .#filesOf( { 'folder': Schemas.#folders.lists } )
    }


    async load( { filePath, bustCache } ) {
        const { text: file } = this.#environmentManager
            .display( { 'path': filePath } )
        try {
            const { main, handlersFn } = await SchemaLoader
                .load( { filePath, bustCache } )
            if( main === null || main === undefined ) {
                const { entry } = this.#errorManager
                    .entry( { 'code': 'SCH-002', 'values': { file } } )
                return { 'status': false, 'errors': [ entry ], 'main': null, 'handlersFn': null }
            }
            if( main[ 'routes' ] !== undefined && main[ 'tools' ] === undefined ) {
                const { entry } = this.#errorManager
                    .entry( { 'code': 'SCH-009', 'values': { file } } )
                return { 'status': false, 'errors': [ entry ], 'main': null, 'handlersFn': null }
            }
            const handlers = handlersFn === undefined ? null : handlersFn
            return { 'status': true, 'errors': [], main, 'handlersFn': handlers }
        } catch( error ) {
            const { entries } = this
                .#coreEntries( { error, 'code': 'SCH-001', 'values': { file } } )
            return { 'status': false, 'errors': entries, 'main': null, 'handlersFn': null }
        }
    }


    async loadAll() {
        const { status, errors, sources } = this
            .sources()
        if( status === false ) { return { 'status': false, errors, 'schemas': [] } }
        const entries = sources
            .flatMap( ( source ) => source.schemas )
        return this
            .#loadEntries( { entries } )
    }


    async loadFolder( { folder } ) {
        const { status, errors, sources } = this
            .sources()
        if( status === false ) { return { 'status': false, errors, 'schemas': [] } }
        const entries = sources
            .flatMap( ( source ) => source.schemas )
            .filter( ( entry ) => entry.file.startsWith( `${ folder }/` ) )
        return this
            .#loadEntries( { entries } )
    }


    async #loadEntries( { entries } ) {
        const schemas = await entries
            .reduce( ( promise, entry ) => promise.then( async ( done ) => {
                const { status: loaded, errors: loadErrors, main, handlersFn } = await this
                    .load( { 'filePath': entry.filePath, 'bustCache': false } )
                const schema = { 'errors': loadErrors, 'file': entry.file, 'filePath': entry.filePath, handlersFn, 'listsFolder': entry.listsFolder, loaded, main, 'ref': entry.ref, 'source': entry.source }
                return done.concat( [ schema ] )
            } ), Promise.resolve( [] ) )
        return { 'status': true, 'errors': [], schemas }
    }


    async pipeline( { filePath, listsFolder } ) {
        const { path: base } = this.#environmentManager
            .location( { 'name': 'allowedLibraries', 'override': null } )
        const { path: resourcesFolder } = this.#environmentManager
            .location( { 'name': 'resources', 'override': null } )
        const { text: file } = this.#environmentManager
            .display( { 'path': filePath } )
        const listsDir = listsFolder === null ? undefined : listsFolder
        const { status: read, errors: readErrors, main } = await this
            .load( { filePath, 'bustCache': false } )
        if( read === false ) { return { 'status': false, 'errors': readErrors, 'loaded': null } }
        const { basisFolder } = ResourceDatabaseManager
            .getBasisFolder()
        const { missing } = this.#environmentManager
            .missingDatabases( { 'resources': main[ 'resources' ], 'schemaDir': dirname( filePath ), 'basis': basisFolder } )
        if( missing.length > 0 ) {
            const reason = missing
                .map( ( item ) => `database of '${ item.resourceName }' not found at ${ item.file }; the CLI never lets it be created on load, run resource create first` )
                .join( '; ' )
            const { entry } = this.#errorManager
                .entry( { 'code': 'SCH-008', 'values': { file, reason } } )
            return { 'status': false, 'errors': [ entry ], 'loaded': null }
        }
        try {
            const loaded = await Pipeline
                .load( { filePath, listsDir, 'resolveBases': [ base ], resourcesFolder, 'strict': true } )
            if( loaded[ 'status' ] === true ) { return { 'status': true, 'errors': [], loaded } }
            const messages = Array.isArray( loaded[ 'messages' ] ) ? loaded[ 'messages' ] : []
            const { entry } = this.#errorManager
                .entry( { 'code': 'SCH-008', 'values': { file, 'reason': messages.length > 0 ? messages.join( '; ' ) : 'no message' } } )
            return { 'status': false, 'errors': [ entry ], 'loaded': null }
        } catch( error ) {
            const { entries } = this
                .#coreEntries( { error, 'code': 'SCH-001', 'values': { file } } )
            return { 'status': false, 'errors': entries, 'loaded': null }
        }
    }


    resolve( { ref } ) {
        const slash = ref.indexOf( '/' )
        if( slash < 1 ) {
            const { entry } = this.#errorManager
                .entry( { 'code': 'SCH-003', 'values': { ref } } )
            return { 'status': false, 'errors': [ entry ], 'filePath': null, 'listsFolder': null }
        }
        const source = ref.slice( 0, slash )
        const file = ref.slice( slash + 1 )
        const { status, errors, root } = this.#environmentManager
            .sourceFiles( { source, 'folder': Schemas.#folders.providers, 'extensions': Schemas.#extensions } )
        if( status === false ) { return { 'status': false, errors, 'filePath': null, 'listsFolder': null } }
        const { listsFolder } = Schemas
            .#listsOf( { root } )
        return { 'status': true, 'errors': [], 'filePath': join( root, file ), listsFolder }
    }


    selectionFiles() {
        return this
            .#filesOf( { 'folder': Schemas.#folders.selections } )
    }


    async selections() {
        const { status, errors, files } = this
            .selectionFiles()
        if( status === false ) { return { 'status': false, errors, 'selections': [], 'skipped': [] } }
        const loaded = await files
            .reduce( ( promise, file ) => promise.then( async ( done ) => {
                const { status: ok, errors: loadErrors, module } = await this
                    .importFile( { 'filePath': file.filePath, 'profile': 'schema' } )
                const selection = ok === true && module[ 'selection' ] !== undefined ? module[ 'selection' ] : null
                const item = { 'filePath': file.filePath, 'problem': ok === true ? null : loadErrors[ 0 ].text, selection, 'source': file.source }
                return done.concat( [ item ] )
            } ), Promise.resolve( [] ) )
        const selections = loaded
            .filter( ( item ) => item.selection !== null )
        const skipped = loaded
            .filter( ( item ) => item.problem !== null )
            .map( ( item ) => {
                const { text } = this.#errorManager
                    .message( { 'key': 'selection.skipped', 'values': { 'reason': item.problem } } )
                return text
            } )
        return { 'status': true, 'errors': [], selections, skipped }
    }


    async sharedLists( { main, listsFolder } ) {
        const sharedListRefs = main[ 'sharedLists' ] === undefined ? [] : main[ 'sharedLists' ]
        if( sharedListRefs.length === 0 ) { return { 'status': true, 'errors': [], 'sharedLists': {} } }
        if( listsFolder === null ) {
            const { entry } = this.#errorManager
                .entry( { 'code': 'SCH-004', 'values': { 'namespace': main[ 'namespace' ], 'count': sharedListRefs.length } } )
            return { 'status': false, 'errors': [ entry ], 'sharedLists': {} }
        }
        try {
            const { sharedLists } = await FlowMCP
                .resolveSharedLists( { sharedListRefs, 'listsDir': listsFolder } )
            return { 'status': true, 'errors': [], sharedLists }
        } catch( error ) {
            const { entries } = this
                .#coreEntries( { error, 'code': 'SCH-007', 'values': { 'namespace': main[ 'namespace' ] } } )
            return { 'status': false, 'errors': entries, 'sharedLists': {} }
        }
    }


    skillFiles() {
        const { status, errors, files } = this
            .#filesOf( { 'folder': Schemas.#folders.providers } )
        if( status === false ) { return { 'status': false, errors, 'files': [] } }
        const skills = files
            .filter( ( file ) => Schemas.#isSkill( { 'file': file.file } ).skill === true )
        return { 'status': true, 'errors': [], 'files': skills }
    }


    sources() {
        const { status, errors, sources: configured } = this.#environmentManager
            .schemaSources()
        if( status === false ) { return { 'status': false, errors, 'sources': [] } }
        const { status: s2, errors: e2, files } = this
            .#filesOf( { 'folder': Schemas.#folders.providers } )
        if( s2 === false ) { return { 'status': false, 'errors': e2, 'sources': [] } }
        const sources = configured
            .map( ( source ) => {
                const schemas = files
                    .filter( ( file ) => file.source === source.name && Schemas.#isContent( { 'file': file.file } ).content === false )
                return { 'name': source.name, schemas }
            } )
        return { 'status': true, 'errors': [], sources }
    }


    #filesOf( { folder } ) {
        const { status, errors, sources } = this.#environmentManager
            .schemaSources()
        if( status === false ) { return { 'status': false, errors, 'files': [] } }
        const listed = sources
            .map( ( source ) => {
                const result = this.#environmentManager
                    .sourceFiles( { 'source': source.name, folder, 'extensions': Schemas.#extensions } )
                return { 'source': source.name, result }
            } )
        const failed = listed
            .filter( ( { result } ) => result.status === false )
            .flatMap( ( { result } ) => result.errors )
        if( failed.length > 0 ) { return { 'status': false, 'errors': failed, 'files': [] } }
        const files = listed
            .flatMap( ( { source, result } ) => {
                const { listsFolder } = Schemas
                    .#listsOf( { 'root': result.root } )
                const entries = result.files
                    .map( ( file ) => ( { file, 'filePath': join( result.root, file ), listsFolder, 'ref': `${ source }/${ file }`, source } ) )
                return entries
            } )
        return { 'status': true, 'errors': [], files }
    }


    async #libraries( { main } ) {
        const requiredLibraries = main[ 'requiredLibraries' ] === undefined ? [] : main[ 'requiredLibraries' ]
        if( requiredLibraries.length === 0 ) { return { 'status': true, 'errors': [], 'libraries': {} } }
        const { path: base } = this.#environmentManager
            .location( { 'name': 'allowedLibraries', 'override': null } )
        const { text: shown } = this.#environmentManager
            .display( { 'path': base } )
        try {
            const { libraries } = await LibraryLoader
                .resolveExternal( { requiredLibraries, 'resolveBases': [ base ], 'installHintBase': shown, 'emit': () => null, 'installTargets': {} } )
            return { 'status': true, 'errors': [], libraries }
        } catch( error ) {
            const { entries } = this
                .#coreEntries( { error, 'code': 'SCH-005', 'values': { 'namespace': main[ 'namespace' ] } } )
            return { 'status': false, 'errors': entries, 'libraries': {} }
        }
    }


    #coreEntries( { error, code, values } ) {
        const text = String( error.message )
        const match = text.match( Schemas.#corePattern )
        const reason = match === null ? text : match[ 2 ]
        const { entry } = this.#errorManager
            .entry( { code, 'values': Object.assign( {}, values, { reason } ) } )
        if( match === null ) { return { 'entries': [ entry ] } }
        const { entry: foreign } = this.#errorManager
            .foreignEntry( { 'code': match[ 1 ], 'fix': null, 'text': `${ match[ 1 ] }: ${ match[ 2 ] }` } )
        return { 'entries': [ entry, foreign ] }
    }


    static #isSkill( { file } ) {
        const skill = file
            .split( '/' )
            .includes( Schemas.#folders.skills )
        return { skill }
    }


    static #isContent( { file } ) {
        const parts = file
            .split( '/' )
        const content = parts.includes( Schemas.#folders.skills ) || parts.includes( Schemas.#folders.prompts )
        return { content }
    }


    static #listsOf( { root } ) {
        if( root === null ) { return { 'listsFolder': null } }
        return { 'listsFolder': join( root, '..', Schemas.#folders.lists ) }
    }
}


export { Schemas }
