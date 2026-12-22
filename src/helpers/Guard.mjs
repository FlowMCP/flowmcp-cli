class Guard {
    static wrap( { target, crashCode, codeManager, owners } ) {
        const convert = ( thrown ) => {
            const isEnvelope = thrown !== null && typeof thrown === 'object' && Object.hasOwn( thrown, 'answer' )
            if( isEnvelope ) { throw thrown }
            const reason = thrown instanceof Error ? thrown.message : String( thrown )
            const { code } = Guard
                .ownerOf( { thrown, owners, crashCode } )
            return codeManager.fail( { 'findings': [ { code, 'values': { reason } } ] } )
        }
        const instance = new Proxy( target, {
            'get': ( object, name ) => {
                const value = Reflect.get( object, name )
                if( typeof value !== 'function' ) { return value }
                const guarded = ( payload ) => {
                    try {
                        const answer = value.call( object, payload )
                        if( answer instanceof Promise === false ) { return answer }
                        return answer.catch( convert )
                    } catch( thrown ) {
                        return convert( thrown )
                    }
                }
                return guarded
            }
        } )
        return { instance }
    }


    static ownerOf( { thrown, owners, crashCode } ) {
        const stack = thrown instanceof Error && typeof thrown.stack === 'string' ? thrown.stack : ''
        const frame = stack
            .split( '\n' )
            .find( ( line ) => line.includes( 'file://' ) )
        if( frame === undefined ) { return { 'code': crashCode } }
        const owner = Object
            .keys( owners )
            .find( ( file ) => frame.includes( `/src/${ file }:` ) )
        if( owner === undefined ) { return { 'code': crashCode } }
        return { 'code': owners[ owner ] }
    }
}


export { Guard }
