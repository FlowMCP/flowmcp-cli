class Health {
    #environmentManager
    #codeManager


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        Object.freeze( this )
    }


    check() {
        const { check: globalConfig } = this
            .#globalConfig()
        const { check: envFile } = this
            .#envFile()
        const { check: schemaFolders } = this
            .#schemaFolders()
        const checks = [ globalConfig, envFile, schemaFolders ]
        const healthy = checks
            .every( ( check ) => check.ok === true )
        return { checks, healthy }
    }


    warnings( { checks } ) {
        const warnings = checks
            .filter( ( check ) => check.ok === false )
            .map( ( check ) => this.#codeManager.entry( { 'code': 'STA-W001', 'values': { 'name': check.name, 'text': check.text } } ).entry )
        return { warnings }
    }


    #envFile() {
        const { status, errors, sources } = this.#environmentManager
            .envKeyNames()
        if( status === false ) {
            const { check } = this
                .#build( { 'name': 'envFile', 'ok': false, 'key': 'health.envUnreadable', 'values': { 'reason': errors[ 0 ].text } } )
            return { check }
        }
        const found = [ sources.global, sources.local ]
            .filter( ( source, index, all ) => source !== null && all.indexOf( source ) === index )
        if( found.length === 0 ) {
            const { path } = this.#environmentManager
                .location( { 'name': 'envFile', 'override': null } )
            const { text: file } = this.#environmentManager
                .display( { path } )
            return this
                .#build( { 'name': 'envFile', 'ok': false, 'key': 'health.envMissing', 'values': { file } } )
        }
        return this
            .#build( { 'name': 'envFile', 'ok': true, 'key': 'health.envFound', 'values': { 'files': found.join( ', ' ) } } )
    }


    #globalConfig() {
        const { initialized } = this.#environmentManager
            .isInitialized()
        if( initialized === false ) {
            return this
                .#build( { 'name': 'globalConfig', 'ok': false, 'key': 'health.notInitialized', 'values': {} } )
        }
        return this
            .#build( { 'name': 'globalConfig', 'ok': true, 'key': 'health.initialized', 'values': {} } )
    }


    #schemaFolders() {
        const { status, errors, sources } = this.#environmentManager
            .schemaSources()
        if( status === false ) {
            return this
                .#build( { 'name': 'schemaFolders', 'ok': false, 'key': 'health.foldersInvalid', 'values': { 'reason': errors[ 0 ].text } } )
        }
        if( sources.length === 0 ) {
            return this
                .#build( { 'name': 'schemaFolders', 'ok': false, 'key': 'health.foldersEmpty', 'values': {} } )
        }
        const missing = sources
            .filter( ( source ) => {
                const { exists } = this.#environmentManager
                    .exists( { 'path': source.path } )
                return exists === false
            } )
            .map( ( source ) => source.name )
        if( missing.length > 0 ) {
            return this
                .#build( { 'name': 'schemaFolders', 'ok': false, 'key': 'health.foldersMissing', 'values': { 'names': missing.join( ', ' ) } } )
        }
        return this
            .#build( { 'name': 'schemaFolders', 'ok': true, 'key': 'health.foldersFound', 'values': { 'count': sources.length } } )
    }


    #build( { name, ok, key, values } ) {
        const { text } = this.#codeManager
            .message( { key, values } )
        return { 'check': { name, ok, text } }
    }
}


export { Health }
