class Allowlist {
    #environmentManager
    #errorManager


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        Object.freeze( this )
    }


    add( { library } ) {
        return this
            .#instruction( { 'key': 'allowlist.add', 'verb': 'install', library } )
    }


    list() {
        const { status, errors, base, installed } = this.#environmentManager
            .installedLibraries()
        if( status === false ) { return { 'result': { errors, 'messages': [], 'status': false } } }
        const { text: folder } = this.#environmentManager
            .display( { 'path': base } )
        const { text } = this.#errorManager
            .message( { 'key': 'allowlist.gate', 'values': { folder } } )
        const result = { 'count': installed.length, folder, installed, 'messages': [ text ], 'status': true }
        return { result }
    }


    remove( { library } ) {
        return this
            .#instruction( { 'key': 'allowlist.remove', 'verb': 'uninstall', library } )
    }


    #instruction( { key, verb, library } ) {
        const { path } = this.#environmentManager
            .location( { 'name': 'allowedLibraries', 'override': null } )
        const { text: folder } = this.#environmentManager
            .display( { path } )
        const command = `npm ${ verb } --prefix ${ folder } ${ library }`
        const { text } = this.#errorManager
            .message( { key, 'values': { command } } )
        const result = { command, folder, library, 'messages': [ text ], 'status': true }
        return { result }
    }
}


export { Allowlist }
