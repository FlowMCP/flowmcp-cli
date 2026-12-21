import { LibraryLoader } from 'flowmcp'

import { Schemas } from '../helpers/Schemas.mjs'
import { Tokens } from '../workflow/Tokens.mjs'


class Doctor {
    #environmentManager
    #codeManager
    #schemas


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    async run() {
        const { check: folders } = this
            .#folders()
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) {
            const { check: load } = this
                .#check( { 'name': 'schema-load', 'kind': 'E', 'ok': false, 'code': 'DOC-E004', 'key': 'doctor.loadFailed', 'values': { 'reason': errors[ 0 ].text }, 'items': [] } )
            return this.#result( { 'checks': [ folders, load ], 'fix': null } )
        }
        const loaded = schemas
            .filter( ( schema ) => schema.loaded === true )
        const { check: load } = this
            .#loadCheck( { schemas, loaded } )
        const { check: lists } = await this
            .#listsCheck( { loaded } )
        const { check: libraries, missing, binding } = await this
            .#librariesCheck( { loaded } )
        const { check: keys } = this
            .#keysCheck( { loaded } )
        const { check: version } = this
            .#versionCheck()
        const { fix } = this
            .#fix( { missing, binding } )
        return this.#result( { 'checks': [ folders, load, lists, libraries, keys, version ], fix } )
    }


    summary( { result } ) {
        const mark = ( check ) => check.ok === true ? '✓' : check.kind === 'E' ? '✗' : '–'
        const lines = result.checks
            .map( ( check ) => {
                const code = check.code === null ? '' : ` [${ check.code }]`
                return `  ${ mark( check ) } ${ check.check }${ code }: ${ check.detail }`
            } )
        const { text: head } = this.#codeManager
            .message( { 'key': 'doctor.head', 'values': { 'cli': result.cli, 'verdict': result.status === true ? 'healthy' : 'has errors' } } )
        const { text: foot } = this.#codeManager
            .message( { 'key': 'doctor.foot', 'values': { 'passed': result.counts.passed, 'checks': result.counts.checks, 'errors': result.counts.errors, 'info': result.counts.info } } )
        const fix = result.fix === null ? [] : [ `  → ${ result.fix }` ]
        const summary = [ '', head ]
            .concat( lines, [ foot ], fix, [ '' ] )
            .join( '\n' )
        return { summary }
    }


    #check( { name, kind, ok, code, key, values, items } ) {
        const { text: detail } = this.#codeManager
            .message( { key, values } )
        const shown = ok === true ? null : this.#codeManager.full( { code } ).code
        return { 'check': { 'check': name, 'code': shown, detail, items, kind, ok } }
    }


    #fix( { missing, binding } ) {
        const { path } = this.#environmentManager
            .location( { 'name': 'allowedLibraries', 'override': null } )
        const { text: folder } = this.#environmentManager
            .display( { path } )
        const wanted = []
            .concat( missing.length > 0 ? [ { 'key': 'doctor.installHint', 'values': { folder, 'libraries': missing.join( ' ' ) } } ] : [] )
            .concat( binding.length > 0 ? [ { 'key': 'doctor.rebuildHint', 'values': { 'libraries': binding.join( ' ' ) } } ] : [] )
        const hints = wanted
            .map( ( { key, values } ) => {
                const { text } = this.#codeManager
                    .message( { key, values } )
                return text
            } )
        return { 'fix': hints.length === 0 ? null : hints.join( ' | ' ) }
    }


    #folders() {
        const { status, errors, sources } = this.#environmentManager
            .schemaSources()
        if( status === false ) {
            const items = errors
                .map( ( entry ) => entry.text )
            return this.#check( { 'name': 'config-single-source', 'kind': 'E', 'ok': false, 'code': 'DOC-E001', 'key': 'doctor.foldersInvalid', 'values': { 'count': items.length }, items } )
        }
        if( sources.length === 0 ) {
            return this.#check( { 'name': 'config-single-source', 'kind': 'E', 'ok': false, 'code': 'DOC-E002', 'key': 'doctor.foldersEmpty', 'values': {}, 'items': [] } )
        }
        const missing = sources
            .filter( ( source ) => {
                const { exists } = this.#environmentManager
                    .exists( { 'path': source.path } )
                return exists === false
            } )
            .map( ( source ) => {
                const { text } = this.#environmentManager
                    .display( { 'path': source.path } )
                return `${ source.name } -> ${ text }`
            } )
        if( missing.length > 0 ) {
            return this.#check( { 'name': 'config-single-source', 'kind': 'E', 'ok': false, 'code': 'DOC-E003', 'key': 'doctor.foldersMissing', 'values': { 'count': missing.length }, 'items': missing } )
        }
        return this.#check( { 'name': 'config-single-source', 'kind': 'E', 'ok': true, 'code': null, 'key': 'doctor.foldersOk', 'values': { 'count': sources.length }, 'items': [] } )
    }


    #keysCheck( { loaded } ) {
        const required = loaded
            .flatMap( ( schema ) => Array.isArray( schema.main[ 'requiredServerParams' ] ) ? schema.main[ 'requiredServerParams' ] : [] )
            .filter( ( key, index, all ) => all.indexOf( key ) === index )
            .sort()
        const { status, errors, missing: absent } = this.#environmentManager
            .serverParams( { required } )
        const { names: stored } = Tokens
            .storedNamesOf( { 'environmentManager': this.#environmentManager } )
        const missing = absent
            .filter( ( name ) => stored.includes( name ) === false )
        if( status === false ) {
            const items = errors
                .map( ( entry ) => entry.text )
            return this.#check( { 'name': 'key-coverage', 'kind': 'I', 'ok': false, 'code': 'DOC-I008', 'key': 'doctor.keysUnreadable', 'values': {}, items } )
        }
        if( missing.length > 0 ) {
            return this.#check( { 'name': 'key-coverage', 'kind': 'I', 'ok': false, 'code': 'DOC-I008', 'key': 'doctor.keysMissing', 'values': { 'missing': missing.length, 'total': required.length }, 'items': missing } )
        }
        return this.#check( { 'name': 'key-coverage', 'kind': 'I', 'ok': true, 'code': null, 'key': 'doctor.keysOk', 'values': { 'total': required.length }, 'items': [] } )
    }


    async #librariesCheck( { loaded } ) {
        const { path: base } = this.#environmentManager
            .location( { 'name': 'allowedLibraries', 'override': null } )
        const probed = await loaded
            .filter( ( schema ) => Array.isArray( schema.main[ 'requiredLibraries' ] ) && schema.main[ 'requiredLibraries' ].length > 0 )
            .reduce( ( promise, schema ) => promise.then( async ( done ) => {
                const { notInstalled, loadFailed } = await LibraryLoader
                    .probe( { 'requiredLibraries': schema.main[ 'requiredLibraries' ], 'resolveBases': [ base ] } )
                const namespace = schema.main[ 'namespace' ]
                const items = notInstalled
                    .map( ( lib ) => `${ namespace }: LIB-001 ${ lib }` )
                    .concat( loadFailed.map( ( entry ) => `${ namespace }: LIB-BINDING ${ entry[ 'lib' ] }` ) )
                return {
                    'binding': done.binding.concat( loadFailed.map( ( entry ) => entry[ 'lib' ] ) ),
                    'items': done.items.concat( items ),
                    'missing': done.missing.concat( notInstalled )
                }
            } ), Promise.resolve( { 'binding': [], 'items': [], 'missing': [] } ) )
        const unique = ( list ) => list
            .filter( ( item, index, all ) => all.indexOf( item ) === index )
        const missing = unique( probed.missing )
        const binding = unique( probed.binding )
        if( probed.items.length === 0 ) {
            const { check } = this
                .#check( { 'name': 'module-present', 'kind': 'E', 'ok': true, 'code': null, 'key': 'doctor.librariesOk', 'values': {}, 'items': [] } )
            return { check, missing, binding }
        }
        const code = missing.length > 0 ? 'DOC-E006' : 'DOC-E007'
        const { check } = this
            .#check( { 'name': 'module-present', 'kind': 'E', 'ok': false, code, 'key': 'doctor.librariesFailed', 'values': { 'count': probed.items.length }, 'items': probed.items } )
        return { check, missing, binding }
    }


    async #listsCheck( { loaded } ) {
        const items = await loaded
            .filter( ( schema ) => Array.isArray( schema.main[ 'sharedLists' ] ) && schema.main[ 'sharedLists' ].length > 0 )
            .reduce( ( promise, schema ) => promise.then( async ( done ) => {
                const { status, errors, sharedLists } = await this.#schemas
                    .sharedLists( { 'main': schema.main, 'listsFolder': schema.listsFolder } )
                const namespace = schema.main[ 'namespace' ]
                if( status === false ) { return done.concat( [ `${ namespace }: ${ errors[ 0 ].text }` ] ) }
                if( Object.keys( sharedLists ).length === 0 ) { return done.concat( [ `${ namespace }: resolved empty` ] ) }
                return done
            } ), Promise.resolve( [] ) )
        if( items.length === 0 ) {
            return this.#check( { 'name': 'shared-list-resolve', 'kind': 'E', 'ok': true, 'code': null, 'key': 'doctor.listsOk', 'values': {}, 'items': [] } )
        }
        return this.#check( { 'name': 'shared-list-resolve', 'kind': 'E', 'ok': false, 'code': 'DOC-E005', 'key': 'doctor.listsFailed', 'values': { 'count': items.length }, items } )
    }


    #loadCheck( { schemas, loaded } ) {
        const { status, sources } = this.#environmentManager
            .schemaSources()
        const folders = status === true ? sources.length : 0
        const items = schemas
            .filter( ( schema ) => schema.loaded === false )
            .map( ( schema ) => schema.errors[ 0 ].text )
        return this.#check( { 'name': 'schema-load', 'kind': 'E', 'ok': loaded.length > 0, 'code': 'DOC-E004', 'key': 'doctor.loaded', 'values': { 'count': loaded.length, 'failed': items.length, folders }, items } )
    }


    #result( { checks, fix } ) {
        const { name, version } = this.#environmentManager
            .cli()
        const errors = checks
            .filter( ( check ) => check.ok === false && check.kind === 'E' )
            .length
        const info = checks
            .filter( ( check ) => check.ok === false && check.kind !== 'E' )
            .length
        const passed = checks
            .filter( ( check ) => check.ok === true )
            .length
        const { entry } = errors === 0
            ? this.#codeManager.entry( { 'code': 'DOC-S010', 'values': { passed, 'checks': checks.length } } )
            : this.#codeManager.entry( { 'code': 'DOC-E009', 'values': { errors } } )
        const failedChecks = checks
            .filter( ( check ) => check.ok === false )
            .map( ( check ) => ( { 'code': check.code, 'kind': check.kind, 'text': `${ check.code }: ${ check.detail }`, 'fix': null, 'cause': null } ) )
        const result = { checks, 'cli': `${ name }@${ version }`, 'codes': failedChecks.concat( [ entry ] ), 'counts': { 'checks': checks.length, errors, info, passed }, fix, 'status': errors === 0 }
        return { result }
    }


    #versionCheck() {
        const { name, version } = this.#environmentManager
            .cli()
        return this.#check( { 'name': 'cli-version', 'kind': 'I', 'ok': true, 'code': null, 'key': 'doctor.version', 'values': { 'cli': `${ name }@${ version }` }, 'items': [] } )
    }
}


export { Doctor }
