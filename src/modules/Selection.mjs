import { resolve } from 'node:path'

import { SelectionValidator } from 'flowmcp'

import { Schemas } from '../helpers/Schemas.mjs'


class Selection {
    static #parts = [ 'prompts', 'resources', 'skills', 'tools' ]
    static #noSlash = [ 'name', 'namespace' ]
    static #validatorCode = /^([A-Z]+\d*):\s*(.*)$/s
    #environmentManager
    #errorManager
    #schemas


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        this.#schemas = new Schemas( { errorManager, environmentManager } )
        Object.freeze( this )
    }


    async list() {
        const { status, errors, selections, skipped } = await this
            .#collect()
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        const summaries = selections
            .map( ( item ) => {
                const { summary } = this
                    .#summaryOf( { item } )
                return summary
            } )
        const result = { 'count': summaries.length, 'messages': skipped, 'selections': summaries, 'status': true }
        return { result }
    }


    async show( { name } ) {
        const { status, errors, selections, skipped } = await this
            .#collect()
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        const match = selections
            .find( ( item ) => {
                const { namespace, name: own } = item.selection
                const ids = [ `${ namespace }/selection/${ own }`, `${ namespace }/${ own }`, own ]
                return ids.includes( name )
            } )
        if( match === undefined ) {
            const { entry } = this.#errorManager
                .entry( { 'code': 'SLC-001', 'values': { name } } )
            return { 'result': { 'errors': [ entry ], 'messages': skipped, 'status': false } }
        }
        const { text: file } = this.#environmentManager
            .display( { 'path': match.filePath } )
        const result = { file, 'messages': skipped, 'selection': match.selection, 'source': match.source, 'status': true }
        return { result }
    }


    async validate( { path } ) {
        const { path: cwd } = this.#environmentManager
            .workingFolder()
        const filePath = resolve( cwd, path )
        const { text: file } = this.#environmentManager
            .display( { 'path': filePath } )
        const { status, errors, module } = await this.#schemas
            .importFile( { filePath, 'profile': 'schema' } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        if( module[ 'selection' ] === undefined || module[ 'selection' ] === null ) {
            const { entry } = this.#errorManager
                .entry( { 'code': 'SLC-002', 'values': { file } } )
            return { 'result': { 'errors': [ entry ], 'messages': [], 'status': false } }
        }
        const selection = module[ 'selection' ]
        const { errors: found } = SelectionValidator
            .validate( { selection } )
        const { entries: fromValidator } = this
            .#validatorEntries( { found } )
        const slashes = Selection.#noSlash
            .filter( ( field ) => typeof selection[ field ] === 'string' && selection[ field ].includes( '/' ) )
            .map( ( field ) => {
                const { entry } = this.#errorManager
                    .entry( { 'code': 'SLC-003', 'values': { field, 'value': selection[ field ] } } )
                return entry
            } )
        const all = fromValidator
            .concat( slashes )
        if( all.length === 0 ) { return { 'result': { file, 'messages': [], 'status': true } } }
        return { 'result': { 'errors': all, file, 'messages': [], 'status': false } }
    }


    async #collect() {
        return this.#schemas
            .selections()
    }


    #summaryOf( { item } ) {
        const { namespace, name, whenToUse } = item.selection
        const toolCount = Selection.#parts
            .map( ( part ) => item.selection[ part ] )
            .filter( ( value ) => Array.isArray( value ) )
            .reduce( ( sum, value ) => sum + value.length, 0 )
        const { text: file } = this.#environmentManager
            .display( { 'path': item.filePath } )
        const summary = { file, name, namespace, 'source': item.source, toolCount, 'whenToUse': typeof whenToUse === 'string' ? whenToUse : null }
        return { summary }
    }


    #validatorEntries( { found } ) {
        if( found.length === 0 ) { return { 'entries': [] } }
        const texts = found
            .map( ( problem ) => typeof problem === 'string' ? problem : String( problem[ 'message' ] ) )
        const uncoded = texts
            .filter( ( text ) => text.match( Selection.#validatorCode ) === null )
        const reason = uncoded.length === 0 ? `${ texts.length } problem(s) from the core validator` : uncoded.join( '; ' )
        const { entry: own } = this.#errorManager
            .entry( { 'code': 'SLC-004', 'values': { reason } } )
        const foreign = texts
            .map( ( text ) => {
                const match = text.match( Selection.#validatorCode )
                if( match === null ) { return null }
                const { entry } = this.#errorManager
                    .foreignEntry( { 'code': match[ 1 ], 'fix': null, 'text': `${ match[ 1 ] }: ${ match[ 2 ] }` } )
                return entry
            } )
            .filter( ( entry ) => entry !== null )
        return { 'entries': [ own ].concat( foreign ) }
    }
}


export { Selection }
