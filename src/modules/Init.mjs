import { Health } from '../helpers/Health.mjs'


class Init {
    #environmentManager
    #codeManager
    #health


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#health = new Health( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    init( { envPath } ) {
        const { initialized } = this.#environmentManager
            .isInitialized()
        if( initialized === true ) {
            const { checks } = this.#health
                .check()
            const { entry } = this.#codeManager
                .entry( { 'code': 'INI-S002', 'values': {} } )
            return { 'result': { checks, 'codes': [ entry ], 'status': true } }
        }
        const { status: s1, errors: e1, file } = this
            .#envTarget( { envPath } )
        if( s1 === false ) { return { 'result': { 'codes': e1, 'status': false } } }
        const { status: s2, errors: e2, content } = this
            .#existingConfig()
        if( s2 === false ) { return { 'result': { 'codes': e2, 'status': false } } }
        const updates = { 'initialized': new Date().toISOString() }
        if( Object.hasOwn( content, 'schemaFolders' ) === false ) { updates[ 'schemaFolders' ] = [] }
        if( envPath !== null ) { updates[ 'envPath' ] = file }
        const next = Object
            .assign( {}, content, updates )
        const { status: s3, errors: e3, path } = this.#environmentManager
            .write( { 'profile': 'globalConfig', 'file': null, 'content': next } )
        if( s3 === false ) { return { 'result': { 'codes': e3, 'status': false } } }
        const { text: configFile } = this.#environmentManager
            .display( { path } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'INI-S003', 'values': { 'file': configFile, 'envFile': file } } )
        const result = { 'codes': [ entry ], 'config': configFile, 'envFile': file, 'status': true }
        return { result }
    }


    #envTarget( { envPath } ) {
        const { path: standard } = this.#environmentManager
            .location( { 'name': 'envFile', 'override': null } )
        const target = envPath === null ? standard : envPath
        const { exists, path } = this.#environmentManager
            .exists( { 'path': target } )
        const { text: file } = this.#environmentManager
            .display( { path } )
        if( exists === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'INI-E001', 'values': { file } } )
            return { 'status': false, 'errors': [ entry ], 'file': null }
        }
        return { 'status': true, 'errors': [], file }
    }


    #existingConfig() {
        const { path } = this.#environmentManager
            .location( { 'name': 'globalConfig', 'override': null } )
        const { exists } = this.#environmentManager
            .exists( { path } )
        if( exists === false ) { return { 'status': true, 'errors': [], 'content': {} } }
        const { status, errors, content } = this.#environmentManager
            .read( { 'profile': 'globalConfig', 'file': null } )
        if( status === false ) { return { 'status': false, errors, 'content': null } }
        return { 'status': true, 'errors': [], content }
    }
}


export { Init }
