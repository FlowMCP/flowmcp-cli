class Guard {
    static wrap( { target, crashCode, errorManager } ) {
        const convert = ( thrown ) => {
            const isEnvelope = thrown !== null && typeof thrown === 'object' && Object.hasOwn( thrown, 'answer' )
            if( isEnvelope ) { throw thrown }
            const reason = thrown instanceof Error ? thrown.message : String( thrown )
            return errorManager.fail( { 'findings': [ { 'code': crashCode, 'values': { reason } } ] } )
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
}


export { Guard }
