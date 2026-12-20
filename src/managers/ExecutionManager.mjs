import { ErrorManager } from './ErrorManager.mjs'


class ExecutionManager {
    #commandManager
    #handlerManager
    #errorManager


    constructor( { commandManager, handlerManager, errorManager } ) {
        this.#commandManager = commandManager
        this.#handlerManager = handlerManager
        this.#errorManager = errorManager
        Object.freeze( this )
    }


    static create( { commandManager, handlerManager, errorManager } ) {
        const executionManager = new ExecutionManager( { commandManager, handlerManager, errorManager } )
        return { 'status': true, 'error': null, executionManager }
    }


    static progress( { text } ) {
        process.stderr.write( `${ text }\n` )
        return { 'status': true, 'error': null }
    }


    static lines( { text } ) {
        process.stdout.write( `${ text }\n` )
        return { 'status': true, 'error': null }
    }


    static redactStreams( { home } ) {
        const usable = typeof home === 'string' && home.length > 1
        if( usable === false ) { return { 'status': false, 'redacted': 0 } }
        const { pattern } = ExecutionManager
            .#homePattern( { home } )
        const streams = [ process.stdout, process.stderr ]
        streams
            .forEach( ( stream ) => {
                const originalWrite = stream.write.bind( stream )
                stream.write = ( chunk, encoding, callback ) => {
                    const { chunk: redacted } = ExecutionManager
                        .#redactChunk( { chunk, home, pattern } )
                    return originalWrite( redacted, encoding, callback )
                }
            } )
        return { 'status': true, 'redacted': streams.length }
    }


    static writeError( { error } ) {
        const output = ErrorManager
            .render( { error } )
        return ExecutionManager
            .writeOutput( { output } )
    }


    static writeOutput( { output } ) {
        const { stdout, stderr, exitCode } = output
        process.exitCode = exitCode
        const leave = () => process.exit( exitCode )
        const afterStdout = () => process.stderr.write( stderr, leave )
        process.stdout.write( stdout, afterStdout )
        return { 'status': true, 'error': null }
    }


    async answer( { argv } ) {
        const answered = await this.#chain( { argv } )
            .catch( ( thrown ) => {
                const { error } = this.#crashAnswer( { thrown } )
                return ExecutionManager
                    .#failed( { error } )
            } )
        return answered
    }


    async #chain( { argv } ) {
        const { status: s1, error: e1, input, explain } = this.#commandManager
            .parse( { argv } )
        if( s1 === false ) {
            const { error } = await this.#handlerManager
                .explain( { 'error': e1, explain } )
            return ExecutionManager
                .#failed( { error } )
        }
        const { status: s2, error: e2, response } = await this.#handlerManager
            .run( { input } )
        if( s2 === false ) { return ExecutionManager.#failed( { 'error': e2 } ) }
        const { output, result } = this.#commandManager
            .render( { input, response } )
        if( result.status === false ) { return { 'status': false, 'error': result, output, result } }
        return { 'status': true, 'error': null, output, result }
    }


    #crashAnswer( { thrown } ) {
        if( Object.hasOwn( thrown, 'answer' ) ) { return { 'error': thrown.answer } }
        const findings = [ { 'code': 'CMD-099', 'values': { 'reason': thrown.message } } ]
        return this.#errorManager
            .answer( { findings, 'notes': [] } )
    }


    static #failed( { error } ) {
        const output = ErrorManager
            .render( { error } )
        return { 'status': false, error, output, 'result': error }
    }


    static #homePattern( { home } ) {
        const escaped = home.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' )
        const pattern = new RegExp( `${ escaped }(?![A-Za-z0-9_-]|\\.[A-Za-z0-9_-])`, 'g' )
        return { pattern }
    }


    static #redactChunk( { chunk, home, pattern } ) {
        if( typeof chunk === 'string' ) {
            return { 'chunk': chunk.replace( pattern, '~' ) }
        }
        const isBytes = chunk instanceof Uint8Array
        if( isBytes === false ) { return { chunk } }
        const bytes = Buffer
            .from( chunk )
        if( bytes.includes( home ) === false ) { return { chunk } }
        const text = bytes.toString( 'utf8' ).replace( pattern, '~' )
        return { 'chunk': Buffer.from( text, 'utf8' ) }
    }
}


export { ExecutionManager }
