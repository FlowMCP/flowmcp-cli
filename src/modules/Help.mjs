import { Health } from '../helpers/Health.mjs'


class Help {
    #errorManager
    #health


    constructor( { errorManager, environmentManager } ) {
        this.#errorManager = errorManager
        this.#health = new Health( { errorManager, environmentManager } )
        Object.freeze( this )
    }


    howToText() {
        const { text } = this.#errorManager
            .message( { 'key': 'help.howTo', 'values': {} } )
        return { text }
    }


    healthWarnings() {
        const { checks } = this.#health
            .check()
        return this.#health
            .warnings( { checks } )
    }
}


export { Help }
