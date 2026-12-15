import { readdir } from 'node:fs/promises'
import { join, basename, extname } from 'node:path'

import { FlowMCP, SkillLoader } from 'flowmcp'

import { appConfig } from '../data/config.mjs'
import { ConfigStore } from '../lib/ConfigStore.mjs'
import { CliOutput } from '../lib/CliOutput.mjs'
import { SchemaSource } from '../lib/SchemaSource.mjs'
import { SchemaLoaderBridge } from '../lib/SchemaLoaderBridge.mjs'


// `flowmcp skill show` and the skill discovery that `flowmcp search` uses. A namespace skill
// is a file <source>/<folder>/skills/<name>.mjs with `export const skill` (spec 4.3.0,
// chapter 14 — `main.skills` is forbidden). The core SkillLoader scans every file before
// import(). Nothing is run here: placeholders stay as written, declared prefill calls are
// listed with their call command but never executed.
class SkillCommand {
    static #toolVariants = [ 'description', 'parameters', 'test', 'meta', 'call' ]


    static async collectSkills( { sources } ) {
        const skills = []
        const messages = []

        await sources
            .reduce( ( promise, source ) => promise.then( async () => {
                const { name: sourceName } = source
                const { sourceDir } = await ConfigStore.resolveSourceDir( { sourceName } )
                const { entries: folders } = await SkillCommand.#readFolder( { 'dirPath': sourceDir, sourceName, 'namespace': null, messages } )

                await folders
                    .filter( ( folder ) => folder.startsWith( '_' ) === false )
                    .reduce( ( folderPromise, folder ) => folderPromise.then( async () => {
                        const { entries } = await SkillCommand.#readFolder( {
                            'dirPath': join( sourceDir, folder, 'skills' ),
                            sourceName,
                            'namespace': folder,
                            messages
                        } )
                        const files = entries
                            .filter( ( entry ) => extname( entry ) === '.mjs' && entry.startsWith( '_' ) === false )
                            .sort()

                        if( files.length === 0 ) {
                            return
                        }

                        const skillDefinitions = files
                            .reduce( ( acc, file ) => {
                                acc[ basename( file, '.mjs' ) ] = { 'file': join( 'skills', file ) }

                                return acc
                            }, {} )
                        const { skills: loaded, messages: loadMessages } = await SkillLoader
                            .load( { skillDefinitions, 'schemaDir': join( sourceDir, folder ) } )

                        loadMessages
                            .forEach( ( message ) => {
                                messages.push( {
                                    sourceName,
                                    'namespace': folder,
                                    'message': `SKL-004 ${sourceName}/${folder}: skill file could not be loaded — ${message}`
                                } )
                            } )

                        Object.entries( loaded )
                            .forEach( ( [ fileName, skill ] ) => {
                                if( skill[ 'name' ] !== fileName ) {
                                    messages.push( {
                                        sourceName,
                                        'namespace': folder,
                                        'message': `SKL-005 ${sourceName}/${folder}/skills/${fileName}.mjs: skill.name "${skill[ 'name' ]}" differs from the file name; the file name is the address`
                                    } )
                                }

                                skills.push( {
                                    sourceName,
                                    'namespace': folder,
                                    'name': fileName,
                                    'file': `${folder}/skills/${fileName}.mjs`,
                                    skill
                                } )
                            } )
                    } ), Promise.resolve() )
            } ), Promise.resolve() )

        return { skills, messages }
    }


    static async skillShow( { ref } ) {
        const { initialized, error: initError, fix: initFix } = await ConfigStore.requireInit()
        if( !initialized ) {
            const result = CliOutput.error( { 'error': initError, 'fix': initFix } )

            return { result }
        }

        const cmd = appConfig[ 'cliCommand' ]
        const { status: refStatus, sourceName, namespace, skillName } = SkillCommand.#parseRef( { ref } )
        if( !refStatus ) {
            const result = CliOutput.error( {
                'error': `SKL-007 skill show: missing or malformed reference "${ref === undefined ? '' : ref}".`,
                'fix': `Provide: ${cmd} skill show <namespace>/<skill> (or <namespace>/skill/<skill>, or <namespace> to list its skills)`
            } )

            return { result }
        }

        const { sources, error: sourcesError, fix: sourcesFix } = await SchemaSource.listSources()
        if( sourcesError !== null && sourcesError !== undefined ) {
            const result = CliOutput.error( { 'error': sourcesError, 'fix': sourcesFix } )

            return { result }
        }

        const { skills, messages } = await SkillCommand.collectSkills( { sources } )
        const inScope = ( entry ) => entry[ 'namespace' ] === namespace && ( sourceName === null || entry[ 'sourceName' ] === sourceName )
        const scopeSkills = skills.filter( inScope )
        const scopeMessages = messages
            .filter( inScope )
            .map( ( { message } ) => message )

        if( scopeSkills.length === 0 ) {
            const where = sourceName === null ? `namespace "${namespace}"` : `namespace "${namespace}" of source "${sourceName}"`
            const result = CliOutput.error( {
                'error': `SKL-008 skill show: no skills found for ${where}.`,
                'fix': `Find skills with: ${cmd} search <keyword>`
            } )
            if( scopeMessages.length > 0 ) {
                result[ 'messages' ] = scopeMessages
            }

            return { result }
        }

        if( skillName === null ) {
            // The source prefix is only needed when the same skill name exists in two sources.
            const names = scopeSkills
                .map( ( entry ) => entry[ 'name' ] )
            const result = {
                'status': true,
                namespace,
                'skillCount': scopeSkills.length,
                'skills': scopeSkills
                    .map( ( entry ) => {
                        const { skill } = entry
                        const isShared = names.indexOf( entry[ 'name' ] ) !== names.lastIndexOf( entry[ 'name' ] )
                        const prefix = isShared ? `${entry[ 'sourceName' ]}:` : ''
                        const listed = {
                            'name': entry[ 'name' ],
                            'source': entry[ 'sourceName' ],
                            'description': skill[ 'description' ],
                            'whenToUse': skill[ 'whenToUse' ],
                            'show': `${cmd} skill show ${prefix}${namespace}/${entry[ 'name' ]}`
                        }

                        return listed
                    } ),
                'messages': scopeMessages
            }

            return { result }
        }

        const matches = scopeSkills
            .filter( ( entry ) => entry[ 'name' ] === skillName )

        if( matches.length === 0 ) {
            const available = scopeSkills
                .map( ( entry ) => entry[ 'name' ] )
                .join( ', ' )
            const result = CliOutput.error( {
                'error': `SKL-009 skill show: skill "${skillName}" not found in namespace "${namespace}".`,
                'fix': `Available in "${namespace}": ${available}`
            } )
            if( scopeMessages.length > 0 ) {
                result[ 'messages' ] = scopeMessages
            }

            return { result }
        }

        if( matches.length > 1 ) {
            const choices = matches
                .map( ( entry ) => `${entry[ 'sourceName' ]}:${namespace}/${skillName}` )
                .join( ', ' )
            const result = CliOutput.error( {
                'error': `SKL-010 skill show: skill "${namespace}/${skillName}" exists in ${matches.length} sources.`,
                'fix': `Pick one: ${choices}`
            } )

            return { result }
        }

        const [ match ] = matches
        const { skill } = match
        const { tools, prefill, messages: toolMessages } = await SkillCommand.#resolveTools( { match, sources } )
        const requires = skill[ 'requires' ] === undefined ? {} : skill[ 'requires' ]
        const input = Array.isArray( skill[ 'input' ] ) ? skill[ 'input' ] : []

        const result = {
            'status': true,
            'id': `${namespace}/skill/${skillName}`,
            'source': match[ 'sourceName' ],
            namespace,
            'name': skillName,
            'file': match[ 'file' ],
            'type': skill[ 'type' ],
            'description': skill[ 'description' ],
            'whenToUse': skill[ 'whenToUse' ],
            'output': skill[ 'output' ],
            input,
            requires,
            tools,
            prefill,
            'content': skill[ 'content' ],
            'messages': scopeMessages.concat( toolMessages )
        }

        return { result }
    }


    static renderText( { result } ) {
        const plain = ( value ) => String( value === undefined || value === null ? '' : value )
            .replace( /\s*\n\s*/g, ' ' )
            .trim()
        const cell = ( value ) => plain( value )
            .replaceAll( '|', '\\|' )
        // A required field the skill leaves empty is shown as such, not as a blank line.
        const field = ( value ) => plain( value ).length > 0 ? plain( value ) : '(not set)'
        const listOf = ( value ) => Array.isArray( value ) ? value : []
        const { name, id, description, whenToUse, output, input, requires, tools, prefill, content } = result
        const lines = [ `# ${name}`, '', field( description ), '', `- ID: \`${id}\``, `- When to use: ${field( whenToUse )}`, `- Output: ${field( output )}` ]

        const resources = listOf( requires[ 'resources' ] )
        if( resources.length > 0 ) {
            lines.push( `- Resources: ${resources.join( ', ' )}` )
        }

        const external = listOf( requires[ 'external' ] )
        if( external.length > 0 ) {
            lines.push( `- External: ${external.join( ', ' )}` )
        }

        if( input.length > 0 ) {
            lines.push( '', '## Input', '', '| Key | Type | Required | Description |', '|-----|------|----------|-------------|' )
            input
                .forEach( ( entry ) => {
                    const type = entry[ 'type' ] === 'enum'
                        ? `enum (${listOf( entry[ 'values' ] ).join( ', ' )})`
                        : entry[ 'type' ]
                    const required = entry[ 'required' ] === true ? 'yes' : 'no'
                    lines.push( `| ${cell( entry[ 'key' ] )} | ${cell( type )} | ${required} | ${cell( entry[ 'description' ] )} |` )
                } )
        }

        if( tools.length > 0 ) {
            lines.push( '', '## Tools', '', 'Placeholders in the text name these tools. Call them with the CLI name.', '', '| In the text | CLI name |', '|-------------|----------|' )
            tools
                .forEach( ( entry ) => {
                    const cliName = entry[ 'toolName' ] === null ? entry[ 'problem' ] : `\`${entry[ 'toolName' ]}\``
                    lines.push( `| \`${cell( entry[ 'ref' ] )}\` | ${cell( cliName )} |` )
                } )
        }

        if( prefill.length > 0 ) {
            lines.push( '', '## Prefill', '', '`skill show` does not run these calls. Run them yourself and use each result where the text says `{{prefill:...}}`.', '', '| Tool | Call |', '|------|------|' )
            prefill
                .forEach( ( entry ) => {
                    const call = entry[ 'call' ] === null ? entry[ 'problem' ] : `\`${entry[ 'call' ]}\``
                    lines.push( `| \`${cell( entry[ 'tool' ] )}\` | ${cell( call )} |` )
                } )
        }

        lines.push( '', '---', '', String( content ).trim() )

        const text = lines.join( '\n' )

        return { text }
    }


    static #parseRef( { ref } ) {
        const invalid = { 'status': false, 'sourceName': null, 'namespace': null, 'skillName': null }

        if( typeof ref !== 'string' || ref.trim().length === 0 ) {
            return invalid
        }

        const trimmed = ref.trim()
        const colonIndex = trimmed.indexOf( ':' )
        const slashIndex = trimmed.indexOf( '/' )
        const hasSource = colonIndex > 0 && ( slashIndex === -1 || colonIndex < slashIndex )
        const sourceName = hasSource ? trimmed.slice( 0, colonIndex ) : null
        const rest = hasSource ? trimmed.slice( colonIndex + 1 ) : trimmed
        const parts = rest.split( '/' )
        const allFilled = parts
            .every( ( part ) => part.length > 0 )

        if( !allFilled ) {
            return invalid
        }

        if( parts.length === 1 ) {
            return { 'status': true, sourceName, 'namespace': parts[ 0 ], 'skillName': null }
        }

        if( parts.length === 2 ) {
            return { 'status': true, sourceName, 'namespace': parts[ 0 ], 'skillName': parts[ 1 ] }
        }

        if( parts.length === 3 && parts[ 1 ] === 'skill' ) {
            return { 'status': true, sourceName, 'namespace': parts[ 0 ], 'skillName': parts[ 2 ] }
        }

        return invalid
    }


    static async #readFolder( { dirPath, sourceName, namespace, messages } ) {
        try {
            const entries = await readdir( dirPath )

            return { entries }
        } catch( err ) {
            const benignAbsence = err[ 'code' ] === 'ENOENT' || err[ 'code' ] === 'ENOTDIR'
            if( !benignAbsence ) {
                const where = namespace === null ? sourceName : `${sourceName}/${namespace}`
                messages.push( {
                    sourceName,
                    namespace,
                    'message': `SKL-006 ${where}: folder could not be read — ${err.message}`
                } )
            }

            return { 'entries': [] }
        }
    }


    // Maps every tool a skill names (requires.tools, {{tool:...}} placeholders, prefill) to the
    // CLI name it is called by. A bare name is looked up in the skill's own folder; a
    // namespace-qualified one (`ns/name`, `ns/tool/name`) in the schemas whose namespace is
    // `ns`. Nothing that cannot be mapped is dropped: it stays in the list with a coded reason.
    static async #resolveTools( { match, sources } ) {
        const { skill, sourceName, namespace: folder } = match
        const messages = []
        const requires = skill[ 'requires' ] === undefined ? {} : skill[ 'requires' ]
        const requiredTools = Array.isArray( requires[ 'tools' ] ) ? requires[ 'tools' ] : []
        const placeholderTools = ( Array.isArray( skill[ 'placeholders' ] ) ? skill[ 'placeholders' ] : [] )
            .filter( ( { type } ) => type === 'tool' )
            .map( ( { name } ) => name )
        const prefillEntries = Array.isArray( skill[ 'prefill' ] ) ? skill[ 'prefill' ] : []
        const refs = requiredTools
            .concat( placeholderTools )
            .filter( ( ref, index, all ) => all.indexOf( ref ) === index )

        const parsedRefs = refs
            .concat( prefillEntries.map( ( entry ) => entry[ 'tool' ] ) )
            .map( ( ref ) => SkillCommand.#parseToolRef( { ref } ) )
        const folders = parsedRefs
            .filter( ( parsed ) => parsed[ 'namespace' ] !== null )
            .map( ( parsed ) => parsed[ 'namespace' ] )
            .concat( [ folder ] )
            .filter( ( name, index, all ) => all.indexOf( name ) === index )
        const { index } = await SkillCommand.#loadToolIndex( { sources, sourceName, folders, messages } )

        const skillFile = match[ 'file' ]
        const uniqueNames = ( entries ) => entries
            .map( ( entry ) => entry[ 'toolName' ] )
            .filter( ( toolName, position, all ) => all.indexOf( toolName ) === position )
        const decide = ( { ref, candidates, scope } ) => {
            if( candidates.length === 0 ) {
                messages.push( `SKL-011 ${skillFile}: tool "${ref}" not found in ${scope}` )

                return { 'toolName': null, 'problem': 'not found (SKL-011)' }
            }

            if( candidates.length > 1 ) {
                messages.push( `SKL-012 ${skillFile}: tool "${ref}" matches ${candidates.length} tools: ${candidates.join( ', ' )}` )

                return { 'toolName': null, 'problem': `ambiguous: ${candidates.join( ', ' )} (SKL-012)` }
            }

            return { 'toolName': candidates[ 0 ], 'problem': null }
        }
        const lookup = ( { ref } ) => {
            const { base, namespace, routeName } = SkillCommand.#parseToolRef( { ref } )
            // 1. The whole name as a tool of the skill's own folder — bare names, and tool keys
            //    that look like paths (moralis: '/wallets/:address/net-worth').
            const own = uniqueNames( index
                .filter( ( entry ) => entry[ 'folder' ] === folder && entry[ 'routeName' ] === base ) )
            if( own.length > 0 || routeName === null ) {
                return decide( { ref, 'candidates': own, 'scope': `folder "${folder}"` } )
            }

            // 2. A namespace-qualified reference: `ns/name` or `ns/tool/name`.
            const qualified = uniqueNames( index
                .filter( ( entry ) => entry[ 'namespace' ] === namespace && entry[ 'routeName' ] === routeName ) )

            return decide( { ref, 'candidates': qualified, 'scope': `namespace "${namespace}"` } )
        }

        const tools = refs
            .map( ( ref ) => {
                const { toolName, problem } = lookup( { ref } )
                const entry = { ref, toolName }
                if( problem !== null ) {
                    entry[ 'problem' ] = problem
                }

                return entry
            } )

        const prefill = prefillEntries
            .map( ( entry ) => {
                const tool = entry[ 'tool' ]
                const params = entry[ 'params' ] === undefined ? {} : entry[ 'params' ]
                const { toolName, problem } = lookup( { 'ref': tool } )
                const call = toolName === null
                    ? null
                    : `${appConfig[ 'cliCommand' ]} call ${toolName} '${JSON.stringify( params )}'`
                const resolved = { tool, params, toolName, call }
                if( problem !== null ) {
                    resolved[ 'problem' ] = problem
                }

                return resolved
            } )

        const uniqueMessages = messages
            .filter( ( message, position, all ) => all.indexOf( message ) === position )

        return { tools, prefill, 'messages': uniqueMessages }
    }


    // base = the reference without a placeholder variant (`:call`, `:parameters`, …).
    // namespace/routeName are set only for the qualified forms `ns/name` and `ns/tool/name`.
    static #parseToolRef( { ref } ) {
        if( typeof ref !== 'string' || ref.length === 0 ) {
            return { 'base': '', 'namespace': null, 'routeName': null }
        }

        const variantIndex = ref.lastIndexOf( ':' )
        const variant = variantIndex === -1 ? null : ref.slice( variantIndex + 1 )
        const base = variant !== null && SkillCommand.#toolVariants.includes( variant )
            ? ref.slice( 0, variantIndex )
            : ref
        const parts = base.split( '/' )
        const namePattern = /^[a-zA-Z][a-zA-Z0-9_-]*$/
        const allNames = parts
            .every( ( part ) => namePattern.test( part ) )
        const isQualified = allNames && ( parts.length === 2 || ( parts.length === 3 && parts[ 1 ] === 'tool' ) )

        if( !isQualified ) {
            return { base, 'namespace': null, 'routeName': null }
        }

        return { base, 'namespace': parts[ 0 ], 'routeName': parts[ parts.length - 1 ] }
    }


    // Loads the schemas of the named folders of one source and lists their tools with the CLI
    // name. A schema that does not load is reported (SKL-013), never skipped silently.
    static async #loadToolIndex( { sources, sourceName, folders, messages } ) {
        const source = sources
            .find( ( entry ) => entry[ 'name' ] === sourceName )
        const schemaEntries = ( source === undefined ? [] : source[ 'schemas' ] )
            .filter( ( { file } ) => folders.some( ( folder ) => file.startsWith( `${folder}/` ) ) )
            .filter( ( { file } ) => file.includes( '/skills/' ) === false )
        const index = []

        await schemaEntries
            .reduce( ( promise, { file } ) => promise.then( async () => {
                const schemaRef = `${sourceName}/${file}`
                const { filePath } = await SchemaSource.resolveSchemaPath( { schemaRef } )
                const { main, error } = await SchemaLoaderBridge.loadSchema( { filePath } )

                if( main === null || main === undefined ) {
                    messages.push( `SKL-013 ${schemaRef}: schema could not be loaded for the tool lookup — ${error}` )

                    return
                }

                const folder = file.slice( 0, file.indexOf( '/' ) )
                const namespace = main[ 'namespace' ]
                const toolEntries = main[ 'tools' ] === undefined || main[ 'tools' ] === null ? {} : main[ 'tools' ]

                Object.keys( toolEntries )
                    .forEach( ( routeName ) => {
                        const { toolName } = FlowMCP.buildToolName( { routeName, namespace } )
                        index.push( { folder, namespace, routeName, toolName } )
                    } )
            } ), Promise.resolve() )

        return { index }
    }
}


export { SkillCommand }
