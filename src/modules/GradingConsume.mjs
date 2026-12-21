import { basename, join } from 'node:path'

import { GradingContext } from '../helpers/GradingContext.mjs'


class GradingConsume {
    static #namespaceAreas = [ 'namespace-description', 'tools-aggregate-namespace' ]
    static #personaAreas = [ 'about-namespace', 'namespace-skills' ]
    static #personas = { 'maintainer': 'schema-maintainer--documentation-dx-reviewer', 'neutral': 'neutral' }
    #environmentManager
    #codeManager
    #progress


    constructor( { codeManager, environmentManager, progress } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#progress = progress
        Object.freeze( this )
    }


    async consumeScores( { target, consumeScores, dryRun, gradingDataDir, gradingExportDir, memberSource } ) {
        const { status: s1, errors: e1, context } = await GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': gradingDataDir, 'exportDir': gradingExportDir } )
        if( s1 === false ) { return GradingConsume.#failed( { 'errors': e1 } ) }
        const { status: s2, errors: e2, detected, chain } = await context
            .prepareRun( { target, dryRun, memberSource } )
        if( s2 === false ) { return GradingConsume.#failed( { 'errors': e2 } ) }
        const { status: s3, errors: e3, content: scoresDoc } = this.#environmentManager
            .readPath( { 'path': consumeScores, 'format': 'json' } )
        if( s3 === false ) { return this.#fail( { 'code': 'GCO-E001', 'values': { 'reason': e3[ 0 ].text } } ) }
        if( scoresDoc === null || Array.isArray( scoresDoc[ 'scores' ] ) === false ) { return this.#fail( { 'code': 'GCO-E002', 'values': {} } ) }
        const scoped = detected.scopeName !== null
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const stateFolder = scoped === true ? `${ folder }/_schema/${ detected.scopeName }` : folder
        const { status: s4, errors: e4, content: prevState } = context
            .readIsland( { 'file': `${ stateFolder }/state.json` } )
        if( s4 === false ) { return GradingConsume.#failed( { 'errors': e4 } ) }
        const verify = GradingConsume
            .#verify( { scoresDoc, 'state': prevState } )
        if( verify.status === false ) { return this.#fail( { 'code': 'GCO-E003', 'values': { 'reason': verify.reason } } ) }
        const run = { context, detected, chain, dryRun, folder, prevState, scoresDoc, stateFolder, target, verify }
        if( scoped === true ) {
            return this
                .#consumeScoped( run )
        }
        return this
            .#consumeFull( run )
    }


    async gradingExport( { target, gradingDataDir, gradingExportDir } ) {
        const { status: s1, errors: e1, context } = await GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': gradingDataDir, 'exportDir': gradingExportDir } )
        if( s1 === false ) { return GradingConsume.#failed( { 'errors': e1 } ) }
        const detected = await context
            .target( { target } )
        if( detected.status === false ) { return GradingConsume.#failed( { 'errors': detected.errors } ) }
        const { grading } = context
            .grading()
        const { exportRoot } = context
            .roots()
        const stamp = new Date()
            .toISOString()
            .replace( /[:.]/g, '-' )
        const exportDir = join( exportRoot, `${ target.replace( /\//g, '_' ) }--${ stamp }` )
        const run = await grading.GradingExport
            .run( { 'target': detected.targetDir, exportDir, 'includeSchemas': false } )
        if( run.status !== true ) {
            const reasons = Array.isArray( run.errors ) && run.errors.length > 0 ? run.errors.join( '; ' ) : 'no message'
            return this.#fail( { 'code': 'GCO-E008', 'values': { target, 'reason': reasons } } )
        }
        const shown = ( path ) => {
            const { text } = context
                .display( { path } )
            return text
        }
        const schemaExports = ( Array.isArray( run.schemaExports ) ? run.schemaExports : [] )
            .map( ( item ) => Object.assign( {}, item, { 'exportPath': shown( item.exportPath ) } ) )
        const { entry } = this.#codeManager
            .entry( { 'code': 'GCO-S010', 'values': { 'folder': shown( exportDir ), 'count': schemaExports.length } } )
        const result = { 'codes': [ entry ], 'exportDir': shown( exportDir ), 'flow': run.flow, 'indexExportPath': shown( run.indexExportPath ), schemaExports, 'status': true }
        return { result }
    }


    async #consumeFull( { context, detected, chain, dryRun, folder, prevState, scoresDoc, stateFolder, target, verify } ) {
        const verified = verify.verified === true
        const base = {
            'acceptedAreas': verified ? verify.acceptedAreas : null,
            'codes': [ this.#codeManager.entry( { 'code': 'GCO-S011', 'values': { target, 'count': scoresDoc[ 'scores' ].length, 'mode': dryRun === true ? 'dry run' : 'written' } } ).entry ],
            'dependencyChain': chain, 'flow': detected.flow, 'missingAreas': verified ? verify.missingAreas : null,
            'mode': 'consume-scores', 'scoreCount': scoresDoc[ 'scores' ].length, 'stage': 3, 'status': true, target, 'taskComplete': verified ? verify.complete : null
        }
        if( dryRun === true ) { return { 'result': Object.assign( base, { 'indexPath': null, 'proofPath': null, 'rollupGrade': null, 'rollupStatus': 'not-saved', 'saved': false } ) } }
        if( detected.flow === 'provider' ) {
            const { status: s1, errors: e1 } = await this
                .#writeNamespaceAreas( { context, folder, 'namespace': basename( detected.targetDir ), scoresDoc } )
            if( s1 === false ) { return GradingConsume.#failed( { 'errors': e1 } ) }
            const { status: s2, errors: e2 } = await this
                .#writePersonaAreas( { context, folder, scoresDoc } )
            if( s2 === false ) { return GradingConsume.#failed( { 'errors': e2 } ) }
        }
        const { status: s3, errors: e3, index, indexPath } = await context
            .rebuildIndex( { 'flow': detected.flow, 'targetDir': detected.targetDir } )
        if( s3 === false ) { return GradingConsume.#failed( { 'errors': e3 } ) }
        const { status: s4, errors: e4, proofPath } = detected.flow === 'provider'
            ? await context.proof( { 'namespace': target, index } )
            : { 'status': true, 'errors': [], 'proofPath': null }
        if( s4 === false ) { return GradingConsume.#failed( { 'errors': e4 } ) }
        const { iso: now } = GradingContext
            .stamp( { 'date': new Date() } )
        const previous = prevState === null ? { 'createdAt': now, 'flow': detected.flow, 'phases': {}, target } : prevState
        const phases = Object
            .assign( {}, previous[ 'phases' ], { 'gradeComputed': now, 'indexRebuilt': now, 'scoresReceived': now } )
        const changes = { 'dependencyChain': chain, 'lastUpdatedAt': now, phases, 'rollupGrade': index[ 'grade' ], 'rollupStatus': index[ 'status' ], 'status': 'graded' }
        const verifiedChanges = verified ? { 'consumedAreas': verify.acceptedAreas, 'missingAreas': verify.missingAreas, 'taskComplete': verify.complete } : {}
        const stateDoc = Object
            .assign( {}, previous, changes, verifiedChanges )
        const { status: s5, errors: e5 } = context
            .writeIsland( { 'file': `${ stateFolder }/state.json`, 'content': stateDoc, 'conflict': 'overwrite' } )
        if( s5 === false ) { return GradingConsume.#failed( { 'errors': e5 } ) }
        return { 'result': Object.assign( base, { indexPath, proofPath, 'rollupGrade': index[ 'grade' ], 'rollupStatus': index[ 'status' ], 'saved': true } ) }
    }


    async #consumeScoped( { context, detected, chain, dryRun, folder, prevState, scoresDoc, stateFolder, target, verify } ) {
        const { entry } = this.#codeManager
            .entry( { 'code': 'GCO-S011', 'values': { target, 'count': scoresDoc[ 'scores' ].length, 'mode': dryRun === true ? 'dry run' : 'written' } } )
        const base = { 'acceptedAreas': verify.acceptedAreas, 'codes': [ entry ], 'dependencyChain': chain, 'flow': detected.flow, 'mode': 'consume-scores', 'scoreCount': scoresDoc[ 'scores' ].length, 'scoped': true, 'stage': 3, 'status': true, target, 'taskComplete': verify.complete }
        if( dryRun === true ) { return { 'result': Object.assign( base, { 'saved': false } ) } }
        const schemaName = detected.scopeName
        const { status: s1, errors: e1, written } = await this
            .#writeSchemaAreas( { context, folder, 'namespace': basename( detected.targetDir ), schemaName, scoresDoc } )
        if( s1 === false ) { return GradingConsume.#failed( { 'errors': e1 } ) }
        const { status: s2, errors: e2, path: scoresPath } = context
            .writeIsland( { 'file': `${ stateFolder }/scores.json`, 'content': scoresDoc, 'conflict': 'overwrite' } )
        if( s2 === false ) { return GradingConsume.#failed( { 'errors': e2 } ) }
        const previous = prevState === null ? { 'scopeName': schemaName, target } : prevState
        const { iso: now } = GradingContext
            .stamp( { 'date': new Date() } )
        const stateDoc = Object
            .assign( {}, previous, { 'consumedAreas': verify.acceptedAreas, 'gradingsWritten': written, 'lastUpdatedAt': now, 'status': 'scored', 'taskComplete': verify.complete } )
        const { status: s3, errors: e3 } = context
            .writeIsland( { 'file': `${ stateFolder }/state.json`, 'content': stateDoc, 'conflict': 'overwrite' } )
        if( s3 === false ) { return GradingConsume.#failed( { 'errors': e3 } ) }
        return { 'result': Object.assign( base, { 'gradingsWritten': written, 'saved': true, scoresPath } ) }
    }


    #entryFor( { grading, schemaId, area, answers, personaId } ) {
        const { iso: now } = GradingContext
            .stamp( { 'date': new Date() } )
        const created = grading.Grading
            .createEntry( { schemaId, 'gradingTier': 'autonomous', 'grader': { 'kind': 'llm', 'llmModel': 'claude-code' }, area, 'harness': 'claude-code' } )
        if( created.entry === null ) { return { 'status': false, 'reason': `createEntry (${ area }): ${ created.errors.join( '; ' ) }`, 'entry': null } }
        const filled = answers
            .flatMap( ( answer ) => Object
                .keys( answer.scores )
                .map( ( questionId ) => ( { questionId, 'reasoning': answer.reasoning, 'score': answer.scores[ questionId ] } ) ) )
            .reduce( ( done, item ) => {
                if( done.reason !== null ) { return done }
                const added = grading.Grading
                    .addGrading( { 'entry': done.entry, 'grading': { 'dimension': item.questionId, 'score': item.score, 'determinism': 'non-deterministic', 'weight': 1, 'reasoning': item.reasoning, 'recordedAt': now, 'selectionContext': { 'personaIds': [ personaId ] } } } )
                if( added.errors.length > 0 ) { return { 'entry': done.entry, 'reason': `addGrading (${ area }/${ item.questionId }): ${ added.errors.join( '; ' ) }` } }
                return { 'entry': added.entry, 'reason': null }
            }, { 'entry': created.entry, 'reason': null } )
        if( filled.reason !== null ) { return { 'status': false, 'reason': filled.reason, 'entry': null } }
        const aggregate = grading.Grading
            .computeAggregateGrade( { 'entry': filled.entry } )
        if( aggregate.aggregateGrade === null || aggregate.aggregateGrade === undefined ) {
            const reasons = Array.isArray( aggregate.errors ) ? aggregate.errors.join( '; ' ) : ''
            return { 'status': false, 'reason': `computeAggregateGrade (${ area }): no scorable answers (${ reasons })`, 'entry': null }
        }
        const entry = Object
            .assign( {}, filled.entry, { 'aggregateGrade': aggregate.aggregateGrade, 'grade': aggregate.aggregateGrade, 'gradingMode': 'full', 'normalizedScore': aggregate.normalizedScore, 'rawGrade': aggregate.rawGrade } )
        return { 'status': true, 'reason': null, entry }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return GradingConsume
            .#failed( { 'errors': [ entry ] } )
    }


    #writeAll( { context, items, code, values } ) {
        const { grading } = context
            .grading()
        const { file: timestamp } = GradingContext
            .stamp( { 'date': new Date() } )
        const outcome = items
            .reduce( ( done, item ) => {
                if( done.errors.length > 0 ) { return done }
                const { status, reason, entry } = this
                    .#entryFor( { grading, 'schemaId': item.schemaId, 'area': item.area, 'answers': item.answers, 'personaId': item.personaId } )
                if( status === false ) { return { 'errors': [ this.#entryError( { code, values, reason } ) ], 'written': done.written } }
                const stamped = item.schemaHash === null ? entry : Object.assign( entry, { 'schemaHash': item.schemaHash } )
                const { filename } = grading.Grading
                    .formatGradingFilename( { 'area': item.area, timestamp } )
                const { status: saved, errors } = context
                    .writeIsland( { 'file': `${ item.folder }/${ filename }`, 'content': stamped, 'conflict': 'overwrite' } )
                if( saved === false ) { return { errors, 'written': done.written } }
                return { 'errors': [], 'written': done.written + 1 }
            }, { 'errors': [], 'written': 0 } )
        if( outcome.errors.length > 0 ) { return { 'status': false, 'errors': outcome.errors, 'written': outcome.written } }
        return { 'status': true, 'errors': [], 'written': outcome.written }
    }


    #entryError( { code, values, reason } ) {
        const { entry } = this.#codeManager
            .entry( { code, 'values': Object.assign( {}, values, { reason } ) } )
        return entry
    }


    async #writeNamespaceAreas( { context, folder, namespace, scoresDoc } ) {
        const areas = Array.isArray( scoresDoc[ 'areas' ] ) ? scoresDoc[ 'areas' ] : []
        const items = areas
            .filter( ( areaEntry ) => GradingConsume.#namespaceAreas.includes( areaEntry.area ) )
            .map( ( areaEntry ) => {
                const results = Array.isArray( areaEntry.results ) ? areaEntry.results : []
                const { answers: raw } = GradingConsume
                    .#answers( { results, 'fallback': '' } )
                const first = raw
                    .map( ( answer ) => answer.reasoning )
                    .find( ( text ) => text.length > 0 )
                const { answers } = GradingConsume
                    .#answers( { results, 'fallback': first === undefined ? '' : first } )
                return { 'area': areaEntry.area, answers, 'folder': `${ folder }/_gradings`, 'personaId': GradingConsume.#personas.neutral, 'schemaHash': null, 'schemaId': namespace }
            } )
        return this
            .#writeAll( { context, items, 'code': 'GCO-E005', 'values': { namespace } } )
    }


    async #writePersonaAreas( { context, folder, scoresDoc } ) {
        const areas = Array.isArray( scoresDoc[ 'areas' ] ) ? scoresDoc[ 'areas' ] : []
        const personaAreas = areas
            .filter( ( areaEntry ) => GradingConsume.#personaAreas.includes( areaEntry.area ) )
        if( personaAreas.length === 0 ) { return { 'status': true, 'errors': [], 'written': 0 } }
        const { status: s1, errors: e1, folders } = context
            .islandFolders( { folder } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'written': 0 } }
        const schemaDir = folders
            .find( ( name ) => name.startsWith( '_' ) === false )
        if( schemaDir === undefined ) { return { 'status': false, 'errors': [ this.#entryError( { 'code': 'GCO-E006', 'values': { folder }, 'reason': 'no island schema folder' } ) ], 'written': 0 } }
        const { status: s2, errors: e2, folders: skillFolders } = context
            .islandFolders( { 'folder': `${ folder }/${ schemaDir }/skills` } )
        if( s2 === false ) { return { 'status': false, 'errors': e2, 'written': 0 } }
        const skillName = skillFolders.length > 0 ? skillFolders[ 0 ] : 'default'
        const items = personaAreas
            .map( ( areaEntry ) => {
                const results = Array.isArray( areaEntry.results ) ? areaEntry.results : []
                const { answers } = GradingConsume
                    .#answers( { results, 'fallback': '' } )
                const target = areaEntry.area === 'about-namespace' ? `${ folder }/${ schemaDir }/resources/about/_gradings` : `${ folder }/${ schemaDir }/skills/${ skillName }/_gradings`
                return { 'area': areaEntry.area, answers, 'folder': target, 'personaId': GradingConsume.#personas.maintainer, 'schemaHash': null, 'schemaId': schemaDir }
            } )
        return this
            .#writeAll( { context, items, 'code': 'GCO-E006', 'values': { folder } } )
    }


    async #writeSchemaAreas( { context, folder, namespace, schemaName, scoresDoc } ) {
        const { schemas } = await context
            .schemasOf( { namespace } )
        const live = schemas
            .find( ( schema ) => schema.schemaName === schemaName )
        const { hash } = live === undefined ? { 'hash': null } : context.schemaHash( { 'main': live.main } )
        const areas = Array.isArray( scoresDoc[ 'areas' ] ) ? scoresDoc[ 'areas' ] : []
        const items = areas
            .flatMap( ( areaEntry ) => {
                const results = Array.isArray( areaEntry.results ) ? areaEntry.results : []
                const toolOf = ( result ) => typeof result.tool === 'string' && result.tool.length > 0 ? result.tool : null
                return results
                    .map( ( result ) => toolOf( result ) )
                    .filter( ( tool, position, all ) => all.indexOf( tool ) === position )
                    .map( ( tool ) => {
                        const grouped = results
                            .filter( ( result ) => toolOf( result ) === tool )
                        const { answers } = GradingConsume
                            .#answers( { 'results': grouped, 'fallback': '' } )
                        const target = tool === null ? `${ folder }/${ schemaName }/_gradings` : `${ folder }/${ schemaName }/tools/${ tool }/_gradings`
                        return { 'area': areaEntry.area, answers, 'folder': target, 'personaId': GradingConsume.#personas.neutral, 'schemaHash': tool === null ? hash : null, 'schemaId': schemaName }
                    } )
            } )
        return this
            .#writeAll( { context, items, 'code': 'GCO-E004', 'values': { 'schema': schemaName } } )
    }


    static #answers( { results, fallback } ) {
        const answers = results
            .map( ( result ) => {
                const scores = result.scores !== undefined && result.scores !== null ? result.scores : {}
                const reasoning = typeof result.reasoning === 'string' && result.reasoning.length > 0 ? result.reasoning : fallback
                return { reasoning, scores }
            } )
        return { answers }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }


    static #verify( { scoresDoc, state } ) {
        if( scoresDoc[ 'taskId' ] === undefined || scoresDoc[ 'taskId' ] === null ) { return { 'status': true, 'verified': false, 'acceptedAreas': [], 'missingAreas': [], 'complete': false, 'reason': null } }
        if( state === null || typeof state[ 'taskId' ] !== 'string' || Array.isArray( state[ 'emittedAreaSet' ] ) === false ) { return { 'status': false, 'reason': 'payload carries a taskId but no open emit (state.json without taskId or emittedAreaSet); run --emit-prompts first' } }
        if( scoresDoc[ 'taskId' ] !== state[ 'taskId' ] ) { return { 'status': false, 'reason': `unknown taskId ${ scoresDoc[ 'taskId' ] }, the open emit is ${ state[ 'taskId' ] }` } }
        if( Array.isArray( scoresDoc[ 'areas' ] ) === false ) { return { 'status': false, 'reason': 'a payload with a taskId must carry an areas[] array' } }
        const emitted = state[ 'emittedAreaSet' ]
        const names = scoresDoc[ 'areas' ]
            .map( ( item ) => item.area )
        const outside = names
            .filter( ( name ) => emitted.includes( name ) === false )
        if( outside.length > 0 ) { return { 'status': false, 'reason': `area(s) not in the emitted set: ${ outside.join( ', ' ) } (emitted: ${ emitted.join( ', ' ) })` } }
        const asked = state[ 'askedByArea' ] !== null && typeof state[ 'askedByArea' ] === 'object' ? state[ 'askedByArea' ] : {}
        const mismatch = scoresDoc[ 'areas' ]
            .filter( ( item ) => Array.isArray( item.results ) && item.results.length > 0 )
            .filter( ( item ) => asked[ item.area ] !== undefined && item.results.length !== asked[ item.area ] )
            .map( ( item ) => `${ item.area } (answered ${ item.results.length } != asked ${ asked[ item.area ] })` )
        if( mismatch.length > 0 ) { return { 'status': false, 'reason': `per-area question-count mismatch: ${ mismatch.join( ', ' ) }` } }
        const prior = Array.isArray( state[ 'consumedAreas' ] ) ? state[ 'consumedAreas' ] : []
        const acceptedAreas = prior
            .concat( names.filter( ( name ) => prior.includes( name ) === false ) )
        const missingAreas = emitted
            .filter( ( name ) => acceptedAreas.includes( name ) === false )
        return { 'status': true, 'verified': true, acceptedAreas, missingAreas, 'complete': missingAreas.length === 0, 'reason': null }
    }
}


export { GradingConsume }
