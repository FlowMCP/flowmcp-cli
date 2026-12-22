import { Defaults } from './Defaults.mjs'


class SchemaParts {
    static #mainDefaults = { 'requiredLibraries': [], 'resources': {}, 'sharedLists': [], 'tools': {} }
    static #paramDefaults = { 'position': {}, 'z': { 'primitive': 'string()' } }
    static #resourceDefaults = { 'queries': {} }


    static of( { main } ) {
        const parts = Defaults
            .of( { 'source': main, 'defaults': SchemaParts.#mainDefaults } )
        return parts
    }


    static paramOf( { param } ) {
        const parts = Defaults
            .of( { 'source': param, 'defaults': SchemaParts.#paramDefaults } )
        return parts
    }


    static queriesOf( { resource } ) {
        const { queries } = Defaults
            .of( { 'source': resource, 'defaults': SchemaParts.#resourceDefaults } )
        return { queries }
    }
}


export { SchemaParts }
