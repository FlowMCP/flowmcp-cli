class RunStore {
    #environmentManager
    #redactor
    #runId
    #log


    constructor( { environmentManager, redactor, runId, log } ) {
        this.#environmentManager = environmentManager
        this.#redactor = redactor
        this.#runId = runId
        this.#log = log
    }


    static open( { environmentManager, redactor, runId } ) {
        const { status, content } = environmentManager
            .read( { 'profile': 'runLog', 'file': `${ runId }/progress.log` } )
        const log = status === true ? content : ''
        const store = new RunStore( { environmentManager, redactor, runId, log } )
        return { store }
    }


    static nextRunId( { environmentManager, now } ) {
        const day = now
            .toISOString()
            .slice( 0, 10 )
            .replaceAll( '-', '' )
        const { status, errors, runs } = RunStore
            .runIds( { environmentManager } )
        if( status === false ) { return { 'status': false, errors, 'runId': null } }
        const numbers = runs
            .filter( ( runId ) => runId.startsWith( `wf-${ day }-` ) )
            .map( ( runId ) => Number( runId.slice( -3 ) ) )
        const next = numbers.reduce( ( highest, number ) => Math.max( highest, number ), 0 ) + 1
        return { 'status': true, 'errors': [], 'runId': `wf-${ day }-${ String( next ).padStart( 3, '0' ) }` }
    }


    static runIds( { environmentManager } ) {
        const { status, errors, files } = environmentManager
            .list( { 'profile': 'runState', 'folder': null } )
        if( status === false ) { return { 'status': false, errors, 'runs': [] } }
        const runs = files
            .map( ( file ) => file.name )
            .filter( ( name ) => name.endsWith( '/state.json' ) )
            .map( ( name ) => name.split( '/' )[ 0 ] )
            .sort()
        return { 'status': true, 'errors': [], runs }
    }


    appendLine( { line, now } ) {
        const { text } = this.#redactor
            .text( { 'text': `${ now.toISOString().replace( /\.\d{3}Z$/, 'Z' ) } ${ line }\n` } )
        this.#log = this.#log + text
        const { status, errors } = this.#environmentManager
            .write( { 'profile': 'runLog', 'file': `${ this.#runId }/progress.log`, 'content': this.#log } )
        return { status, errors }
    }


    hasInbox( { name } ) {
        const { status } = this.#environmentManager
            .read( { 'profile': 'runInbox', 'file': `${ this.#runId }/inbox/${ name }.json` } )
        return { 'present': status }
    }


    readInbox( { name } ) {
        const { status, content } = this.#environmentManager
            .read( { 'profile': 'runInbox', 'file': `${ this.#runId }/inbox/${ name }.json` } )
        return { 'present': status, 'content': status === true ? content : null }
    }


    readState() {
        return this.#environmentManager
            .read( { 'profile': 'runState', 'file': `${ this.#runId }/state.json` } )
    }


    readStep( { position, stepId } ) {
        const { file } = RunStore
            .stepFile( { position, stepId } )
        return this.#environmentManager
            .read( { 'profile': 'runState', 'file': `${ this.#runId }/${ file }` } )
    }


    static stepFile( { position, stepId } ) {
        return { 'file': `steps/${ String( position ).padStart( 2, '0' ) }-${ stepId }.json` }
    }


    writeInbox( { name, content } ) {
        const { value } = this.#redactor
            .value( { 'value': content } )
        return this.#environmentManager
            .write( { 'profile': 'runInbox', 'file': `${ this.#runId }/inbox/${ name }.json`, 'content': value } )
    }


    writeState( { state } ) {
        const { value } = this.#redactor
            .value( { 'value': state } )
        return this.#environmentManager
            .write( { 'profile': 'runState', 'file': `${ this.#runId }/state.json`, 'content': value } )
    }


    writeStep( { position, stepId, content } ) {
        const { value } = this.#redactor
            .value( { 'value': content } )
        const { file } = RunStore
            .stepFile( { position, stepId } )
        return this.#environmentManager
            .write( { 'profile': 'runState', 'file': `${ this.#runId }/${ file }`, 'content': value } )
    }
}


export { RunStore }
