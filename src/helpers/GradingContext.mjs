import { basename, join, relative, resolve } from 'node:path'

import { IdResolver } from 'flowmcp'

import { workflowConfig } from '../config/workflow.mjs'
import { Redactor } from '../workflow/Redactor.mjs'
import { Tokens } from '../workflow/Tokens.mjs'
import { Defaults } from './Defaults.mjs'
import { Schemas } from './Schemas.mjs'


class GradingContext {
    static #defaults = { 'index': { 'schemas': {} } }
    static #exports = [ 'AboutConsistencyCheck', 'AreaDependencyGraph', 'AreaScorer', 'DataPretest', 'DeterministicAreaMapper', 'Grading', 'GradingEmit', 'GradingExport', 'HashGenerator', 'PreConditionCheck', 'PromptBuilder', 'ProviderProof', 'RebuildIndex', 'RequiredLevel', 'TaskId' ]
    static #keyWords = [ '1', 'on', 'true', 'yes' ]
    static #namespacePattern = /namespace\s*:\s*['"]([a-z][a-z0-9-]*)['"]/g
    static #reserved = [ '_exports', '_gradings', 'resources', 'selection', 'skills', 'tools' ]
    #environmentManager
    #codeManager
    #grading
    #known
    #progress
    #schemas


    constructor( { codeManager, environmentManager, grading, progress } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#grading = grading
        this.#known = new Map()
        this.#progress = progress
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    static async open( { codeManager, environmentManager, progress, dataDir, exportDir } ) {
        const { environmentManager: scoped } = environmentManager
            .withLocations( { 'overrides': { 'gradingData': dataDir, 'gradingExport': exportDir }, 'settings': {} } )
        const { status, errors, grading } = await GradingContext
            .#loadPackage( { codeManager } )
        if( status === false ) { return { 'status': false, errors, 'context': null } }
        const context = new GradingContext( { codeManager, 'environmentManager': scoped, grading, progress } )
        return { 'status': true, 'errors': [], context }
    }


    async dependencies( { target, flow, targetDir, dryRun } ) {
        const { folder } = this
            .islandFolder( { 'path': targetDir } )
        const indexFile = `${ folder }/index.json`
        const { exists: hasIndex } = this
            .islandExists( { 'file': indexFile } )
        if( hasIndex === true ) {
            const { status: read, errors: readErrors, content: index } = this
                .readIsland( { 'file': indexFile } )
            if( read === false ) { return { 'status': false, 'errors': readErrors, 'chain': [] } }
            const rollup = index !== null && typeof index[ 'status' ] === 'string' ? index[ 'status' ] : 'pending'
            const chain = rollup === 'stable' ? [] : [ { 'note': 'below stable — report only, no downgrade', 'rollupStatus': rollup, 'step': 'quality-report' } ]
            return { 'status': true, 'errors': [], chain }
        }
        if( flow === 'provider' ) {
            return this
                .#buildNamespaceIndex( { target, targetDir, dryRun } )
        }
        if( dryRun === true ) { return this.#fail( { 'code': 'GRA-E010', 'values': { target } } ) }
        const { dataRoot } = this
            .roots()
        const { status: built, reason } = await GradingContext
            .#rebuildSelection( { 'grading': this.#grading, 'selectionDir': targetDir, 'providersRoot': join( dataRoot, 'providers' ) } )
        if( built === false ) { return this.#fail( { 'code': 'GRA-E011', 'values': { target, reason } } ) }
        const chain = [
            { 'reason': 'index.json missing, selection folder present', 'step': 'auto-build-selection-index', 'targetDir': folder },
            { 'status': 'done', 'step': 'auto-build-selection-index' }
        ]
        return { 'status': true, 'errors': [], chain }
    }


    display( { path } ) {
        return this.#environmentManager
            .display( { path } )
    }


    grading() {
        return { 'grading': this.#grading }
    }


    islandExists( { file } ) {
        const { dataRoot } = this
            .roots()
        return this.#environmentManager
            .exists( { 'path': join( dataRoot, file ) } )
    }


    islandFiles( { folder } ) {
        const { status, errors, files } = this.#environmentManager
            .list( { 'profile': 'gradingData', folder } )
        if( status === false ) { return { 'status': false, errors, 'files': [] } }
        return { 'status': true, 'errors': [], files }
    }


    islandFolder( { path } ) {
        const { dataRoot } = this
            .roots()
        return { 'folder': relative( dataRoot, path ) }
    }


    islandFolders( { folder } ) {
        const { status, errors, folders } = this.#environmentManager
            .folders( { 'profile': 'gradingData', folder } )
        if( status === false ) { return { 'status': false, errors, 'folders': [] } }
        return { 'status': true, 'errors': [], folders }
    }


    prepareIsland( { folder } ) {
        return this.#environmentManager
            .prepareFolder( { 'profile': 'gradingData', folder } )
    }


    async prepareRun( { target, dryRun, memberSource } ) {
        const detected = await this
            .target( { target } )
        if( detected.status === false ) { return { 'status': false, 'errors': detected.errors, 'detected': null, 'chain': [] } }
        const { status: s1, errors: e1, chain: dependencyChain } = await this
            .dependencies( { target, 'flow': detected.flow, 'targetDir': detected.targetDir, dryRun } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'detected': null, 'chain': [] } }
        if( detected.flow === 'provider' ) { return { 'status': true, 'errors': [], detected, 'chain': dependencyChain } }
        const { status: s2, errors: e2, chain: memberChain } = await this
            .selectionMembers( { 'targetDir': detected.targetDir, memberSource } )
        if( s2 === false ) { return { 'status': false, 'errors': e2, 'detected': null, 'chain': [] } }
        const chain = dependencyChain
            .concat( memberChain )
        const { dataRoot } = this
            .roots()
        const pre = await this.#grading.PreConditionCheck
            .check( { 'gradingDataRoot': dataRoot, 'selectionId': target } )
        if( pre.passed !== true ) {
            const blocked = Array.isArray( pre.blockedMembers ) ? pre.blockedMembers.join( ', ' ) : 'unknown'
            const { text } = GradingContext
                .#joined( { 'items': pre.errors } )
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E019', 'values': { target, 'reason': `${ text } (blocked: ${ blocked })` } } )
            return { 'status': false, 'errors': [ entry ], 'detected': null, 'chain': [] }
        }
        return { 'status': true, 'errors': [], detected, chain }
    }


    async pretest( { namespace, schema, serverParams, redactor, dryRun, force, throttleMs } ) {
        const { status, errors, sharedLists } = await this.#schemas
            .sharedLists( { 'main': schema.main, 'listsFolder': schema.listsFolder } )
        if( status === false ) { return { 'status': false, errors, 'pretest': null } }
        const { path: resourcesFolder } = this.#environmentManager
            .location( { 'name': 'resources', 'override': null } )
        const { dataRoot } = this
            .roots()
        const { value: requestTimeout } = this.#environmentManager
            .requestTimeout()
        const pretest = await this.#grading.DataPretest
            .run( {
                namespace, 'toolName': schema.schemaName, 'main': schema.main, 'handlersFn': schema.handlersFn, resourcesFolder,
                'schemaSnapshotPath': schema.sourcePath, serverParams, sharedLists, 'gradingDataDir': dataRoot, dryRun, force, throttleMs, requestTimeout,
                'redact': redactor === null ? null : ( { text } ) => ( { 'text': redactor.text( { text } ).text } )
            } )
        return { 'status': true, 'errors': [], pretest }
    }


    async proof( { namespace, index } ) {
        const { exportRoot } = this
            .roots()
        const written = await this.#grading.ProviderProof
            .write( { 'namespaceIndex': index, 'providerDir': join( exportRoot, 'providers', namespace ) } )
        if( written.status !== true ) {
            const { text: reason } = GradingContext
                .#joined( { 'items': written.errors } )
            return Object.assign( this.#fail( { 'code': 'GRA-E016', 'values': { namespace, reason } } ), { 'proofPath': null } )
        }
        const { text: proofPath } = this
            .display( { 'path': written.proofPath } )
        return { 'status': true, 'errors': [], proofPath }
    }


    readIsland( { file } ) {
        const { exists } = this
            .islandExists( { file } )
        if( exists === false ) { return { 'status': true, 'errors': [], 'content': null } }
        const { status, errors, content } = this.#environmentManager
            .read( { 'profile': 'gradingData', file } )
        if( status === false ) { return { 'status': false, errors, 'content': null } }
        return { 'status': true, 'errors': [], content }
    }


    async rebuildIndex( { flow, targetDir } ) {
        const { folder } = this
            .islandFolder( { 'path': targetDir } )
        const { dataRoot } = this
            .roots()
        const { status, reason, rebuilt } = flow === 'provider'
            ? await GradingContext.#rebuild( { 'grading': this.#grading, 'namespaceDir': targetDir } )
            : await GradingContext.#rebuildSelection( { 'grading': this.#grading, 'selectionDir': targetDir, 'providersRoot': join( dataRoot, 'providers' ) } )
        if( status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E011', 'values': { 'target': folder, reason } } )
            return { 'status': false, 'errors': [ entry ], 'index': null, 'indexPath': null }
        }
        const { text: indexPath } = this
            .display( { 'path': rebuilt.indexPath } )
        return { 'status': true, 'errors': [], 'index': rebuilt.index, indexPath }
    }


    report( { text, quiet } ) {
        if( quiet === true ) { return { 'shown': false } }
        this.#progress( { 'text': `[grading] ${ text }` } )
        return { 'shown': true }
    }


    async rollup( { namespace } ) {
        const { dataRoot } = this
            .roots()
        const namespaceDir = join( dataRoot, 'providers', namespace )
        const { status: built, reason, rebuilt } = await GradingContext
            .#rebuild( { 'grading': this.#grading, namespaceDir } )
        if( built === false ) { return this.#fail( { 'code': 'GRA-E015', 'values': { namespace, reason } } ) }
        const { status, errors, proofPath } = await this
            .proof( { namespace, 'index': rebuilt.index } )
        if( status === false ) { return { 'status': false, errors, 'indexPath': null, 'proofPath': null, 'rollupGrade': null, 'rollupStatus': null } }
        const { text: indexPath } = this
            .display( { 'path': rebuilt.indexPath } )
        return { 'status': true, 'errors': [], indexPath, proofPath, 'rollupGrade': rebuilt.index[ 'grade' ], 'rollupStatus': rebuilt.index[ 'status' ] }
    }


    roots() {
        const { path: dataRoot } = this.#environmentManager
            .location( { 'name': 'gradingData', 'override': null } )
        const { path: exportRoot } = this.#environmentManager
            .location( { 'name': 'gradingExport', 'override': null } )
        return { dataRoot, exportRoot }
    }


    schemaDirs( { targetDir } ) {
        const { folder } = this
            .islandFolder( { 'path': targetDir } )
        const { status, errors, folders } = this
            .islandFolders( { folder } )
        if( status === false ) { return { 'status': false, errors, 'schemaDirs': [] } }
        const schemaDirs = folders
            .filter( ( name ) => name.startsWith( '_' ) === false && GradingContext.#reserved.includes( name ) === false )
        return { 'status': true, 'errors': [], schemaDirs }
    }


    schemaHash( { main } ) {
        const { hash } = this.#grading.HashGenerator
            .computeSchemaHash( { 'schema': main } )
        return { 'hash': typeof hash === 'string' && hash.length > 0 ? hash : null }
    }


    async schemasOf( { namespace } ) {
        if( this.#known.has( namespace ) ) { return this.#known.get( namespace ) }
        const { status, errors, sources } = this.#schemas
            .sources()
        if( status === false ) { return { 'status': false, errors, 'notes': [], 'schemas': [] } }
        const candidates = sources
            .flatMap( ( source ) => source.schemas )
            .filter( ( entry ) => {
                const { status: read, content } = this.#environmentManager
                    .readPath( { 'path': entry.filePath, 'format': 'text' } )
                if( read === false ) { return true }
                const found = Array
                    .from( content.matchAll( GradingContext.#namespacePattern ) )
                    .map( ( match ) => match[ 1 ] )
                return found.length === 0 || found.includes( namespace )
            } )
        const loaded = await candidates
            .reduce( ( promise, entry ) => promise.then( async ( done ) => {
                const { status: ok, errors: loadErrors, main, handlersFn } = await this.#schemas
                    .load( { 'filePath': entry.filePath, 'bustCache': false } )
                return done.concat( [ { entry, handlersFn, loadErrors, main, ok } ] )
            } ), Promise.resolve( [] ) )
        const schemas = loaded
            .filter( ( item ) => item.ok === true && item.main[ 'namespace' ] === namespace )
            .map( ( item ) => ( { 'handlersFn': item.handlersFn, 'listsFolder': item.entry.listsFolder, 'main': item.main, 'schemaName': basename( item.entry.file, '.mjs' ), 'source': item.entry.source, 'sourcePath': item.entry.filePath } ) )
            .sort( ( a, b ) => a.schemaName.localeCompare( b.schemaName ) )
        const notes = loaded
            .filter( ( item ) => item.ok === false )
            .map( ( item ) => this.#codeManager.wrap( { 'code': 'GRA-W022', 'values': { 'ref': item.entry.ref }, 'cause': item.loadErrors[ 0 ] } ).entry )
        if( schemas.length === 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E002', 'values': { namespace } } )
            const answer = { 'status': false, 'errors': [ entry ], notes, 'schemas': [] }
            this.#known.set( namespace, answer )
            return answer
        }
        const answer = { 'status': true, 'errors': [], notes, schemas }
        this.#known.set( namespace, answer )
        return answer
    }


    async selectionMembers( { targetDir, memberSource } ) {
        const { folder } = this
            .islandFolder( { 'path': targetDir } )
        const { status: read, errors: readErrors, content: index } = this
            .readIsland( { 'file': `${ folder }/index.json` } )
        if( read === false ) { return { 'status': false, 'errors': readErrors, 'chain': [] } }
        if( index === null || index[ 'members' ] === undefined || index[ 'members' ] === null ) { return { 'status': true, 'errors': [], 'chain': [] } }
        const missing = Object
            .entries( index[ 'members' ] )
            .filter( ( [ , member ] ) => member !== null && member[ 'reason' ] === 'selection member, not imported' )
            .map( ( [ id ] ) => id )
        if( missing.length === 0 ) { return { 'status': true, 'errors': [], 'chain': [] } }
        const found = await missing
            .reduce( ( promise, id ) => promise.then( async ( done ) => {
                const { status, errors, sourcePath, namespace, schemaName } = await this
                    .#memberSource( { id, memberSource } )
                return done.concat( [ { errors, id, namespace, schemaName, sourcePath, status } ] )
            } ), Promise.resolve( [] ) )
        const errors = found
            .filter( ( item ) => item.status === false )
            .flatMap( ( item ) => item.errors )
        if( errors.length > 0 ) { return { 'status': false, errors, 'chain': [] } }
        const prepared = found
            .map( ( item ) => this.prepareIsland( { 'folder': `providers/${ item.namespace }/${ item.schemaName }` } ) )
        const prepareErrors = prepared
            .flatMap( ( item ) => item.errors )
        if( prepareErrors.length > 0 ) { return { 'status': false, 'errors': prepareErrors, 'chain': [] } }
        const { dataRoot } = this
            .roots()
        const { status: rebuilt, reason } = await GradingContext
            .#rebuildSelection( { 'grading': this.#grading, 'selectionDir': targetDir, 'providersRoot': join( dataRoot, 'providers' ) } )
        if( rebuilt === false ) { return this.#fail( { 'code': 'GRA-E011', 'values': { 'target': folder, reason } } ) }
        const chain = found
            .flatMap( ( item ) => {
                const { text: sourcePath } = this.display( { 'path': item.sourcePath } )
                return [
                    { 'reason': 'referenced selection member not materialised, live source present', 'schemaId': item.id, sourcePath, 'step': 'member-auto-chain' },
                    { 'schemaId': item.id, 'status': 'done', 'step': 'member-auto-chain' }
                ]
            } )
        return { 'status': true, 'errors': [], chain }
    }


    async selectionSchemas( { targetDir } ) {
        const { folder } = this
            .islandFolder( { 'path': targetDir } )
        const { status: read, errors: readErrors, content: index } = this
            .readIsland( { 'file': `${ folder }/index.json` } )
        if( read === false ) { return { 'status': false, 'errors': readErrors, 'schemas': [] } }
        if( index === null || index[ 'members' ] === undefined || index[ 'members' ] === null ) { return { 'status': true, 'errors': [], 'schemas': [] } }
        const found = await Object
            .keys( index[ 'members' ] )
            .reduce( ( promise, id ) => promise.then( async ( done ) => {
                const { status, errors, schema } = await this
                    .#memberSchema( { id } )
                return done.concat( [ { errors, schema, status } ] )
            } ), Promise.resolve( [] ) )
        const errors = found
            .filter( ( item ) => item.status === false )
            .flatMap( ( item ) => item.errors )
        if( errors.length > 0 ) { return { 'status': false, errors, 'schemas': [] } }
        const schemas = found
            .map( ( item ) => item.schema )
            .sort( ( a, b ) => a.schemaName.localeCompare( b.schemaName ) )
        return { 'status': true, 'errors': [], schemas }
    }


    async serverParams( { main, useKeys } ) {
        if( useKeys === false ) { return { 'status': true, 'errors': [], 'serverParams': {}, 'redactor': null } }
        const required = Array.isArray( main[ 'requiredServerParams' ] ) ? main[ 'requiredServerParams' ] : []
        const { tokens, findings } = Tokens
            .create( { 'environmentManager': this.#environmentManager, 'now': () => new Date() } )
        if( tokens === null ) {
            const errors = findings
                .map( ( finding ) => this.#codeManager.entry( finding ).entry )
            return { 'status': false, errors, 'serverParams': {}, 'redactor': null }
        }
        const { names: stored } = tokens
            .storedNames()
        const usable = required
            .filter( ( name ) => tokens.loginFor( { name } ).login === null || stored.includes( name ) )
        const { status, errors, findings: found, serverParams } = await tokens
            .serverParams( { 'required': usable, 'refresh': true } )
        const problems = found
            .map( ( finding ) => this.#codeManager.entry( finding ).entry )
        if( status === false || problems.length > 0 ) { return { 'status': false, 'errors': errors.concat( problems ), 'serverParams': {}, 'redactor': null } }
        const secrets = usable
            .filter( ( name ) => tokens.loginFor( { name } ).login !== null && Object.hasOwn( serverParams, name ) )
            .map( ( name ) => ( { name, 'value': serverParams[ name ] } ) )
        if( secrets.length === 0 ) { return { 'status': true, 'errors': [], serverParams, 'redactor': null } }
        const { redactor } = Redactor
            .create( { secrets, 'minLength': workflowConfig[ 'redaction' ][ 'minLength' ], 'replacement': workflowConfig[ 'redaction' ][ 'replacement' ] } )
        return { 'status': true, 'errors': [], serverParams, redactor }
    }


    async target( { target } ) {
        const parsed = IdResolver
            .parseSpecId( { 'specId': target } )
        if( parsed.valid === false ) { return this.#fail( { 'code': 'GRA-E005', 'values': { target, 'reason': String( parsed.error ) } } ) }
        const { type, namespace, name, source } = parsed
        if( type === 'selection' ) {
            const detected = await this
                .#flow( { 'target': name } )
            return Object.assign( detected, { 'scopeName': name, source, 'specType': 'selection' } )
        }
        if( type === 'namespace' || type === 'schema' ) {
            const detected = await this
                .#flow( { 'target': namespace } )
            return Object.assign( detected, { 'scopeName': type === 'schema' ? name : null, source, 'specType': type } )
        }
        if( type === 'tool' ) {
            const { schemas } = await this
                .schemasOf( { namespace } )
            const owner = schemas
                .find( ( schema ) => {
                    const { tools } = GradingContext
                        .toolsOf( { 'main': schema.main } )
                    return Object.hasOwn( tools, name )
                } )
            if( owner === undefined ) { return this.#fail( { 'code': 'GRA-E008', 'values': { target, namespace } } ) }
            const detected = await this
                .#flow( { 'target': namespace } )
            return Object.assign( detected, { 'scopeName': name, 'source': source !== null ? source : owner.source, 'specType': 'tool' } )
        }
        return this.#fail( { 'code': 'GRA-E009', 'values': { target, type } } )
    }


    useKeys( { withKeys } ) {
        if( withKeys === true ) { return { 'useKeys': true } }
        const { value: flag } = this.#environmentManager
            .variable( { 'name': 'FLOWMCP_GRADING_USE_KEYS' } )
        if( typeof flag === 'string' && GradingContext.#keyWords.includes( flag.toLowerCase() ) ) { return { 'useKeys': true } }
        const { value: setting } = this.#environmentManager
            .setting( { 'key': 'grading' } )
        return { 'useKeys': setting !== null && setting[ 'useKeys' ] === true }
    }


    async worklist( { namespace, targetGrade } ) {
        const { status, errors, schemas } = await this
            .schemasOf( { namespace } )
        if( status === false ) { return { 'status': false, errors, 'skip': [], 'worklist': [] } }
        const { status: read, errors: readErrors, content: index } = this
            .readIsland( { 'file': `providers/${ namespace }/index.json` } )
        if( read === false ) { return { 'status': false, 'errors': readErrors, 'skip': [], 'worklist': [] } }
        const { 'schemas': indexSchemas } = Defaults
            .of( { 'source': index, 'defaults': GradingContext.#defaults.index } )
        const { rank: targetRank } = GradingContext
            .gradeRank( { 'grade': targetGrade } )
        const rows = schemas
            .map( ( schema ) => {
                const node = indexSchemas[ schema.schemaName ] === undefined ? null : indexSchemas[ schema.schemaName ]
                const grade = node !== null && typeof node[ 'grade' ] === 'string' ? node[ 'grade' ] : null
                if( node === null || node[ 'status' ] !== 'graded' || grade === null ) { return { 'list': 'worklist', 'row': { grade, 'reason': 'ungraded', 'schema': schema.schemaName } } }
                const { hash: liveHash } = this.schemaHash( { 'main': schema.main } )
                const { hash: storedHash, unreadable } = this.#storedHash( { namespace, node } )
                if( unreadable === true ) { return { 'list': 'worklist', 'row': { grade, 'reason': 'unreadable', 'schema': schema.schemaName } } }
                if( storedHash !== null && liveHash !== null && storedHash !== liveHash ) { return { 'list': 'worklist', 'row': { grade, 'reason': 'stale', 'schema': schema.schemaName } } }
                const { rank } = GradingContext.gradeRank( { grade } )
                if( targetRank !== null && rank < targetRank ) { return { 'list': 'worklist', 'row': { grade, 'reason': 'under-target', 'schema': schema.schemaName } } }
                return { 'list': 'skip', 'row': { grade, 'hashVerified': storedHash !== null, 'schema': schema.schemaName } }
            } )
        const pick = ( list ) => rows
            .filter( ( item ) => item.list === list )
            .map( ( item ) => item.row )
        return { 'status': true, 'errors': [], 'skip': pick( 'skip' ), 'worklist': pick( 'worklist' ) }
    }


    writeIsland( { file, content, conflict } ) {
        const { exists } = this
            .islandExists( { file } )
        const { dataRoot } = this
            .roots()
        const { text: shown } = this
            .display( { 'path': join( dataRoot, file ) } )
        if( exists === true && conflict === 'skip' ) { return { 'status': true, 'errors': [], 'path': shown, 'skipped': true } }
        if( exists === true && conflict === 'abort' ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E017', 'values': { 'file': shown } } )
            return { 'status': false, 'errors': [ entry ], 'path': shown, 'skipped': false }
        }
        const { status, errors } = this.#environmentManager
            .write( { 'profile': 'gradingData', file, content } )
        if( status === false ) { return { 'status': false, errors, 'path': shown, 'skipped': false } }
        return { 'status': true, 'errors': [], 'path': shown, 'skipped': false }
    }


    static gradeRank( { grade } ) {
        const ranks = { 'A': 5, 'B': 4, 'C': 3, 'D': 2, 'F': 1 }
        if( grade === null ) { return { 'rank': null } }
        return { 'rank': Object.hasOwn( ranks, grade ) ? ranks[ grade ] : 0 }
    }


    static stamp( { date } ) {
        const iso = date
            .toISOString()
        const file = iso
            .replace( /\.\d+Z$/, 'Z' )
            .replace( /:/g, '-' )
        return { iso, file }
    }


    static toolsOf( { main } ) {
        if( main[ 'tools' ] !== undefined && main[ 'tools' ] !== null ) { return { 'tools': main[ 'tools' ] } }
        if( main[ 'routes' ] !== undefined && main[ 'routes' ] !== null ) { return { 'tools': main[ 'routes' ] } }
        return { 'tools': {} }
    }


    async #buildNamespaceIndex( { target, targetDir, dryRun } ) {
        const namespace = basename( targetDir )
        const { status, errors, schemas } = await this
            .schemasOf( { namespace } )
        if( status === false ) { return { 'status': false, errors, 'chain': [] } }
        if( dryRun === true ) { return { 'status': true, 'errors': [], 'chain': [ { 'status': 'skipped (dry-run, no island write)', 'step': 'auto-build-namespace-index' } ] } }
        const prepared = schemas
            .map( ( schema ) => this.prepareIsland( { 'folder': `providers/${ namespace }/${ schema.schemaName }` } ) )
        const prepareErrors = prepared
            .flatMap( ( item ) => item.errors )
        if( prepareErrors.length > 0 ) { return { 'status': false, 'errors': prepareErrors, 'chain': [] } }
        const { status: built, reason } = await GradingContext
            .#rebuild( { 'grading': this.#grading, 'namespaceDir': targetDir } )
        if( built === false ) { return this.#fail( { 'code': 'GRA-E011', 'values': { target, reason } } ) }
        const chain = [
            { namespace, 'reason': 'index.json missing, provider in schemaFolders[]', 'step': 'auto-build-namespace-index' },
            { 'status': 'done', 'step': 'auto-build-namespace-index' }
        ]
        return { 'status': true, 'errors': [], chain }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return { 'status': false, 'errors': [ entry ], 'chain': [] }
    }


    async #flow( { target } ) {
        const { dataRoot } = this
            .roots()
        const { exists: inProvider } = this
            .islandExists( { 'file': `providers/${ target }` } )
        const { exists: inSelection } = this
            .islandExists( { 'file': `selections/${ target }` } )
        const provider = { 'errors': [], 'flow': 'provider', 'maxGrade': 'B', 'status': true, 'targetDir': join( dataRoot, 'providers', target ), 'tier': 'autonomous' }
        if( inProvider === true && inSelection === true ) { return this.#fail( { 'code': 'GRA-E006', 'values': { target } } ) }
        if( inProvider === true ) { return provider }
        if( inSelection === true ) { return { 'errors': [], 'flow': 'selection', 'maxGrade': 'A', 'status': true, 'targetDir': join( dataRoot, 'selections', target ), 'tier': 'group-bound' } }
        const { status } = await this
            .schemasOf( { 'namespace': target } )
        if( status === true ) { return provider }
        return this.#fail( { 'code': 'GRA-E007', 'values': { target } } )
    }


    async #memberSchema( { id } ) {
        const parts = id.split( '.' )
        if( parts.length !== 2 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E004', 'values': { 'member': id } } )
            return { 'status': false, 'errors': [ entry ], 'schema': null }
        }
        const [ namespace, schemaName ] = parts
        const { status, errors, schemas } = await this
            .schemasOf( { namespace } )
        if( status === false ) { return { 'status': false, errors, 'schema': null } }
        const schema = schemas
            .find( ( item ) => item.schemaName === schemaName )
        if( schema === undefined ) {
            const available = schemas
                .map( ( item ) => item.schemaName )
                .join( ', ' )
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E003', 'values': { 'member': id, namespace, available } } )
            return { 'status': false, 'errors': [ entry ], 'schema': null }
        }
        return { 'status': true, 'errors': [], schema }
    }


    async #memberSource( { id, memberSource } ) {
        if( memberSource === null ) {
            const { status, errors, schema } = await this
                .#memberSchema( { id } )
            if( status === false ) { return { 'status': false, errors, 'namespace': null, 'schemaName': null, 'sourcePath': null } }
            return { 'status': true, 'errors': [], 'namespace': schema.main[ 'namespace' ], 'schemaName': schema.schemaName, 'sourcePath': schema.sourcePath }
        }
        const parts = id.split( '.' )
        if( parts.length !== 2 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E004', 'values': { 'member': id } } )
            return { 'status': false, 'errors': [ entry ], 'namespace': null, 'schemaName': null, 'sourcePath': null }
        }
        const [ namespace, schemaName ] = parts
        const { path: cwd } = this.#environmentManager
            .workingFolder()
        const root = resolve( cwd, memberSource )
        const sourcePath = join( root, namespace, `${ schemaName }.mjs` )
        const { exists } = this.#environmentManager
            .exists( { 'path': sourcePath } )
        if( exists === false ) {
            const { text: shown } = this.display( { 'path': root } )
            const { entry } = this.#codeManager
                .entry( { 'code': 'GRA-E018', 'values': { 'member': id, 'folder': shown } } )
            return { 'status': false, 'errors': [ entry ], 'namespace': null, 'schemaName': null, 'sourcePath': null }
        }
        return { 'status': true, 'errors': [], namespace, schemaName, sourcePath }
    }


    #storedHash( { namespace, node } ) {
        const aggregate = node[ 'toolsAggregate' ]
        const ref = aggregate !== undefined && aggregate !== null && typeof aggregate[ 'ref' ] === 'string' ? aggregate[ 'ref' ] : null
        if( ref === null ) { return { 'hash': null, 'unreadable': false } }
        const { status, content: entry } = this
            .readIsland( { 'file': `providers/${ namespace }/${ ref }` } )
        if( status === false ) { return { 'hash': null, 'unreadable': true } }
        if( entry === null ) { return { 'hash': null, 'unreadable': false } }
        return { 'hash': typeof entry[ 'schemaHash' ] === 'string' && entry[ 'schemaHash' ].length > 0 ? entry[ 'schemaHash' ] : null, 'unreadable': false }
    }


    static #joined( { items } ) {
        const list = Array.isArray( items ) ? items : []
        return { 'text': list.length > 0 ? list.join( '; ' ) : 'no message' }
    }


    static async #loadPackage( { codeManager } ) {
        try {
            const grading = await import( 'flowmcp-grading' )
            const missing = GradingContext.#exports
                .filter( ( name ) => grading[ name ] === undefined || grading[ name ] === null )
            if( missing.length === 0 ) { return { 'status': true, 'errors': [], grading } }
            const { entry } = codeManager
                .entry( { 'code': 'GRA-E001', 'values': { 'reason': `missing exports ${ missing.join( ', ' ) }` } } )
            return { 'status': false, 'errors': [ entry ], 'grading': null }
        } catch( error ) {
            const { entry } = codeManager
                .entry( { 'code': 'GRA-E001', 'values': { 'reason': error.message } } )
            return { 'status': false, 'errors': [ entry ], 'grading': null }
        }
    }


    static async #rebuild( { grading, namespaceDir } ) {
        try {
            const rebuilt = await grading.RebuildIndex
                .rebuildNamespaceIndex( { namespaceDir } )
            if( rebuilt.status === true ) { return { 'status': true, 'reason': null, rebuilt } }
            const { text } = GradingContext
                .#joined( { 'items': rebuilt.errors } )
            return { 'status': false, 'reason': text, 'rebuilt': null }
        } catch( error ) {
            return { 'status': false, 'reason': error.message, 'rebuilt': null }
        }
    }


    static async #rebuildSelection( { grading, selectionDir, providersRoot } ) {
        try {
            const rebuilt = await grading.RebuildIndex
                .rebuildSelectionIndex( { selectionDir, providersRoot } )
            if( rebuilt.status === true ) { return { 'status': true, 'reason': null, rebuilt } }
            const { text } = GradingContext
                .#joined( { 'items': rebuilt.errors } )
            return { 'status': false, 'reason': text, 'rebuilt': null }
        } catch( error ) {
            return { 'status': false, 'reason': error.message, 'rebuilt': null }
        }
    }
}


export { GradingContext }
