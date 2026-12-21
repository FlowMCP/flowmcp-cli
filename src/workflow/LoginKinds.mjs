import { workflowConfig } from '../config/workflow.mjs'
import { Kinds } from './Kinds.mjs'
import { OAuth } from './OAuth.mjs'


class LoginKinds {
    static async receive( { context } ) {
        const { step, definition } = context
        const { name: login, params } = definition[ 'login' ]
        const { status: s1, finding: f1, values } = context.tokens
            .envValues( { 'references': [ params[ 'clientId' ] ], login } )
        if( s1 === false ) { return LoginKinds.#fail( f1 ) }
        const [ clientId ] = values
        const { verifier, challenge } = OAuth
            .pkce()
        const { state } = OAuth
            .randomState()
        const port = params[ 'port' ] === null ? 0 : params[ 'port' ]
        const { listening, outcome } = OAuth
            .listen( {
                port, 'route': step[ 'route' ], state,
                'timeoutMs': params[ 'receiveSeconds' ] * 1000,
                'shouldStop': () => context.cancelled(),
                'pollMs': workflowConfig[ 'timing' ][ 'pollMs' ]
            } )
        const opened = await listening
        if( opened.status === false ) { return LoginKinds.#fail( { 'code': 'OAU-E006', 'values': { login, 'reason': opened.reason } } ) }
        const redirectUri = params[ 'redirect' ] === 'https' ? params[ 'redirectUrl' ] : `http://127.0.0.1:${ opened.port }${ step[ 'route' ] }`
        const { url } = OAuth
            .authorizeUrl( { 'authorizeUrl': params[ 'authorizeUrl' ], clientId, redirectUri, 'scopes': params[ 'scopes' ], state, 'challenge': params[ 'pkce' ] === 'S256' ? challenge : null, 'quirks': params[ 'quirks' ] } )
        const deadline = new Date( context.now().getTime() + params[ 'receiveSeconds' ] * 1000 ).toISOString()
        const { actionId } = context
            .openAction( { 'kind': 'login', 'target': login, 'details': { url, 'port': opened.port, 'route': step[ 'route' ] }, deadline, 'onOpen': null } )
        const received = await outcome
        context.closeAction( { actionId } )
        const waited = { 'status': received.status === 'code' || received.status === 'error' ? 'done' : received.status, 'value': null }
        const { finding } = Kinds
            .waitFinding( { waited, 'step': step[ 'id' ], actionId, context } )
        if( finding !== null ) { return LoginKinds.#fail( finding ) }
        if( received.status === 'error' ) { return LoginKinds.#fail( { 'code': 'OAU-E007', 'values': { login, 'error': received.error } } ) }
        context.slots.set( 'code', received.code )
        context.slots.set( 'verifier', verifier )
        context.slots.set( 'redirectUri', redirectUri )
        return { 'status': true, 'output': { 'received': true, 'port': opened.port } }
    }


    static async exchange( { context } ) {
        const { definition, environmentManager } = context
        const { name: login, params } = definition[ 'login' ]
        const { status: s1, finding: f1, values } = context.tokens
            .envValues( { 'references': [ params[ 'clientId' ], params[ 'clientSecret' ] ], login } )
        if( s1 === false ) { return LoginKinds.#fail( f1 ) }
        const [ clientId, clientSecret ] = values
        if( clientSecret !== null ) { context.redactor.add( { 'name': 'CLIENT_SECRET', 'value': clientSecret } ) }
        const form = Object
            .assign( { 'grant_type': 'authorization_code', 'code': context.slots.get( 'code' ), 'redirect_uri': context.slots.get( 'redirectUri' ) }, params[ 'pkce' ] === 'S256' ? { 'code_verifier': context.slots.get( 'verifier' ) } : {} )
        const { value: timeout } = environmentManager
            .requestTimeout()
        const { status, token, reason } = await OAuth
            .token( { 'tokenUrl': params[ 'tokenUrl' ], form, 'clientAuth': params[ 'clientAuth' ], clientId, clientSecret, 'timeoutMs': timeout } )
        context.slots.delete( 'code' )
        context.slots.delete( 'verifier' )
        if( status === false ) { return LoginKinds.#fail( { 'code': 'OAU-E008', 'values': { login, reason } } ) }
        context.redactor.add( { 'name': params[ 'provides' ], 'value': token.access } )
        context.redactor.add( { 'name': `${ params[ 'provides' ] }_REFRESH`, 'value': token.refresh } )
        context.slots.set( 'token', token )
        return { 'status': true, 'output': { 'slot': 'token', 'tokenType': token.tokenType, 'expiresIn': token.expiresIn, 'scope': token.scope, 'hasRefresh': token.refresh !== null } }
    }


    static async verify( { context } ) {
        const { definition } = context
        const { name: login, params } = definition[ 'login' ]
        const token = context.slots.get( 'token' )
        const { result } = await context
            .callTool( { 'tool': params[ 'probe' ], 'params': {}, 'override': { [ params[ 'provides' ] ]: token.access } } )
        if( result[ 'status' ] !== true ) {
            const reason = result[ 'codes' ]
                .filter( ( entry ) => entry.kind === 'E' )
                .map( ( entry ) => entry.text )
                .join( '; ' )
            return LoginKinds.#fail( { 'code': 'OAU-E009', 'values': { login, 'probe': params[ 'probe' ], reason } } )
        }
        return { 'status': true, 'output': { 'verified': true, 'probe': params[ 'probe' ] } }
    }


    static async commit( { context } ) {
        const { definition } = context
        const { name: login, params } = definition[ 'login' ]
        const token = context.slots.get( 'token' )
        const { status, findings, errors, store } = context.tokens
            .openStore( { 'create': false } )
        if( status === false ) {
            const finding = findings.length > 0 ? findings[ 0 ] : { 'code': 'OAU-E011', 'values': { login, 'reason': errors[ 0 ].text } }
            return LoginKinds.#fail( finding )
        }
        const now = context.now()
        const expiresAt = token.expiresIn === null ? null : new Date( now.getTime() + token.expiresIn * 1000 ).toISOString()
        store.put( {
            'name': params[ 'provides' ], login, 'access': token.access, 'refresh': token.refresh,
            'tokenType': token.tokenType, 'scope': token.scope === null ? params[ 'scopes' ].join( ' ' ) : token.scope, 'account': null,
            expiresAt, 'obtainedAt': now.toISOString()
        } )
        store.close()
        context.slots.delete( 'token' )
        return { 'status': true, 'output': { login, 'name': params[ 'provides' ], expiresAt, 'hasRefresh': token.refresh !== null } }
    }


    static #fail( finding ) {
        return { 'status': false, finding, 'output': null }
    }
}


export { LoginKinds }
