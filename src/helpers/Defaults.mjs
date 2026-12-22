class Defaults {
    static of( { source, defaults } ) {
        const given = Object
            .keys( defaults )
            .filter( ( key ) => source !== null && typeof source === 'object' && Object.hasOwn( source, key ) && source[ key ] !== undefined )
            .map( ( key ) => [ key, source[ key ] ] )
        const picked = Object
            .assign( structuredClone( defaults ), Object.fromEntries( given ) )
        return picked
    }
}


export { Defaults }
