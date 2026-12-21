class Experimental {
    static #keys = [ 'harnessSessionDirs', 'oauth', 'tokenStore', 'version', 'workflows' ]
    static #keySource = /^env:[A-Z][A-Z0-9_]*$/
    static #loginName = /^[a-z][a-z0-9-]*$/


    static read( { value, version } ) {
        const sample = `"experimental": { "version": "${ version }", "workflows": { "enabled": true } }`
        if( value === null ) { return { 'status': false, 'findings': [ { 'code': 'WFL-E001', 'values': { sample } } ], 'experimental': null } }
        const problems = Experimental
            .#problems( { value, version } )
        if( problems.length > 0 ) {
            const findings = problems
                .map( ( problem ) => ( { 'code': 'WFL-E002', 'values': { problem } } ) )
            return { 'status': false, findings, 'experimental': null }
        }
        if( value[ 'workflows' ][ 'enabled' ] !== true ) { return { 'status': false, 'findings': [ { 'code': 'WFL-E001', 'values': { sample } } ], 'experimental': null } }
        const experimental = {
            'version': value[ 'version' ],
            'tokenStore': Object.hasOwn( value, 'tokenStore' ) ? value[ 'tokenStore' ] : null,
            'harnessSessionDirs': Object.hasOwn( value, 'harnessSessionDirs' ) ? value[ 'harnessSessionDirs' ] : {},
            'logins': Object.hasOwn( value, 'oauth' ) && value[ 'oauth' ][ 'enabled' ] === true ? value[ 'oauth' ][ 'logins' ] : {}
        }
        return { 'status': true, 'findings': [], experimental }
    }


    static #problems( { value, version } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const unknown = Object
            .keys( value )
            .filter( ( key ) => Experimental.#keys.includes( key ) === false )
            .map( ( key ) => `unknown key '${ key }' (allowed: ${ Experimental.#keys.join( ', ' ) })` )
        const rows = [
            [ value[ 'version' ] !== version, `version must be '${ version }'` ],
            [ isObject( value[ 'workflows' ] ) === false || typeof value[ 'workflows' ][ 'enabled' ] !== 'boolean', 'workflows must be { "enabled": true|false }' ],
            [ Object.hasOwn( value, 'tokenStore' ) && Experimental.#storeProblem( { 'store': value[ 'tokenStore' ] } ), 'tokenStore must be { "file": "<file below ~/.flowmcp>", "keySource": "env:<NAME>" }' ],
            [ Object.hasOwn( value, 'harnessSessionDirs' ) && Experimental.#dirsProblem( { 'dirs': value[ 'harnessSessionDirs' ] } ), 'harnessSessionDirs must map a harness name to a folder, e.g. { "claude-code": "~/.claude/projects" }' ],
            [ Object.hasOwn( value, 'oauth' ) && Experimental.#oauthProblem( { 'oauth': value[ 'oauth' ] } ), 'oauth must be { "enabled": true|false, "logins": { "<name>": { "template": "<template>", "params": { ... } } } }' ]
        ]
        const problems = rows
            .filter( ( [ broken ] ) => broken === true )
            .map( ( [ , problem ] ) => problem )
        return unknown.concat( problems )
    }


    static #storeProblem( { store } ) {
        const valid = store !== null && typeof store === 'object'
            && Object.keys( store ).sort().join( ',' ) === 'file,keySource'
            && typeof store[ 'file' ] === 'string' && store[ 'file' ].length > 0
            && typeof store[ 'keySource' ] === 'string' && Experimental.#keySource.test( store[ 'keySource' ] )
        return valid === false
    }


    static #dirsProblem( { dirs } ) {
        const valid = dirs !== null && typeof dirs === 'object' && Array.isArray( dirs ) === false
            && Object.values( dirs ).every( ( folder ) => typeof folder === 'string' && folder.length > 0 )
        return valid === false
    }


    static #oauthProblem( { oauth } ) {
        const isObject = ( item ) => item !== null && typeof item === 'object' && Array.isArray( item ) === false
        const valid = isObject( oauth )
            && Object.keys( oauth ).sort().join( ',' ) === 'enabled,logins'
            && typeof oauth[ 'enabled' ] === 'boolean'
            && isObject( oauth[ 'logins' ] )
            && Object.entries( oauth[ 'logins' ] ).every( ( [ name, entry ] ) => Experimental.#loginName.test( name ) && isObject( entry ) && Object.keys( entry ).sort().join( ',' ) === 'params,template' && typeof entry[ 'template' ] === 'string' && isObject( entry[ 'params' ] ) )
        return valid === false
    }
}


export { Experimental }
