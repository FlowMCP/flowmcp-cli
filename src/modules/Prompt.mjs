import { dirname, join } from 'node:path'

import { PromptLoader } from 'flowmcp'

import { Schemas } from '../helpers/Schemas.mjs'


class Prompt {
    #environmentManager
    #errorManager
    #schemas


    constructor( { errorManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#errorManager = errorManager
        this.#schemas = new Schemas( { errorManager, environmentManager } )
        Object.freeze( this )
    }


    async promptList() {
        const { status, errors, prompts, messages } = await this
            .#collect()
        if( status === false ) { return Prompt.#failed( { errors } ) }
        return { 'result': { messages, 'promptCount': prompts.length, prompts, 'status': true } }
    }


    async promptSearch( { query } ) {
        const { status, errors, prompts, messages } = await this
            .#collect()
        if( status === false ) { return Prompt.#failed( { errors } ) }
        const lower = query
            .toLowerCase()
        const found = prompts
            .filter( ( prompt ) => [ prompt.id, prompt.description ].some( ( text ) => text.toLowerCase().includes( lower ) ) )
        return { 'result': { messages, 'promptCount': found.length, 'prompts': found, query, 'status': true } }
    }


    async promptShow( { promptRef } ) {
        const { status, errors, definitions } = await this
            .#definitions()
        if( status === false ) { return Prompt.#failed( { errors } ) }
        const found = definitions
            .find( ( item ) => item.id === promptRef )
        if( found === undefined ) {
            const ids = definitions
                .map( ( item ) => item.id )
            const available = ids.length === 0 ? 'none' : ids.join( ', ' )
            return this.#fail( { 'code': 'PRO-001', 'values': { 'ref': promptRef, available } } )
        }
        const { status: s2, errors: e2, selections } = await this.#schemas
            .selections()
        if( s2 === false ) { return Prompt.#failed( { 'errors': e2 } ) }
        const usedIn = selections
            .filter( ( item ) => Prompt.#promptsOf( { 'selection': item.selection } ).refs.includes( promptRef ) )
            .map( ( item ) => item.selection[ 'name' ] )
        const { content, problem } = await this
            .#content( { found } )
        if( problem !== null ) { return this.#fail( { 'code': 'PRO-002', 'values': { 'ref': promptRef, 'reason': problem } } ) }
        const { definition } = found
        const result = {
            content, 'dependsOn': Prompt.#listOf( { 'value': definition[ 'dependsOn' ] } ).values, 'description': Prompt.#textOf( { 'value': definition[ 'description' ] } ).text,
            'id': found.id, 'messages': [], 'name': definition[ 'name' ], 'references': Prompt.#listOf( { 'value': definition[ 'references' ] } ).values, 'selections': usedIn, 'status': true
        }
        return { result }
    }


    async #collect() {
        const { status: s1, errors: e1, selections, skipped } = await this.#schemas
            .selections()
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'prompts': [], 'messages': [] } }
        const { status: s2, errors: e2, definitions } = await this
            .#definitions()
        if( s2 === false ) { return { 'status': false, 'errors': e2, 'prompts': [], 'messages': [] } }
        const refs = selections
            .flatMap( ( item ) => Prompt.#promptsOf( { 'selection': item.selection } ).refs.map( ( ref ) => ( { ref, 'selection': item.selection[ 'name' ] } ) ) )
        const ids = Array
            .from( new Set( refs.map( ( item ) => item.ref ) ) )
            .sort()
        const prompts = ids
            .map( ( id ) => {
                const found = definitions
                    .find( ( item ) => item.id === id )
                const description = found === undefined ? '' : Prompt.#textOf( { 'value': found.definition[ 'description' ] } ).text
                const usedIn = refs
                    .filter( ( item ) => item.ref === id )
                    .map( ( item ) => item.selection )
                return { 'defined': found !== undefined, description, id, 'selections': usedIn }
            } )
        const warnings = refs
            .filter( ( item ) => definitions.some( ( definition ) => definition.id === item.ref ) === false )
            .map( ( item ) => this.#errorManager.text( { 'code': 'PRO-003', 'values': { 'ref': item.ref, 'selection': item.selection } } ).text )
        return { 'status': true, 'errors': [], prompts, 'messages': skipped.concat( warnings ) }
    }


    async #definitions() {
        const { status, errors, schemas } = await this.#schemas
            .loadAll()
        if( status === false ) { return { 'status': false, errors, 'definitions': [] } }
        const definitions = schemas
            .filter( ( schema ) => schema.loaded === true && schema.main[ 'prompts' ] !== undefined && schema.main[ 'prompts' ] !== null )
            .flatMap( ( schema ) => Object.entries( schema.main[ 'prompts' ] ).map( ( [ key, definition ] ) => ( { definition, 'filePath': schema.filePath, 'id': `${ schema.main[ 'namespace' ] }/prompt/${ definition[ 'name' ] }`, key, 'source': schema.source } ) ) )
        return { 'status': true, 'errors': [], definitions }
    }


    async #content( { found } ) {
        const contentFile = found.definition[ 'contentFile' ]
        if( typeof contentFile !== 'string' || contentFile.length === 0 ) { return this.#problem( { 'key': 'prompt.contentMissing', 'values': {} } ) }
        const schemaDir = dirname( found.filePath )
        const { allowed } = this.#environmentManager
            .allowed( { 'path': join( schemaDir, contentFile ) } )
        if( allowed === false ) { return this.#problem( { 'key': 'prompt.contentOutside', 'values': { 'file': contentFile } } ) }
        const { status, messages, prompts } = await PromptLoader
            .loadProviderPrompts( { 'prompts': { [ found.key ]: found.definition }, schemaDir } )
        if( status === false ) { return { 'content': null, 'problem': messages.join( '; ' ) } }
        return { 'content': prompts[ found.key ][ 'content' ], 'problem': null }
    }


    #problem( { key, values } ) {
        const { text } = this.#errorManager
            .message( { key, values } )
        return { 'content': null, 'problem': text }
    }


    #fail( { code, values } ) {
        const { entry } = this.#errorManager
            .entry( { code, values } )
        return Prompt
            .#failed( { 'errors': [ entry ] } )
    }


    static #failed( { errors } ) {
        return { 'result': { errors, 'messages': [], 'status': false } }
    }


    static #promptsOf( { selection } ) {
        const prompts = selection[ 'prompts' ]
        if( Array.isArray( prompts ) === false ) { return { 'refs': [] } }
        const refs = prompts
            .filter( ( ref ) => typeof ref === 'string' )
        return { refs }
    }


    static #listOf( { value } ) {
        return { 'values': Array.isArray( value ) ? value : [] }
    }


    static #textOf( { value } ) {
        return { 'text': typeof value === 'string' ? value : '' }
    }
}


export { Prompt }
