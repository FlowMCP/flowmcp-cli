import { join } from 'node:path'

import { SkillLoader } from 'flowmcp'


class Skills {
    #codeManager
    #schemas


    constructor( { codeManager, schemas } ) {
        this.#codeManager = codeManager
        this.#schemas = schemas
        Object.freeze( this )
    }


    async collect() {
        const { status, errors, files } = this.#schemas
            .skillFiles()
        if( status === false ) { return { 'status': false, errors, 'skills': [], 'notes': [] } }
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
                const { skills, notes } = await this
                    .#loadGroup( { group } )
                return { 'notes': done.notes.concat( notes ), 'skills': done.skills.concat( skills ) }
            } ), Promise.resolve( { 'notes': [], 'skills': [] } ) )
        return { 'status': true, 'errors': [], 'skills': loaded.skills, 'notes': loaded.notes }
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
                const { entry } = this.#codeManager
                    .entry( { 'code': 'SKC-W004', 'values': { 'where': `${ source }/${ namespace }`, 'reason': String( reason ) } } )
                return { namespace, source, entry }
            } )
        const entries = Object
            .entries( loaded )
            .map( ( [ fileName, skill ] ) => ( { 'file': `${ namespace }/skills/${ fileName }.mjs`, 'name': fileName, namespace, skill, source } ) )
        const renamed = entries
            .filter( ( entry ) => entry.skill[ 'name' ] !== entry.name )
            .map( ( item ) => {
                const { entry } = this.#codeManager
                    .entry( { 'code': 'SKC-W005', 'values': { 'file': `${ source }/${ item.file }`, 'name': String( item.skill[ 'name' ] ) } } )
                return { namespace, source, entry }
            } )
        return { 'skills': entries, 'notes': failed.concat( renamed ) }
    }
}


export { Skills }
