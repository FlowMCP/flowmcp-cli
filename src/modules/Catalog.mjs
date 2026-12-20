import { basename, join, normalize, relative, sep } from 'node:path'

import { catalogConfig } from '../config/catalog.mjs'
import { Schemas } from '../helpers/Schemas.mjs'
import { Tools } from '../helpers/Tools.mjs'


class Catalog {
    static #parts = [ [ 'shared', 'file', 'CAT-003' ], [ 'schemas', 'file', 'CAT-004' ], [ 'agents', 'manifest', 'CAT-005' ] ]
    #environmentManager
    #errorManager
    #schemas


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        this.#schemas = new Schemas( { errorManager, environmentManager } )
        Object.freeze( this )
    }


    catalogSources() {
        const { status, errors, sources } = this.#environmentManager
            .schemaSources()
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        const shown = sources
            .map( ( source ) => {
                const { text: path } = this.#environmentManager
                    .display( { 'path': source.path } )
                return { 'name': source.name, path }
            } )
        return { 'result': { 'count': shown.length, 'messages': [], 'sources': shown, 'status': true } }
    }


    async generateCatalog() {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        const loaded = schemas
            .filter( ( schema ) => schema.loaded === true )
        const tools = loaded
            .flatMap( ( schema ) => {
                const { entries } = Tools
                    .entries( { schema } )
                return entries
            } )
        const tagPairs = loaded
            .map( ( schema ) => [ schema.main[ 'namespace' ], Array.isArray( schema.main[ 'tags' ] ) ? schema.main[ 'tags' ] : [] ] )
            .reverse()
        const tagsByNamespace = Object
            .fromEntries( tagPairs )
        const { text: untagged } = this.#errorManager
            .message( { 'key': 'catalog.untagged', 'values': {} } )
        const { rows } = Catalog
            .#rows( { tools, tagsByNamespace, untagged } )
        const { text: heading } = this.#errorManager
            .message( { 'key': 'catalog.heading', 'values': { 'tools': tools.length, 'groups': rows.length } } )
        const { text: hint } = this.#errorManager
            .message( { 'key': 'catalog.searchHint', 'values': {} } )
        const { text: header } = this.#errorManager
            .message( { 'key': 'catalog.tableHeader', 'values': {} } )
        const lines = rows
            .map( ( row ) => `| ${ row.name } | ${ row.toolCount } | ${ row.topNamespaces.join( ', ' ) } |` )
        const content = [ heading, hint, '', header, '|-----|:-----:|----------------|' ]
            .concat( lines, [ '' ] )
            .join( '\n' )
        const { status: written, errors: writeErrors, path } = this.#environmentManager
            .write( { 'profile': 'catalogFile', 'file': null, content } )
        if( written === false ) { return { 'result': { 'errors': writeErrors, 'messages': [], 'status': false } } }
        const { text: shownPath } = this.#environmentManager
            .display( { path } )
        const result = { content, 'groups': rows.length, 'messages': [], 'path': shownPath, 'status': true, 'tokenEstimate': Math.ceil( content.length / 4 ), 'totalTools': tools.length }
        return { result }
    }


    validateCatalog( { catalogDir } ) {
        const folder = basename( catalogDir )
        const { status, errors: readErrors, content, path: root } = this.#environmentManager
            .readPath( { 'path': join( catalogDir, 'registry.json' ), 'format': 'json' } )
        if( status === false ) {
            const { entry } = this.#errorManager
                .entry( { 'code': 'CAT-001', 'values': { folder, 'reason': readErrors[ 0 ].text } } )
            return { 'result': { 'errors': [ entry ], 'messages': [], 'status': false } }
        }
        const base = root.slice( 0, root.length - 'registry.json'.length )
        const { problems: fieldProblems } = Catalog
            .#fieldProblems( { content } )
        const nameProblems = content[ 'name' ] === folder ? [] : [ { 'code': 'CAT-002', 'values': { 'name': String( content[ 'name' ] ), folder } } ]
        const fileProblems = Catalog.#parts
            .flatMap( ( [ key, field, code ] ) => {
                const items = Array.isArray( content[ key ] ) ? content[ key ] : []
                return items
                    .filter( ( item ) => {
                        if( typeof item[ field ] !== 'string' ) { return true }
                        const { exists } = this.#environmentManager
                            .exists( { 'path': join( base, item[ field ] ) } )
                        return exists === false
                    } )
                    .map( ( item ) => ( { code, 'values': { 'file': String( item[ field ] ) } } ) )
            } )
        const version = typeof content[ 'schemaSpec' ] === 'string' ? content[ 'schemaSpec' ] : ''
        const versionProblems = catalogConfig.specVersions.includes( version ) ? [] : [ { 'code': 'CAT-007', 'values': { version, 'allowed': catalogConfig.specVersions.join( ', ' ) } } ]
        const errors = fieldProblems
            .concat( nameProblems, fileProblems, versionProblems )
            .map( ( { code, values } ) => {
                const { entry } = this.#errorManager
                    .entry( { code, values } )
                return entry
            } )
        const { status: listed, errors: listErrors, orphans } = this
            .#orphans( { base, content } )
        if( listed === false ) { return { 'result': { 'errors': listErrors, 'messages': [], 'status': false } } }
        const messages = orphans
            .map( ( file ) => {
                const { text } = this.#errorManager
                    .text( { 'code': 'CAT-006', 'values': { file } } )
                return text
            } )
        const count = ( key ) => Array.isArray( content[ key ] ) ? content[ key ].length : 0
        const result = {
            'catalog': typeof content[ 'name' ] === 'string' ? content[ 'name' ] : folder,
            'counts': { 'agents': count( 'agents' ), 'orphans': orphans.length, 'schemas': count( 'schemas' ), 'shared': count( 'shared' ) },
            messages, 'schemaSpec': version, 'status': errors.length === 0
        }
        if( errors.length > 0 ) { result[ 'errors' ] = errors }
        return { result }
    }


    #orphans( { base, content } ) {
        const listedFiles = Catalog.#parts
            .concat( [ [ 'selections', 'file', null ] ] )
            .flatMap( ( [ key ] ) => Array.isArray( content[ key ] ) ? content[ key ] : [] )
            .flatMap( ( item ) => [ item[ 'file' ], item[ 'manifest' ] ] )
            .filter( ( file ) => typeof file === 'string' )
            .map( ( file ) => normalize( file ) )
        const { status, errors, files } = this.#environmentManager
            .inputFiles( { 'path': base, 'extensions': [ '.mjs' ], 'recursive': true } )
        if( status === false ) { return { status, errors, 'orphans': [] } }
        const orphans = files
            .map( ( file ) => relative( base, file ) )
            .filter( ( file ) => {
                const segments = file.split( sep )
                const inScope = catalogConfig.orphanFolders.includes( segments[ 0 ] )
                const skipped = segments.some( ( segment ) => catalogConfig.orphanSkip.includes( segment ) )
                return inScope === true && skipped === false && listedFiles.includes( file ) === false
            } )
        return { 'status': true, 'errors': [], orphans }
    }


    static #fieldProblems( { content } ) {
        const problems = catalogConfig.requiredFields
            .filter( ( [ field, type ] ) => type === 'array' ? Array.isArray( content[ field ] ) === false : typeof content[ field ] !== type )
            .map( ( [ field, type ] ) => ( { 'code': 'CAT-008', 'values': { field, type } } ) )
        return { problems }
    }


    static #rows( { tools, tagsByNamespace, untagged } ) {
        const groups = tools
            .reduce( ( acc, tool ) => {
                const tags = tagsByNamespace[ tool.namespace ]
                const names = tags.length > 0 ? tags : [ untagged ]
                names
                    .forEach( ( name ) => {
                        const namespaces = Object.hasOwn( acc, name ) ? acc[ name ] : []
                        acc[ name ] = namespaces.concat( [ tool.namespace ] )
                    } )
                return acc
            }, {} )
        const rows = Object
            .entries( groups )
            .map( ( [ name, namespaces ] ) => {
                const counts = namespaces
                    .reduce( ( acc, namespace ) => {
                        acc[ namespace ] = Object.hasOwn( acc, namespace ) ? acc[ namespace ] + 1 : 1
                        return acc
                    }, {} )
                const topNamespaces = Object
                    .entries( counts )
                    .sort( ( a, b ) => Catalog.#order( { 'left': [ a[ 1 ], a[ 0 ] ], 'right': [ b[ 1 ], b[ 0 ] ] } ) )
                    .slice( 0, catalogConfig.topNamespaces )
                    .map( ( [ namespace ] ) => `${ namespace }-*` )
                return { name, topNamespaces, 'toolCount': namespaces.length }
            } )
            .sort( ( a, b ) => Catalog.#order( { 'left': [ a.toolCount, a.name ], 'right': [ b.toolCount, b.name ] } ) )
        return { rows }
    }


    static #order( { left, right } ) {
        const [ leftCount, leftName ] = left
        const [ rightCount, rightName ] = right
        if( leftCount !== rightCount ) { return rightCount - leftCount }
        return leftName.localeCompare( rightName )
    }
}


export { Catalog }
