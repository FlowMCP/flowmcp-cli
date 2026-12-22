import { basename, dirname, join } from 'node:path'

import { GradingContext } from '../helpers/GradingContext.mjs'


class GradingEmit {
    static #unitAreas = [ 'schema', 'tool' ]
    #environmentManager
    #codeManager
    #progress


    constructor( { codeManager, environmentManager, progress } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#progress = progress
        Object.freeze( this )
    }


    async emitPrompts( { target, dryRun, gradingDataDir, gradingExportDir, maxIterations, maxTurns, memberSource, onConflict, phase, quiet, runId, withKeys } ) {
        const { status: s1, errors: e1, context } = await GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': gradingDataDir, 'exportDir': gradingExportDir } )
        if( s1 === false ) { return GradingEmit.#failed( { 'errors': e1 } ) }
        const { grading } = context
            .grading()
        const areaSelector = grading.GradingEmit
            .resolveAreaSelector( { 'phase': phase === null ? null : phase.join( ',' ), grading } )
        if( areaSelector.status === false ) { return this.#fail( { 'code': 'GEM-E001', 'values': { 'reason': areaSelector.error } } ) }
        const { status: s2, errors: e2, detected, chain } = await context
            .prepareRun( { target, dryRun, memberSource } )
        if( s2 === false ) { return GradingEmit.#failed( { 'errors': e2 } ) }
        const { useKeys } = context
            .useKeys( { withKeys } )
        const namespace = basename( detected.targetDir )
        const scoped = detected.scopeName !== null
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const writeFolder = scoped === true ? `${ folder }/_schema/${ detected.scopeName }` : folder
        const files = { 'prompts': `${ writeFolder }/prompts.json`, 'state': `${ writeFolder }/state.json` }
        const { exists: hasPrompts } = context
            .islandExists( { 'file': files.prompts } )
        const { exists: hasState } = context
            .islandExists( { 'file': files.state } )
        const { dataRoot } = context
            .roots()
        const { text: promptsPath } = context
            .display( { 'path': join( dataRoot, files.prompts ) } )
        const { text: statePath } = context
            .display( { 'path': join( dataRoot, files.state ) } )
        if( dryRun === false && hasPrompts === true && onConflict === 'abort' ) { return this.#fail( { 'code': 'GEM-E002', 'values': { 'file': promptsPath } } ) }
        if( dryRun === false && hasState === true && onConflict === 'abort' ) { return this.#fail( { 'code': 'GRA-E017', 'values': { 'file': statePath } } ) }
        if( dryRun === false && hasPrompts === true && onConflict === 'skip' ) {
            const { status: read, errors: readErrors, content: existing } = context
                .readIsland( { 'file': files.prompts } )
            if( read === false ) { return GradingEmit.#failed( { 'errors': readErrors } ) }
            const emitSkill = existing !== null && typeof existing[ 'emitSkill' ] === 'string' ? existing[ 'emitSkill' ] : null
            const { entry } = this.#codeManager
                .entry( { 'code': 'GEM-S007', 'values': { 'file': promptsPath } } )
            return { 'result': { 'codes': [ entry ], 'dependencyChain': chain, emitSkill, 'mode': 'emit-prompts', promptsPath, 'skipped': true, 'stage': 1, statePath, 'status': true } }
        }
        const { status: s3, errors: e3, schemas: liveSchemas } = await this
            .#liveSchemas( { context, detected, namespace, scoped } )
        if( s3 === false ) { return GradingEmit.#failed( { 'errors': e3 } ) }
        if( scoped === true && dryRun === false ) {
            const { status: s4, errors: e4 } = context
                .prepareIsland( { 'folder': writeFolder } )
            if( s4 === false ) { return GradingEmit.#failed( { 'errors': e4 } ) }
        }
        context
            .report( { quiet, 'text': `emit ${ target }: data pretest over ${ liveSchemas.length } schema(s)...` } )
        const { status: s5, errors: e5, pretests } = await this
            .#pretests( { context, namespace, liveSchemas, useKeys, dryRun, quiet } )
        if( s5 === false ) { return GradingEmit.#failed( { 'errors': e5 } ) }
        const { status: s6, errors: e6, plan } = await this
            .#plan( { context, detected, target, namespace, scoped, liveSchemas, pretests, areaSelector, maxTurns, runId } )
        if( s6 === false ) { return GradingEmit.#failed( { 'errors': e6 } ) }
        const { iso: now } = GradingContext
            .stamp( { 'date': new Date() } )
        const selector = { 'areas': areaSelector.areas, 'mode': areaSelector.mode }
        const promptsDoc = {
            'areas': plan.emittedAreas, 'emitSkill': plan.emitSkill, 'flow': detected.flow, 'gatedAreas': plan.gatedAreas, 'goal': plan.goal, maxIterations, 'maxGrade': detected.maxGrade,
            namespace, 'payloadSkeleton': plan.payloadSkeleton, pretests, 'scoringProtocol': 'v1', 'skippedAreas': plan.skippedAreas, target, 'taskId': plan.taskId, 'tier': detected.tier
        }
        const stateDoc = {
            'areaSelector': selector, 'askedByArea': plan.askedByArea, 'consumedAreas': [], 'createdAt': now, 'dependencyChain': chain, 'emittedAreaSet': plan.emittedAreaSet, 'flow': detected.flow,
            'lastUpdatedAt': now, 'phases': { 'gradeComputed': null, 'indexRebuilt': null, 'promptsEmitted': now, 'scoresReceived': null }, 'runId': plan.runId, 'scopeName': detected.scopeName,
            'status': 'prompts-emitted', target, 'taskComplete': false, 'taskId': plan.taskId, 'tier': detected.tier
        }
        const result = {
            'areaSelector': selector, 'dependencyChain': chain, 'emitSkill': plan.emitSkill, 'emittedAreaSet': plan.emittedAreaSet, 'flow': detected.flow, 'gatedAreas': plan.gatedAreas, 'maxGrade': detected.maxGrade,
            'codes': [ this.#codeManager.entry( { 'code': 'GEM-S008', 'values': { target, 'mode': dryRun === true ? 'dry run' : 'written' } } ).entry ],
            'mode': 'emit-prompts', 'pretestCount': pretests.length, 'promptsPath': null, 'saved': false, 'skipped': false, 'skippedAreas': plan.skippedAreas, 'stage': 1,
            'statePath': null, 'status': true, target, 'taskId': plan.taskId, 'tier': detected.tier, useKeys
        }
        if( dryRun === true ) { return { result } }
        const { status: s7, errors: e7, skipped } = context
            .writeIsland( { 'file': files.prompts, 'content': promptsDoc, 'conflict': onConflict } )
        if( s7 === false ) { return GradingEmit.#failed( { 'errors': e7 } ) }
        const { status: s8, errors: e8 } = context
            .writeIsland( { 'file': files.state, 'content': stateDoc, 'conflict': onConflict } )
        if( s8 === false ) { return GradingEmit.#failed( { 'errors': e8 } ) }
        return { 'result': Object.assign( result, { promptsPath, 'saved': true, skipped, statePath } ) }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return GradingEmit
            .#failed( { 'errors': [ entry ] } )
    }


    async #liveSchemas( { context, detected, namespace, scoped } ) {
        const { status, errors, schemas } = detected.flow === 'provider'
            ? await context.schemasOf( { namespace } )
            : await context.selectionSchemas( { 'targetDir': detected.targetDir } )
        if( status === false ) { return { 'status': false, errors, 'schemas': [] } }
        if( scoped === false ) { return { 'status': true, 'errors': [], schemas } }
        const match = schemas
            .filter( ( schema ) => schema.schemaName === detected.scopeName )
        if( match.length > 0 ) { return { 'status': true, 'errors': [], 'schemas': match } }
        const available = schemas
            .map( ( schema ) => schema.schemaName )
            .join( ', ' )
        const { entry } = this.#codeManager
            .entry( { 'code': 'GEM-E003', 'values': { 'schema': detected.scopeName, namespace, available } } )
        return { 'status': false, 'errors': [ entry ], 'schemas': [] }
    }


    async #plan( { context, detected, target, namespace, scoped, liveSchemas, pretests, areaSelector, maxTurns, runId } ) {
        const { grading } = context
            .grading()
        const { path: cwd } = this.#environmentManager
            .workingFolder()
        const { goalBlock, condition } = grading.PromptBuilder
            .buildGoalBlock( { 'condition': `Grade the ${ detected.flow } "${ target }" (tier ${ detected.tier }, max grade ${ detected.maxGrade }) across all required areas until every area reaches a stable grade`, maxTurns } )
        const { substitutions, persona, personaAreas } = GradingEmit
            .#personaParts( { grading, cwd, 'flow': detected.flow, namespace, liveSchemas, pretests } )
        const { areas } = await grading.GradingEmit
            .composeGradingAreas( { grading, 'flow': detected.flow, persona, personaAreas, substitutions } )
        const sourceDirs = liveSchemas
            .map( ( schema ) => dirname( schema.sourcePath ) )
            .filter( ( path, position, all ) => all.indexOf( path ) === position )
        const schemaDirs = liveSchemas
            .map( ( schema ) => schema.schemaName )
        const resolved = await grading.GradingEmit
            .resolveEmittedAreas( { grading, areas, 'targetDir': detected.targetDir, schemaDirs, pretests, areaSelector, sourceDirs } )
        if( resolved.status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GEM-E004', 'values': { target, 'reason': `${ resolved.error } ${ resolved.fix }` } } )
            return { 'status': false, 'errors': [ entry ], 'plan': null }
        }
        const unitOf = ( area ) => grading.GradingEmit
            .emitAreaUnit( { area } )
        const emittedAreas = scoped === true ? resolved.emittedAreas.filter( ( item ) => GradingEmit.#unitAreas.includes( unitOf( item.area ) ) ) : resolved.emittedAreas
        const emittedAreaSet = emittedAreas
            .map( ( item ) => item.area )
        const taskResult = grading.GradingEmit
            .computeGradingTaskId( { grading, 'namespace': scoped === true ? `${ namespace }/${ detected.scopeName }` : namespace, emittedAreaSet } )
        if( taskResult.status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GEM-E005', 'values': { target, 'reason': `${ taskResult.error } ${ taskResult.fix }` } } )
            return { 'status': false, 'errors': [ entry ], 'plan': null }
        }
        const taskId = taskResult.taskId
        const payloadSkeleton = { 'areas': emittedAreas.map( ( item ) => ( { 'area': item.area, 'results': [] } ) ), taskId }
        const toolCount = liveSchemas
            .reduce( ( total, schema ) => {
                const { tools } = GradingContext
                    .toolsOf( { 'main': schema.main } )
                return total + Object.keys( tools ).length
            }, 0 )
        const askedPairs = emittedAreas
            .filter( ( item ) => typeof item.questionCount === 'number' )
            .map( ( item ) => {
                const unit = unitOf( item.area )
                const asked = unit === 'tool' ? toolCount : unit === 'schema' ? liveSchemas.length : item.questionCount
                return [ item.area, asked ]
            } )
        const askedByArea = Object
            .fromEntries( askedPairs )
        const emitRunId = scoped === true ? runId : taskId
        const { worklist } = await this
            .#worklist( { context, 'flow': detected.flow, namespace, scoped } )
        const emitSkill = grading.GradingEmit
            .buildEmitSkill( { target, 'flow': detected.flow, namespace, taskId, emittedAreas, 'gatedAreas': resolved.gatedAreas, payloadSkeleton, liveSchemas, pretests, cwd, 'scopeName': detected.scopeName, 'runId': emitRunId, worklist } )
        const plan = {
            askedByArea, emitSkill, emittedAreaSet, emittedAreas, 'gatedAreas': resolved.gatedAreas, 'goal': { condition, goalBlock, maxTurns },
            payloadSkeleton, 'runId': emitRunId, 'skippedAreas': resolved.skippedAreas, taskId
        }
        return { 'status': true, 'errors': [], plan }
    }


    async #pretests( { context, namespace, liveSchemas, useKeys, dryRun, quiet } ) {
        const rows = await liveSchemas
            .reduce( ( promise, schema, index ) => promise.then( async ( done ) => {
                if( done.errors.length > 0 ) { return done }
                context
                    .report( { quiet, 'text': `[${ index + 1 }/${ liveSchemas.length }] pretest ${ schema.schemaName }` } )
                const { status: s1, errors: e1, serverParams, redactor } = await context
                    .serverParams( { 'main': schema.main, useKeys } )
                if( s1 === false ) { return { 'errors': e1, 'pretests': done.pretests } }
                const { status: s2, errors: e2, pretest } = await context
                    .pretest( { namespace, schema, serverParams, redactor, dryRun, 'force': false, 'throttleMs': 0 } )
                if( s2 === false ) { return { 'errors': e2, 'pretests': done.pretests } }
                const row = { 'errors': pretest.errors, 'ok': pretest.ok, 'passedDownloadable': pretest.passedDownloadable, 'required': pretest.required, 'schemaName': schema.schemaName, 'summaryPath': pretest.summaryPath }
                return { 'errors': [], 'pretests': done.pretests.concat( [ row ] ) }
            } ), Promise.resolve( { 'errors': [], 'pretests': [] } ) )
        if( rows.errors.length > 0 ) { return { 'status': false, 'errors': rows.errors, 'pretests': [] } }
        return { 'status': true, 'errors': [], 'pretests': rows.pretests }
    }


    async #worklist( { context, flow, namespace, scoped } ) {
        if( scoped === true || flow !== 'provider' ) { return { 'worklist': null } }
        const { status, worklist } = await context
            .worklist( { namespace, 'targetGrade': null } )
        if( status === false ) { return { 'worklist': null } }
        return { 'worklist': worklist.map( ( row ) => row.schema ) }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }


    static #personaParts( { grading, cwd, flow, namespace, liveSchemas, pretests } ) {
        if( flow !== 'provider' ) { return { 'substitutions': null, 'persona': null, 'personaAreas': null } }
        const substitutions = grading.GradingEmit
            .buildEmitSubstitutions( { cwd, grading, namespace, liveSchemas, pretests } )
        const persona = grading.GradingEmit
            .resolveSchemaPersona()
        const hasSkill = substitutions !== null && typeof substitutions.skillName === 'string' && substitutions.skillName.length > 0
        const personaAreas = hasSkill === true ? [ 'about-namespace', 'namespace-skills' ] : [ 'about-namespace' ]
        return { substitutions, persona, personaAreas }
    }
}


export { GradingEmit }
