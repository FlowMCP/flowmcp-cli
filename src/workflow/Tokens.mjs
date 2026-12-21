import { oauthConfig } from '../config/oauth.mjs'
import { workflowConfig } from '../config/workflow.mjs'
import { Definition } from './Definition.mjs'
import { Experimental } from './Experimental.mjs'
import { OAuth } from './OAuth.mjs'


class Tokens {
    #environmentManager
    #experimental
    #now


    constructor( { environmentManager, experimental, now } ) {
        this.#environmentManager = environmentManager
        this.#experimental = experimental
        this.#now = now
    }


    static create( { environmentManager, now } ) {
        const { value } = environmentManager
            .setting( { 'key': 'experimental' } )
        if( value === null ) { return { 'tokens': new Tokens( { environmentManager, 'experimental': null, now } ), 'findings': [] } }
        const { status, findings, experimental } = Experimental
            .read( { value, 'version': workflowConfig[ 'experimentalVersion' ] } )
        if( status === false && findings[ 0 ][ 'code' ] === 'WFL-E002' ) { return { 'tokens': null, findings } }
        const usable = status === true ? experimental : null
        return { 'tokens': new Tokens( { environmentManager, 'experimental': usable, now } ), 'findings': [] }
    }


    loginFor( { name } ) {
        if( this.#experimental === null ) { return { 'login': null } }
        const found = Object
            .entries( this.#experimental[ 'logins' ] )
            .find( ( [ , entry ] ) => entry[ 'params' ][ 'provides' ] === name )
        return { 'login': found === undefined ? null : found[ 0 ] }
    }


    loginEntry( { login } ) {
        if( this.#experimental === null || Object.hasOwn( this.#experimental[ 'logins' ], login ) === false ) { return { 'entry': null } }
        return { 'entry': this.#experimental[ 'logins' ][ login ] }
    }


    logins() {
        if( this.#experimental === null ) { return { 'logins': [] } }
        const logins = Object
            .entries( this.#experimental[ 'logins' ] )
            .map( ( [ name, entry ] ) => ( { name, 'template': entry[ 'template' ], 'provides': entry[ 'params' ][ 'provides' ] } ) )
        return { logins }
    }


    openStore( { create } ) {
        if( this.#experimental === null || this.#experimental[ 'tokenStore' ] === null ) {
            return { 'status': false, 'findings': [ { 'code': 'TOK-E003', 'values': {} } ], 'errors': [], 'store': null, 'file': null }
        }
        const { file, keySource } = this.#experimental[ 'tokenStore' ]
        const keyName = keySource.slice( 'env:'.length )
        const { status: s1, errors: e1, entries } = this.#environmentManager
            .envEntries()
        if( s1 === false ) { return { 'status': false, 'findings': [], 'errors': e1, 'store': null, 'file': null } }
        const keyEntry = entries
            .find( ( entry ) => entry.name === keyName )
        if( keyEntry === undefined ) { return { 'status': false, 'findings': [ { 'code': 'TOK-E006', 'values': { 'name': keyName } } ], 'errors': [], 'store': null, 'file': null } }
        const { status, errors, store, file: shown } = this.#environmentManager
            .tokenStore( { file, 'key': keyEntry.value, create } )
        return { status, 'findings': [], errors, store, 'file': shown }
    }


    static storedNamesOf( { environmentManager } ) {
        const { tokens } = Tokens
            .create( { environmentManager, 'now': () => new Date() } )
        if( tokens === null ) { return { 'names': [] } }
        return tokens
            .storedNames()
    }


    storedNames() {
        const { logins } = this
            .logins()
        if( logins.length === 0 ) { return { 'names': [] } }
        const { status, store } = this
            .openStore( { 'create': false } )
        if( status === false ) { return { 'names': [] } }
        const { infos } = store
            .list()
        store.close()
        const names = infos
            .map( ( info ) => info[ 'name' ] )
            .filter( ( name ) => this.loginFor( { name } ).login !== null )
        return { names }
    }


    async serverParams( { required, refresh } ) {
        const provided = required
            .filter( ( name ) => this.loginFor( { name } ).login !== null )
        const { status, errors, missing, serverParams, sources } = this.#environmentManager
            .serverParams( { required } )
        if( status === false || provided.length === 0 ) { return { status, errors, 'findings': [], missing, serverParams, sources } }
        const doubled = provided
            .filter( ( name ) => Object.hasOwn( serverParams, name ) )
            .map( ( name ) => ( { 'code': 'TOK-E001', 'values': { name, 'login': this.loginFor( { name } ).login } } ) )
        if( doubled.length > 0 ) { return { 'status': false, errors, 'findings': doubled, missing, serverParams, sources } }
        const { status: s2, findings, errors: e2, values } = await this
            .#storeValues( { 'names': provided, refresh } )
        if( s2 === false ) { return { 'status': false, 'errors': e2, findings, missing, serverParams, sources } }
        const merged = Object
            .assign( {}, serverParams, values )
        const stillMissing = missing
            .filter( ( name ) => Object.hasOwn( merged, name ) === false )
        return { 'status': true, 'errors': [], 'findings': [], 'missing': stillMissing, 'serverParams': merged, sources }
    }


    async #storeValues( { names, refresh } ) {
        const { status, findings, errors, store } = this
            .openStore( { 'create': false } )
        if( status === false ) { return { 'status': false, findings, errors, 'values': {} } }
        const checked = await names
            .reduce( async ( previous, name ) => {
                const done = await previous
                if( done.findings.length > 0 ) { return done }
                const { finding, value } = await this
                    .#oneValue( { name, store, refresh } )
                if( finding !== null ) { return { 'findings': [ finding ], 'values': done.values } }
                return { 'findings': [], 'values': Object.assign( done.values, { [ name ]: value } ) }
            }, Promise.resolve( { 'findings': [], 'values': {} } ) )
        store.close()
        return { 'status': checked.findings.length === 0, 'findings': checked.findings, 'errors': [], 'values': checked.values }
    }


    async #oneValue( { name, store, refresh } ) {
        const { login } = this
            .loginFor( { name } )
        const { info } = store
            .info( { name } )
        if( info === null ) { return { 'finding': { 'code': 'TOK-E004', 'values': { name, login } }, 'value': null } }
        const marginMs = workflowConfig[ 'timing' ][ 'tokenMarginMinutes' ] * 60000
        const valid = info[ 'expiresAt' ] === null || Date.parse( info[ 'expiresAt' ] ) - marginMs > this.#now().getTime()
        const { access, refresh: refreshToken } = store
            .secret( { name } )
        if( valid ) { return { 'finding': null, 'value': access } }
        if( refresh === false || refreshToken === null ) { return { 'finding': { 'code': 'TOK-E005', 'values': { name, login } }, 'value': null } }
        return this
            .#renew( { name, login, store, refreshToken } )
    }


    async #renew( { name, login, store, refreshToken } ) {
        const { entry } = this
            .loginEntry( { login } )
        const { status, definition } = Definition
            .fromTemplate( { 'loginName': login, entry, oauthConfig, workflowConfig } )
        if( status === false || definition[ 'login' ][ 'params' ][ 'refresh' ] === false ) { return { 'finding': { 'code': 'TOK-E005', 'values': { name, login } }, 'value': null } }
        const { params } = definition[ 'login' ]
        const { status: s2, finding, values } = this
            .envValues( { 'references': [ params[ 'clientId' ], params[ 'clientSecret' ] ], login } )
        if( s2 === false ) { return { finding, 'value': null } }
        const [ clientId, clientSecret ] = values
        const { value: timeout } = this.#environmentManager
            .requestTimeout()
        const { status: s3, token, reason } = await OAuth
            .token( { 'tokenUrl': params[ 'tokenUrl' ], 'form': { 'grant_type': 'refresh_token', 'refresh_token': refreshToken }, 'clientAuth': params[ 'clientAuth' ], clientId, clientSecret, 'timeoutMs': timeout } )
        if( s3 === false ) { return { 'finding': { 'code': 'TOK-E007', 'values': { name, login, reason } }, 'value': null } }
        const { info } = store
            .info( { name } )
        const now = this.#now()
        store.put( {
            name, login, 'access': token.access, 'refresh': token.refresh === null ? refreshToken : token.refresh,
            'tokenType': token.tokenType, 'scope': token.scope === null ? info[ 'scope' ] : token.scope, 'account': info[ 'account' ],
            'expiresAt': token.expiresIn === null ? null : new Date( now.getTime() + token.expiresIn * 1000 ).toISOString(),
            'obtainedAt': now.toISOString()
        } )
        return { 'finding': null, 'value': token.access }
    }


    envValues( { references, login } ) {
        const { status, errors, entries } = this.#environmentManager
            .envEntries()
        if( status === false ) { return { 'status': false, 'finding': { 'code': 'OAU-E010', 'values': { login, 'name': '.env', 'reason': errors[ 0 ].text } }, 'values': [] } }
        const resolved = references
            .map( ( reference ) => {
                if( reference === null ) { return { 'value': null, 'missing': null } }
                const match = reference.match( /^\{\{env:([A-Z][A-Z0-9_]*)\}\}$/ )
                if( match === null ) { return { 'value': reference, 'missing': null } }
                const entry = entries
                    .find( ( item ) => item.name === match[ 1 ] )
                return entry === undefined ? { 'value': null, 'missing': match[ 1 ] } : { 'value': entry.value, 'missing': null }
            } )
        const missing = resolved
            .find( ( item ) => item.missing !== null )
        if( missing !== undefined ) { return { 'status': false, 'finding': { 'code': 'OAU-E010', 'values': { login, 'name': missing.missing, 'reason': 'not in the .env' } }, 'values': [] } }
        return { 'status': true, 'finding': null, 'values': resolved.map( ( item ) => item.value ) }
    }


    storeSecrets() {
        const { status, store } = this
            .openStore( { 'create': false } )
        if( status === false ) { return { 'secrets': [] } }
        const { infos } = store
            .list()
        const secrets = infos
            .flatMap( ( { name } ) => {
                const { access, refresh } = store
                    .secret( { name } )
                return [ { name, 'value': access }, { 'name': `${ name }_REFRESH`, 'value': refresh } ]
            } )
            .filter( ( { value } ) => value !== null )
        store.close()
        return { secrets }
    }
}


export { Tokens }
