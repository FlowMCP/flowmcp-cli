import { CacheEntry } from '../helpers/CacheEntry.mjs'


class Cache {
    static #profile = 'cache'
    static #metaKeys = [ 'expiresAt', 'fetchedAt', 'size', 'ttl' ]
    #environmentManager
    #errorManager


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        Object.freeze( this )
    }


    clear( { namespace } ) {
        const { status, errors, removed } = this.#environmentManager
            .remove( { 'profile': Cache.#profile, 'folder': namespace } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        if( namespace === null ) {
            const { text } = this.#errorManager
                .message( { 'key': 'cache.clearedAll', 'values': {} } )
            return { 'result': { 'messages': [ text ], 'status': true } }
        }
        if( removed === false ) {
            const { entry } = this.#errorManager
                .entry( { 'code': 'CCH-002', 'values': { namespace } } )
            return { 'result': { 'errors': [ entry ], 'messages': [], 'status': false } }
        }
        const { text } = this.#errorManager
            .message( { 'key': 'cache.cleared', 'values': { namespace } } )
        return { 'result': { 'messages': [ text ], 'status': true } }
    }


    status() {
        const { path } = this.#environmentManager
            .location( { 'name': 'cache', 'override': null } )
        const { text: cacheDir } = this.#environmentManager
            .display( { path } )
        const { status, errors, files } = this.#environmentManager
            .list( { 'profile': Cache.#profile, 'folder': null } )
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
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
        const { messages } = this.#statusMessages( { entries, skipped } )
        const totalSize = entries
            .reduce( ( sum, entry ) => {
                const next = sum + entry.size
                return next
            }, 0 )
        const result = { cacheDir, entries, messages, 'status': true, 'totalEntries': entries.length, totalSize }
        return { result }
    }


    #readEntry( { file, now } ) {
        const { status, errors, content } = this.#environmentManager
            .read( { 'profile': Cache.#profile, 'file': file.name } )
        if( status === false ) {
            const { text } = this.#errorManager
                .message( { 'key': 'cache.skippedUnreadable', 'values': { 'key': file.name, 'reason': errors[ 0 ].text } } )
            return { 'entry': null, 'skipped': text }
        }
        const { meta } = Cache
            .#metaOf( { content } )
        if( meta === null ) {
            const { text } = this.#errorManager
                .message( { 'key': 'cache.skippedNoMeta', 'values': { 'key': file.name } } )
            return { 'entry': null, 'skipped': text }
        }
        const { expired } = CacheEntry
            .isExpired( { meta, now } )
        const entry = { expired, 'expiresAt': meta[ 'expiresAt' ], 'fetchedAt': meta[ 'fetchedAt' ], 'key': file.name, 'size': file.size, 'ttl': meta[ 'ttl' ] }
        return { entry, 'skipped': null }
    }


    #statusMessages( { entries, skipped } ) {
        if( entries.length > 0 || skipped.length > 0 ) {
            return { 'messages': skipped }
        }
        const { text } = this.#errorManager
            .message( { 'key': 'cache.empty', 'values': {} } )
        return { 'messages': [ text ] }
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
