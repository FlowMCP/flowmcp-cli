import { parseArgs } from 'node:util'


class CommandManager {
    static #shapes = {
        'config': [ 'args', 'cli', 'flags', 'notes', 'requirements', 'tree', 'types' ],
        'cli': [ 'description', 'globalFlags', 'prefixes', 'tiers' ],
        'arg': [ 'default', 'description', 'example', 'hint', 'required', 'type', 'variadic' ],
        'flag': [ 'default', 'description', 'short', 'type' ],
        'type': [ 'base', 'description', 'example', 'exampleFrom', 'form', 'listAllowed', 'max', 'min', 'pattern', 'values', 'valuesFrom' ],
        'requirement': [ 'code', 'description' ],
        'node': [ 'args', 'children', 'constraints', 'description', 'flags', 'help', 'output', 'requires' ],
        'help': [ 'aliases', 'deprecated', 'hidden', 'notes', 'section', 'tier' ],
        'constraints': [ 'exactlyOne', 'required' ],
        'envelope': [ 'defaults', 'errors', 'hint', 'messages', 'status' ]
    }
    static #baseTypes = [ 'boolean', 'csv', 'enum', 'integer', 'json', 'path', 'string' ]
    static #outputs = [ 'interactive', 'json', 'jsonWithSummary', 'text', 'textUnlessJson' ]
    static #usedCodes = [
        'CMD-001', 'CMD-002', 'CMD-003', 'CMD-004', 'CMD-005', 'CMD-006', 'CMD-007', 'CMD-008', 'CMD-009', 'CMD-010',
        'CMD-011', 'CMD-012', 'CMD-013', 'CMD-014', 'CMD-015', 'CMD-016', 'CMD-020', 'CMD-021', 'CMD-022', 'CMD-023',
        'CMD-024', 'CMD-025', 'CMD-040', 'CMD-041', 'CMD-051', 'CMD-052', 'CMD-056', 'CMD-057', 'CMD-058', 'CMD-060',
        'CMD-061', 'CMD-062', 'CMD-063', 'CMD-065', 'CMD-066', 'CMD-067', 'CMD-068'
    ]

    #config
    #errorManager
    #cliName


    constructor( { config, errorManager, cliName } ) {
        this.#config = config
        this.#errorManager = errorManager
        this.#cliName = cliName
    }


    static create( { config, errorManager, cliName } ) {
        const commandManager = new CommandManager( { config, errorManager, cliName } )
        const { findings } = commandManager.#checkConfig()
        if( findings.length > 0 ) {
            const { error } = errorManager.answer( { findings, 'notes': [] } )
            return { 'status': false, error, 'commandManager': null }
        }
        return { 'status': true, 'error': null, commandManager }
    }


    parse( { argv } ) {
        const { positionals, values } = this.#split( { argv } )
        const { status: s1, error: e1, node, path, rest } = this.#resolve( { positionals, values } )
        if( s1 === false ) { return { 'status': false, 'error': e1, 'input': null, 'explain': { 'args': {}, 'examples': [], 'hint': null } } }
        const { node: target, path: targetPath, rest: targetRest, values: targetValues } = this.#helpInstead( { node, path, rest, values } )
        const { status: s2, error: e2, input, explain } = this.#validate( { 'node': target, 'path': targetPath, 'rest': targetRest, 'values': targetValues } )
        if( s2 === false ) { return { 'status': false, 'error': e2, 'input': null, explain } }
        return { 'status': true, 'error': null, input, 'explain': null }
    }


    reject( { field, value, allowed } ) {
        const { finding } = CommandManager
            .#notAllowed( { 'name': field.name, value, allowed, 'runtime': field.spec.listAllowed } )
        const { finding: full, examples } = this.#withContext( { 'finding': Object.assign( {}, finding, { field } ), 'path': field.path, 'node': field.node } )
        const { error } = this.#errorManager.answer( { 'findings': [ { 'code': full.code, 'values': full.values } ], 'notes': [] } )
        return { 'status': false, error, examples }
    }


    render( { input, response } ) {
        const { response: enveloped } = this.#envelope( { response } )
        const { response: reported } = this.#reportDefaults( { 'response': enveloped, 'defaults': input.defaults } )
        const warnings = input.deprecated === null
            ? []
            : [ this.#errorManager.text( { 'code': 'CMD-020', 'values': { 'path': input.path.join( ' ' ), 'reason': input.deprecated } } ).text ]
        const output = this.#render( { 'output': input.output, 'response': reported, 'flags': input.flags, warnings } )
        return { output, 'result': reported.result }
    }


    catalog() {
        const { runnable, hints, requirements } = Object
            .entries( this.#config.tree )
            .map( ( [ name, node ] ) => this.#collect( { node, 'path': [ name ] } ) )
            .reduce( ( acc, item ) => ( {
                'runnable': acc.runnable.concat( item.runnable ),
                'hints': acc.hints.concat( item.hints ),
                'requirements': acc.requirements.concat( item.requirements )
            } ), { 'runnable': [], 'hints': [], 'requirements': [] } )
        const sources = Object
            .entries( this.#config.types )
            .map( ( [ type, entry ] ) => [ [ type, entry.base, entry.valuesFrom ], [ type, entry.base, entry.exampleFrom ] ] )
            .flat()
            .filter( ( [ , , source ] ) => source !== null )
            .map( ( [ type, base, source ] ) => ( { base, source, type } ) )
        return { 'cliName': this.#cliName, hints, requirements, runnable, sources }
    }


    inspect( { argv } ) {
        const { positionals, values } = this.#split( { argv } )
        const { status: s1, error: e1, node, path, rest } = this.#resolve( { positionals, values } )
        if( s1 === false ) {
            return { 'inspection': { argv, 'words': positionals, 'status': false, 'error': e1 } }
        }
        const { status, error, input } = this.#validate( { node, path, rest, values } )
        const { specs } = this.#argSpecs( { node } )
        const steps = path
            .map( ( word, index ) => {
                const isLast = index === path.length - 1
                const ownArgs = isLast === true && Object.keys( node.children ).length > 0
                const matched = isLast === false ? 'branch' : ( ownArgs === true ? 'branch, no child matched: runs with its own args' : 'leaf' )
                return { word, matched }
            } )
        const args = specs
            .map( ( spec, index ) => ( {
                'name': spec.name,
                'type': spec.typeName,
                'required': spec.required,
                'raw': spec.variadic === true ? rest.slice( index ) : ( rest[ index ] === undefined ? null : rest[ index ] ),
                'source': rest[ index ] === undefined ? 'default' : 'given',
                'value': status === true ? input.args[ spec.name ] : null
            } ) )
        const flags = this.#acceptedFlags( { node } ).names
            .map( ( name ) => ( {
                name,
                'type': this.#config.flags[ name ].type,
                'source': values[ name ] === undefined ? 'default' : 'given',
                'value': status === true ? input.flags[ name ] : null
            } ) )
        const inspection = {
            argv, 'words': positionals, steps, 'command': path.join( ' ' ), 'usage': this.#usage( { path, node } ).usage,
            'output': node.output, args, flags, status, error
        }
        return { inspection }
    }


    renderHelp( { path } ) {
        const isRoot = path.length === 0 || ( path.length === 1 && this.#config.cli.prefixes.includes( path[ 0 ] ) )
        if( isRoot === true ) { return this.#renderTierHelp( { 'tier': path.length === 0 ? 'agent' : 'dev' } ) }
        const { node } = this.#lookup( { path } )
        const { usage } = this.#usage( { path, node } )
        const children = Object
            .entries( node.children )
            .filter( ( [ , child ] ) => child.help.hidden === false )
            .map( ( [ name, child ] ) => `  ${ this.#usage( { 'path': path.concat( [ name ] ), 'node': child } ).usage.padEnd( 52 ) } ${ child.description }` )
        const args = this.#argSpecs( { node } ).specs
            .map( ( spec ) => `  ${ spec.name.padEnd( 24 ) } ${ spec.description } ${ this.#ruleOrDefault( { spec } ).text }` )
        const flags = node.flags
            .map( ( name ) => {
                const { spec } = this.#resolveSpec( { name, 'entry': this.#config.flags[ name ] } )
                return `  --${ name.padEnd( 22 ) } ${ spec.description } ${ this.#ruleOrDefault( { spec } ).text }`
            } )
        const requires = node.requires
            .map( ( key ) => `  ${ key.padEnd( 24 ) } ${ this.#errorManager.fill( { 'template': this.#config.requirements[ key ].description, 'values': {}, 'label': `requirement ${ key }` } ).text }` )
        const notes = node.help.notes
            .map( ( key ) => this.#config.notes[ key ]
                .map( ( line ) => `  ${ this.#errorManager.fill( { 'template': line, 'values': {}, 'label': `note ${ key }` } ).text }` )
                .join( '\n' ) )
        const blocks = [
            [ `Usage: ${ usage }`, '', node.description ],
            children.length > 0 ? [ '', 'Commands:' ].concat( children ) : [],
            args.length > 0 ? [ '', 'Arguments:' ].concat( args ) : [],
            flags.length > 0 ? [ '', 'Options:' ].concat( flags ) : [],
            requires.length > 0 ? [ '', 'Requires:' ].concat( requires ) : [],
            notes.length > 0 ? [ '', 'Notes:' ].concat( notes ) : []
        ]
        return { 'text': blocks.flat().join( '\n' ) + '\n' }
    }


    #split( { argv } ) {
        const options = Object
            .entries( this.#config.flags )
            .reduce( ( acc, [ name, flag ] ) => {
                acc[ name ] = { 'type': flag.type === 'boolean' ? 'boolean' : 'string' }
                if( flag.short !== null ) { acc[ name ][ 'short' ] = flag.short }
                return acc
            }, {} )
        const { positionals: raw, values } = parseArgs( { 'args': argv, options, 'allowPositionals': true, 'strict': false } )
        const hasPrefix = raw.length >= 2 && this.#config.cli.prefixes.includes( raw[ 0 ] )
        const positionals = hasPrefix === true ? raw.slice( 1 ) : raw
        return { positionals, values }
    }


    #resolve( { positionals, values } ) {
        const { tree, cli } = this.#config
        const first = positionals[ 0 ]
        if( first === undefined && values[ 'version' ] === true ) {
            return { 'status': true, 'error': null, 'node': tree.version, 'path': [ 'version' ], 'rest': [] }
        }
        if( first === undefined || ( cli.prefixes.includes( first ) && positionals.length === 1 ) ) {
            return { 'status': true, 'error': null, 'node': tree.help, 'path': [ 'help' ], 'rest': first === undefined ? [] : [ first ] }
        }
        const { name } = CommandManager
            .#match( { 'children': tree, 'word': first } )
        if( name !== null ) {
            return this.#descend( { 'node': tree[ name ], 'path': [ name ], 'rest': positionals.slice( 1 ), values } )
        }
        const candidates = Object
            .entries( tree )
            .filter( ( [ , node ] ) => node.help.hidden === false )
            .map( ( [ key ] ) => key )
        const { suggestion } = CommandManager
            .#closest( { 'word': first, candidates } )
        const call = suggestion === null
            ? { 'code': 'CMD-001', 'values': { 'command': first } }
            : { 'code': 'CMD-021', 'values': { 'command': first, suggestion } }
        const { error } = this.#errorManager.answer( { 'findings': [ { 'code': call.code, 'values': call.values } ], 'notes': [] } )
        return { 'status': false, error, 'node': null, 'path': null, 'rest': null }
    }


    #descend( { node, path, rest, values } ) {
        const next = rest[ 0 ]
        const { name } = CommandManager
            .#match( { 'children': node.children, 'word': next } )
        if( name !== null ) {
            return this.#descend( { 'node': node.children[ name ], 'path': path.concat( [ name ] ), 'rest': rest.slice( 1 ), values } )
        }
        if( node.output !== null || values[ 'help' ] === true ) {
            return { 'status': true, 'error': null, node, path, rest }
        }
        const available = Object
            .keys( node.children )
            .filter( ( key ) => node.children[ key ].help.hidden === false )
            .join( ', ' )
        const { suggestion } = CommandManager
            .#closest( { 'word': next, 'candidates': Object.keys( node.children ) } )
        const call = next === undefined
            ? { 'code': 'CMD-003', 'values': { 'path': path.join( ' ' ), available } }
            : suggestion === null
                ? { 'code': 'CMD-002', 'values': { 'sub': next, 'path': path.join( ' ' ), available } }
                : { 'code': 'CMD-022', 'values': { 'sub': next, 'path': path.join( ' ' ), suggestion } }
        const { error } = this.#errorManager.answer( { 'findings': [ { 'code': call.code, 'values': call.values } ], 'notes': [] } )
        return { 'status': false, error, 'node': null, 'path': null, 'rest': null }
    }


    #helpInstead( { node, path, rest, values } ) {
        const wantsHelp = values[ 'help' ] === true && path[ 0 ] !== 'help'
        if( wantsHelp === false ) { return { node, path, rest, values } }
        return { 'node': this.#config.tree.help, 'path': [ 'help' ], 'rest': path, 'values': {} }
    }


    #validate( { node, path, rest, values } ) {
        const pathText = path.join( ' ' )
        const { usage } = this.#usage( { path, node } )
        const { names: accepted } = this.#acceptedFlags( { node } )
        const { specs } = this.#argSpecs( { node } )
        const isVariadic = specs.length > 0 && specs[ specs.length - 1 ].variadic === true
        const extra = isVariadic === true ? [] : rest.slice( specs.length )
        const flagFindings = Object
            .keys( values )
            .filter( ( name ) => accepted.includes( name ) === false )
            .map( ( name ) => {
                const { suggestion } = CommandManager
                    .#closest( { 'word': name, 'candidates': accepted } )
                return suggestion === null
                    ? { 'code': 'CMD-006', 'values': { 'flag': name, 'path': pathText, 'accepted': accepted.map( ( item ) => `--${ item }` ).join( ', ' ) }, 'arg': null, 'field': null, 'given': null }
                    : { 'code': 'CMD-023', 'values': { 'flag': name, 'path': pathText, suggestion }, 'arg': null, 'field': null, 'given': null }
            } )
        const extraFindings = extra.length > 0 && flagFindings.length === 0
            ? [ { 'code': 'CMD-005', 'values': { 'extra': extra.join( ' ' ), usage }, 'arg': null, 'field': null, 'given': null } ]
            : []
        const jsonIndex = specs.findIndex( ( spec ) => spec.type === 'json' )
        const swapped = specs
            .slice( 0, Math.max( jsonIndex, 0 ) )
            .find( ( spec, index ) => typeof rest[ index ] === 'string' && /^\s*[[{]/.test( rest[ index ] ) )
        const swapFindings = swapped === undefined
            ? []
            : [ { 'code': 'CMD-015', 'values': { 'arg': swapped.name, 'jsonArg': specs[ jsonIndex ].name, usage }, 'arg': specs[ jsonIndex ].name, 'field': null, 'given': { [ swapped.name ]: rest[ jsonIndex ] } } ]
        const argResults = specs
            .map( ( spec, index ) => {
                const raw = spec.variadic === true ? rest.slice( index ) : rest[ index ]
                const missing = raw === undefined || ( Array.isArray( raw ) === true && raw.length === 0 )
                if( missing === true && spec.required === true ) {
                    return { 'name': spec.name, 'value': null, 'defaulted': false, 'findings': [ { 'code': 'CMD-004', 'values': { 'arg': spec.name, usage }, 'arg': spec.name, 'field': null, 'given': null } ] }
                }
                if( missing === true ) { return { 'name': spec.name, 'value': spec.default, 'defaulted': true, 'findings': [] } }
                const { value, findings } = this.#convert( { 'name': spec.name, spec, raw } )
                const marked = findings
                    .map( ( finding ) => Object.assign( {}, finding, { 'arg': spec.name, 'field': { 'name': spec.name, 'flag': null, spec, path, node }, 'given': null } ) )
                return { 'name': spec.name, value, 'defaulted': false, 'findings': marked }
            } )
        const flagResults = accepted
            .map( ( name ) => {
                const { spec } = this.#resolveSpec( { name, 'entry': this.#config.flags[ name ] } )
                const raw = values[ name ]
                if( raw === undefined ) { return { name, 'value': spec.default, 'defaulted': true, 'findings': [] } }
                if( spec.type !== 'boolean' && raw === true ) {
                    return { name, 'value': null, 'defaulted': false, 'findings': [ { 'code': 'CMD-007', 'values': { 'flag': name }, 'arg': null, 'field': null, 'given': null } ] }
                }
                const { value, findings } = this.#convert( { 'name': `--${ name }`, spec, raw } )
                const marked = findings
                    .map( ( finding ) => Object.assign( {}, finding, { 'arg': null, 'field': { 'name': `--${ name }`, 'flag': name, spec, path, node }, 'given': null } ) )
                return { name, value, 'defaulted': false, 'findings': marked }
            } )
        const flagPairs = flagResults
            .map( ( { name, value } ) => [ name, value ] )
        const flagValues = Object
            .fromEntries( flagPairs )
        const { findings: constraintFindings } = this.#checkConstraints( { node, 'flags': flagValues, pathText } )
        const findings = swapFindings.length > 0
            ? swapFindings
            : [
                flagFindings, extraFindings,
                argResults.map( ( item ) => item.findings ).flat(),
                flagResults.map( ( item ) => item.findings ).flat(),
                constraintFindings
            ].flat()
        if( findings.length > 0 ) {
            const [ first ] = findings
            const validPairs = argResults
                .filter( ( item ) => item.findings.length === 0 )
                .map( ( { name, value } ) => [ name, value ] )
            const validArgs = Object
                .fromEntries( validPairs )
            const given = first.given !== null ? first.given : validArgs
            const contexts = findings
                .map( ( item ) => this.#withContext( { 'finding': item, path, node } ) )
            const { error } = this.#errorManager.answer( { 'findings': contexts.map( ( { finding } ) => finding ), 'notes': [] } )
            const examples = contexts
                .map( ( item ) => item.examples )
                .flat()
                .filter( ( item, index, all ) => all.findIndex( ( other ) => other.placeholder === item.placeholder ) === index )
            const hinted = findings
                .map( ( item ) => specs.find( ( spec ) => spec.name === item.arg ) )
                .find( ( spec ) => spec !== undefined && spec.hint !== null )
            const hint = hinted === undefined ? null : hinted.hint
            const explain = { 'args': given, examples, hint }
            return { 'status': false, error, 'input': null, explain }
        }
        const globalFlags = this.#config.cli.globalFlags
        const defaultedFlags = flagResults
            .filter( ( item ) => item.defaulted === true && globalFlags.includes( item.name ) === false )
            .map( ( { name, value } ) => [ `--${ name }`, value ] )
        const defaultedPairs = argResults
            .filter( ( item ) => item.defaulted === true )
            .map( ( { name, value } ) => [ name, value ] )
            .concat( defaultedFlags )
        const defaults = Object
            .fromEntries( defaultedPairs )
        const argPairs = argResults
            .map( ( { name, value } ) => [ name, value ] )
        const args = Object
            .fromEntries( argPairs )
        const { sources } = this.#sourceFields( { node, path, args, 'flags': flagValues } )
        const requires = node.requires
            .map( ( key ) => ( { key, 'code': this.#config.requirements[ key ].code } ) )
        const input = Object.freeze( {
            'args': this.#strict( { 'values': args, 'label': `args of '${ pathText }'` } ).view,
            defaults,
            'deprecated': node.help.deprecated,
            'flags': this.#strict( { 'values': flagValues, 'label': `flags of '${ pathText }'` } ).view,
            'output': node.output,
            path,
            requires,
            sources
        } )
        return { 'status': true, 'error': null, input, 'explain': null }
    }


    #convert( { name, spec, raw } ) {
        const fail = ( code, values ) => ( { 'value': null, 'findings': [ { code, values } ] } )
        const ok = ( value ) => ( { value, 'findings': [] } )
        const { type } = spec
        if( Array.isArray( raw ) === true ) { return ok( raw ) }
        if( type === 'boolean' ) { return ok( raw === true ) }
        if( type === 'integer' ) {
            const number = Number( raw )
            if( Number.isInteger( number ) === false ) { return fail( 'CMD-008', { name, 'value': raw } ) }
            if( number < spec.min ) { return fail( 'CMD-012', { name, 'value': number } ) }
            if( number > spec.max ) { return fail( 'CMD-016', { name, 'value': number } ) }
            return ok( number )
        }
        if( type === 'json' ) {
            try { return ok( JSON.parse( raw ) ) }
            catch { return fail( 'CMD-010', { name, 'value': raw } ) }
        }
        if( type === 'enum' ) {
            if( spec.values.includes( raw ) === true ) { return ok( raw ) }
            const { finding } = CommandManager
                .#notAllowed( { name, 'value': raw, 'allowed': spec.values, 'runtime': false } )
            return { 'value': null, 'findings': [ finding ] }
        }
        if( type === 'csv' ) {
            const items = raw.split( ',' ).map( ( item ) => item.trim() ).filter( ( item ) => item.length > 0 )
            const bad = spec.values === null ? [] : items.filter( ( item ) => spec.values.includes( item ) === false )
            if( bad.length === 0 ) { return ok( items ) }
            const { finding } = CommandManager
                .#notAllowed( { name, 'value': bad[ 0 ], 'allowed': spec.values, 'runtime': false } )
            return { 'value': null, 'findings': [ finding ] }
        }
        if( spec.pattern !== null && new RegExp( spec.pattern ).test( raw ) === false ) { return fail( 'CMD-011', { name, 'value': raw } ) }
        return ok( raw )
    }


    #checkConstraints( { node, flags, pathText } ) {
        const isSet = ( name ) => flags[ name ] !== this.#config.flags[ name ].default
        const required = node.constraints.required
            .filter( ( name ) => isSet( name ) === false )
            .map( ( flag ) => ( { 'code': 'CMD-013', 'values': { flag, 'path': pathText }, 'arg': null, 'field': null, 'given': null } ) )
        const exactlyOne = node.constraints.exactlyOne
            .filter( ( group ) => group.filter( ( name ) => isSet( name ) ).length !== 1 )
            .map( ( group ) => ( { 'code': 'CMD-014', 'values': { 'flags': group.map( ( name ) => `--${ name }` ).join( ' | ' ), 'path': pathText }, 'arg': null, 'field': null, 'given': null } ) )
        return { 'findings': required.concat( exactlyOne ) }
    }


    #sourceFields( { node, path, args, flags } ) {
        const fromArgs = this.#argSpecs( { node } ).specs
            .map( ( spec ) => ( { 'name': spec.name, 'flag': null, spec, 'value': args[ spec.name ] } ) )
        const fromFlags = this.#acceptedFlags( { node } ).names
            .map( ( name ) => ( { 'name': `--${ name }`, 'flag': name, 'spec': this.#resolveSpec( { name, 'entry': this.#config.flags[ name ] } ).spec, 'value': flags[ name ] } ) )
        const sources = fromArgs
            .concat( fromFlags )
            .filter( ( { spec, value } ) => spec.valuesFrom !== null && value !== null && value !== spec.default )
            .map( ( { name, flag, spec, value } ) => Object.freeze( { name, flag, spec, value, 'source': spec.valuesFrom, path, node } ) )
        return { sources }
    }


    #envelope( { response } ) {
        const { result, summary, text } = response
        const errors = Object.hasOwn( result, 'errors' ) ? result[ 'errors' ] : []
        const hint = Object.hasOwn( result, 'hint' ) ? result[ 'hint' ] : null
        const fixed = { 'defaults': {}, errors, hint, 'messages': result[ 'messages' ], 'status': result[ 'status' ] }
        const own = Object
            .entries( result )
            .filter( ( [ key ] ) => CommandManager.#shapes.envelope.includes( key ) === false )
        const payload = Object
            .fromEntries( own )
        return { 'response': { 'result': Object.assign( fixed, payload ), summary, text } }
    }


    #reportDefaults( { response, defaults } ) {
        const entries = Object
            .entries( defaults )
        const listOf = ( items ) => items
            .map( ( [ name, value ] ) => `${ name }=${ JSON.stringify( value ) }` )
            .join( ', ' )
        const applied = entries.filter( ( [ , value ] ) => value !== null )
        const empty = entries.filter( ( [ , value ] ) => value === null )
        const notices = [ [ 'CMD-040', applied ], [ 'CMD-041', empty ] ]
            .filter( ( [ , items ] ) => items.length > 0 )
            .map( ( [ code, items ] ) => this.#errorManager.text( { code, 'values': { 'list': listOf( items ) } } ).text )
        const { result, summary, text } = response
        const reported = Object.assign( {}, result, { defaults, 'messages': result[ 'messages' ].concat( notices ) } )
        return { 'response': { 'result': reported, summary, text } }
    }


    #render( { output, response, flags, warnings } ) {
        const { result, text, summary } = response
        const { exitCode } = this.#errorManager.exitCode( { 'failed': result[ 'status' ] === false } )
        const asJson = ( value ) => JSON.stringify( value, null, 4 ) + '\n'
        const { messages } = result
        const isOn = ( name ) => name in flags && flags[ name ] === true
        const silent = isOn( 'quiet' ) || isOn( 'json' )
        const byMode = {
            'interactive': () => ( { 'stdout': '', 'stderr': messages } ),
            'json': () => ( { 'stdout': asJson( result ), 'stderr': [] } ),
            'jsonWithSummary': () => ( { 'stdout': asJson( result ), 'stderr': summary === null || silent === true ? [] : [ summary ] } ),
            'text': () => ( { 'stdout': text, 'stderr': messages } ),
            'textUnlessJson': () => text !== null && isOn( 'json' ) === false
                ? { 'stdout': text + '\n', 'stderr': messages }
                : { 'stdout': asJson( result ), 'stderr': [] }
        }
        const { stdout, stderr } = byMode[ output ]()
        return { stdout, 'stderr': warnings.concat( stderr ).map( ( line ) => `${ line }\n` ).join( '' ), exitCode }
    }


    #renderTierHelp( { tier } ) {
        const { description, tiers } = this.#config.cli
        const cli = this.#cliName
        const sections = tiers[ tier ]
            .map( ( section ) => {
                const lines = Object
                    .entries( this.#config.tree )
                    .filter( ( [ , node ] ) => node.help.section === section && node.help.hidden === false )
                    .map( ( [ name, node ] ) => {
                        const ownLine = node.output === null
                            ? []
                            : [ `  ${ this.#usage( { 'path': [ name ], node } ).usage.padEnd( 52 ) } ${ node.description }` ]
                        const children = Object
                            .entries( node.children )
                            .filter( ( [ , child ] ) => child.help.hidden === false )
                            .map( ( [ childName, child ] ) => `  ${ this.#usage( { 'path': [ name, childName ], 'node': child } ).usage.padEnd( 52 ) } ${ child.description }` )
                        return ownLine.concat( children )
                    } )
                    .flat()
                return [ '', `${ section }:` ].concat( lines )
            } )
            .flat()
        const head = tier === 'agent'
            ? `Usage: ${ cli } <command> [options]\n\n${ description }`
            : `Usage: ${ cli } dev <command> [options]   (the dev prefix is optional)`
        const foot = tier === 'agent'
            ? `\nRun "${ cli } dev --help" for the development commands, "${ cli } <command> --help" for one command.`
            : `\nRun "${ cli } <command> --help" for the options of one command.`
        return { 'text': [ head ].concat( sections, [ foot ] ).join( '\n' ) + '\n' }
    }


    #checkConfig() {
        const { args, flags, notes, requirements, tree, types } = this.#config
        const shape = ( { object, kind, path } ) => this.#shapeFindings( { object, kind, path } ).findings
        const shapeOfSection = ( { section, kind, label } ) => {
            const findings = Object
                .entries( section )
                .map( ( [ name, entry ] ) => shape( { 'object': entry, kind, 'path': `${ label }.${ name }` } ) )
                .flat()
            return findings
        }
        const shapeFindings = [
            shape( { 'object': this.#config, 'kind': 'config', 'path': 'commandConfig' } ),
            shape( { 'object': this.#config.cli, 'kind': 'cli', 'path': 'cli' } ),
            shapeOfSection( { 'section': args, 'kind': 'arg', 'label': 'args' } ),
            shapeOfSection( { 'section': flags, 'kind': 'flag', 'label': 'flags' } ),
            shapeOfSection( { 'section': types, 'kind': 'type', 'label': 'types' } ),
            shapeOfSection( { 'section': requirements, 'kind': 'requirement', 'label': 'requirements' } )
        ].flat()
        if( shapeFindings.length > 0 ) { return { 'findings': shapeFindings } }
        const known = CommandManager.#baseTypes.concat( Object.keys( types ) )
        const requirementCodes = Object
            .values( requirements )
            .map( ( requirement ) => requirement.code )
        const codeFindings = CommandManager.#usedCodes
            .concat( requirementCodes )
            .filter( ( code ) => this.#errorManager.has( { code } ).known === false )
            .map( ( code ) => ( { 'code': 'ERR-001', 'values': { code } } ) )
        const typeFindings = Object
            .entries( types )
            .filter( ( [ , type ] ) => CommandManager.#baseTypes.includes( type.base ) === false
                || ( type.valuesFrom !== null && typeof type.listAllowed !== 'boolean' ) )
            .map( ( [ name, type ] ) => ( { 'code': 'CMD-062', 'values': { 'type': name, 'base': String( type.base ), 'source': String( type.valuesFrom !== null ? type.valuesFrom : type.exampleFrom ) } } ) )
        const flagEntries = Object
            .entries( flags )
            .map( ( [ name, entry ] ) => [ `flags.${ name }`, entry ] )
        const entryTypeFindings = Object
            .entries( args )
            .map( ( [ name, entry ] ) => [ `args.${ name }`, entry ] )
            .concat( flagEntries )
            .filter( ( [ , entry ] ) => known.includes( entry.type ) === false )
            .map( ( [ path, entry ] ) => ( { 'code': 'CMD-061', 'values': { 'type': String( entry.type ), path } } ) )
        const rangeFindings = Object
            .entries( flags )
            .filter( ( [ , flag ] ) => known.includes( flag.type ) === true )
            .map( ( [ name, flag ] ) => [ name, this.#resolveSpec( { name, 'entry': flag } ).spec ] )
            .filter( ( [ , spec ] ) => spec.type === 'integer' )
            .filter( ( [ , spec ] ) => Number.isInteger( spec.min ) === false || Number.isInteger( spec.max ) === false || spec.min > spec.max || ( spec.default !== null && ( spec.default < spec.min || spec.default > spec.max ) ) )
            .map( ( [ name, spec ] ) => ( { 'code': 'CMD-063', 'values': { name, 'min': String( spec.min ), 'max': String( spec.max ), 'value': String( spec.default ) } } ) )
        const nodeFindings = Object
            .entries( tree )
            .map( ( [ name, node ] ) => this.#checkNode( { node, 'path': [ name ], args, flags, notes, requirements } ).findings )
            .flat()
        return { 'findings': [ codeFindings, typeFindings, entryTypeFindings, rangeFindings, nodeFindings ].flat() }
    }


    #checkNode( { node, path, args, flags, notes, requirements } ) {
        const pathText = path.join( ' ' )
        const ownShape = this.#shapeFindings( { 'object': node, 'kind': 'node', 'path': pathText } ).findings
        if( ownShape.length > 0 ) { return { 'findings': ownShape } }
        const innerShape = this.#shapeFindings( { 'object': node.help, 'kind': 'help', 'path': `${ pathText }.help` } ).findings
            .concat( this.#shapeFindings( { 'object': node.constraints, 'kind': 'constraints', 'path': `${ pathText }.constraints` } ).findings )
        if( innerShape.length > 0 ) { return { 'findings': innerShape } }
        const descriptionFindings = typeof node.description === 'string' && node.description.length > 0
            ? []
            : [ { 'code': 'CMD-051', 'values': { 'path': pathText } } ]
        const flagFindings = node.flags
            .concat( node.constraints.required, node.constraints.exactlyOne.flat() )
            .filter( ( flag ) => Object.hasOwn( flags, flag ) === false )
            .map( ( flag ) => ( { 'code': 'CMD-052', 'values': { flag, 'path': pathText } } ) )
        const argFindings = node.args
            .filter( ( name ) => Object.hasOwn( args, name ) === false )
            .map( ( name ) => ( { 'code': 'CMD-067', 'values': { name, 'path': pathText } } ) )
        const requirementFindings = node.requires
            .filter( ( key ) => Object.hasOwn( requirements, key ) === false )
            .map( ( key ) => ( { 'code': 'CMD-065', 'values': { 'requirement': key, 'path': pathText } } ) )
        const noteFindings = node.help.notes
            .filter( ( note ) => Object.hasOwn( notes, note ) === false )
            .map( ( note ) => ( { 'code': 'CMD-057', 'values': { note, 'path': pathText } } ) )
        const outputFindings = node.output === null || CommandManager.#outputs.includes( node.output ) === true
            ? []
            : [ { 'code': 'CMD-058', 'values': { 'output': node.output, 'path': pathText } } ]
        const groupFindings = node.output === null && Object.keys( node.children ).length === 0
            ? [ { 'code': 'CMD-068', 'values': { 'path': pathText } } ]
            : []
        const childFindings = Object
            .entries( node.children )
            .map( ( [ name, child ] ) => this.#checkNode( { 'node': child, 'path': path.concat( [ name ] ), args, flags, notes, requirements } ).findings )
            .flat()
        const names = Object
            .entries( node.children )
            .map( ( [ name, child ] ) => [ name ].concat( child.help.aliases ) )
            .flat()
        const aliasFindings = names
            .filter( ( name, index ) => names.indexOf( name ) !== index )
            .map( ( name ) => ( { 'code': 'CMD-056', 'values': { name, 'path': pathText } } ) )
        return {
            'findings': [ descriptionFindings, flagFindings, argFindings, requirementFindings, noteFindings, outputFindings, groupFindings, aliasFindings, childFindings ].flat()
        }
    }


    #collect( { node, path } ) {
        const pathText = path.join( ' ' )
        const children = Object
            .entries( node.children )
            .map( ( [ name, child ] ) => this.#collect( { 'node': child, 'path': path.concat( [ name ] ) } ) )
        const hints = node.args
            .filter( ( name ) => this.#config.args[ name ].hint !== null )
            .map( ( name ) => ( { 'hint': this.#config.args[ name ].hint, 'path': pathText } ) )
        const requirements = node.requires
            .map( ( requirement ) => ( { requirement, 'path': pathText } ) )
        return {
            'runnable': ( node.output === null ? [] : [ pathText ] ).concat( children.map( ( item ) => item.runnable ).flat() ),
            'hints': hints.concat( children.map( ( item ) => item.hints ).flat() ),
            'requirements': requirements.concat( children.map( ( item ) => item.requirements ).flat() )
        }
    }


    #shapeFindings( { object, kind, path } ) {
        const expected = CommandManager.#shapes[ kind ]
        const isObject = object !== null && typeof object === 'object' && Array.isArray( object ) === false
        const found = isObject === true ? Object.keys( object ) : []
        const same = found.length === expected.length && found.every( ( key, index ) => key === expected[ index ] )
        if( same === true ) { return { 'findings': [] } }
        return { 'findings': [ { 'code': 'CMD-066', 'values': { path, 'expected': expected.join( ', ' ), 'found': found.length === 0 ? 'nothing' : found.join( ', ' ) } } ] }
    }


    #argSpecs( { node } ) {
        const specs = node.args
            .map( ( name ) => this.#resolveSpec( { name, 'entry': this.#config.args[ name ] } ).spec )
        return { specs }
    }


    #acceptedFlags( { node } ) {
        return { 'names': this.#config.cli.globalFlags.concat( node.flags ) }
    }


    #resolveSpec( { name, entry } ) {
        const custom = Object.hasOwn( this.#config.types, entry.type ) === true ? this.#config.types[ entry.type ] : null
        const fromType = ( key ) => custom === null ? null : custom[ key ]
        const ownExample = Object.hasOwn( entry, 'example' ) === true ? entry.example : null
        const spec = {
            name,
            'type': custom === null ? entry.type : custom.base,
            'typeName': entry.type,
            'typeDescription': fromType( 'description' ),
            'default': entry.default,
            'description': entry.description,
            'example': ownExample !== null ? ownExample : fromType( 'example' ),
            'hint': Object.hasOwn( entry, 'hint' ) === true ? entry.hint : null,
            'required': Object.hasOwn( entry, 'required' ) === true ? entry.required : false,
            'variadic': Object.hasOwn( entry, 'variadic' ) === true ? entry.variadic : false,
            'values': fromType( 'values' ),
            'pattern': fromType( 'pattern' ),
            'form': fromType( 'form' ),
            'min': fromType( 'min' ),
            'max': fromType( 'max' ),
            'valuesFrom': fromType( 'valuesFrom' ),
            'exampleFrom': fromType( 'exampleFrom' ),
            'listAllowed': fromType( 'listAllowed' )
        }
        return { spec }
    }


    #withContext( { finding, path, node } ) {
        const { names } = this.#errorManager.placeholders( { 'code': finding.code } )
        const field = finding.field
        const { example: commandExample, examples: argExamples } = this.#example( { path, node } )
        const { example: shownValue, source } = field === null
            ? { 'example': '', 'source': null }
            : this.#exampleOf( { 'spec': field.spec, 'fallback': `<${ field.spec.typeName }>` } )
        const fieldExamples = source === null ? [] : [ { 'placeholder': shownValue, source } ]
        const examples = argExamples
            .concat( fieldExamples )
            .filter( ( item, index, all ) => all.findIndex( ( other ) => other.placeholder === item.placeholder ) === index )
        const flagPart = field === null || field.flag === null ? '' : ` --${ field.flag } ${ shownValue }`
        const extra = {}
        if( names.includes( 'example' ) === true ) { extra[ 'example' ] = `${ commandExample }${ flagPart }` }
        if( names.includes( 'about' ) === true && field !== null ) { extra[ 'about' ] = field.spec.description }
        if( names.includes( 'rule' ) === true && field !== null ) { extra[ 'rule' ] = this.#rule( { 'spec': field.spec } ).text }
        return { 'finding': { 'code': finding.code, 'values': Object.assign( {}, finding.values, extra ) }, examples }
    }


    #rule( { spec } ) {
        const template = spec.typeDescription
        const { names } = this.#errorManager.placeholdersOf( { template } )
        const shownDefault = spec.default === null
            ? 'none'
            : Array.isArray( spec.default ) === true ? spec.default.join( ',' ) : String( spec.default )
        const available = {
            'min': spec.min, 'max': spec.max, 'form': spec.form, 'example': spec.example,
            'values': Array.isArray( spec.values ) === true ? spec.values.join( ', ' ) : null,
            'default': shownDefault
        }
        const valuePairs = names
            .map( ( key ) => [ key, available[ key ] ] )
        const values = Object
            .fromEntries( valuePairs )
        return this.#errorManager.fill( { template, values, 'label': `type ${ spec.typeName }` } )
    }


    #ruleOrDefault( { spec } ) {
        if( spec.typeDescription !== null ) { return this.#rule( { spec } ) }
        return { 'text': spec.required === true ? '' : `(default: ${ JSON.stringify( spec.default ) })` }
    }


    #example( { path, node } ) {
        const shown = this.#argSpecs( { node } ).specs
            .filter( ( spec ) => spec.required === true || spec.example !== null )
            .map( ( spec ) => {
                const { example, source } = this.#exampleOf( { spec, 'fallback': `<${ spec.name }>` } )
                return { 'text': spec.type === 'json' ? `'${ example }'` : example, example, source }
            } )
        const examples = shown
            .filter( ( { source } ) => source !== null )
            .map( ( { example, source } ) => ( { 'placeholder': example, source } ) )
        return { 'example': [ this.#cliName ].concat( path, shown.map( ( { text } ) => text ) ).join( ' ' ), examples }
    }


    #exampleOf( { spec, fallback } ) {
        if( spec.example !== null ) { return { 'example': String( spec.example ), 'source': null } }
        const source = spec.valuesFrom !== null ? spec.valuesFrom : spec.exampleFrom
        if( source !== null ) { return { 'example': fallback, source } }
        const hasDefault = spec.default !== null && spec.type !== 'boolean'
        if( hasDefault === true ) { return { 'example': Array.isArray( spec.default ) === true ? spec.default.join( ',' ) : String( spec.default ), 'source': null } }
        return { 'example': fallback, 'source': null }
    }


    static #notAllowed( { name, value, allowed, runtime } ) {
        const { suggestion } = CommandManager
            .#closest( { 'word': value, 'candidates': allowed } )
        const finding = suggestion !== null
            ? { 'code': 'CMD-024', 'values': { name, value, suggestion } }
            : runtime === true
                ? { 'code': 'CMD-025', 'values': { name, value, 'allowed': allowed.join( ', ' ) } }
                : { 'code': 'CMD-009', 'values': { name, value } }
        return { finding }
    }


    #usage( { path, node } ) {
        const args = this.#argSpecs( { node } ).specs
            .map( ( spec ) => {
                const shown = spec.variadic === true ? `${ spec.name }...` : spec.name
                return spec.required === true ? `<${ shown }>` : `[${ shown }]`
            } )
        const options = node.flags
            .map( ( name ) => {
                const { type } = this.#config.flags[ name ]
                return type === 'boolean' ? `[--${ name }]` : `[--${ name } <${ type }>]`
            } )
        return { 'usage': [ this.#cliName ].concat( path, args, options ).join( ' ' ) }
    }


    #lookup( { path } ) {
        const node = path
            .slice( 1 )
            .reduce( ( current, word ) => {
                if( current === null ) { return null }
                const { name } = CommandManager
                    .#match( { 'children': current.children, word } )
                return name === null ? null : current.children[ name ]
            }, Object.hasOwn( this.#config.tree, path[ 0 ] ) === true ? this.#config.tree[ path[ 0 ] ] : null )
        return { node }
    }


    #strict( { values, label } ) {
        const copy = Object
            .assign( {}, values )
        const frozen = Object
            .freeze( copy )
        const view = new Proxy( frozen, {
            'get': ( target, name ) => {
                const known = typeof name === 'symbol' || name in target || name === 'then' || name === 'toJSON'
                if( known === true ) { return Reflect.get( target, name ) }
                const available = Object
                    .keys( target )
                    .join( ', ' )
                this.#errorManager.fail( { 'findings': [ { 'code': 'CMD-060', 'values': { 'name': String( name ), label, available } } ] } )
            }
        } )
        return { view }
    }


    static #match( { children, word } ) {
        if( word === undefined ) { return { 'name': null } }
        if( Object.hasOwn( children, word ) === true ) { return { 'name': word } }
        const alias = Object
            .entries( children )
            .find( ( [ , child ] ) => child.help.aliases.includes( word ) )
        return { 'name': alias === undefined ? null : alias[ 0 ] }
    }


    static #closest( { word, candidates } ) {
        if( word === undefined ) { return { 'suggestion': null } }
        const sameLetters = candidates
            .find( ( candidate ) => candidate.toLowerCase() === String( word ).toLowerCase() )
        if( sameLetters !== undefined ) { return { 'suggestion': sameLetters } }
        const scored = candidates
            .map( ( candidate ) => ( { candidate, 'distance': CommandManager.#distance( { 'a': String( word ), 'b': candidate } ).distance } ) )
            .filter( ( { distance } ) => distance <= 2 && distance < String( word ).length )
            .sort( ( left, right ) => left.distance - right.distance )
        return { 'suggestion': scored.length === 0 ? null : scored[ 0 ].candidate }
    }


    static #distance( { a, b } ) {
        const firstRow = Array
            .from( { 'length': b.length + 1 }, ( _, index ) => index )
        const lastRow = Array
            .from( a )
            .reduce( ( previous, charA, i ) => Array
                .from( b )
                .reduce( ( row, charB, j ) => {
                    row.push( Math.min( previous[ j + 1 ] + 1, row[ j ] + 1, previous[ j ] + ( charA === charB ? 0 : 1 ) ) )
                    return row
                }, [ i + 1 ] ), firstRow )
        return { 'distance': lastRow[ b.length ] }
    }
}


export { CommandManager }
