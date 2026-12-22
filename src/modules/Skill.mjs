import { FlowMCP } from 'flowmcp'

import { workflowConfig } from '../config/workflow.mjs'
import { Schemas } from '../helpers/Schemas.mjs'
import { Skills } from '../helpers/Skills.mjs'
import { Benchmarks } from '../workflow/Benchmarks.mjs'
import { Experimental } from '../workflow/Experimental.mjs'
import { SchemaParts } from '../helpers/SchemaParts.mjs'
import { Defaults } from '../helpers/Defaults.mjs'


class Skill {
    static #defaults = { 'entry': { 'params': {} }, 'skill': { 'requires': {} } }
    static #toolVariants = [ 'call', 'description', 'meta', 'parameters', 'test' ]
    static #namePattern = /^[a-zA-Z][a-zA-Z0-9_-]*$/
    #environmentManager
    #codeManager
    #schemas
    #skills
    #benchmarks


    constructor( { codeManager, environmentManager } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#schemas = new Schemas( { codeManager, environmentManager } )
        this.#skills = new Skills( { codeManager, 'schemas': this.#schemas } )
        this.#benchmarks = new Benchmarks( { environmentManager } )
        Object.freeze( this )
    }


    renderText( { result } ) {
        const plain = ( value ) => String( value === undefined || value === null ? '' : value )
            .replace( /\s*\n\s*/g, ' ' )
            .trim()
        const cell = ( value ) => plain( value )
            .replaceAll( '|', '\\|' )
        const field = ( value ) => plain( value ).length > 0 ? plain( value ) : '(not set)'
        const listOf = ( value ) => Array.isArray( value ) ? value : []
        const { name, id, description, whenToUse, output, input, requires, tools, prefill, content } = result
        const head = [ `# ${ name }`, '', field( description ), '', `- ID: \`${ id }\``, `- When to use: ${ field( whenToUse ) }`, `- Output: ${ field( output ) }` ]
        const resources = listOf( requires[ 'resources' ] )
        const external = listOf( requires[ 'external' ] )
        const needs = []
            .concat( resources.length > 0 ? [ `- Resources: ${ resources.join( ', ' ) }` ] : [] )
            .concat( external.length > 0 ? [ `- External: ${ external.join( ', ' ) }` ] : [] )
        const inputRows = input
            .map( ( entry ) => {
                const type = entry[ 'type' ] === 'enum' ? `enum (${ listOf( entry[ 'values' ] ).join( ', ' ) })` : entry[ 'type' ]
                const required = entry[ 'required' ] === true ? 'yes' : 'no'
                return `| ${ cell( entry[ 'key' ] ) } | ${ cell( type ) } | ${ required } | ${ cell( entry[ 'description' ] ) } |`
            } )
        const inputBlock = inputRows.length === 0 ? [] : [ '', '## Input', '', '| Key | Type | Required | Description |', '|-----|------|----------|-------------|' ].concat( inputRows )
        const toolRows = tools
            .map( ( entry ) => {
                const cliName = entry[ 'toolName' ] === null ? entry[ 'problem' ] : `\`${ entry[ 'toolName' ] }\``
                return `| \`${ cell( entry[ 'ref' ] ) }\` | ${ cell( cliName ) } |`
            } )
        const toolBlock = toolRows.length === 0 ? [] : [ '', '## Tools', '', 'Placeholders in the text name these tools. Call them with the CLI name.', '', '| In the text | CLI name |', '|-------------|----------|' ].concat( toolRows )
        const prefillRows = prefill
            .map( ( entry ) => {
                const call = entry[ 'call' ] === null ? entry[ 'problem' ] : `\`${ entry[ 'call' ] }\``
                return `| \`${ cell( entry[ 'tool' ] ) }\` | ${ cell( call ) } |`
            } )
        const prefillBlock = prefillRows.length === 0 ? [] : [ '', '## Prefill', '', '`skill show` does not run these calls. Run them yourself and use each result where the text says `{{prefill:...}}`.', '', '| Tool | Call |', '|------|------|' ].concat( prefillRows )
        const text = head
            .concat( needs, inputBlock, toolBlock, prefillBlock, [ '', '---', '', String( content ).trim() ] )
            .join( '\n' )
        return { text }
    }


    async skillShow( { ref } ) {
        const { is } = Benchmarks
            .isReference( { ref, 'withSkill': true } )
        if( is === true ) { return this.#benchmarkSkill( { ref } ) }
        const { sourceName, namespace, skillName } = Skill
            .#parseRef( { ref } )
        const { status, errors, skills, notes } = await this.#skills
            .collect()
        if( status === false ) { return { 'result': { 'codes': errors, 'status': false } } }
        const inScope = ( entry ) => entry.namespace === namespace && ( sourceName === null || entry.source === sourceName )
        const scopeSkills = skills
            .filter( inScope )
        const scopeNotes = notes
            .filter( inScope )
            .map( ( note ) => note.entry )
        if( scopeSkills.length === 0 ) {
            const where = sourceName === null ? `namespace '${ namespace }'` : `namespace '${ namespace }' of source '${ sourceName }'`
            return this.#fail( { 'code': 'SKC-E008', 'values': { where }, 'notes': scopeNotes } )
        }
        if( skillName === null ) { return this.#listing( { namespace, scopeSkills, scopeNotes } ) }
        const matches = scopeSkills
            .filter( ( entry ) => entry.name === skillName )
        if( matches.length === 0 ) {
            const available = scopeSkills
                .map( ( entry ) => entry.name )
                .join( ', ' )
            return this.#fail( { 'code': 'SKC-E009', 'values': { 'skill': skillName, namespace, available }, 'notes': scopeNotes } )
        }
        if( matches.length > 1 ) {
            const choices = matches
                .map( ( entry ) => `${ entry.source }:${ namespace }/skill/${ skillName }` )
                .join( ', ' )
            return this.#fail( { 'code': 'SKC-E010', 'values': { 'skill': `${ namespace }/skill/${ skillName }`, 'count': matches.length, choices }, 'notes': scopeNotes } )
        }
        const [ match ] = matches
        const { skill } = match
        const { tools, prefill, notes: toolNotes } = await this
            .#resolveTools( { match } )
        const { entry: success } = this.#codeManager
            .entry( { 'code': 'SKC-S014', 'values': { 'skill': `${ namespace }/skill/${ skillName }` } } )
        const result = {
            'codes': scopeNotes.concat( toolNotes, [ success ] ), 'content': skill[ 'content' ], 'description': skill[ 'description' ], 'file': match.file, 'id': `${ namespace }/skill/${ skillName }`,
            'input': Array.isArray( skill[ 'input' ] ) ? skill[ 'input' ] : [], 'name': skillName,
            namespace, 'output': skill[ 'output' ], prefill, 'requires': Defaults.of( { 'source': skill, 'defaults': Skill.#defaults.skill } ).requires,
            'source': match.source, 'status': true, tools, 'type': skill[ 'type' ], 'whenToUse': skill[ 'whenToUse' ]
        }
        return { result }
    }


    async #benchmarkSkill( { ref } ) {
        const { value } = this.#environmentManager
            .setting( { 'key': 'experimental' } )
        const { status: enabled, findings: off } = Experimental
            .read( { value, 'version': workflowConfig[ 'experimentalVersion' ] } )
        if( enabled === false ) { return this.#failWith( { 'findings': off, 'errors': [] } ) }
        const parts = ref.split( '/' )
        const benchmarkRef = parts.slice( 0, 2 ).join( '/' )
        const skillName = parts.length > 2 ? parts[ 2 ] : null
        const { status, errors, findings, entry } = this.#benchmarks
            .resolve( { 'ref': benchmarkRef } )
        if( status === false ) { return this.#failWith( { findings, errors } ) }
        const { status: loaded, errors: loadErrors, findings: loadFindings, benchmark } = await this.#benchmarks
            .load( { entry } )
        if( loaded === false ) { return this.#failWith( { 'findings': loadFindings, 'errors': loadErrors } ) }
        const names = Object
            .keys( benchmark.skills )
        if( skillName === null ) {
            const { name: cliName } = this.#environmentManager
                .cli()
            const listed = names
                .map( ( name ) => ( { 'description': benchmark.skills[ name ][ 'description' ], name, 'show': `${ cliName } skill show ${ benchmarkRef }/${ name }`, 'source': benchmark.source, 'whenToUse': benchmark.skills[ name ][ 'whenToUse' ] } ) )
            const { entry: success } = this.#codeManager
                .entry( { 'code': 'SKC-S015', 'values': { 'namespace': benchmarkRef, 'count': listed.length } } )
            return { 'result': { 'codes': [ success ], 'namespace': benchmarkRef, 'skillCount': listed.length, 'skills': listed, 'status': true } }
        }
        if( names.includes( skillName ) === false ) {
            return this.#fail( { 'code': 'SKC-E009', 'values': { 'skill': skillName, 'namespace': benchmarkRef, 'available': names.join( ', ' ) }, 'notes': [] } )
        }
        const skill = benchmark.skills[ skillName ]
        const id = `${ benchmarkRef }/${ skillName }`
        const { entry: success } = this.#codeManager
            .entry( { 'code': 'SKC-S014', 'values': { 'skill': id } } )
        const result = {
            'codes': [ success ], 'content': skill[ 'content' ], 'description': skill[ 'description' ], 'file': `${ benchmark.namespace }/${ benchmark.name }/skills/${ skillName }.mjs`, id,
            'input': Array.isArray( skill[ 'input' ] ) ? skill[ 'input' ] : [], 'name': skillName,
            'namespace': benchmark.namespace, 'output': skill[ 'output' ], 'prefill': [], 'requires': Defaults.of( { 'source': skill, 'defaults': Skill.#defaults.skill } ).requires,
            'source': benchmark.source, 'status': true, 'tools': [], 'type': skill[ 'type' ], 'whenToUse': skill[ 'whenToUse' ]
        }
        return { result }
    }


    #failWith( { findings, errors } ) {
        const entries = findings
            .map( ( finding ) => this.#codeManager.entry( finding ).entry )
            .concat( errors )
        return { 'result': { 'codes': entries, 'status': false } }
    }


    #fail( { code, values, notes } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return { 'result': { 'codes': notes.concat( [ entry ] ), 'status': false } }
    }


    #listing( { namespace, scopeSkills, scopeNotes } ) {
        const { name: cliName } = this.#environmentManager
            .cli()
        const names = scopeSkills
            .map( ( entry ) => entry.name )
        const listed = scopeSkills
            .map( ( entry ) => {
                const shared = names.indexOf( entry.name ) !== names.lastIndexOf( entry.name )
                const prefix = shared === true ? `${ entry.source }:` : ''
                return { 'description': entry.skill[ 'description' ], 'name': entry.name, 'show': `${ cliName } skill show ${ prefix }${ namespace }/skill/${ entry.name }`, 'source': entry.source, 'whenToUse': entry.skill[ 'whenToUse' ] }
            } )
        const { entry: success } = this.#codeManager
            .entry( { 'code': 'SKC-S015', 'values': { namespace, 'count': listed.length } } )
        return { 'result': { 'codes': scopeNotes.concat( [ success ] ), namespace, 'skillCount': listed.length, 'skills': listed, 'status': true } }
    }


    async #resolveTools( { match } ) {
        const { skill, source, namespace: folder, file: skillFile } = match
        const requires = Defaults.of( { 'source': skill, 'defaults': Skill.#defaults.skill } ).requires
        const requiredTools = Array.isArray( requires[ 'tools' ] ) ? requires[ 'tools' ] : []
        const placeholderTools = ( Array.isArray( skill[ 'placeholders' ] ) ? skill[ 'placeholders' ] : [] )
            .filter( ( placeholder ) => placeholder[ 'type' ] === 'tool' )
            .map( ( placeholder ) => placeholder[ 'name' ] )
        const prefillEntries = Array.isArray( skill[ 'prefill' ] ) ? skill[ 'prefill' ] : []
        const refs = requiredTools
            .concat( placeholderTools )
            .filter( ( ref, index, all ) => all.indexOf( ref ) === index )
        const folders = refs
            .concat( prefillEntries.map( ( entry ) => entry[ 'tool' ] ) )
            .map( ( ref ) => {
                const { namespace } = Skill
                    .#parseToolRef( { ref } )
                return namespace
            } )
            .filter( ( name ) => name !== null )
            .concat( [ folder ] )
            .filter( ( name, index, all ) => all.indexOf( name ) === index )
        const { index, notes: indexNotes } = await this
            .#toolIndex( { source, folders } )
        const lookups = refs
            .concat( prefillEntries.map( ( entry ) => entry[ 'tool' ] ) )
            .map( ( ref ) => {
                const { toolName, problem, note } = this
                    .#lookup( { ref, index, folder, skillFile } )
                return { note, problem, ref, toolName }
            } )
        const found = ( ref ) => lookups.find( ( item ) => item.ref === ref )
        const tools = refs
            .map( ( ref ) => {
                const { toolName, problem } = found( ref )
                return problem === null ? { ref, toolName } : { problem, ref, toolName }
            } )
        const { name: cliName } = this.#environmentManager
            .cli()
        const prefill = prefillEntries
            .map( ( entry ) => {
                const tool = entry[ 'tool' ]
                const params = Defaults.of( { 'source': entry, 'defaults': Skill.#defaults.entry } ).params
                const { toolName, problem } = found( tool )
                const call = toolName === null ? null : `${ cliName } call ${ toolName } '${ JSON.stringify( params ) }'`
                return problem === null ? { call, params, tool, toolName } : { call, params, problem, tool, toolName }
            } )
        const notes = indexNotes
            .concat( lookups.map( ( item ) => item.note ) )
            .filter( ( note, position, all ) => note !== null && all.findIndex( ( other ) => other !== null && other.text === note.text ) === position )
        return { tools, prefill, notes }
    }


    #lookup( { ref, index, folder, skillFile } ) {
        const { base, namespace, routeName } = Skill
            .#parseToolRef( { ref } )
        const unique = ( entries ) => entries
            .map( ( entry ) => entry.toolName )
            .filter( ( name, position, all ) => all.indexOf( name ) === position )
        const own = unique( index.filter( ( entry ) => entry.folder === folder && entry.routeName === base ) )
        const useOwn = own.length > 0 || routeName === null
        const candidates = useOwn === true ? own : unique( index.filter( ( entry ) => entry.namespace === namespace && entry.routeName === routeName ) )
        const scope = useOwn === true ? `folder '${ folder }'` : `namespace '${ namespace }'`
        if( candidates.length === 1 ) { return { 'toolName': candidates[ 0 ], 'problem': null, 'note': null } }
        if( candidates.length === 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'SKC-W011', 'values': { 'file': skillFile, ref, scope } } )
            return { 'toolName': null, 'problem': `not found (${ entry.code })`, 'note': entry }
        }
        const { entry } = this.#codeManager
            .entry( { 'code': 'SKC-W012', 'values': { 'file': skillFile, ref, 'candidates': candidates.join( ', ' ) } } )
        return { 'toolName': null, 'problem': `ambiguous: ${ candidates.join( ', ' ) } (${ entry.code })`, 'note': entry }
    }


    async #toolIndex( { source, folders } ) {
        const { status, errors, sources } = this.#schemas
            .sources()
        if( status === false ) { return { 'index': [], 'notes': errors.map( ( cause ) => this.#codeManager.wrap( { 'code': 'SKC-W013', 'values': { 'ref': 'schemaFolders' }, cause } ).entry ) } }
        const own = sources
            .find( ( entry ) => entry.name === source )
        const entries = ( own === undefined ? [] : own.schemas )
            .filter( ( entry ) => folders.some( ( name ) => entry.file.startsWith( `${ name }/` ) ) )
        const collected = await entries
            .reduce( ( promise, entry ) => promise.then( async ( done ) => {
                const { status: loaded, errors: loadErrors, main } = await this.#schemas
                    .load( { 'filePath': entry.filePath, 'bustCache': false } )
                if( loaded === false ) {
                    const { entry: note } = this.#codeManager
                        .wrap( { 'code': 'SKC-W013', 'values': { 'ref': entry.ref }, 'cause': loadErrors[ 0 ] } )
                    return { 'index': done.index, 'notes': done.notes.concat( [ note ] ) }
                }
                const folder = entry.file.slice( 0, entry.file.indexOf( '/' ) )
                const items = Object
                    .keys( SchemaParts.of( { main } ).tools )
                    .map( ( routeName ) => {
                        const { toolName } = FlowMCP
                            .buildToolName( { routeName, 'namespace': main[ 'namespace' ] } )
                        return { folder, 'namespace': main[ 'namespace' ], routeName, toolName }
                    } )
                return { 'index': done.index.concat( items ), 'notes': done.notes }
            } ), Promise.resolve( { 'index': [], 'notes': [] } ) )
        return collected
    }


    static #parseRef( { ref } ) {
        const colon = ref.indexOf( ':' )
        const sourceName = colon === -1 ? null : ref.slice( 0, colon )
        const rest = colon === -1 ? ref : ref.slice( colon + 1 )
        const [ namespace, , skillName ] = rest.split( '/' )
        return { sourceName, namespace, 'skillName': skillName === undefined ? null : skillName }
    }


    static #parseToolRef( { ref } ) {
        if( typeof ref !== 'string' || ref.length === 0 ) { return { 'base': '', 'namespace': null, 'routeName': null } }
        const variantIndex = ref.lastIndexOf( ':' )
        const variant = variantIndex === -1 ? null : ref.slice( variantIndex + 1 )
        const base = variant !== null && Skill.#toolVariants.includes( variant ) ? ref.slice( 0, variantIndex ) : ref
        const parts = base.split( '/' )
        const names = parts
            .every( ( part ) => Skill.#namePattern.test( part ) )
        const qualified = names === true && ( parts.length === 2 || ( parts.length === 3 && parts[ 1 ] === 'tool' ) )
        if( qualified === false ) { return { base, 'namespace': null, 'routeName': null } }
        return { base, 'namespace': parts[ 0 ], 'routeName': parts[ parts.length - 1 ] }
    }
}


export { Skill }
