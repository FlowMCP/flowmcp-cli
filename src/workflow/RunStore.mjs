class RunStore {
    static #kinds = {
        'benchmark': { 'state': 'benchmarkRunState', 'log': 'benchmarkRunLog', 'inbox': 'benchmarkRunInbox', 'location': 'benchmarkData' },
        'login': { 'state': 'loginRunState', 'log': 'loginRunLog', 'inbox': 'loginRunInbox', 'location': 'loginData' }
    }
    #environmentManager
    #redactor
    #runId
    #profiles
    #prefix
    #log


    constructor( { environmentManager, redactor, runId, home, log } ) {
        this.#environmentManager = environmentManager
        this.#redactor = redactor
        this.#runId = runId
        this.#profiles = RunStore.#kinds[ home.kind ]
        this.#prefix = `${ home.base }/runs/${ runId }`
        this.#log = log
    }


    static homeOf( { ref } ) {
        if( ref.startsWith( 'login:' ) ) { return { 'home': { 'kind': 'login', 'base': ref.slice( 'login:'.length ) } } }
        const rest = ref.slice( 'benchmark:'.length )
        const colon = rest.indexOf( ':' )
        const base = colon === -1 ? rest : rest.slice( colon + 1 )
        return { 'home': { 'kind': 'benchmark', base } }
    }


    static open( { environmentManager, redactor, runId, home } ) {
        const profiles = RunStore.#kinds[ home.kind ]
        const { status, content } = environmentManager
            .read( { 'profile': profiles.log, 'file': `${ home.base }/runs/${ runId }/progress.log` } )
        const log = status === true ? content : ''
        const store = new RunStore( { environmentManager, redactor, runId, home, log } )
        return { store }
    }


    static runs( { environmentManager } ) {
        const listed = Object
            .entries( RunStore.#kinds )
            .map( ( [ kind, profiles ] ) => {
                const result = environmentManager
                    .list( { 'profile': profiles.state, 'folder': null } )
                return { kind, result }
            } )
        const errors = listed
            .filter( ( { result } ) => result.status === false )
            .flatMap( ( { result } ) => result.errors )
        if( errors.length > 0 ) { return { 'status': false, errors, 'runs': [] } }
        const runs = listed
            .flatMap( ( { kind, result } ) => result.files
                .map( ( file ) => file.name )
                .filter( ( name ) => name.endsWith( '/state.json' ) )
                .map( ( name ) => {
                    const parts = name.split( '/' )
                    const runId = parts[ parts.length - 2 ]
                    const base = parts.slice( 0, parts.length - 3 ).join( '/' )
                    return { runId, 'home': { kind, base } }
                } ) )
            .sort( ( a, b ) => a.runId.localeCompare( b.runId ) )
        return { 'status': true, 'errors': [], runs }
    }


    static locate( { environmentManager, runId } ) {
        const { status, errors, runs } = RunStore
            .runs( { environmentManager } )
        if( status === false ) { return { 'status': false, errors, 'home': null } }
        const found = runs
            .find( ( run ) => run.runId === runId )
        return { 'status': true, 'errors': [], 'home': found === undefined ? null : found.home }
    }


    static nextRunId( { environmentManager, now } ) {
        const day = now
            .toISOString()
            .slice( 0, 10 )
            .replaceAll( '-', '' )
        const { status, errors, runs } = RunStore
            .runs( { environmentManager } )
        if( status === false ) { return { 'status': false, errors, 'runId': null } }
        const numbers = runs
            .map( ( run ) => run.runId )
            .filter( ( runId ) => runId.startsWith( `wf-${ day }-` ) )
            .map( ( runId ) => Number( runId.slice( -3 ) ) )
        const next = numbers.reduce( ( highest, number ) => Math.max( highest, number ), 0 ) + 1
        return { 'status': true, 'errors': [], 'runId': `wf-${ day }-${ String( next ).padStart( 3, '0' ) }` }
    }


    static stepFile( { position, stepId } ) {
        return { 'file': `steps/${ String( position ).padStart( 2, '0' ) }-${ stepId }.json` }
    }


    folder() {
        const { path } = this.#environmentManager
            .location( { 'name': this.#profiles.location, 'override': null } )
        return this.#environmentManager
            .display( { 'path': `${ path }/${ this.#prefix }` } )
    }


    appendLine( { line, now } ) {
        const { text } = this.#redactor
            .text( { 'text': `${ now.toISOString().replace( /\.\d{3}Z$/, 'Z' ) } ${ line }\n` } )
        this.#log = this.#log + text
        const { status, errors } = this.#environmentManager
            .write( { 'profile': this.#profiles.log, 'file': `${ this.#prefix }/progress.log`, 'content': this.#log } )
        return { status, errors }
    }


    readLog() {
        const { status, content } = this.#environmentManager
            .read( { 'profile': this.#profiles.log, 'file': `${ this.#prefix }/progress.log` } )
        return { 'log': status === true ? content : '' }
    }


    hasInbox( { name } ) {
        const { status } = this.#environmentManager
            .read( { 'profile': this.#profiles.inbox, 'file': `${ this.#prefix }/inbox/${ name }.json` } )
        return { 'present': status }
    }


    readInbox( { name } ) {
        const { status, content } = this.#environmentManager
            .read( { 'profile': this.#profiles.inbox, 'file': `${ this.#prefix }/inbox/${ name }.json` } )
        return { 'present': status, 'content': status === true ? content : null }
    }


    readState() {
        return this.#environmentManager
            .read( { 'profile': this.#profiles.state, 'file': `${ this.#prefix }/state.json` } )
    }


    readFile( { file } ) {
        return this.#environmentManager
            .read( { 'profile': this.#profiles.state, 'file': `${ this.#prefix }/${ file }` } )
    }


    readStep( { position, stepId } ) {
        const { file } = RunStore
            .stepFile( { position, stepId } )
        return this.readFile( { file } )
    }


    writeInbox( { name, content } ) {
        const { value } = this.#redactor
            .value( { 'value': content } )
        return this.#environmentManager
            .write( { 'profile': this.#profiles.inbox, 'file': `${ this.#prefix }/inbox/${ name }.json`, 'content': value } )
    }


    writeState( { state } ) {
        const { value } = this.#redactor
            .value( { 'value': state } )
        return this.#environmentManager
            .write( { 'profile': this.#profiles.state, 'file': `${ this.#prefix }/state.json`, 'content': value } )
    }


    writeStep( { position, stepId, content } ) {
        const { value } = this.#redactor
            .value( { 'value': content } )
        const { file } = RunStore
            .stepFile( { position, stepId } )
        return this.#environmentManager
            .write( { 'profile': this.#profiles.state, 'file': `${ this.#prefix }/${ file }`, 'content': value } )
    }
}


export { RunStore }
