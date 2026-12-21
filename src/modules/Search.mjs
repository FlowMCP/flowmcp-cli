import { Schemas } from '../helpers/Schemas.mjs'
import { Skills } from '../helpers/Skills.mjs'
import { Tools } from '../helpers/Tools.mjs'
import { Tokens } from '../workflow/Tokens.mjs'


class Search {
    static #maxResults = 10
    #environmentManager
    #codeManager
    #schemas
    #skills
    #stored


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#stored = null
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        this.#skills = new Skills( { codeManager, 'schemas': this.#schemas } )
        Object.freeze( this )
    }


    async namespaces() {
        const { status, errors, entries } = await this
            .#catalog()
        if( status === false ) { return { errors, 'values': [] } }
        const values = entries
            .map( ( entry ) => entry.namespace )
            .filter( ( name, index, all ) => all.indexOf( name ) === index )
            .sort()
        return { 'errors': [], values }
    }


    async search( { query } ) {
        const tokens = query
            .toLowerCase()
            .trim()
            .split( /\s+/ )
        const { status, errors, entries, schemas, notes: catalogNotes } = await this
            .#catalog()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const { status: s2, errors: e2, skills, notes: skillNotes } = await this.#skills
            .collect()
        if( s2 === false ) { return { 'result': { 'codes': e2, 'status': false } } }
        const skillEntries = skills
            .map( ( item ) => ( {
                'description': typeof item.skill[ 'description' ] === 'string' ? item.skill[ 'description' ] : '',
                'namespace': item.namespace, 'ref': null, 'routeName': item.name, 'schemaName': '', 'tags': [], 'toolName': item.name, 'type': 'skill',
                'whenToUse': typeof item.skill[ 'whenToUse' ] === 'string' ? item.skill[ 'whenToUse' ] : ''
            } ) )
        const scored = entries
            .concat( skillEntries )
            .map( ( entry ) => {
                const { score } = Search
                    .#score( { entry, tokens } )
                return { entry, score }
            } )
            .filter( ( item ) => item.score > 0 )
            .sort( ( a, b ) => b.score - a.score )
        const top = scored
            .slice( 0, Search.#maxResults )
        const detail = scored.length === 1
        const presented = top
            .map( ( item ) => {
                const { tool, notes } = this
                    .#present( { 'entry': item.entry, 'score': item.score, schemas, detail } )
                return { tool, notes }
            } )
        const tools = presented
            .map( ( item ) => item.tool )
        const envNotes = presented
            .flatMap( ( item ) => item.notes )
            .filter( ( note, index, all ) => all.findIndex( ( other ) => other.text === note.text ) === index )
        const { notes: hints } = this
            .#hints( { 'matchCount': scored.length } )
        const { entry: success } = this.#codeManager
            .entry( { 'code': 'SRH-S004', 'values': { 'count': scored.length, 'showing': top.length } } )
        const codes = catalogNotes
            .concat( skillNotes.map( ( note ) => note.entry ) )
            .concat( envNotes, hints, [ success ] )
        const result = { codes, 'matchCount': scored.length, query, 'showing': top.length, 'status': true, tools }
        return { result }
    }


    async toolIds() {
        const { status, errors, entries } = await this
            .#catalog()
        if( status === false ) { return { errors, 'values': [] } }
        const values = entries
            .filter( ( entry ) => entry.type === 'tool' )
            .map( ( entry ) => entry.toolName )
            .sort()
        return { 'errors': [], values }
    }


    async #catalog() {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'status': false, errors, 'entries': [], 'schemas': {}, 'notes': [] } }
        const loaded = schemas
            .filter( ( schema ) => schema.loaded === true )
        const notes = schemas
            .filter( ( schema ) => schema.loaded === false )
            .map( ( schema ) => this.#codeManager.wrap( { 'code': 'SRH-W001', 'values': { 'ref': schema.ref }, 'cause': schema.errors[ 0 ] } ).entry )
        const entries = loaded
            .flatMap( ( schema ) => {
                const { entries: items } = Tools
                    .entries( { schema } )
                return items
            } )
        const pairs = loaded
            .map( ( schema ) => [ schema.ref, schema.main ] )
        const byRef = Object
            .fromEntries( pairs )
        return { 'status': true, 'errors': [], entries, 'schemas': byRef, notes }
    }


    #hints( { matchCount } ) {
        if( matchCount === 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'SRH-I002', 'values': {} } )
            return { 'notes': [ entry ] }
        }
        if( matchCount > Search.#maxResults ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'SRH-I003', 'values': { 'count': matchCount, 'max': Search.#maxResults } } )
            return { 'notes': [ entry ] }
        }
        return { 'notes': [] }
    }


    #storedNames() {
        if( this.#stored === null ) {
            const { names } = Tokens
                .storedNamesOf( { 'environmentManager': this.#environmentManager } )
            this.#stored = names
        }
        return { 'names': this.#stored }
    }


    #present( { entry, score, schemas, detail } ) {
        const { name: cliName } = this.#environmentManager
            .cli()
        const base = { 'description': entry.description, 'name': entry.toolName, 'namespace': entry.namespace, score, 'tags': entry.tags, 'type': entry.type }
        if( entry.type === 'skill' ) {
            const tool = Object
                .assign( base, { 'show': `${ cliName } skill show ${ entry.namespace }/skill/${ entry.routeName }`, 'specId': `${ entry.namespace }/skill/${ entry.routeName }`, 'whenToUse': entry.whenToUse } )
            return { tool, 'notes': [] }
        }
        const main = schemas[ entry.ref ]
        const required = Array.isArray( main[ 'requiredServerParams' ] ) ? main[ 'requiredServerParams' ] : []
        const { status: envRead, errors: envErrors, missing: absent } = this.#environmentManager
            .serverParams( { required } )
        const { names: stored } = this
            .#storedNames()
        const missing = ( envRead === true ? absent : required )
            .filter( ( name ) => stored.includes( name ) === false )
        const notes = envRead === true
            ? []
            : envErrors.map( ( cause ) => this.#codeManager.wrap( { 'code': 'SRH-W005', 'values': { 'tool': entry.toolName }, cause } ).entry )
        const { meta } = Tools
            .meta( { main, 'routeName': entry.routeName } )
        const { requiredParams, optionalParams } = Tools
            .parameterDetails( { main, 'routeName': entry.routeName } )
        const { example } = Tools
            .example( { cliName, 'toolName': entry.toolName, requiredParams } )
        const shown = ( params ) => params
            .map( ( param ) => {
                const item = { 'key': param.key, 'type': param.type }
                if( param.examples.length > 0 ) { item[ 'examples' ] = param.examples }
                if( param.list !== null ) { item[ 'list' ] = param.list }
                return item
            } )
        const tool = Object
            .assign( base, { 'call': `${ cliName } call ${ entry.toolName }`, example, meta, 'requiredParams': shown( requiredParams ), 'specId': `${ entry.namespace }/${ entry.type }/${ entry.routeName }` } )
        if( detail === true ) { tool[ 'optionalParams' ] = shown( optionalParams ) }
        if( missing.length > 0 ) {
            tool[ 'disabled' ] = true
            tool[ 'disabledReason' ] = `missing ${ missing.join( ', ' ) }`
        }
        return { tool, notes }
    }


    static #score( { entry, tokens } ) {
        const name = entry.toolName.toLowerCase()
        const namespace = entry.namespace.toLowerCase()
        const text = entry.type === 'skill' ? `${ entry.description } ${ entry.whenToUse }` : entry.description
        const description = text.toLowerCase()
        const schemaName = entry.schemaName.toLowerCase()
        const tags = entry.tags
            .map( ( tag ) => tag.toLowerCase() )
        const segments = name.split( '_' )
        if( tokens.length === 1 && name === tokens[ 0 ] ) { return { 'score': 100 } }
        const perToken = tokens
            .map( ( token ) => {
                const word = new RegExp( `\\b${ token.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' ) }\\b` )
                const strong = ( namespace === token ? 20 : 0 )
                    + ( segments.includes( token ) ? 15 : 0 )
                    + ( tags.includes( token ) ? 12 : 0 )
                    + ( word.test( schemaName ) ? 8 : 0 )
                    + ( word.test( description ) ? 5 : 0 )
                if( strong > 0 ) { return strong }
                if( segments.some( ( segment ) => segment.includes( token ) ) ) { return 8 }
                if( description.includes( token ) ) { return 3 }
                return 0
            } )
        if( perToken.some( ( score ) => score === 0 ) ) { return { 'score': 0 } }
        const score = perToken
            .reduce( ( sum, value ) => sum + value, 0 )
        return { score }
    }
}


export { Search }
