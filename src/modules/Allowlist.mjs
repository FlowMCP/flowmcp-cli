class Allowlist {
    #environmentManager
    #codeManager


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        Object.freeze( this )
    }


    add( { library } ) {
        return this
            .#instruction( { 'code': 'ALW-S001', 'verb': 'install', library } )
    }


    list() {
        const { status, errors, base, installed } = this.#environmentManager
            .installedLibraries()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const { text: folder } = this.#environmentManager
            .display( { 'path': base } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'ALW-S002', 'values': { 'count': installed.length, folder } } )
        const result = { 'codes': [ entry ], 'count': installed.length, folder, installed, 'status': true }
        return { result }
    }


    remove( { library } ) {
        return this
            .#instruction( { 'code': 'ALW-S003', 'verb': 'uninstall', library } )
    }


    #instruction( { code, verb, library } ) {
        const { path } = this.#environmentManager
            .location( { 'name': 'allowedLibraries', 'override': null } )
        const { text: folder } = this.#environmentManager
            .display( { path } )
        const command = `npm ${ verb } --prefix ${ folder } ${ library }`
        const { entry } = this.#codeManager
            .entry( { code, 'values': { command, library } } )
        const result = { 'codes': [ entry ], command, folder, library, 'status': true }
        return { result }
    }
}


export { Allowlist }
