import { workflowConfig } from '../config/workflow.mjs'
import { Answer } from './Answer.mjs'


class Measurement {
    static #scoredFields = [ 'chapters', 'goals', 'metrics', 'total' ]
    #environmentManager


    constructor( { environmentManager } ) {
        this.#environmentManager = environmentManager
        Object.freeze( this )
    }


    async prepare( { benchmark, raw, run, measurementName, now } ) {
        const { problems } = Measurement
            .#rawProblems( { benchmark, raw } )
        if( problems.length > 0 ) { return Measurement.#refused( { 'finding': { 'code': 'BEN-E010', 'values': { 'ref': benchmark.ref, 'runId': run[ 'runId' ], 'problems': problems.slice( 0, 5 ).join( '; ' ) } } } ) }
        const { status: s1, finding: f1, scored } = await Measurement
            .#call( { benchmark, 'part': 'score', 'handler': benchmark.score, 'args': { raw, 'rules': benchmark.rules }, 'key': 'output' } )
        if( s1 === false ) { return Measurement.#refused( { 'finding': f1 } ) }
        const missing = Measurement.#scoredFields
            .filter( ( field ) => scored === null || typeof scored !== 'object' || Object.hasOwn( scored, field ) === false )
        if( missing.length > 0 ) { return Measurement.#refused( { 'finding': Measurement.#failure( { benchmark, 'part': 'score', 'reason': `output lacks ${ missing.join( ', ' ) }` } ) } ) }
        const output = Object
            .assign( {}, raw, {
                'benchmark': { 'namespace': benchmark.namespace, 'name': benchmark.name, 'version': benchmark.version, 'sha256': benchmark.sha256 },
                run,
                'metrics': scored[ 'metrics' ], 'chapters': scored[ 'chapters' ], 'goals': scored[ 'goals' ], 'total': scored[ 'total' ]
            } )
        const name = measurementName === null ? Measurement.#name( { raw, now } ).name : measurementName
        const base = `${ benchmark.namespace }/${ benchmark.name }`
        const { status: s2, errors: e2, finding: f2, series } = this
            .readSeries( { base } )
        if( s2 === false ) { return { 'status': false, 'errors': e2, 'finding': f2, 'plan': null } }
        const versionSeries = Object.hasOwn( series[ 'versions' ], benchmark.version ) ? series[ 'versions' ][ benchmark.version ] : []
        const { history } = this
            .readHistory( { base } )
        const { status: s3, finding: f3, scored: charts } = await Measurement
            .#call( { benchmark, 'part': 'convert', 'handler': benchmark.convert, 'args': { output, 'series': versionSeries, history }, 'key': 'charts' } )
        if( s3 === false ) { return Measurement.#refused( { 'finding': f3 } ) }
        const chartPattern = new RegExp( workflowConfig[ 'benchmark' ][ 'chartIdPattern' ] )
        const chartsValid = charts !== null && typeof charts === 'object' && Array.isArray( charts ) === false
            && Object.entries( charts ).every( ( [ id, data ] ) => chartPattern.test( id ) && data !== null && typeof data === 'object' )
        if( chartsValid === false ) { return Measurement.#refused( { 'finding': Measurement.#failure( { benchmark, 'part': 'convert', 'reason': 'charts must map chart ids to objects or lists' } ) } ) }
        const { status: s4, finding: f4, scored: html } = await Measurement
            .#call( { benchmark, 'part': 'render', 'handler': benchmark.render, 'args': { output, charts }, 'key': 'html' } )
        if( s4 === false ) { return Measurement.#refused( { 'finding': f4 } ) }
        if( typeof html !== 'string' || html.length === 0 ) { return Measurement.#refused( { 'finding': Measurement.#failure( { benchmark, 'part': 'render', 'reason': 'html must be a non-empty text' } ) } ) }
        const plan = { base, 'folder': `${ base }/${ benchmark.version }/${ name }`, name, output, charts, html, 'assets': benchmark.assets, series, 'version': benchmark.version }
        return { 'status': true, 'errors': [], 'finding': null, plan }
    }


    write( { plan } ) {
        const { exists } = this
            .#measurementExists( { plan } )
        if( exists === true ) {
            const { text: shown } = this
                .#display( { 'file': plan.folder } )
            return { 'status': false, 'errors': [], 'finding': { 'code': 'BEN-E011', 'values': { 'folder': shown } }, 'written': null }
        }
        const assetTexts = plan.assets
            .map( ( asset ) => {
                const { status, errors, content } = this.#environmentManager
                    .readPath( { 'path': asset.path, 'format': 'text' } )
                return { 'name': asset.name, status, errors, content }
            } )
        const assetErrors = assetTexts
            .filter( ( item ) => item.status === false )
            .flatMap( ( item ) => item.errors )
        if( assetErrors.length > 0 ) { return { 'status': false, 'errors': assetErrors, 'finding': null, 'written': null } }
        const writes = Object
            .entries( plan.charts )
            .map( ( [ id, content ] ) => ( { 'profile': 'benchmarkOutput', 'file': `${ plan.folder }/chartdata/${ id }.json`, content } ) )
            .concat( assetTexts.map( ( item ) => ( { 'profile': 'benchmarkPage', 'file': `${ plan.folder }/${ item.name }`, 'content': item.content } ) ) )
            .concat( [ { 'profile': 'benchmarkPage', 'file': `${ plan.folder }/index.html`, 'content': plan.html } ] )
            .concat( [ { 'profile': 'benchmarkOutput', 'file': `${ plan.folder }/output.json`, 'content': plan.output } ] )
        const failed = writes
            .reduce( ( errors, item ) => {
                if( errors.length > 0 ) { return errors }
                const { status, errors: writeErrors } = this.#environmentManager
                    .write( { 'profile': item.profile, 'file': item.file, 'content': item.content } )
                return status === true ? [] : writeErrors
            }, [] )
        if( failed.length > 0 ) { return { 'status': false, 'errors': failed, 'finding': null, 'written': null } }
        const { text: folder } = this
            .#display( { 'file': plan.folder } )
        const { text: page } = this
            .#display( { 'file': `${ plan.folder }/index.html` } )
        return { 'status': true, 'errors': [], 'finding': null, 'written': { folder, page, 'name': plan.name } }
    }


    readSeries( { base } ) {
        const file = `${ base }/series.json`
        const { path } = this.#environmentManager
            .location( { 'name': 'benchmarkData', 'override': null } )
        const { exists } = this.#environmentManager
            .exists( { 'path': `${ path }/${ file }` } )
        if( exists === false ) { return { 'status': true, 'errors': [], 'finding': null, 'series': { 'benchmark': base, 'versions': {} } } }
        const { status, errors, content } = this.#environmentManager
            .read( { 'profile': 'benchmarkSeries', file } )
        if( status === false ) { return { 'status': false, errors, 'finding': null, 'series': null } }
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const valid = isObject( content ) && content[ 'benchmark' ] === base && isObject( content[ 'versions' ] )
            && Object.values( content[ 'versions' ] ).every( ( list ) => Array.isArray( list ) && list.every( ( entry ) => isObject( entry ) && typeof entry[ 'measurement' ] === 'string' ) )
        if( valid === false ) {
            const { text: shown } = this
                .#display( { file } )
            return { 'status': false, 'errors': [], 'finding': { 'code': 'BEN-E017', 'values': { 'file': shown } }, 'series': null }
        }
        return { 'status': true, 'errors': [], 'finding': null, 'series': content }
    }


    writeSeries( { base, version, entries, replace } ) {
        const { status, errors, finding, series } = this
            .readSeries( { base } )
        if( status === false ) { return { status, errors, finding } }
        const known = Object.hasOwn( series[ 'versions' ], version ) ? series[ 'versions' ][ version ] : []
        const kept = replace === true ? [] : known
        const names = entries
            .map( ( entry ) => entry[ 'measurement' ] )
        const merged = kept
            .filter( ( entry ) => names.includes( entry[ 'measurement' ] ) === false )
            .concat( entries )
            .sort( ( a, b ) => a[ 'measurement' ].localeCompare( b[ 'measurement' ] ) )
        const versions = Object
            .assign( {}, series[ 'versions' ], { [ version ]: merged } )
        const { status: written, errors: writeErrors } = this.#environmentManager
            .write( { 'profile': 'benchmarkSeries', 'file': `${ base }/series.json`, 'content': { 'benchmark': base, versions } } )
        return { 'status': written, 'errors': writeErrors, 'finding': null }
    }


    readHistory( { base } ) {
        const { status, files } = this.#environmentManager
            .list( { 'profile': 'benchmarkOutput', 'folder': null } )
        if( status === false ) { return { 'history': null } }
        const history = files
            .map( ( file ) => file.name )
            .filter( ( name ) => name.startsWith( `${ base }/` ) && name.endsWith( '/output.json' ) && name.split( '/' ).length === 5 )
            .sort()
            .map( ( name ) => {
                const [ , , version, measurement ] = name.split( '/' )
                const { status: read, content } = this.#environmentManager
                    .read( { 'profile': 'benchmarkOutput', 'file': name } )
                const output = read === true && Measurement.isOutput( { 'output': content } ).found === true ? content : null
                return Measurement.headerOf( { output, version, measurement } ).header
            } )
        return { history }
    }


    static headerOf( { output, version, measurement } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const empty = { version, measurement, 'readable': false, 'runId': null, 'type': null, 'occasion': null, 'finishedAt': null, 'hash': null, 'valid': null, 'score': null, 'releasable': null, 'below': null }
        if( isObject( output ) === false ) { return { 'header': empty } }
        const run = output[ 'run' ]
        const total = isObject( output[ 'total' ] ) ? output[ 'total' ] : {}
        const subject = isObject( output[ 'subject' ] ) ? output[ 'subject' ] : {}
        const metrics = Array.isArray( output[ 'metrics' ] ) ? output[ 'metrics' ] : []
        const textOrNull = ( value ) => ( typeof value === 'string' ? value : null )
        const header = {
            version, measurement, 'readable': true,
            'runId': textOrNull( run[ 'runId' ] ), 'type': textOrNull( output[ 'measurement' ][ 'type' ] ), 'occasion': textOrNull( output[ 'measurement' ][ 'occasion' ] ),
            'finishedAt': textOrNull( run[ 'finishedAt' ] ), 'hash': textOrNull( subject[ 'hash' ] ), 'valid': run[ 'valid' ] === true,
            'score': typeof total[ 'score' ] === 'number' ? total[ 'score' ] : null, 'releasable': typeof total[ 'releasable' ] === 'boolean' ? total[ 'releasable' ] : null,
            'below': metrics.filter( ( metric ) => isObject( metric ) && metric[ 'below' ] === true ).length
        }
        return { header }
    }


    static isOutput( { output } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        return { 'found': isObject( output ) && isObject( output[ 'run' ] ) && isObject( output[ 'measurement' ] ) }
    }


    static seriesEntry( { output, name } ) {
        return {
            'entry': {
                'measurement': name, 'subject': output[ 'subject' ], 'type': output[ 'measurement' ][ 'type' ], 'occasion': output[ 'measurement' ][ 'occasion' ],
                'runId': output[ 'run' ][ 'runId' ], 'values': output[ 'values' ], 'total': output[ 'total' ]
            }
        }
    }


    static counts( { output } ) {
        const run = output[ 'run' ]
        return { 'counts': run[ 'valid' ] === true && output[ 'measurement' ][ 'type' ] === 'final' }
    }


    static rawOf( { output } ) {
        const added = Measurement.#scoredFields
            .concat( [ 'benchmark', 'run' ] )
        const raw = Object
            .fromEntries( Object.entries( output ).filter( ( [ key ] ) => added.includes( key ) === false ) )
        return { raw }
    }


    #measurementExists( { plan } ) {
        const { path } = this.#environmentManager
            .location( { 'name': 'benchmarkData', 'override': null } )
        const { exists } = this.#environmentManager
            .exists( { 'path': `${ path }/${ plan.folder }` } )
        return { exists }
    }


    #display( { file } ) {
        const { path } = this.#environmentManager
            .location( { 'name': 'benchmarkData', 'override': null } )
        return this.#environmentManager
            .display( { 'path': `${ path }/${ file }` } )
    }


    static #rawProblems( { benchmark, raw } ) {
        const spec = workflowConfig[ 'benchmark' ]
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        if( isObject( raw ) === false ) { return { 'problems': [ 'raw output must be an object' ] } }
        const { problems: expected } = Answer
            .check( { 'schema': benchmark.rules[ 'expectation' ], 'value': raw, 'path': 'raw' } )
        const missing = spec[ 'rawFields' ]
            .filter( ( field ) => Object.hasOwn( raw, field ) === false )
            .map( ( field ) => `raw.${ field } is missing` )
        if( missing.length > 0 ) { return { 'problems': expected.concat( missing ) } }
        const subject = raw[ 'subject' ]
        const measurement = raw[ 'measurement' ]
        const metricIds = benchmark.rules[ 'metrics' ]
            .map( ( metric ) => metric[ 'id' ] )
        const values = isObject( raw[ 'values' ] ) ? raw[ 'values' ] : null
        const valueProblems = values === null
            ? [ 'raw.values must be an object' ]
            : Object
                .entries( values )
                .filter( ( [ id, value ] ) => metricIds.includes( id ) === false || ( value !== null && ( isObject( value ) === false || typeof value[ 'part' ] !== 'number' || typeof value[ 'whole' ] !== 'number' || value[ 'whole' ] <= 0 || value[ 'part' ] < 0 || value[ 'part' ] > value[ 'whole' ] ) ) )
                .map( ( [ id ] ) => `raw.values.${ id } must belong to a metric and be null or { part, whole } with 0 <= part <= whole and whole > 0` )
        const rows = [
            [ isObject( subject ) === false || typeof subject[ 'repo' ] !== 'string' || typeof subject[ 'hash' ] !== 'string' || new RegExp( spec[ 'hashPattern' ] ).test( subject[ 'hash' ] ) === false || ( subject[ 'from' ] !== null && typeof subject[ 'from' ] !== 'string' ), 'raw.subject needs repo, hash (hex, 7 to 40) and from (text or null)' ],
            [ isObject( measurement ) === false || spec[ 'measurementTypes' ].includes( measurement[ 'type' ] ) === false || spec[ 'occasions' ].includes( measurement[ 'occasion' ] ) === false, `raw.measurement needs type (${ spec[ 'measurementTypes' ].join( ', ' ) }) and occasion (${ spec[ 'occasions' ].join( ', ' ) })` ],
            [ Array.isArray( raw[ 'findings' ] ) === false, 'raw.findings must be a list' ],
            [ Array.isArray( raw[ 'questions' ] ) === false, 'raw.questions must be a list' ],
            [ isObject( raw[ 'upkeep' ] ) === false, 'raw.upkeep must be an object' ]
        ]
        const own = rows
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , problem ] ) => problem )
        return { 'problems': expected.concat( own, valueProblems ) }
    }


    static async #call( { benchmark, part, handler, args, key } ) {
        try {
            const answer = await handler( args )
            const valid = answer !== null && typeof answer === 'object' && Object.hasOwn( answer, key )
            if( valid === false ) { return { 'status': false, 'finding': Measurement.#failure( { benchmark, part, 'reason': `must return { ${ key } }` } ), 'scored': null } }
            return { 'status': true, 'finding': null, 'scored': answer[ key ] }
        } catch( error ) {
            const reason = error instanceof Error ? error.message : String( error )
            return { 'status': false, 'finding': Measurement.#failure( { benchmark, part, reason } ), 'scored': null }
        }
    }


    static #failure( { benchmark, part, reason } ) {
        return { 'code': 'BEN-E012', 'values': { 'ref': benchmark.ref, part, reason } }
    }


    static #refused( { finding } ) {
        return { 'status': false, 'errors': [], finding, 'plan': null }
    }


    static #name( { raw, now } ) {
        const day = now
            .toISOString()
            .slice( 0, 10 )
            .replaceAll( '-', '' )
        return { 'name': `${ day }-${ raw[ 'subject' ][ 'hash' ].slice( 0, 7 ) }-${ raw[ 'measurement' ][ 'type' ] }` }
    }
}


export { Measurement }
