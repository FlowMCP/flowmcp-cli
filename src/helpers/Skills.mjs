import { join } from 'node:path'

import { SkillLoader } from 'flowmcp'


class Skills {
    #errorManager
    #schemas


    constructor( { errorManager, schemas } ) {
        this.#errorManager = errorManager
        this.#schemas = schemas
        Object.freeze( this )
    }


    async collect() {
        const { status, errors, files } = this.#schemas
            .skillFiles()
        if( status === false ) { return { 'status': false, errors, 'skills': [], 'messages': [] } }
        const groups = files
            .filter( ( file ) => /^[^/_][^/]*\/skills\/[^/_][^/]*\.mjs$/.test( file.file ) )
            .reduce( ( acc, file ) => {
                const [ namespace ] = file.file.split( '/' )
                const key = `${ file.source }/${ namespace }`
                const root = file.filePath.slice( 0, file.filePath.length - file.file.length )
                const group = Object.hasOwn( acc, key ) ? acc[ key ] : { namespace, 'files': [], 'schemaDir': join( root, namespace ), 'source': file.source }
                group.files = group.files.concat( [ file.file.slice( namespace.length + 1 ) ] )
                acc[ key ] = group
                return acc
            }, {} )
        const loaded = await Object
            .values( groups )
            .reduce( ( promise, group ) => promise.then( async ( done ) => {
                const { skills, messages } = await this
                    .#loadGroup( { group } )
                return { 'messages': done.messages.concat( messages ), 'skills': done.skills.concat( skills ) }
            } ), Promise.resolve( { 'messages': [], 'skills': [] } ) )
        return { 'status': true, 'errors': [], 'skills': loaded.skills, 'messages': loaded.messages }
    }


    async #loadGroup( { group } ) {
        const { namespace, schemaDir, source } = group
        const sorted = group.files
            .filter( ( file ) => file.endsWith( '.mjs' ) )
            .sort()
        const pairs = sorted
            .map( ( file ) => [ file.slice( 'skills/'.length, -'.mjs'.length ), { file } ] )
        const skillDefinitions = Object
            .fromEntries( pairs )
        const { skills: loaded, messages: loadMessages } = await SkillLoader
            .load( { skillDefinitions, schemaDir } )
        const failed = loadMessages
            .map( ( reason ) => {
                const { text } = this.#errorManager
                    .text( { 'code': 'SKC-004', 'values': { 'where': `${ source }/${ namespace }`, 'reason': String( reason ) } } )
                return { namespace, source, text }
            } )
        const entries = Object
            .entries( loaded )
            .map( ( [ fileName, skill ] ) => ( { 'file': `${ namespace }/skills/${ fileName }.mjs`, 'name': fileName, namespace, skill, source } ) )
        const renamed = entries
            .filter( ( entry ) => entry.skill[ 'name' ] !== entry.name )
            .map( ( entry ) => {
                const { text } = this.#errorManager
                    .text( { 'code': 'SKC-005', 'values': { 'file': `${ source }/${ entry.file }`, 'name': String( entry.skill[ 'name' ] ) } } )
                return { namespace, source, text }
            } )
        return { 'skills': entries, 'messages': failed.concat( renamed ) }
    }
}


export { Skills }
