class References {
    static #pattern = /\{\{(input|cache|param):([^}]+)\}\}/g
    static #whole = /^\{\{(input|cache|param):([^}]+)\}\}$/


    static resolve( { value, scope } ) {
        const missing = []
        const resolved = References
            .#walk( { value, scope, missing } )
        return { 'value': resolved, 'missing': Array.from( new Set( missing ) ) }
    }


    static lookup( { reference, scope } ) {
        const match = reference.match( /^(input|cache|param):(.+)$/ )
        if( match === null ) { return { 'found': false, 'value': null } }
        const [ , source, rest ] = match
        if( source === 'cache' ) {
            const [ stepId, path ] = rest.split( ':' )
            if( Object.hasOwn( scope.cache, stepId ) === false ) { return { 'found': false, 'value': null } }
            return References.#path( { 'root': scope.cache[ stepId ], 'path': path === undefined ? '' : path } )
        }
        return References
            .#path( { 'root': scope[ source ], 'path': rest } )
    }


    static #walk( { value, scope, missing } ) {
        if( typeof value === 'string' ) { return References.#string( { value, scope, missing } ) }
        if( Array.isArray( value ) ) { return value.map( ( item ) => References.#walk( { 'value': item, scope, missing } ) ) }
        if( value === null || typeof value !== 'object' ) { return value }
        const pairs = Object
            .entries( value )
            .map( ( [ key, item ] ) => [ key, References.#walk( { 'value': item, scope, missing } ) ] )
        return Object
            .fromEntries( pairs )
    }


    static #string( { value, scope, missing } ) {
        const whole = value.match( References.#whole )
        if( whole !== null ) {
            const { found, value: raw } = References
                .lookup( { 'reference': `${ whole[ 1 ] }:${ whole[ 2 ] }`, scope } )
            if( found === false ) { missing.push( `${ whole[ 1 ] }:${ whole[ 2 ] }` ) }
            return found ? raw : null
        }
        return value
            .replace( References.#pattern, ( text, source, rest ) => {
                const { found, value: raw } = References
                    .lookup( { 'reference': `${ source }:${ rest }`, scope } )
                if( found === false ) {
                    missing.push( `${ source }:${ rest }` )
                    return text
                }
                return typeof raw === 'string' ? raw : JSON.stringify( raw )
            } )
    }


    static #path( { root, path } ) {
        const parts = path === '' ? [] : path.split( '.' )
        const walked = parts
            .reduce( ( current, part ) => {
                if( current.found === false ) { return current }
                const holder = current.value
                const usable = holder !== null && typeof holder === 'object' && Object.hasOwn( holder, part )
                if( usable === false ) { return { 'found': false, 'value': null } }
                return { 'found': true, 'value': holder[ part ] }
            }, { 'found': root !== undefined && root !== null, 'value': root } )
        return walked
    }
}


export { References }
