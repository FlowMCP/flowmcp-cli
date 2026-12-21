import { resolve } from 'node:path'

import { SelectionValidator } from 'flowmcp'

import { Schemas } from '../helpers/Schemas.mjs'


class Selection {
    static #parts = [ 'prompts', 'resources', 'skills', 'tools' ]
    static #noSlash = [ 'name', 'namespace' ]
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async list() {
        const { status, errors, selections, skipped } = await this
            .#collect()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const summaries = selections
            .map( ( item ) => {
                const { summary } = this
                    .#summaryOf( { item } )
                return summary
            } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'SLC-S007', 'values': { 'count': summaries.length } } )
        const result = { 'codes': skipped.concat( [ entry ] ), 'count': summaries.length, 'selections': summaries, 'status': true }
        return { result }
    }


    async show( { name } ) {
        const { status, errors, selections, skipped } = await this
            .#collect()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const match = selections
            .find( ( item ) => {
                const { namespace, name: own } = item.selection
                const ids = [ `${ namespace }/selection/${ own }`, `${ namespace }/${ own }`, own ]
                return ids.includes( name )
            } )
        if( match === undefined ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'SLC-E001', 'values': { name } } )
            return { 'result': { 'codes': skipped.concat( [ entry ] ), 'status': false } }
        }
        const { text: file } = this.#environmentManager
            .display( { 'path': match.filePath } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'SLC-S008', 'values': { name } } )
        const result = { 'codes': skipped.concat( [ entry ] ), file, 'selection': match.selection, 'source': match.source, 'status': true }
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
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        if( module[ 'selection' ] === undefined || module[ 'selection' ] === null ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'SLC-E002', 'values': { file } } )
            return { 'result': { 'codes': [ entry ], 'status': false } }
        }
        const selection = module[ 'selection' ]
        const { errors: found } = SelectionValidator
            .validate( { selection } )
        const { entries: fromValidator } = this
            .#validatorEntries( { found } )
        const slashes = Selection.#noSlash
            .filter( ( field ) => typeof selection[ field ] === 'string' && selection[ field ].includes( '/' ) )
            .map( ( field ) => {
                const { entry } = this.#codeManager
                    .entry( { 'code': 'SLC-E003', 'values': { field, 'value': selection[ field ] } } )
                return entry
            } )
        const all = fromValidator
            .concat( slashes )
        if( all.length === 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'SLC-S009', 'values': { file } } )
            return { 'result': { 'codes': [ entry ], file, 'status': true } }
        }
        return { 'result': { 'codes': all, file, 'status': false } }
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
        const reason = found
            .map( ( problem ) => typeof problem === 'string' ? problem : String( problem[ 'message' ] ) )
            .join( '; ' )
        const { entry } = this.#codeManager
            .entry( { 'code': 'SLC-E004', 'values': { reason } } )
        return { 'entries': [ entry ] }
    }
}


export { Selection }
