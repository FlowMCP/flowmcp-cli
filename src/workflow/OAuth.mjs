import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'


class OAuth {
    static #page = ( { title } ) => `<!doctype html><meta charset="utf-8"><title>${ title }</title><p>${ title }</p><p>You can close this tab.</p>`


    static pkce() {
        const verifier = randomBytes( 32 )
            .toString( 'base64url' )
        const challenge = createHash( 'sha256' )
            .update( verifier )
            .digest( 'base64url' )
        return { verifier, challenge }
    }


    static randomState() {
        const state = randomBytes( 24 )
            .toString( 'base64url' )
        return { state }
    }


    static authorizeUrl( { authorizeUrl, clientId, redirectUri, scopes, state, challenge, quirks } ) {
        const url = new URL( authorizeUrl )
        const fixed = [
            [ 'response_type', 'code' ],
            [ 'client_id', clientId ],
            [ 'redirect_uri', redirectUri ],
            [ 'scope', scopes.join( ' ' ) ],
            [ 'state', state ]
        ]
        const pkce = challenge === null ? [] : [ [ 'code_challenge', challenge ], [ 'code_challenge_method', 'S256' ] ]
        const extra = quirks === null ? [] : Object.entries( quirks )
        fixed
            .concat( pkce, extra )
            .forEach( ( [ key, value ] ) => url.searchParams.set( key, value ) )
        return { 'url': url.toString() }
    }


    static listen( { port, route, state, timeoutMs, shouldStop, pollMs } ) {
        const server = createServer()
        const outcome = new Promise( ( resolveOutcome ) => {
            const finish = ( result ) => {
                clearTimeout( timer )
                clearInterval( watcher )
                server.close()
                server.closeAllConnections()
                resolveOutcome( result )
            }
            const timer = setTimeout( () => finish( { 'status': 'timeout', 'code': null, 'error': null } ), timeoutMs )
            const watcher = setInterval( () => {
                if( shouldStop() === true ) { finish( { 'status': 'cancelled', 'code': null, 'error': null } ) }
            }, pollMs )
            server.on( 'request', ( request, response ) => {
                const url = new URL( request.url, 'http://127.0.0.1' )
                const answer = ( { statusCode, title } ) => {
                    response.writeHead( statusCode, { 'content-type': 'text/html; charset=utf-8', 'connection': 'close' } )
                    response.end( OAuth.#page( { title } ) )
                }
                if( request.method !== 'GET' || url.pathname !== route ) { return answer( { 'statusCode': 404, 'title': 'Not found' } ) }
                if( url.searchParams.get( 'state' ) !== state ) { return answer( { 'statusCode': 400, 'title': 'State does not match' } ) }
                const error = url.searchParams.get( 'error' )
                const code = url.searchParams.get( 'code' )
                if( error !== null || code === null ) {
                    answer( { 'statusCode': 200, 'title': 'Login refused' } )
                    return finish( { 'status': 'error', 'code': null, 'error': error === null ? 'no_code' : error } )
                }
                answer( { 'statusCode': 200, 'title': 'Login received' } )
                return finish( { 'status': 'code', code, 'error': null } )
            } )
        } )
        const listening = new Promise( ( resolveListening ) => {
            server.on( 'error', ( error ) => resolveListening( { 'status': false, 'port': null, 'reason': error.message } ) )
            server.listen( port, '127.0.0.1', () => resolveListening( { 'status': true, 'port': server.address().port, 'reason': null } ) )
        } )
        return { listening, outcome }
    }


    static async token( { tokenUrl, form, clientAuth, clientId, clientSecret, timeoutMs } ) {
        const body = new URLSearchParams()
        const fields = Object
            .entries( form )
            .concat( clientAuth === 'basic' ? [] : [ [ 'client_id', clientId ] ] )
            .concat( clientAuth === 'body' ? [ [ 'client_secret', clientSecret ] ] : [] )
        fields
            .forEach( ( [ key, value ] ) => body.set( key, value ) )
        const basic = Buffer
            .from( `${ encodeURIComponent( clientId ) }:${ encodeURIComponent( clientSecret === null ? '' : clientSecret ) }`, 'utf8' )
            .toString( 'base64' )
        const headers = Object
            .assign( { 'content-type': 'application/x-www-form-urlencoded', 'accept': 'application/json' }, clientAuth === 'basic' ? { 'authorization': `Basic ${ basic }` } : {} )
        try {
            const response = await fetch( tokenUrl, { 'method': 'POST', headers, body, 'signal': AbortSignal.timeout( timeoutMs ) } )
            const text = await response.text()
            const parsed = OAuth.#json( { text } )
            if( response.ok === false || parsed === null || typeof parsed[ 'access_token' ] !== 'string' ) {
                const reason = parsed !== null && typeof parsed[ 'error' ] === 'string' ? parsed[ 'error' ] : `HTTP ${ response.status }`
                return { 'status': false, 'token': null, reason }
            }
            const token = {
                'access': parsed[ 'access_token' ],
                'refresh': typeof parsed[ 'refresh_token' ] === 'string' ? parsed[ 'refresh_token' ] : null,
                'tokenType': typeof parsed[ 'token_type' ] === 'string' ? parsed[ 'token_type' ] : null,
                'scope': typeof parsed[ 'scope' ] === 'string' ? parsed[ 'scope' ] : null,
                'expiresIn': Number.isInteger( parsed[ 'expires_in' ] ) ? parsed[ 'expires_in' ] : null
            }
            return { 'status': true, token, 'reason': null }
        } catch( error ) {
            return { 'status': false, 'token': null, 'reason': error.message }
        }
    }


    static #json( { text } ) {
        try {
            const value = JSON.parse( text )
            return value !== null && typeof value === 'object' ? value : null
        } catch {
            return null
        }
    }
}


export { OAuth }
