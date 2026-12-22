import { basename, join } from 'node:path'

import { IdResolver } from 'flowmcp'

import { GradingContext } from '../helpers/GradingContext.mjs'
import { Schemas } from '../helpers/Schemas.mjs'
import { Validate } from './Validate.mjs'
import { Defaults } from '../helpers/Defaults.mjs'


class GradingDeterministic {
    static #defaults = { 'addressed': { 'responseBytes': null }, 'pretest': { 'dataAt': null }, 'result': { 'gradingsWritten': 0, 'pretest': null, 'rollupGrade': null } }
    static #downloadable = [ 'resource', 'tool' ]
    static #primitives = { 'prompts': 'prompt', 'resources': 'resource', 'selections': 'selection-member', 'skills': 'skill', 'tools': 'tool' }
    static #schemaTypes = [ 'schema', 'test', 'tool' ]
    #environmentManager
    #codeManager
    #progress
    #schemas
    #validate


    constructor( { codeManager, environmentManager, progress } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#progress = progress
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        this.#validate = new Validate( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    deterministicSummary( { result } ) {
        const verdict = result[ 'status' ] === true ? 'PASS' : 'FAIL'
        if( result[ 'mode' ] === undefined ) { return { 'summary': `[grading] ${ verdict }: ${ result[ 'codes' ][ 0 ].text }` } }
        const head = [ `[grading] ${ result[ 'target' ] } — ${ verdict }` ]
        const { lines: body } = GradingDeterministic
            .#summaryBody( { result } )
        const grade = Defaults.of( { 'source': result, 'defaults': GradingDeterministic.#defaults.result } ).rollupGrade === null ? [] : [ `[grading]   grade: ${ result[ 'rollupGrade' ] } (${ result[ 'rollupStatus' ] })` ]
        const summary = head
            .concat( body, grade )
            .join( '\n' )
        return { summary }
    }


    async gradingDeterministic( { target, dryRun, force, gradingDataDir, gradingExportDir, only, quiet, throttleMs, withKeys } ) {
        const { status, errors, context } = await GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': gradingDataDir, 'exportDir': gradingExportDir } )
        if( status === false ) { return GradingDeterministic.#failed( { errors } ) }
        const parsed = IdResolver
            .parseSpecId( { 'specId': target } )
        if( parsed.valid !== true ) { return this.#fail( { 'code': 'GDE-E001', 'values': { target, 'reason': String( parsed.error ) } } ) }
        const onlyFilter = only === null ? null : only.map( ( name ) => GradingDeterministic.#primitives[ name ] )
        const run = { context, dryRun, force, onlyFilter, quiet, throttleMs, withKeys }
        if( parsed.type === 'namespace' ) {
            return this
                .#namespaceRun( Object.assign( { 'namespace': parsed.namespace }, run ) )
        }
        if( GradingDeterministic.#schemaTypes.includes( parsed.type ) === false ) { return this.#fail( { 'code': 'GDE-E002', 'values': { target, 'type': parsed.type } } ) }
        return this
            .#schemaRun( Object.assign( { target, parsed, 'skipRollup': false }, run ) )
    }


    async gradingReload( { target, gradingDataDir, quiet, withKeys } ) {
        const { status: s1, errors: e1, context } = await GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': gradingDataDir, 'exportDir': null } )
        if( s1 === false ) { return GradingDeterministic.#failed( { 'errors': e1 } ) }
        const parsed = IdResolver
            .parseSpecId( { 'specId': target } )
        if( parsed.valid !== true || [ 'namespace', 'schema' ].includes( parsed.type ) === false ) { return this.#fail( { 'code': 'GDE-E010', 'values': { target } } ) }
        const { status: s2, errors: e2, notes, schemas } = await context
            .schemasOf( { 'namespace': parsed.namespace } )
        if( s2 === false ) { return GradingDeterministic.#failed( { 'errors': notes.concat( e2 ) } ) }
        const chosen = parsed.type === 'schema' ? schemas.filter( ( schema ) => schema.schemaName === parsed.name ) : schemas
        if( chosen.length === 0 ) {
            const available = schemas
                .map( ( schema ) => schema.schemaName )
                .join( ', ' )
            return this.#fail( { 'code': 'GDE-E003', 'values': { 'schema': parsed.name, 'namespace': parsed.namespace, available } } )
        }
        const { useKeys } = context
            .useKeys( { withKeys } )
        context
            .report( { quiet, 'text': `reload ${ target }: re-fetch ${ chosen.length } schema(s)...` } )
        const rows = await chosen
            .reduce( ( promise, schema, index ) => promise.then( async ( done ) => {
                context
                    .report( { quiet, 'text': `[${ index + 1 }/${ chosen.length }] reload ${ schema.schemaName }` } )
                const { row } = await this
                    .#reloadOne( { context, 'namespace': parsed.namespace, schema, useKeys } )
                return done.concat( [ row ] )
            } ), Promise.resolve( [] ) )
        const errors = rows
            .flatMap( ( row ) => row.errors )
        const shown = rows
            .map( ( row ) => row.schema )
        const closing = errors.length > 0
            ? errors
            : [ this.#entry( { 'code': 'GDE-S011', 'values': { target, 'count': shown.length } } ) ]
        return { 'result': { 'codes': notes.concat( closing ), 'mode': 'reload', 'schemaCount': shown.length, 'schemas': shown, 'status': errors.length === 0, target } }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return GradingDeterministic
            .#failed( { 'errors': [ entry ] } )
    }


    async #namespaceRun( { context, namespace, dryRun, force, onlyFilter, quiet, throttleMs, withKeys } ) {
        const { status, errors, notes, schemas } = await context
            .schemasOf( { namespace } )
        if( status === false ) { return { 'result': { 'codes': notes.concat( errors ), 'status': false } } }
        context
            .report( { quiet, 'text': `namespace ${ namespace }: ${ schemas.length } schema(s) to grade deterministically` } )
        const rows = await schemas
            .reduce( ( promise, schema, index ) => promise.then( async ( done ) => {
                context
                    .report( { quiet, 'text': `[${ index + 1 }/${ schemas.length }] ${ schema.schemaName }` } )
                const parsed = { namespace, 'name': schema.schemaName, 'type': 'schema' }
                const { result } = await this
                    .#schemaRun( { context, 'target': `${ namespace }/${ schema.schemaName }`, parsed, dryRun, force, onlyFilter, 'quiet': true, throttleMs, withKeys, 'skipRollup': true } )
                const row = {
                    'gradingsWritten': Defaults.of( { 'source': result, 'defaults': GradingDeterministic.#defaults.result } ).gradingsWritten,
                    'pretestOk': Defaults.of( { 'source': result, 'defaults': GradingDeterministic.#defaults.result } ).pretest === null ? null : result[ 'pretest' ][ 'ok' ],
                    'schema': schema.schemaName,
                    'status': result[ 'status' ] === true
                }
                return done.concat( [ row ] )
            } ), Promise.resolve( [] ) )
        const failed = rows
            .filter( ( row ) => row.status === false )
        const result = { 'codes': notes, 'mode': 'deterministic', 'saved': dryRun !== true, 'schemaCount': rows.length, 'schemas': rows, 'status': true, 'target': namespace }
        const { errors: rollupErrors } = await this
            .#rollupInto( { context, namespace, result, 'skip': dryRun === true } )
        const failures = failed.length === 0 ? [] : [ this.#entry( { 'code': 'GDE-E009', 'values': { namespace, 'failed': failed.length, 'total': rows.length } } ) ]
        const allErrors = failures
            .concat( rollupErrors )
        const closing = allErrors.length > 0
            ? allErrors
            : [ this.#entry( { 'code': 'GDE-S012', 'values': { 'target': namespace, 'count': rows.length } } ) ]
        return { 'result': Object.assign( result, { 'codes': notes.concat( closing ), 'status': allErrors.length === 0 } ) }
    }


    #entry( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return entry
    }


    async #primitiveView( { context, schema, serverParams, onlyFilter, toolFilter } ) {
        const { grading } = context
            .grading()
        const { status, errors, results } = await this
            .#typedResults( { grading, schema, serverParams } )
        if( status === false ) { return { 'status': false, errors, 'view': null } }
        const scoped = results
            .filter( ( item ) => onlyFilter.includes( item[ 'primitive' ] ) )
            .filter( ( item ) => toolFilter === null || item[ 'primitive' ] !== 'tool' || item[ 'name' ] === toolFilter )
        const { declared } = grading.DataPretest
            .computeDeclared( { 'main': schema.main } )
        const { summary } = grading.DataPretest
            .aggregateByPrimitive( { 'results': scoped, declared, 'filter': onlyFilter } )
        const view = { 'prompts': summary[ 'prompt' ], 'resources': summary[ 'resource' ], 'selections': summary[ 'selection-member' ], 'skills': summary[ 'skill' ], 'tools': summary[ 'tool' ] }
        return { 'status': true, 'errors': [], view }
    }


    async #reloadOne( { context, namespace, schema, useKeys } ) {
        const { status: s1, errors: e1, serverParams, redactor } = await context
            .serverParams( { 'main': schema.main, useKeys } )
        if( s1 === false ) { return { 'row': { 'errors': e1, 'schema': { 'ok': false, 'schema': schema.schemaName } } } }
        const { status: s2, errors: e2, pretest } = await context
            .pretest( { namespace, schema, serverParams, redactor, 'dryRun': false, 'force': true, 'throttleMs': 0 } )
        if( s2 === false ) { return { 'row': { 'errors': e2, 'schema': { 'ok': false, 'schema': schema.schemaName } } } }
        const results = Array.isArray( pretest.results ) ? pretest.results : []
        const testsWritten = results
            .filter( ( item ) => GradingDeterministic.#downloadable.includes( item[ 'primitive' ] ) )
            .length
        const row = { 'dataAt': Defaults.of( { 'source': pretest, 'defaults': GradingDeterministic.#defaults.pretest } ).dataAt, 'keyGated': pretest.keyGated === true, 'ok': pretest.ok === true, 'reloaded': pretest.fromCache === false, 'schema': schema.schemaName, testsWritten }
        return { 'row': { 'errors': [], 'schema': row } }
    }


    async #rollupInto( { context, namespace, result, skip } ) {
        if( skip === true ) { return { 'errors': [] } }
        const { status, errors, indexPath, proofPath, rollupGrade, rollupStatus } = await context
            .rollup( { namespace } )
        if( status === false ) { return { errors } }
        Object.assign( result, { indexPath, proofPath, rollupGrade, rollupStatus } )
        return { 'errors': [] }
    }


    async #schemaRun( { context, target, parsed, dryRun, force, onlyFilter, quiet, throttleMs, withKeys, skipRollup } ) {
        const namespace = parsed.namespace
        const toolFilter = parsed.type === 'tool' || parsed.type === 'test' ? parsed.name : null
        const { status: s1, errors: e1, notes: loadNotes, schemas } = await context
            .schemasOf( { namespace } )
        if( s1 === false ) { return { 'result': { 'codes': loadNotes.concat( e1 ), 'status': false } } }
        const { status: s2, errors: e2, schema, notes: pickNotes } = this
            .#pick( { schemas, parsed, namespace } )
        if( s2 === false ) { return GradingDeterministic.#failed( { 'errors': e2 } ) }
        const { useKeys } = context
            .useKeys( { withKeys } )
        const { report: validate } = this.#validate
            .checkSchema( { 'main': schema.main, 'file': basename( schema.sourcePath ) } )
        const { status: s3, errors: e3, serverParams, redactor } = await context
            .serverParams( { 'main': schema.main, useKeys } )
        if( s3 === false ) { return GradingDeterministic.#failed( { 'errors': e3 } ) }
        context
            .report( { quiet, 'text': `${ target }: structural validate + data pretest${ force === true ? ' (--force re-fetch)' : '' }...` } )
        const { status: s4, errors: e4, pretest: pretestFetched } = await context
            .pretest( { namespace, schema, serverParams, redactor, dryRun, force, throttleMs } )
        if( s4 === false ) { return GradingDeterministic.#failed( { 'errors': e4 } ) }
        const pretestRaw = redactor === null ? pretestFetched : redactor.value( { 'value': pretestFetched } ).value
        const { pretest } = GradingDeterministic
            .#scope( { pretestRaw, toolFilter } )
        const notes = loadNotes
            .concat( pickNotes )
        const result = { 'codes': notes, 'hints': [], 'mode': 'deterministic', pretest, 'saved': dryRun !== true, 'status': true, target, validate }
        if( parsed.type === 'test' ) {
            const { status: s5, errors: e5, testScope } = this
                .#testScope( { pretest, 'tool': toolFilter, 'testIndex': parsed.testIndex } )
            if( s5 === false ) { return GradingDeterministic.#failed( { 'errors': e5 } ) }
            result[ 'testScope' ] = testScope
        }
        if( onlyFilter !== null ) {
            const { status: s6, errors: e6, view } = await this
                .#primitiveView( { context, schema, serverParams, onlyFilter, toolFilter } )
            if( s6 === false ) { return GradingDeterministic.#failed( { 'errors': e6 } ) }
            result[ 'primitives' ] = view
        }
        const { hints } = GradingDeterministic
            .#hints( { validate, pretest } )
        result[ 'hints' ] = hints
        const passed = validate[ 'status' ] === true && pretest.ok === true
        const stamp = pretest.fromCache === true ? `cached, data ${ pretest.dataAt }` : `fresh, data ${ pretest.dataAt }`
        context
            .report( { quiet, 'text': `${ target }: ${ passed === true ? 'PASS' : 'FAIL' } (${ stamp })` } )
        const { errors: writeErrors } = await this
            .#writeInto( { context, namespace, schema, validate, pretest, toolFilter, result, 'skip': dryRun === true } )
        const { errors: rollupErrors } = await this
            .#rollupInto( { context, namespace, result, 'skip': dryRun === true || skipRollup === true } )
        const verdict = passed === true ? [] : [ this.#entry( { 'code': 'GDE-E007', 'values': { target, 'reason': hints.length > 0 ? hints.join( '; ' ) : 'no hint' } } ) ]
        const errors = verdict
            .concat( writeErrors, rollupErrors )
        const closing = errors.length > 0
            ? errors
            : [ this.#entry( { 'code': 'GDE-S013', 'values': { target } } ) ]
        return { 'result': Object.assign( result, { 'codes': notes.concat( closing ), 'status': errors.length === 0 } ) }
    }


    #pick( { schemas, parsed, namespace } ) {
        const available = schemas
            .map( ( schema ) => schema.schemaName )
            .join( ', ' )
        if( parsed.type === 'schema' ) {
            const hit = schemas
                .find( ( schema ) => schema.schemaName === parsed.name )
            if( hit === undefined ) { return { 'status': false, 'errors': [ this.#entry( { 'code': 'GDE-E003', 'values': { 'schema': parsed.name, namespace, available } } ) ], 'schema': null, 'notes': [] } }
            return { 'status': true, 'errors': [], 'schema': hit, 'notes': [] }
        }
        const matches = schemas
            .filter( ( schema ) => {
                const { tools } = GradingContext
                    .toolsOf( { 'main': schema.main } )
                return Object.hasOwn( tools, parsed.name )
            } )
        if( matches.length === 0 ) { return { 'status': false, 'errors': [ this.#entry( { 'code': 'GDE-E004', 'values': { 'tool': parsed.name, namespace, available } } ) ], 'schema': null, 'notes': [] } }
        if( matches.length === 1 ) { return { 'status': true, 'errors': [], 'schema': matches[ 0 ], 'notes': [] } }
        const names = matches
            .map( ( schema ) => schema.schemaName )
            .join( ', ' )
        const note = this
            .#entry( { 'code': 'GDE-W005', 'values': { 'tool': parsed.name, 'count': matches.length, 'schemas': names, 'used': matches[ 0 ].schemaName } } )
        return { 'status': true, 'errors': [], 'schema': matches[ 0 ], 'notes': [ note ] }
    }


    #testScope( { pretest, tool, testIndex } ) {
        const toolResults = pretest.results
            .filter( ( item ) => item[ 'name' ] === tool )
        if( testIndex > toolResults.length ) { return { 'status': false, 'errors': [ this.#entry( { 'code': 'GDE-E006', 'values': { 'test': testIndex, tool, 'count': toolResults.length } } ) ], 'testScope': null } }
        const addressed = toolResults[ testIndex - 1 ]
        const testScope = {
            'extreme': addressed[ 'extreme' ] === true, 'large': addressed[ 'large' ] === true,
            'responseBytes': Defaults.of( { 'source': addressed, 'defaults': GradingDeterministic.#defaults.addressed } ).responseBytes,
            'status': addressed[ 'status' ], testIndex, tool, 'working': addressed[ 'working' ]
        }
        return { 'status': true, 'errors': [], testScope }
    }


    async #typedResults( { grading, schema, serverParams } ) {
        const { status, errors, handlerMap, resourceHandlerMap, libraries } = await this.#schemas
            .handlers( { 'main': schema.main, 'handlersFn': schema.handlersFn, 'listsFolder': schema.listsFolder } )
        if( status === false ) { return { 'status': false, errors, 'results': [] } }
        const { status: listed, errors: listErrors, sharedLists } = await this.#schemas
            .sharedLists( { 'main': schema.main, 'listsFolder': schema.listsFolder } )
        if( listed === false ) { return { 'status': false, 'errors': listErrors, 'results': [] } }
        const { value: requestTimeout } = this.#environmentManager
            .requestTimeout()
        try {
            const typedRun = await grading.DataPretest
                .runTypedTests( { 'main': schema.main, 'schemaSource': schema.sourcePath, handlerMap, resourceHandlerMap, libraries, serverParams, sharedLists, 'fullOutput': false, requestTimeout } )
            return { 'status': true, 'errors': [], 'results': Array.isArray( typedRun[ 'results' ] ) ? typedRun[ 'results' ] : [] }
        } catch( error ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GDE-E011', 'values': { 'schema': schema.schemaName, 'reason': error.message } } )
            return { 'status': false, 'errors': [ entry ], 'results': [] }
        }
    }


    async #writeInto( { context, namespace, schema, validate, pretest, toolFilter, result, skip } ) {
        if( skip === true ) { return { 'errors': [] } }
        const { grading } = context
            .grading()
        const { dataRoot } = context
            .roots()
        const { file: recordedAt } = GradingContext
            .stamp( { 'date': new Date() } )
        const { hash } = context
            .schemaHash( { 'main': schema.main } )
        const mapArgs = { namespace, 'schemaId': schema.schemaName, 'main': schema.main, validate, pretest, recordedAt }
        if( hash !== null ) { mapArgs[ 'schemaHash' ] = hash }
        const mapped = grading.DeterministicAreaMapper
            .mapSchema( mapArgs )
        const entries = toolFilter === null ? mapped.entries : mapped.entries.filter( ( item ) => item.area === 'single-test' && item.tool === toolFilter )
        const providersRoot = join( dataRoot, 'providers' )
        const outcome = await entries
            .reduce( ( promise, item ) => promise.then( async ( done ) => {
                const dirArgs = { providersRoot, 'ns': namespace, 'schemaId': schema.schemaName, 'area': item.area }
                if( item.tool !== null ) { dirArgs[ 'tool' ] = item.tool }
                const { dir, errors: dirErrors } = grading.AreaScorer
                    .resolveGradingsDir( dirArgs )
                if( dir === null ) { return { 'problems': done.problems.concat( dirErrors ), 'written': done.written } }
                const written = await Promise
                    .resolve()
                    .then( () => grading.AreaScorer.writeEntry( { 'entry': item.entry, 'gradingsDir': dir, 'area': item.area, 'timestamp': recordedAt } ) )
                    .catch( ( error ) => ( { 'written': false, 'errors': [ error.message ] } ) )
                if( written.written === true ) { return { 'problems': done.problems, 'written': done.written + 1 } }
                const real = written.errors
                    .filter( ( text ) => text.includes( 'ASC-010' ) === false )
                return { 'problems': done.problems.concat( real ), 'written': done.written }
            } ), Promise.resolve( { 'problems': mapped.errors, 'written': 0 } ) )
        result[ 'gradingsWritten' ] = outcome.written
        if( mapped.skipped.length > 0 ) { result[ 'gradingsSkipped' ] = mapped.skipped }
        if( outcome.problems.length === 0 ) { return { 'errors': [] } }
        return { 'errors': [ this.#entry( { 'code': 'GDE-E008', 'values': { 'schema': schema.schemaName, 'reason': outcome.problems.join( '; ' ) } } ) ] }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }


    static #hints( { validate, pretest } ) {
        const structural = validate[ 'status' ] === true ? [] : validate[ 'messages' ].map( ( message ) => `structural: ${ message }` )
        const data = pretest.ok === true ? [] : pretest.errors.map( ( message ) => `pretest: ${ message }` )
        return { 'hints': structural.concat( data ) }
    }


    static #scope( { pretestRaw, toolFilter } ) {
        const results = Array.isArray( pretestRaw.results ) ? pretestRaw.results : []
        const rawErrors = Array.isArray( pretestRaw.errors ) ? pretestRaw.errors : []
        const perTool = pretestRaw.perTool === undefined || pretestRaw.perTool === null ? {} : pretestRaw.perTool
        const common = { 'dataAt': Defaults.of( { 'source': pretestRaw, 'defaults': GradingDeterministic.#defaults.pretest } ).dataAt, 'fromCache': pretestRaw.fromCache === true, 'keyGated': pretestRaw.keyGated === true, 'required': pretestRaw.required, 'stopReason': pretestRaw.stopReason === undefined ? null : pretestRaw.stopReason }
        if( toolFilter === null ) {
            const below = Array.isArray( pretestRaw.toolsBelowThreshold ) ? pretestRaw.toolsBelowThreshold : []
            return { 'pretest': Object.assign( common, { 'errors': rawErrors, 'ok': pretestRaw.ok, 'passedDownloadable': pretestRaw.passedDownloadable, perTool, results, 'toolsBelowThreshold': below } ) }
        }
        const filtered = results
            .filter( ( item ) => item[ 'name' ] === toolFilter )
        const passedDownloadable = filtered
            .filter( ( item ) => item[ 'working' ] === true )
            .length
        const downloadable = filtered
            .filter( ( item ) => GradingDeterministic.#downloadable.includes( item[ 'primitive' ] ) )
            .length
        const toolNode = perTool[ toolFilter ] === undefined ? null : perTool[ toolFilter ]
        const bar = toolNode !== null && typeof toolNode.bar === 'number' ? toolNode.bar : pretestRaw.required
        const keyGated = common.keyGated
        const ok = keyGated === false && downloadable > 0 && passedDownloadable >= bar
        const noResults = keyGated === false && filtered.length === 0 && ( toolNode === null || toolNode.total !== 0 )
        const belowBar = keyGated === false && ok === false && filtered.length > 0
        const own = [
            [ noResults, `DPT-004: Tool "${ toolFilter }" produced no test results in the pretest.` ],
            [ belowBar, `DPT-003: Tool "${ toolFilter }" below ${ bar } working downloadable tests (${ passedDownloadable }/${ bar }).` ]
        ]
            .filter( ( [ applies ] ) => applies === true )
            .map( ( [ , text ] ) => text )
        const carried = rawErrors
            .filter( ( text ) => typeof text === 'string' && ( text.includes( `${ toolFilter }:` ) || ( keyGated && text.includes( 'DPT-007' ) ) ) )
        const toolsBelowThreshold = ok === false && keyGated === false && toolNode !== null ? [ `${ toolFilter } (${ passedDownloadable }/${ bar })` ] : []
        const scopedPerTool = toolNode === null ? {} : { [ toolFilter ]: toolNode }
        return { 'pretest': Object.assign( common, { 'errors': own.concat( carried ), ok, passedDownloadable, 'perTool': scopedPerTool, 'results': filtered, toolsBelowThreshold } ) }
    }


    static #summaryBody( { result } ) {
        if( Array.isArray( result[ 'schemas' ] ) ) {
            const passed = result[ 'schemas' ]
                .filter( ( row ) => row[ 'status' ] === true )
                .length
            return { 'lines': [ `[grading]   schemas: ${ passed }/${ result[ 'schemaCount' ] } green` ] }
        }
        const pretest = result[ 'pretest' ]
        const validateText = result[ 'validate' ][ 'status' ] === true ? 'ok' : 'fail'
        const pretestText = pretest[ 'ok' ] === true ? 'ok' : pretest[ 'keyGated' ] === true ? 'key-gated' : 'fail'
        const data = pretest[ 'fromCache' ] === true ? `cached (data ${ pretest[ 'dataAt' ] })` : `fresh (data ${ pretest[ 'dataAt' ] })`
        const below = pretest[ 'toolsBelowThreshold' ].length > 0 ? [ `[grading]   below bar: ${ pretest[ 'toolsBelowThreshold' ].join( ', ' ) }` ] : []
        const lines = [ `[grading]   validate: ${ validateText }  pretest: ${ pretestText }`, `[grading]   data: ${ data }` ]
            .concat( below )
        return { lines }
    }
}


export { GradingDeterministic }
