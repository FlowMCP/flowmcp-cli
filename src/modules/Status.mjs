import { Health } from '../helpers/Health.mjs'


class Status {
    #codeManager
    #environmentManager
    #health


    constructor( { codeManager, environmentManager } ) {
        this.#codeManager = codeManager
        this.#environmentManager = environmentManager
        this.#health = new Health( { codeManager, environmentManager } )
        Object.freeze( this )
    }


    status() {
        const { checks, healthy } = this.#health
            .check()
        const { warnings } = this.#health
            .warnings( { checks } )
        const { status, errors, sources } = this.#environmentManager
            .schemaSources()
        if( status === false ) { return { 'result': { 'codes': warnings.concat( errors ), 'status': false } } }
        const schemaFolders = sources
            .map( ( source ) => {
                const { text: path } = this.#environmentManager
                    .display( { 'path': source.path } )
                return { 'name': source.name, path }
            } )
        const { value: initialized } = this.#environmentManager
            .setting( { 'key': 'initialized' } )
        const { value: groups } = this.#environmentManager
            .setting( { 'key': 'groups' } )
        const { value: defaultGroup } = this.#environmentManager
            .setting( { 'key': 'defaultGroup' } )
        const { groupInfo } = Status
            .#groupInfo( { groups } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'STA-S002', 'values': { 'healthy': healthy === true ? 'healthy' : 'not healthy' } } )
        const result = { checks, 'codes': warnings.concat( [ entry ] ), defaultGroup, 'groups': groupInfo, healthy, initialized, schemaFolders, 'status': true }
        return { result }
    }


    static #groupInfo( { groups } ) {
        if( groups === null ) { return { 'groupInfo': {} } }
        const pairs = Object
            .entries( groups )
            .map( ( [ name, group ] ) => {
                const tools = Array.isArray( group[ 'tools' ] ) ? group[ 'tools' ] : []
                return [ name, { 'toolCount': tools.length } ]
            } )
        const groupInfo = Object
            .fromEntries( pairs )
        return { groupInfo }
    }
}


export { Status }
