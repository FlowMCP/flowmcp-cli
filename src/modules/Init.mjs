import { Health } from '../helpers/Health.mjs'


class Init {
    #environmentManager
    #errorManager
    #health


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        this.#health = new Health( { errorManager, environmentManager } )
        Object.freeze( this )
    }


    init( { envPath } ) {
        const { initialized } = this.#environmentManager
            .isInitialized()
        if( initialized === true ) {
            const { checks } = this.#health
                .check()
            const { text } = this.#errorManager
                .message( { 'key': 'init.already', 'values': {} } )
            return { 'result': { checks, 'messages': [ text ], 'status': true } }
        }
        const { status: s1, errors: e1, file } = this
            .#envTarget( { envPath } )
        if( s1 === false ) { return { 'result': { 'errors': e1, 'messages': [], 'status': false } } }
        const { status: s2, errors: e2, content } = this
            .#existingConfig()
        if( s2 === false ) { return { 'result': { 'errors': e2, 'messages': [], 'status': false } } }
        const updates = { 'initialized': new Date().toISOString() }
        if( Object.hasOwn( content, 'schemaFolders' ) === false ) { updates[ 'schemaFolders' ] = [] }
        if( envPath !== null ) { updates[ 'envPath' ] = file }
        const next = Object
            .assign( {}, content, updates )
        const { status: s3, errors: e3, path } = this.#environmentManager
            .write( { 'profile': 'globalConfig', 'file': null, 'content': next } )
        if( s3 === false ) { return { 'result': { 'errors': e3, 'messages': [], 'status': false } } }
        const { text: configFile } = this.#environmentManager
            .display( { path } )
        const { text: done } = this.#errorManager
            .message( { 'key': 'init.done', 'values': { 'file': configFile, 'envFile': file } } )
        const { text: nextStep } = this.#errorManager
            .message( { 'key': 'init.next', 'values': { 'file': configFile } } )
        const result = { 'config': configFile, 'envFile': file, 'messages': [ done, nextStep ], 'status': true }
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
            const { entry } = this.#errorManager
                .entry( { 'code': 'INI-001', 'values': { file } } )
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
