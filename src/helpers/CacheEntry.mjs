import { createHash } from 'node:crypto'


class CacheEntry {
    static #hashLength = 12


    static create( { data, ttl, now } ) {
        const expiresAt = new Date( now + ttl * 1000 ).toISOString()
        const fetchedAt = new Date( now ).toISOString()
        const size = JSON.stringify( data ).length
        const entry = { data, 'meta': { expiresAt, fetchedAt, size, ttl } }
        return { entry }
    }


    static isExpired( { meta, now } ) {
        const expired = now >= new Date( meta[ 'expiresAt' ] ).getTime()
        return { expired }
    }


    static key( { namespace, routeName, userParams } ) {
        const names = Object
            .keys( userParams )
            .sort()
        if( names.length === 0 ) { return { 'key': `${ namespace }/${ routeName }.json` } }
        const sortedPairs = names
            .map( ( name ) => [ name, userParams[ name ] ] )
        const sorted = Object
            .fromEntries( sortedPairs )
        const hash = createHash( 'sha256' )
            .update( JSON.stringify( sorted ) )
            .digest( 'hex' )
            .slice( 0, CacheEntry.#hashLength )
        return { 'key': `${ namespace }/${ routeName }/${ hash }.json` }
    }
}


export { CacheEntry }
