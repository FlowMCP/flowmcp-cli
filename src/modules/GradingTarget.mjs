import { GradingContext } from '../helpers/GradingContext.mjs'


class GradingTarget {
    static #keys = [ [ 'gradingDataDir', 'set-data-dir' ], [ 'gradingExportDir', 'set-export-dir' ] ]
    #environmentManager
    #codeManager
    #progress


    constructor( { codeManager, environmentManager, progress } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#progress = progress
        Object.freeze( this )
    }


    async gradingAreas() {
        const { status, errors, context } = await GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': null, 'exportDir': null } )
        if( status === false ) { return { errors, 'values': [] } }
        const { grading } = context
            .grading()
        const { areas } = grading.PromptBuilder
            .getValidAreas()
        return { 'errors': [], 'values': areas }
    }


    gradingConfig( { setDataDir, setExportDir } ) {
        const values = { 'gradingDataDir': setDataDir, 'gradingExportDir': setExportDir }
        const empty = GradingTarget.#keys
            .filter( ( [ key ] ) => values[ key ] === '' )
        if( empty.length > 0 ) { return this.#fail( { 'code': 'GTA-E002', 'values': { 'flag': empty[ 0 ][ 1 ] } } ) }
        const { path: configPath } = this.#environmentManager
            .location( { 'name': 'globalConfig', 'override': null } )
        const { text: shownConfig } = this.#environmentManager
            .display( { 'path': configPath } )
        const { exists } = this.#environmentManager
            .exists( { 'path': configPath } )
        if( exists === false ) { return this.#fail( { 'code': 'GTA-E001', 'values': { 'file': shownConfig } } ) }
        const { status: s1, errors: e1, content } = this.#environmentManager
            .read( { 'profile': 'globalConfig', 'file': null } )
        if( s1 === false ) { return GradingTarget.#failed( { 'errors': e1 } ) }
        const changePairs = GradingTarget.#keys
            .filter( ( [ key ] ) => values[ key ] !== null )
            .map( ( [ key ] ) => [ key, values[ key ] ] )
        const changes = Object
            .fromEntries( changePairs )
        const updated = changePairs.length > 0
        const next = Object
            .assign( {}, content, changes )
        if( updated === true ) {
            const { status: s2, errors: e2 } = this.#environmentManager
                .write( { 'profile': 'globalConfig', 'file': null, 'content': next } )
            if( s2 === false ) { return GradingTarget.#failed( { 'errors': e2 } ) }
        }
        const { environmentManager: view } = this.#environmentManager
            .withLocations( { 'overrides': {}, 'settings': changes } )
        const { text: resolvedDataRoot } = this
            .#shownLocation( { 'environmentManager': view, 'name': 'gradingData' } )
        const { text: resolvedExportRoot } = this
            .#shownLocation( { 'environmentManager': view, 'name': 'gradingExport' } )
        const stored = ( key ) => typeof next[ key ] === 'string' && next[ key ].length > 0 ? next[ key ] : null
        const result = {
            'configPath': shownConfig, 'gradingDataDir': stored( 'gradingDataDir' ), 'gradingExportDir': stored( 'gradingExportDir' ),
            'codes': [ this.#codeManager.entry( { 'code': updated === true ? 'GTA-S004' : 'GTA-S005', 'values': { 'file': shownConfig } } ).entry ],
            resolvedDataRoot, resolvedExportRoot, 'status': true, updated
        }
        return { result }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return GradingTarget
            .#failed( { 'errors': [ entry ] } )
    }


    #shownLocation( { environmentManager, name } ) {
        const { path } = environmentManager
            .location( { name, 'override': null } )
        return environmentManager
            .display( { path } )
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }
}


export { GradingTarget }
