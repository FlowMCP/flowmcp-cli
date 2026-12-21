import { CacheEntry } from '../helpers/CacheEntry.mjs'


class Cache {
    static #profile = 'cache'
    static #metaKeys = [ 'expiresAt', 'fetchedAt', 'size', 'ttl' ]
    #environmentManager
    #codeManager


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        Object.freeze( this )
    }


    clear( { namespace } ) {
        const { status, errors, removed } = this.#environmentManager
            .remove( { 'profile': Cache.#profile, 'folder': namespace } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        if( namespace === null ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'CCH-S001', 'values': {} } )
            return { 'result': { 'codes': [ entry ], 'status': true } }
        }
        if( removed === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'CCH-E002', 'values': { namespace } } )
            return { 'result': { 'codes': [ entry ], 'status': false } }
        }
        const { entry } = this.#codeManager
            .entry( { 'code': 'CCH-S007', 'values': { namespace } } )
        return { 'result': { 'codes': [ entry ], 'status': true } }
    }


    status() {
        const { path } = this.#environmentManager
            .location( { 'name': 'cache', 'override': null } )
        const { text: cacheDir } = this.#environmentManager
            .display( { path } )
        const { status, errors, files } = this.#environmentManager
            .list( { 'profile': Cache.#profile, 'folder': null } )
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const now = Date.now()
        const read = files
            .map( ( file ) => {
                const { entry, skipped } = this.#readEntry( { file, now } )
                return { entry, skipped }
            } )
        const entries = read
            .filter( ( item ) => item.entry !== null )
            .map( ( item ) => item.entry )
        const skipped = read
            .filter( ( item ) => item.skipped !== null )
            .map( ( item ) => item.skipped )
        const { codes } = this.#statusCodes( { entries, skipped } )
        const totalSize = entries
            .reduce( ( sum, entry ) => {
                const next = sum + entry.size
                return next
            }, 0 )
        const result = { cacheDir, codes, entries, 'status': true, 'totalEntries': entries.length, totalSize }
        return { result }
    }


    #readEntry( { file, now } ) {
        const { status, errors, content } = this.#environmentManager
            .read( { 'profile': Cache.#profile, 'file': file.name } )
        if( status === false ) {
            const { entry } = this.#codeManager
                .wrap( { 'code': 'CCH-W004', 'values': { 'key': file.name }, 'cause': errors[ 0 ] } )
            return { 'entry': null, 'skipped': entry }
        }
        const { meta } = Cache
            .#metaOf( { content } )
        if( meta === null ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'CCH-W005', 'values': { 'key': file.name } } )
            return { 'entry': null, 'skipped': entry }
        }
        const { expired } = CacheEntry
            .isExpired( { meta, now } )
        const entry = { expired, 'expiresAt': meta[ 'expiresAt' ], 'fetchedAt': meta[ 'fetchedAt' ], 'key': file.name, 'size': file.size, 'ttl': meta[ 'ttl' ] }
        return { entry, 'skipped': null }
    }


    #statusCodes( { entries, skipped } ) {
        const empty = entries.length === 0 && skipped.length === 0
        const notes = empty
            ? [ this.#codeManager.entry( { 'code': 'CCH-I006', 'values': {} } ).entry ]
            : skipped
        const { entry: success } = this.#codeManager
            .entry( { 'code': 'CCH-S003', 'values': { 'count': entries.length } } )
        return { 'codes': notes.concat( [ success ] ) }
    }


    static #metaOf( { content } ) {
        const isObject = ( value ) => value !== null && typeof value === 'object' && Array.isArray( value ) === false
        if( isObject( content ) === false ) { return { 'meta': null } }
        const meta = content[ 'meta' ]
        if( isObject( meta ) === false ) { return { 'meta': null } }
        const complete = Cache.#metaKeys
            .every( ( key ) => Object.hasOwn( meta, key ) )
        if( complete === false ) { return { 'meta': null } }
        return { meta }
    }
}


export { Cache }
