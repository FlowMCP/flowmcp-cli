import { Health } from '../helpers/Health.mjs'


class Help {
    #codeManager
    #environmentManager
    #health


    constructor( { codeManager, environmentManager } ) {
        this.#codeManager = codeManager
        this.#environmentManager = environmentManager
        this.#health = new Health( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    help() {
        const { checks } = this.#health
            .check()
        const { warnings } = this.#health
            .warnings( { checks } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'HLP-S001', 'values': {} } )
        return { 'result': { 'codes': warnings.concat( [ entry ] ), 'status': true } }
    }


    howTo() {
        const { text } = this.#codeManager
            .message( { 'key': 'help.howTo', 'values': {} } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'HLP-S002', 'values': {} } )
        return { 'result': { 'codes': [ entry ], 'status': true }, text }
    }


    version() {
        const { name, version } = this.#environmentManager
            .cli()
        const { entry } = this.#codeManager
            .entry( { 'code': 'HLP-S003', 'values': { name, version } } )
        return { 'result': { 'codes': [ entry ], name, 'status': true, version } }
    }
}


export { Help }
