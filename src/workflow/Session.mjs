class Session {
    static commandSeen( { main, verb, reference, variable } ) {
        const marker = `$${ variable }`
        const seen = main.text
            .split( '\n' )
            .some( ( line ) => line.includes( `workflow ${ verb } ${ reference }` ) && line.includes( marker ) )
        return { seen }
    }


    static subagentFor( { subagents, key, prefix } ) {
        const wanted = `${ prefix }${ key }`
        const matches = subagents
            .filter( ( { text } ) => {
                const [ first ] = text.split( '\n' )
                return first.includes( wanted )
            } )
        if( matches.length !== 1 ) { return { 'subagent': null, 'found': matches.length } }
        return { 'subagent': matches[ 0 ], 'found': 1 }
    }


    static agentIdOf( { name } ) {
        const found = name.match( /^agent-(.+)\.jsonl$/ )
        const agentId = found === null ? null : found[ 1 ]
        return { agentId }
    }


    static firstMessage( { text } ) {
        const [ first ] = text.split( '\n' )
        const { value } = Session
            .#parse( { 'line': first } )
        if( value === null || value[ 'message' ] === undefined || value[ 'message' ] === null ) { return { 'message': null } }
        const content = value[ 'message' ][ 'content' ]
        if( typeof content === 'string' ) { return { 'message': content } }
        if( Array.isArray( content ) === false ) { return { 'message': null } }
        const message = content
            .filter( ( part ) => part !== null && typeof part === 'object' && typeof part[ 'text' ] === 'string' )
            .map( ( part ) => part[ 'text' ] )
            .join( '\n' )
        return { message }
    }


    static checks( { checks, main, subagent, key, prefix, prompt, runId, callId, expectModel } ) {
        const runners = {
            'prompt-as-declared': () => Session.#promptAsDeclared( { subagent, prompt } ),
            'protocol-as-expected': () => Session.#protocol( { main, key, prefix, expectModel } ),
            'submit-from-same-agent': () => Session.#sameAgent( { subagent, runId, callId } )
        }
        const results = checks
            .map( ( check ) => Object.assign( { check }, runners[ check ]() ) )
        return { results }
    }


    static usageOf( { text } ) {
        const isObject = ( value ) => value !== null && typeof value === 'object'
        const byId = text
            .split( '\n' )
            .filter( ( line ) => line.length > 0 )
            .map( ( line ) => Session.#parse( { line } ).value )
            .filter( ( value ) => isObject( value ) && isObject( value[ 'message' ] ) && isObject( value[ 'message' ][ 'usage' ] ) )
            .reduce( ( map, value, index ) => {
                const id = typeof value[ 'message' ][ 'id' ] === 'string' ? value[ 'message' ][ 'id' ] : `line-${ index }`
                map[ id ] = value[ 'message' ]
                return map
            }, {} )
        const messages = Object
            .values( byId )
        const sum = ( field ) => messages
            .reduce( ( total, message ) => total + ( typeof message[ 'usage' ][ field ] === 'number' ? message[ 'usage' ][ field ] : 0 ), 0 )
        const models = Array
            .from( new Set( messages.map( ( message ) => message[ 'model' ] ).filter( ( model ) => typeof model === 'string' ) ) )
            .sort()
        const contexts = messages
            .map( ( message ) => Session.#contextOf( { 'usage': message[ 'usage' ] } ).context )
        const startContext = contexts.length === 0 ? 0 : contexts[ 0 ]
        const endContext = contexts.length === 0 ? 0 : contexts[ contexts.length - 1 ]
        const usage = { 'inputTokens': sum( 'input_tokens' ), 'outputTokens': sum( 'output_tokens' ), 'cacheReadTokens': sum( 'cache_read_input_tokens' ), 'cacheWriteTokens': sum( 'cache_creation_input_tokens' ), models, 'turns': messages.length, startContext, endContext }
        return { usage }
    }


    static commandsOf( { text, from, to, limit } ) {
        const isObject = ( value ) => value !== null && typeof value === 'object'
        const seen = new Set()
        const all = text
            .split( '\n' )
            .filter( ( line ) => line.length > 0 )
            .map( ( line ) => Session.#parse( { line } ).value )
            .filter( ( value ) => isObject( value ) && value[ 'type' ] === 'assistant' && value[ 'isSidechain' ] !== true && isObject( value[ 'message' ] ) && Array.isArray( value[ 'message' ][ 'content' ] ) && typeof value[ 'timestamp' ] === 'string' )
            .flatMap( ( value ) => value[ 'message' ][ 'content' ]
                .filter( ( part ) => isObject( part ) && part[ 'type' ] === 'tool_use' && typeof part[ 'id' ] === 'string' )
                .map( ( part ) => ( { 'id': part[ 'id' ], 'at': value[ 'timestamp' ], 'tool': String( part[ 'name' ] ), 'context': isObject( value[ 'message' ][ 'usage' ] ) ? Session.#contextOf( { 'usage': value[ 'message' ][ 'usage' ] } ).context : null } ) ) )
            .filter( ( row ) => {
                if( seen.has( row.id ) ) { return false }
                seen.add( row.id )
                return true
            } )
            .map( ( row, index ) => ( { 'number': index + 1, 'at': row.at, 'tool': row.tool, 'context': row.context } ) )
        const startAt = Date.parse( from )
        const endAt = Date.parse( to )
        const before = all
            .filter( ( row ) => Date.parse( row.at ) < startAt )
        const inside = all
            .filter( ( row ) => Date.parse( row.at ) >= startAt && Date.parse( row.at ) <= endAt )
        const atStart = before.length === 0 ? null : before[ before.length - 1 ]
        const commands = { 'before': before.length, 'contextAtStart': atStart === null ? null : atStart.context, 'during': inside.length, 'shown': inside.slice( 0, limit ) }
        return { commands }
    }


    static view( { main, subagents } ) {
        const items = subagents
            .map( ( { name, text } ) => {
                const { message } = Session
                    .firstMessage( { text } )
                return { name, 'firstUserMessage': message === null ? '' : message, 'lines': text.split( '\n' ).filter( ( line ) => line.length > 0 ).length }
            } )
        const mainLines = main.text
            .split( '\n' )
            .filter( ( line ) => line.length > 0 )
        const compactions = mainLines
            .filter( ( line ) => line.includes( '"compact_boundary"' ) )
            .length
        return { 'session': { 'main': { 'file': main.file, 'lines': mainLines.length, compactions }, 'subagents': items } }
    }


    static #promptAsDeclared( { subagent, prompt } ) {
        if( subagent === null ) { return { 'passed': false, 'detail': 'subagent file not found' } }
        const { message } = Session
            .firstMessage( { 'text': subagent.text } )
        if( message === null ) { return { 'passed': false, 'detail': 'first message of the subagent not readable' } }
        const passed = message.trim() === prompt.trim()
        return { passed, 'detail': passed ? null : 'the subagent received a different prompt' }
    }


    static #protocol( { main, key, prefix, expectModel } ) {
        const wanted = `${ prefix }${ key }`
        const found = main.text
            .split( '\n' )
            .filter( ( line ) => line.includes( wanted ) && line.includes( '"tool_use"' ) )
            .flatMap( ( line ) => {
                const { value } = Session
                    .#parse( { line } )
                const content = value !== null && value[ 'type' ] === 'assistant' && value[ 'message' ] !== undefined && value[ 'message' ] !== null && Array.isArray( value[ 'message' ][ 'content' ] ) ? value[ 'message' ][ 'content' ] : []
                return content
                    .filter( ( part ) => part !== null && typeof part === 'object' && part[ 'type' ] === 'tool_use' && part[ 'input' ] !== undefined && part[ 'input' ] !== null && typeof part[ 'input' ][ 'prompt' ] === 'string' && part[ 'input' ][ 'prompt' ].startsWith( wanted ) )
            } )
        const calls = found
            .filter( ( part, index ) => found.findIndex( ( other ) => other[ 'id' ] === part[ 'id' ] ) === index )
        if( calls.length !== 1 ) { return { 'passed': false, 'detail': `${ calls.length } agent call(s) with this task found, expected 1` } }
        if( expectModel === null ) { return { 'passed': true, 'detail': null } }
        const toolUseId = calls[ 0 ][ 'id' ]
        const models = main.text
            .split( '\n' )
            .filter( ( line ) => line.includes( `"tool_use_id":"${ toolUseId }"` ) && line.includes( 'resolvedModel' ) )
            .map( ( line ) => Session.#parse( { line } ).value )
            .filter( ( value ) => value !== null && value[ 'toolUseResult' ] !== undefined && value[ 'toolUseResult' ] !== null )
            .map( ( value ) => value[ 'toolUseResult' ][ 'resolvedModel' ] )
        const passed = models.length > 0 && models.every( ( model ) => model === expectModel )
        return { passed, 'detail': passed ? null : `model ${ models.join( ', ' ) || 'unknown' }, expected ${ expectModel }` }
    }


    static #sameAgent( { subagent, runId, callId } ) {
        if( subagent === null ) { return { 'passed': false, 'detail': 'subagent file not found' } }
        const passed = subagent.text.includes( `workflow submit ${ runId } ${ callId }` )
        return { passed, 'detail': passed ? null : 'the submit command is not in the file of the subagent' }
    }


    static #contextOf( { usage } ) {
        const count = ( field ) => ( typeof usage[ field ] === 'number' ? usage[ field ] : 0 )
        const context = count( 'input_tokens' ) + count( 'cache_read_input_tokens' ) + count( 'cache_creation_input_tokens' )
        return { context }
    }


    static #parse( { line } ) {
        try {
            return { 'value': JSON.parse( line ) }
        } catch {
            return { 'value': null }
        }
    }
}


export { Session }
