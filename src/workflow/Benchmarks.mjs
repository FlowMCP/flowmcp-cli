import { createHash } from 'node:crypto'
import { join } from 'node:path'

import { ScannedImport } from 'flowmcp'

import { workflowConfig } from '../config/workflow.mjs'
import { Answer } from './Answer.mjs'
import { Definition } from './Definition.mjs'


class Benchmarks {
    static #prefix = 'benchmark:'
    #environmentManager


    constructor( { environmentManager } ) {
        this.#environmentManager = environmentManager
        Object.freeze( this )
    }


    discover() {
        const spec = workflowConfig[ 'benchmark' ]
        const { status, errors, sources } = this.#environmentManager
            .schemaSources()
        if( status === false ) { return { 'status': false, errors, 'entries': [], 'strays': [] } }
        const listed = sources
            .map( ( source ) => {
                const result = this.#environmentManager
                    .sourceFiles( { 'source': source.name, 'folder': spec[ 'folder' ], 'extensions': spec[ 'extensions' ] } )
                return { 'source': source.name, result }
            } )
        const failed = listed
            .filter( ( { result } ) => result.status === false )
            .flatMap( ( { result } ) => result.errors )
        if( failed.length > 0 ) { return { 'status': false, 'errors': failed, 'entries': [], 'strays': [] } }
        const namePattern = new RegExp( workflowConfig[ 'namePattern' ] )
        const rows = listed
            .flatMap( ( { source, result } ) => result.files.map( ( file ) => ( { source, file, 'root': result.root } ) ) )
        const strays = rows
            .filter( ( { file } ) => {
                const parts = file.split( '/' )
                return parts.length < 3 || namePattern.test( parts[ 0 ] ) === false || namePattern.test( parts[ 1 ] ) === false
            } )
            .map( ( { source, file } ) => ( { 'code': 'BEN-E001', 'values': { file, source } } ) )
        const grouped = rows
            .filter( ( { file } ) => {
                const parts = file.split( '/' )
                return parts.length >= 3 && namePattern.test( parts[ 0 ] ) && namePattern.test( parts[ 1 ] )
            } )
            .reduce( ( acc, { source, file, root } ) => {
                const [ namespace, name ] = file.split( '/' )
                const key = `${ source }:${ namespace }/${ name }`
                const known = Object.hasOwn( acc, key ) ? acc[ key ] : { source, namespace, name, 'folder': join( root, namespace, name ), 'files': [] }
                known.files = known.files.concat( [ file.split( '/' ).slice( 2 ).join( '/' ) ] )
                acc[ key ] = known
                return acc
            }, {} )
        const entries = Object
            .values( grouped )
            .map( ( entry ) => Object.assign( entry, { 'ref': `${ Benchmarks.#prefix }${ entry.namespace }/${ entry.name }` } ) )
            .sort( ( a, b ) => `${ a.ref }:${ a.source }`.localeCompare( `${ b.ref }:${ b.source }` ) )
        return { 'status': true, 'errors': [], entries, strays }
    }


    static isReference( { ref, withSkill } ) {
        const skillPart = withSkill === true ? '(/[a-z][a-z0-9-]*)?' : ''
        const pattern = new RegExp( `^${ Benchmarks.#prefix }([a-z][a-z0-9-]*:)?[a-z][a-z0-9-]*/[a-z][a-z0-9-]*${ skillPart }$` )
        return { 'is': typeof ref === 'string' && pattern.test( ref ) }
    }


    resolve( { ref } ) {
        const { status, errors, entries } = this
            .discover()
        if( status === false ) { return { 'status': false, errors, 'findings': [], 'entry': null } }
        const rest = ref.slice( Benchmarks.#prefix.length )
        const colon = rest.indexOf( ':' )
        const source = colon === -1 ? null : rest.slice( 0, colon )
        const path = colon === -1 ? rest : rest.slice( colon + 1 )
        const [ namespace, name ] = path.split( '/' )
        const matches = entries
            .filter( ( entry ) => entry.namespace === namespace && entry.name === name && ( source === null || entry.source === source ) )
        if( matches.length === 0 ) {
            const available = entries
                .map( ( entry ) => entry.ref )
                .filter( ( item, index, all ) => all.indexOf( item ) === index )
                .join( ', ' )
            return { 'status': false, 'errors': [], 'findings': [ { 'code': 'BEN-E006', 'values': { ref, 'available': available.length > 0 ? available : 'none' } } ], 'entry': null }
        }
        if( matches.length > 1 ) {
            const choices = matches
                .map( ( entry ) => `${ Benchmarks.#prefix }${ entry.source }:${ namespace }/${ name }` )
                .join( ', ' )
            return { 'status': false, 'errors': [], 'findings': [ { 'code': 'BEN-E007', 'values': { ref, choices } } ], 'entry': null }
        }
        return { 'status': true, 'errors': [], 'findings': [], 'entry': matches[ 0 ] }
    }


    async load( { entry } ) {
        const ref = entry.ref
        if( entry.files.includes( 'index.mjs' ) === false ) { return Benchmarks.#refused( { 'findings': [ { 'code': 'BEN-E002', 'values': { ref, 'missing': 'index.mjs' } } ] } ) }
        const { status: s1, findings: f1, module: indexModule } = await Benchmarks
            .#import( { entry, 'file': 'index.mjs' } )
        if( s1 === false ) { return Benchmarks.#refused( { 'findings': f1 } ) }
        const index = indexModule[ 'benchmark' ]
        const { findings: indexFindings } = Benchmarks
            .#indexFindings( { index, ref } )
        if( indexFindings.length > 0 ) { return Benchmarks.#refused( { 'findings': indexFindings } ) }
        if( index[ 'namespace' ] !== entry.namespace || index[ 'name' ] !== entry.name ) {
            return Benchmarks.#refused( { 'findings': [ { 'code': 'BEN-E003', 'values': { ref, 'found': `${ index[ 'namespace' ] }/${ index[ 'name' ] }` } } ] } )
        }
        const parts = index[ 'parts' ]
        const skillFiles = parts[ 'skills' ]
            .map( ( skill ) => `skills/${ skill }.mjs` )
        const needed = [ parts[ 'workflow' ], parts[ 'benchmark' ], parts[ 'converter' ], parts[ 'report' ] ]
            .concat( skillFiles )
        const missing = needed
            .filter( ( file ) => entry.files.includes( file ) === false )
        if( missing.length > 0 ) { return Benchmarks.#refused( { 'findings': [ { 'code': 'BEN-E002', 'values': { ref, 'missing': missing.join( ', ' ) } } ] } ) }
        const { status: s2, findings: f2, modules } = await Benchmarks
            .#importAll( { entry, 'files': needed } )
        if( s2 === false ) { return Benchmarks.#refused( { 'findings': f2 } ) }
        const { findings: exportFindings, exported } = Benchmarks
            .#exports( { modules, parts, skillFiles, ref } )
        if( exportFindings.length > 0 ) { return Benchmarks.#refused( { 'findings': exportFindings } ) }
        const { status: s3, findings: f3, definition } = Definition
            .check( { 'workflow': exported.workflow, 'source': 'benchmark', workflowConfig } )
        if( s3 === false ) { return Benchmarks.#refused( { 'findings': f3 } ) }
        const header = definition[ 'header' ]
        if( header[ 'name' ] !== entry.name ) { return Benchmarks.#refused( { 'findings': [ { 'code': 'BEN-E003', 'values': { ref, 'found': `workflow ${ header[ 'name' ] }` } } ] } ) }
        if( header[ 'version' ] !== index[ 'version' ] ) { return Benchmarks.#refused( { 'findings': [ { 'code': 'BEN-E004', 'values': { ref, 'index': index[ 'version' ], 'workflow': header[ 'version' ] } } ] } ) }
        const { problems } = Benchmarks
            .#rulesProblems( { 'rules': exported.rules, 'version': index[ 'version' ] } )
        if( problems.length > 0 ) { return Benchmarks.#refused( { 'findings': [ { 'code': 'BEN-E009', 'values': { ref, 'problem': problems.slice( 0, 3 ).join( '; ' ) } } ] } ) }
        const { status: s4, errors: e4, sha256 } = this
            .#hash( { entry } )
        if( s4 === false ) { return { 'status': false, 'errors': e4, 'findings': [], 'benchmark': null } }
        const assets = entry.files
            .filter( ( file ) => file.startsWith( 'report/' ) && new RegExp( workflowConfig[ 'benchmark' ][ 'assetPattern' ] ).test( file.slice( 'report/'.length ) ) )
            .map( ( file ) => ( { 'name': file.slice( 'report/'.length ), 'path': join( entry.folder, file ) } ) )
        const skills = Object
            .fromEntries( parts[ 'skills' ].map( ( skill, position ) => [ skill, exported.skills[ position ] ] ) )
        const benchmark = {
            ref, 'source': entry.source, 'namespace': entry.namespace, 'name': entry.name, 'version': index[ 'version' ], 'description': index[ 'description' ],
            'folder': entry.folder, definition, 'rules': exported.rules, 'score': exported.score, 'convert': exported.convert, 'render': exported.render,
            skills, assets, sha256
        }
        return { 'status': true, 'errors': [], 'findings': [], benchmark }
    }


    static #refused( { findings } ) {
        return { 'status': false, 'errors': [], findings, 'benchmark': null }
    }


    static async #import( { entry, file } ) {
        const { module, reason } = await ScannedImport
            .load( { 'filePath': join( entry.folder, file ), 'profile': 'schema' } )
            .then( ( loaded ) => ( { 'module': loaded.module, 'reason': null } ) )
            .catch( ( error ) => ( { 'module': null, 'reason': error.message } ) )
        if( module === null ) { return { 'status': false, 'findings': [ { 'code': 'WFL-E004', 'values': { 'ref': entry.ref, file, reason } } ], 'module': null } }
        return { 'status': true, 'findings': [], module }
    }


    static async #importAll( { entry, files } ) {
        const loaded = await files
            .reduce( ( promise, file ) => promise.then( async ( done ) => {
                const { status, findings, module } = await Benchmarks
                    .#import( { entry, file } )
                return done.concat( [ { file, status, findings, module } ] )
            } ), Promise.resolve( [] ) )
        const findings = loaded
            .flatMap( ( item ) => item.findings )
        if( findings.length > 0 ) { return { 'status': false, findings, 'modules': {} } }
        const modules = Object
            .fromEntries( loaded.map( ( item ) => [ item.file, item.module ] ) )
        return { 'status': true, 'findings': [], modules }
    }


    static #indexFindings( { index, ref } ) {
        const spec = workflowConfig[ 'benchmark' ]
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const say = ( problem ) => ( { 'code': 'BEN-E008', 'values': { ref, problem } } )
        if( isObject( index ) === false ) { return { 'findings': [ { 'code': 'BEN-E005', 'values': { ref, 'file': 'index.mjs', 'problem': 'export const benchmark is missing' } } ] } }
        const keys = Object
            .keys( index )
            .sort()
            .join( ',' )
        if( keys !== Array.from( spec[ 'indexFields' ] ).sort().join( ',' ) ) { return { 'findings': [ say( `fields must be exactly ${ spec[ 'indexFields' ].join( ', ' ) }` ) ] } }
        const parts = index[ 'parts' ]
        const partKeys = isObject( parts ) ? Object.keys( parts ).sort().join( ',' ) : ''
        const skills = isObject( parts ) && Array.isArray( parts[ 'skills' ] ) ? parts[ 'skills' ] : null
        const namePattern = new RegExp( workflowConfig[ 'namePattern' ] )
        const rows = [
            [ index[ 'format' ] !== spec[ 'format' ], `format must be '${ spec[ 'format' ] }'` ],
            [ spec[ 'formatVersions' ].includes( index[ 'formatVersion' ] ) === false, `formatVersion must be one of ${ spec[ 'formatVersions' ].join( ', ' ) }` ],
            [ typeof index[ 'version' ] !== 'string' || new RegExp( spec[ 'versionPattern' ] ).test( index[ 'version' ] ) === false, 'version must have three parts like 0.1.0' ],
            [ typeof index[ 'description' ] !== 'string' || index[ 'description' ].length === 0, 'description must be a text' ],
            [ partKeys !== Array.from( spec[ 'partFields' ] ).sort().join( ',' ), `parts must name exactly ${ spec[ 'partFields' ].join( ', ' ) }` ],
            [ isObject( parts ) && [ 'workflow', 'benchmark', 'converter', 'report' ].some( ( key ) => typeof parts[ key ] !== 'string' || parts[ key ].endsWith( '.mjs' ) === false ), 'parts.workflow, benchmark, converter and report must be .mjs files' ],
            [ skills === null || skills.some( ( skill ) => typeof skill !== 'string' || namePattern.test( skill ) === false ), 'parts.skills must be a list of skill names' ],
            [ skills !== null && spec[ 'requiredSkills' ].some( ( skill ) => skills.includes( skill ) === false ), `parts.skills must contain ${ spec[ 'requiredSkills' ].join( ' and ' ) }` ]
        ]
        const findings = rows
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , problem ] ) => say( problem ) )
        return { findings }
    }


    static #exports( { modules, parts, skillFiles, ref } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const handlerOf = ( module, name ) => isObject( module[ 'handlers' ] ) && typeof module[ 'handlers' ][ name ] === 'function' ? module[ 'handlers' ][ name ] : null
        const workflowModule = modules[ parts[ 'workflow' ] ]
        const benchmarkModule = modules[ parts[ 'benchmark' ] ]
        const score = handlerOf( benchmarkModule, 'score' )
        const convert = handlerOf( modules[ parts[ 'converter' ] ], 'convert' )
        const render = handlerOf( modules[ parts[ 'report' ] ], 'render' )
        const skills = skillFiles
            .map( ( file ) => modules[ file ][ 'skill' ] )
        const rows = [
            [ isObject( workflowModule[ 'workflow' ] ) === false, parts[ 'workflow' ], 'export const workflow is missing' ],
            [ isObject( benchmarkModule[ 'rules' ] ) === false, parts[ 'benchmark' ], 'export const rules is missing' ],
            [ score === null, parts[ 'benchmark' ], 'handlers.score is missing' ],
            [ convert === null, parts[ 'converter' ], 'handlers.convert is missing' ],
            [ render === null, parts[ 'report' ], 'handlers.render is missing' ]
        ]
            .concat( skills.map( ( skill, position ) => [ isObject( skill ) === false || skill[ 'type' ] !== 'benchmark', skillFiles[ position ], "export const skill with type 'benchmark' is missing" ] ) )
        const findings = rows
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , file, problem ] ) => ( { 'code': 'BEN-E005', 'values': { ref, file, problem } } ) )
        const exported = { 'workflow': workflowModule[ 'workflow' ], 'rules': benchmarkModule[ 'rules' ], score, convert, render, skills }
        return { findings, exported }
    }


    static #rulesProblems( { rules, version } ) {
        const spec = workflowConfig[ 'benchmark' ]
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const exact = ( item, fields ) => isObject( item ) && Object.keys( item ).sort().join( ',' ) === Array.from( fields ).sort().join( ',' )
        const keys = Object
            .keys( rules )
            .sort()
            .join( ',' )
        if( keys !== Array.from( spec[ 'rulesFields' ] ).sort().join( ',' ) ) { return { 'problems': [ `rules must have exactly ${ spec[ 'rulesFields' ].join( ', ' ) }` ] } }
        const lists = [ 'goals', 'chapters', 'metrics', 'versions' ]
            .filter( ( key ) => Array.isArray( rules[ key ] ) === false || rules[ key ].length === 0 )
            .map( ( key ) => `${ key } must be a non-empty list` )
        if( lists.length > 0 ) { return { 'problems': lists } }
        const goalIds = rules[ 'goals' ]
            .map( ( goal ) => isObject( goal ) ? goal[ 'id' ] : null )
        const chapterIds = rules[ 'chapters' ]
            .map( ( chapter ) => isObject( chapter ) ? chapter[ 'id' ] : null )
        const metricIds = rules[ 'metrics' ]
            .map( ( metric ) => isObject( metric ) ? metric[ 'id' ] : null )
        const versionPattern = new RegExp( spec[ 'versionPattern' ] )
        const share = ( value ) => typeof value === 'number' && value >= 0 && value <= 1
        const goalProblems = rules[ 'goals' ]
            .filter( ( goal ) => exact( goal, spec[ 'goalFields' ] ) === false || typeof goal[ 'id' ] !== 'string' || typeof goal[ 'minScore' ] !== 'number' || goal[ 'minScore' ] < 1 || goal[ 'minScore' ] > 5 )
            .map( ( goal ) => `goal ${ isObject( goal ) ? goal[ 'id' ] : '?' } needs ${ spec[ 'goalFields' ].join( ', ' ) } and a minScore from 1 to 5` )
        const chapterProblems = rules[ 'chapters' ]
            .filter( ( chapter ) => exact( chapter, spec[ 'chapterFields' ] ) === false || goalIds.includes( chapter[ 'goal' ] ) === false || typeof chapter[ 'maxPoints' ] !== 'number' || chapter[ 'maxPoints' ] <= 0 )
            .map( ( chapter ) => `chapter ${ isObject( chapter ) ? chapter[ 'id' ] : '?' } needs ${ spec[ 'chapterFields' ].join( ', ' ) }, a known goal and maxPoints above 0` )
        const metricProblems = rules[ 'metrics' ]
            .filter( ( metric ) => {
                const shape = exact( metric, spec[ 'metricFields' ] )
                const valid = shape
                    && typeof metric[ 'id' ] === 'string'
                    && chapterIds.includes( metric[ 'chapter' ] )
                    && spec[ 'marks' ].includes( metric[ 'mark' ] )
                    && spec[ 'stages' ].includes( metric[ 'stage' ] )
                    && Number.isInteger( metric[ 'measureRule' ] ) && Number.isInteger( metric[ 'scoreRule' ] )
                    && spec[ 'metricStates' ].includes( metric[ 'state' ] )
                    && typeof metric[ 'since' ] === 'string' && versionPattern.test( metric[ 'since' ] )
                if( valid === false ) { return true }
                const open = metric[ 'state' ] === 'observed' && metric[ 'threshold' ] === null && metric[ 'target' ] === null
                const bounds = open || ( share( metric[ 'threshold' ] ) && share( metric[ 'target' ] ) && metric[ 'threshold' ] <= metric[ 'target' ] )
                return bounds === false
            } )
            .map( ( metric ) => `metric ${ isObject( metric ) ? metric[ 'id' ] : '?' } needs ${ spec[ 'metricFields' ].join( ', ' ) } with a known chapter, mark, stage and state, and 0 <= threshold <= target <= 1 (both null only when observed)` )
        const versionProblems = rules[ 'versions' ]
            .filter( ( entry ) => exact( entry, spec[ 'versionFields' ] ) === false || typeof entry[ 'version' ] !== 'string' || versionPattern.test( entry[ 'version' ] ) === false || spec[ 'versionKinds' ].includes( entry[ 'kind' ] ) === false )
            .map( () => `versions entries need ${ spec[ 'versionFields' ].join( ', ' ) } with kind ${ spec[ 'versionKinds' ].join( ', ' ) }` )
        const newest = isObject( rules[ 'versions' ][ 0 ] ) && rules[ 'versions' ][ 0 ][ 'version' ] === version ? [] : [ `versions must start with the current version ${ version }` ]
        const doubled = [ goalIds, chapterIds, metricIds ]
            .flatMap( ( ids ) => ids.filter( ( id, position ) => ids.indexOf( id ) !== position ) )
            .map( ( id ) => `id '${ id }' is used twice` )
        const { problems: expectationProblems } = isObject( rules[ 'expectation' ] )
            ? Answer.schemaProblems( { 'schema': rules[ 'expectation' ], 'path': 'expectation' } )
            : { 'problems': [ 'expectation must be a JSON schema object' ] }
        const problems = goalProblems
            .concat( chapterProblems, metricProblems, versionProblems.slice( 0, 1 ), newest, doubled, expectationProblems )
        return { problems }
    }


    #hash( { entry } ) {
        const read = entry.files
            .slice()
            .sort()
            .map( ( file ) => {
                const { status, errors, content } = this.#environmentManager
                    .readPath( { 'path': join( entry.folder, file ), 'format': 'text' } )
                return { file, status, errors, content }
            } )
        const errors = read
            .filter( ( item ) => item.status === false )
            .flatMap( ( item ) => item.errors )
        if( errors.length > 0 ) { return { 'status': false, errors, 'sha256': null } }
        const hash = read
            .reduce( ( digest, item ) => digest.update( `${ item.file }\n${ item.content }\n` ), createHash( 'sha256' ) )
            .digest( 'hex' )
        return { 'status': true, 'errors': [], 'sha256': hash }
    }
}


export { Benchmarks }
