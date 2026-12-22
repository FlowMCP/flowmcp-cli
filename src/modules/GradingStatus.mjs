import { join } from 'node:path'

import { GradingContext } from '../helpers/GradingContext.mjs'
import { Defaults } from '../helpers/Defaults.mjs'


class GradingStatus {
    static #defaults = { 'prompts': { 'taskId': null } }
    static #codePattern = /^([A-Z]{2,}-\d{2,})(?::\s*)?(.*)$/s
    #environmentManager
    #codeManager
    #progress


    constructor( { codeManager, environmentManager, progress } ) {
        this.#environmentManager = environmentManager
        this.#codeManager = codeManager
        this.#progress = progress
        Object.freeze( this )
    }


    async gradingDoctor( { target, gradingDataDir } ) {
        const { status: s1, errors: e1, context, detected } = await this
            .#detect( { target, gradingDataDir, 'exportDir': null } )
        if( s1 === false ) { return GradingStatus.#failed( { 'errors': e1 } ) }
        const { status: s2, errors: e2, defects, missing } = this
            .#defects( { context, detected, target } )
        if( s2 === false && missing === false ) { return GradingStatus.#failed( { 'errors': e2 } ) }
        const { text: defectsNote } = missing === true ? this.#codeManager.message( { 'key': 'grading.noPromptsDoctor', 'values': {} } ) : { 'text': null }
        const { tips, note: tipsNote, warnings: tipWarnings } = await this
            .#tips( { context, detected } )
        const { nextLoop } = this
            .#nextLoop( { defects, tips, target } )
        const { status: s3, errors: e3, nextAction } = await this
            .#nextAction( { context, detected, target } )
        if( s3 === false ) { return GradingStatus.#failed( { 'errors': e3 } ) }
        const { conformance, warnings: conformanceWarnings } = this
            .#conformance( { context, detected } )
        const { about, aboutNotes } = await this
            .#about( { context, target } )
        const { notes } = this
            .#notes( { 'causes': tipWarnings.concat( conformanceWarnings ), target } )
        const { entry } = this.#codeManager
            .entry( { 'code': 'GST-S012', 'values': { target } } )
        const result = { about, 'codes': aboutNotes.concat( notes, [ entry ] ), conformance, defects, defectsNote, 'namespace': target, nextAction, nextLoop, 'online': false, 'status': true, tips, tipsNote }
        return { result }
    }


    async gradingFinalize( { target, gradingDataDir, gradingExportDir, targetGrade } ) {
        const { status: s1, errors: e1, context } = await this
            .#openBare( { target, gradingDataDir, 'exportDir': gradingExportDir, 'command': 'finalize' } )
        if( s1 === false ) { return GradingStatus.#failed( { 'errors': e1 } ) }
        const { status: s2, errors: e2, indexPath, proofPath, rollupGrade, rollupStatus } = await context
            .rollup( { 'namespace': target } )
        if( s2 === false ) { return GradingStatus.#failed( { 'errors': e2 } ) }
        const { status: s3, errors: e3, skip, worklist } = await context
            .worklist( { 'namespace': target, targetGrade } )
        if( s3 === false ) { return GradingStatus.#failed( { 'errors': e3 } ) }
        const { entry } = this.#codeManager
            .entry( { 'code': 'GST-S014', 'values': { target, 'grade': String( rollupGrade ) } } )
        const result = { 'codes': [ entry ], indexPath, 'mode': 'finalize', 'namespace': target, proofPath, 'recommendation': { skip, worklist }, rollupGrade, rollupStatus, 'status': true, 'target': targetGrade }
        return { result }
    }


    async gradingPlan( { target, gradingDataDir, targetGrade } ) {
        const { status: s1, errors: e1, context } = await this
            .#openBare( { target, gradingDataDir, 'exportDir': null, 'command': 'plan' } )
        if( s1 === false ) { return GradingStatus.#failed( { 'errors': e1 } ) }
        const { status: s2, errors: e2, skip, worklist } = await context
            .worklist( { 'namespace': target, targetGrade } )
        if( s2 === false ) { return GradingStatus.#failed( { 'errors': e2 } ) }
        const { entry } = this.#codeManager
            .entry( { 'code': 'GST-S015', 'values': { target, 'count': worklist.length } } )
        const result = { 'codes': [ entry ], 'mode': 'plan', 'namespace': target, skip, 'status': true, 'target': targetGrade, worklist }
        return { result }
    }


    async gradingSkill( { target, gradingDataDir } ) {
        const { status: s1, errors: e1, context, detected } = await this
            .#detect( { target, gradingDataDir, 'exportDir': null } )
        if( s1 === false ) { return GradingStatus.#failed( { 'errors': e1 } ) }
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const { status: s2, errors: e2, content: prompts } = context
            .readIsland( { 'file': `${ folder }/prompts.json` } )
        if( s2 === false ) { return GradingStatus.#failed( { 'errors': e2 } ) }
        if( prompts === null ) { return this.#fail( { 'code': 'GST-E001', 'values': { target } } ) }
        const skill = prompts[ 'emitSkill' ]
        if( typeof skill !== 'string' || skill.length === 0 ) { return this.#fail( { 'code': 'GST-E002', 'values': { target } } ) }
        const { status: s3, errors: e3, content: state } = context
            .readIsland( { 'file': `${ folder }/state.json` } )
        if( s3 === false ) { return GradingStatus.#failed( { 'errors': e3 } ) }
        const { text: promptsPath } = context
            .display( { 'path': join( detected.targetDir, 'prompts.json' ) } )
        const emittedAreaSet = state !== null && Array.isArray( state[ 'emittedAreaSet' ] ) ? state[ 'emittedAreaSet' ] : null
        const { entry } = this.#codeManager
            .entry( { 'code': 'GST-S016', 'values': { target } } )
        const result = { 'codes': [ entry ], emittedAreaSet, promptsPath, skill, 'status': true, target, 'taskId': Defaults.of( { 'source': prompts, 'defaults': GradingStatus.#defaults.prompts } ).taskId }
        return { result }
    }


    async gradingState( { target, gradingDataDir } ) {
        const { status: s1, errors: e1, context, detected } = await this
            .#detect( { target, gradingDataDir, 'exportDir': null } )
        if( s1 === false ) { return GradingStatus.#failed( { 'errors': e1 } ) }
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const { status: s2, errors: e2, content: index } = context
            .readIsland( { 'file': `${ folder }/index.json` } )
        if( s2 === false ) { return GradingStatus.#failed( { 'errors': e2 } ) }
        const { status: s3, errors: e3, content: state } = context
            .readIsland( { 'file': `${ folder }/state.json` } )
        if( s3 === false ) { return GradingStatus.#failed( { 'errors': e3 } ) }
        const { status: s4, errors: e4, nextAction } = await this
            .#nextAction( { context, detected, target } )
        if( s4 === false ) { return GradingStatus.#failed( { 'errors': e4 } ) }
        const { schemaProgress, warnings } = this
            .#schemaProgress( { context, folder } )
        const { text: indexPath } = context
            .display( { 'path': join( detected.targetDir, 'index.json' ) } )
        const { text: statePath } = context
            .display( { 'path': join( detected.targetDir, 'state.json' ) } )
        const pick = ( doc, key ) => doc === null || doc[ key ] === undefined ? null : doc[ key ]
        const result = {
            'batonStatus': pick( state, 'status' ), 'flow': detected.flow, indexPath, 'indexPresent': index !== null, 'lastUpdatedAt': pick( state, 'lastUpdatedAt' ),
            'codes': this.#notes( { 'causes': warnings, target } ).notes.concat( [ this.#codeManager.entry( { 'code': 'GST-S013', 'values': { target } } ).entry ] ),
            nextAction, 'rollupGrade': pick( index, 'grade' ), 'rollupStatus': pick( index, 'status' ), 'runId': pick( state, 'runId' ),
            schemaProgress, statePath, 'statePresent': state !== null, 'status': true, 'summary': pick( index, 'summary' ), target, 'tier': detected.tier
        }
        return { result }
    }


    async gradingWorklist( { target, gradingDataDir } ) {
        const { status: s1, errors: e1, context, detected } = await this
            .#detect( { target, gradingDataDir, 'exportDir': null } )
        if( s1 === false ) { return GradingStatus.#failed( { 'errors': e1 } ) }
        const { status: s2, errors: e2, defects } = this
            .#defects( { context, detected, target } )
        if( s2 === false ) { return GradingStatus.#failed( { 'errors': e2 } ) }
        const { entry } = this.#codeManager
            .entry( { 'code': 'GST-S017', 'values': { target, 'count': defects.length } } )
        return { 'result': { 'codes': [ entry ], 'count': defects.length, defects, 'status': true, target } }
    }


    #notes( { causes, target } ) {
        const notes = causes
            .filter( ( cause, index, all ) => all.findIndex( ( other ) => other.text === cause.text ) === index )
            .map( ( cause ) => this.#codeManager.wrap( { 'code': 'GST-W011', 'values': { target }, cause } ).entry )
        return { notes }
    }


    async #about( { context, target } ) {
        const { grading } = context
            .grading()
        const { dataRoot } = context
            .roots()
        const namespace = target
            .split( '/' )[ 0 ]
            .split( ':' )
            .at( -1 )
        const checked = await grading.AboutConsistencyCheck
            .checkNamespaceAbout( { 'gradingDataRoot': dataRoot, namespace } )
        if( checked.errors.length > 0 ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GST-W006', 'values': { namespace, 'reason': checked.errors.join( '; ' ) } } )
            return { 'about': { 'checked': false, 'issues': [], 'note': entry.text, 'passed': null }, 'aboutNotes': [ entry ] }
        }
        const missing = checked.issues
            .some( ( issue ) => issue.code === 'ABT-002' )
        const { text: note } = missing === true ? this.#codeManager.message( { 'key': 'grading.noAbout', 'values': { namespace } } ) : { 'text': null }
        return { 'about': { 'checked': true, 'issues': checked.issues, note, 'passed': checked.passed }, 'aboutNotes': [] }
    }


    #conformance( { context, detected } ) {
        const { status, errors, schemaDirs } = context
            .schemaDirs( { 'targetDir': detected.targetDir } )
        if( status === false ) { return { 'conformance': null, 'warnings': errors } }
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const rows = schemaDirs
            .map( ( schemaName ) => {
                const { exists: swept } = context
                    .islandExists( { 'file': `${ folder }/${ schemaName }/summary.json` } )
                const { folders: gradings, warnings } = this
                    .#gradingsFolders( { context, 'folder': `${ folder }/${ schemaName }` } )
                const graded = gradings.length > 0
                return { 'row': { graded, 'schema': schemaName, swept, 'sweepOnly': swept === true && graded === false }, warnings }
            } )
        const schemas = rows
            .map( ( item ) => item.row )
        const sweepOnly = schemas
            .filter( ( row ) => row.sweepOnly === true )
            .map( ( row ) => row.schema )
        const warnings = rows
            .flatMap( ( item ) => item.warnings )
        return { 'conformance': { 'conformant': sweepOnly.length === 0, schemas, 'sweepOnlyCount': sweepOnly.length, 'sweepOnlySchemas': sweepOnly }, warnings }
    }


    #defects( { context, detected, target } ) {
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const { exists } = context
            .islandExists( { 'file': `${ folder }/prompts.json` } )
        if( exists === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GST-E003', 'values': { target } } )
            return { 'status': false, 'errors': [ entry ], 'defects': [], 'missing': true }
        }
        const { status, errors, content: prompts } = context
            .readIsland( { 'file': `${ folder }/prompts.json` } )
        if( status === false ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GST-E004', 'values': { target, 'reason': errors[ 0 ].text } } )
            return { 'status': false, 'errors': [ entry ], 'defects': [], 'missing': false }
        }
        const pretests = Array.isArray( prompts[ 'pretests' ] ) ? prompts[ 'pretests' ] : []
        const fromPretests = pretests
            .flatMap( ( pretest ) => {
                const schema = typeof pretest[ 'schemaName' ] === 'string' ? pretest[ 'schemaName' ] : null
                const list = Array.isArray( pretest[ 'errors' ] ) ? pretest[ 'errors' ] : []
                return list
                    .filter( ( raw ) => typeof raw === 'string' && raw.length > 0 )
                    .map( ( raw ) => {
                        const { code, message } = GradingStatus.#split( { raw } )
                        return { code, message, 'namespace': target, schema }
                    } )
            } )
        const { status: indexRead, errors: indexErrors, content: index } = context
            .readIsland( { 'file': `${ folder }/index.json` } )
        if( indexRead === false ) { return { 'status': false, 'errors': indexErrors, 'defects': [], 'missing': false } }
        const blockers = index !== null && Array.isArray( index[ 'blockers' ] ) ? index[ 'blockers' ] : []
        const fromBlockers = blockers
            .filter( ( blocker ) => typeof blocker[ 'reason' ] === 'string' )
            .map( ( blocker ) => {
                const { code, message } = GradingStatus.#split( { 'raw': blocker[ 'reason' ] } )
                return { 'code': code === null ? 'IMPORT' : code, message, 'namespace': target, 'schema': typeof blocker[ 'node' ] === 'string' ? blocker[ 'node' ] : null }
            } )
        const defects = fromPretests
            .concat( fromBlockers )
            .filter( ( item, position, all ) => all.findIndex( ( other ) => other.schema === item.schema && other.code === item.code && other.message === item.message ) === position )
        return { 'status': true, 'errors': [], defects, 'missing': false }
    }


    async #detect( { target, gradingDataDir, exportDir } ) {
        const { status: s1, errors: e1, context } = await GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': gradingDataDir, exportDir } )
        if( s1 === false ) { return { 'status': false, 'errors': e1, 'context': null, 'detected': null } }
        const detected = await context
            .target( { target } )
        if( detected.status === false ) { return { 'status': false, 'errors': detected.errors, 'context': null, 'detected': null } }
        return { 'status': true, 'errors': [], context, detected }
    }


    #fail( { code, values } ) {
        const { entry } = this.#codeManager
            .entry( { code, values } )
        return GradingStatus
            .#failed( { 'errors': [ entry ] } )
    }


    #gradingsFolders( { context, folder } ) {
        const { status, errors, folders } = context
            .islandFolders( { folder } )
        if( status === false ) { return { 'folders': [], 'warnings': errors } }
        const nested = folders
            .map( ( name ) => {
                const child = `${ folder }/${ name }`
                if( name === '_gradings' ) { return { 'folders': [ child ], 'warnings': [] } }
                return this
                    .#gradingsFolders( { context, 'folder': child } )
            } )
        const found = nested
            .flatMap( ( item ) => item.folders )
        const warnings = nested
            .flatMap( ( item ) => item.warnings )
        return { 'folders': found, warnings }
    }


    async #nextAction( { context, detected, target } ) {
        const { grading } = context
            .grading()
        const { AreaDependencyGraph, RequiredLevel, TaskId } = grading
        const loaded = AreaDependencyGraph
            .loadDefaultGraph()
        if( loaded.errors.length > 0 ) { return this.#nextActionFail( { 'code': 'GST-E007', 'reason': loaded.errors.join( '; ' ) } ) }
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const { status: promptsRead, errors: promptsErrors, content: prompts } = context
            .readIsland( { 'file': `${ folder }/prompts.json` } )
        if( promptsRead === false ) { return { 'status': false, 'errors': promptsErrors, 'nextAction': null } }
        if( prompts === null ) {
            const { text: note } = this.#codeManager
                .message( { 'key': 'grading.noPromptsNext', 'values': {} } )
            return { 'status': true, 'errors': [], 'nextAction': { 'deterministicNow': { 'areas': [], 'command': null, 'free': true }, 'gated': [], 'nonDeterministic': null, note } }
        }
        const pretests = Array.isArray( prompts[ 'pretests' ] ) ? prompts[ 'pretests' ] : []
        const { status: dirsRead, errors: dirsErrors, schemaDirs } = context
            .schemaDirs( { 'targetDir': detected.targetDir } )
        if( dirsRead === false ) { return { 'status': false, 'errors': dirsErrors, 'nextAction': null } }
        const aboutProbe = await grading.GradingEmit
            .detectAboutResourcePresent( { 'targetDir': detected.targetDir, schemaDirs } )
        const schemaLevels = pretests
            .map( ( pretest ) => {
                const { level } = RequiredLevel
                    .deriveSchemaLevel( { 'snapshotPresent': true, 'structuralValid': true, 'dataPretest': { 'ok': pretest.ok === true }, 'detGreen': pretest.ok === true, 'gradingStatus': 'pending' } )
                return level
            } )
            .filter( ( level ) => level !== null )
        const { namespaceLevel } = GradingStatus
            .#namespaceLevel( { RequiredLevel, schemaLevels, 'schemaCount': schemaDirs.length } )
        const evaluated = AreaDependencyGraph
            .evaluate( { 'graph': loaded.graph, 'derivedLevels': { namespaceLevel, 'aboutPresent': aboutProbe.present, 'memberLevel': 'imported' } } )
        if( evaluated.errors.length > 0 ) { return this.#nextActionFail( { 'code': 'GST-E008', 'reason': evaluated.errors.join( '; ' ) } ) }
        const inFlow = ( name ) => {
            const dependency = AreaDependencyGraph
                .dependsOnFor( { 'graph': loaded.graph, 'area': name } )
            if( dependency.errors.length > 0 || dependency.dependsOn === null ) { return false }
            const selectionArea = dependency.dependsOn.kind === 'all-member-schemas'
            return detected.flow === 'selection' ? selectionArea === true : selectionArea === false
        }
        const ready = evaluated.ready
            .filter( ( name ) => inFlow( name ) === true )
            .filter( ( name ) => name !== 'about-namespace' || aboutProbe.present === true )
        const classified = ready
            .map( ( name ) => {
                const result = AreaDependencyGraph
                    .classifyArea( { 'graph': loaded.graph, 'area': name } )
                return { name, result }
            } )
        const classifyErrors = classified
            .flatMap( ( item ) => item.result.errors )
        if( classifyErrors.length > 0 ) { return this.#nextActionFail( { 'code': 'GST-E009', 'reason': classifyErrors.join( '; ' ) } ) }
        const ofKind = ( kind ) => classified
            .filter( ( item ) => item.result.classification === kind || item.result.classification === 'both' )
            .map( ( item ) => item.name )
        const deterministic = ofKind( 'deterministic' )
        const nonDeterministicAreas = ofKind( 'non-deterministic' )
        const { name: cliName } = this.#environmentManager
            .cli()
        const command = ( areas ) => `${ cliName } grading non-deterministic ${ target } --emit-prompts --phase ${ areas.join( ',' ) }`
        const deterministicNow = { 'areas': deterministic, 'command': deterministic.length === 0 ? null : command( deterministic ), 'free': true }
        const gated = evaluated.gated
            .filter( ( item ) => inFlow( item.area ) === true )
            .map( ( item ) => ( { 'area': item.area, 'reason': typeof item.reason === 'string' && item.reason.length > 0 ? item.reason : 'dependency not satisfied' } ) )
        if( nonDeterministicAreas.length === 0 ) { return { 'status': true, 'errors': [], 'nextAction': { deterministicNow, gated, 'nonDeterministic': null } } }
        const generated = TaskId
            .generate( { 'schemaIdSlug': target, 'areas': nonDeterministicAreas } )
        if( generated.errors.length > 0 ) { return this.#nextActionFail( { 'code': 'GST-E010', 'reason': generated.errors.join( '; ' ) } ) }
        const nonDeterministic = { 'areaSet': nonDeterministicAreas, 'command': command( nonDeterministicAreas ), 'free': false, 'skill': 'grade-score-single', 'taskIdPreview': generated.taskId }
        return { 'status': true, 'errors': [], 'nextAction': { deterministicNow, gated, nonDeterministic } }
    }


    #nextActionFail( { code, reason } ) {
        const { entry } = this.#codeManager
            .entry( { code, 'values': { reason } } )
        return { 'status': false, 'errors': [ entry ], 'nextAction': null }
    }


    #nextLoop( { defects, tips, target } ) {
        const { name: cliName } = this.#environmentManager
            .cli()
        const unique = ( name, position, all ) => all.indexOf( name ) === position
        const openSchemas = defects
            .map( ( defect ) => defect.schema )
            .filter( ( schema ) => typeof schema === 'string' )
            .map( ( schema ) => schema.replace( /^schemas\./, '' ) )
            .filter( unique )
        const openAreas = tips
            .map( ( tip ) => tip.area )
            .filter( unique )
        if( openSchemas.length === 0 && openAreas.length === 0 ) {
            const { text: rationale } = this.#codeManager
                .message( { 'key': 'grading.loopDone', 'values': {} } )
            const done = `${ cliName } grading state ${ target }`
            return { 'nextLoop': { 'commands': [ done ], 'nextAction': done, 'openAreas': [], 'openSchemas': [], rationale } }
        }
        const schemaCommands = openSchemas
            .map( ( schema ) => `${ cliName } grading deterministic ${ target }/${ schema }` )
        const areaCommands = openAreas.length === 0 ? [] : [ `${ cliName } grading non-deterministic ${ target } --emit-prompts --phase ${ openAreas.join( ',' ) }` ]
        const commands = schemaCommands
            .concat( areaCommands )
        const { text: rationale } = this.#codeManager
            .message( { 'key': 'grading.loopOpen', 'values': {} } )
        return { 'nextLoop': { commands, 'nextAction': commands[ 0 ], openAreas, openSchemas, rationale } }
    }


    async #openBare( { target, gradingDataDir, exportDir, command } ) {
        if( target.includes( '/' ) ) {
            const { entry } = this.#codeManager
                .entry( { 'code': 'GST-E005', 'values': { target, command, 'namespace': target.split( '/' )[ 0 ] } } )
            return { 'status': false, 'errors': [ entry ], 'context': null }
        }
        return GradingContext
            .open( { 'codeManager': this.#codeManager, 'environmentManager': this.#environmentManager, 'progress': this.#progress, 'dataDir': gradingDataDir, exportDir } )
    }


    #schemaProgress( { context, folder } ) {
        const { status: listed, errors: listErrors, folders } = context
            .islandFolders( { 'folder': `${ folder }/_schema` } )
        if( listed === false ) { return { 'schemaProgress': null, 'warnings': listErrors } }
        const rows = folders
            .map( ( name ) => {
                const { status: read, errors: readErrors, content: state } = context
                    .readIsland( { 'file': `${ folder }/_schema/${ name }/state.json` } )
                if( read === false ) { return { 'row': { 'runId': null, 'schema': name, 'status': 'unreadable', 'taskComplete': false }, 'warnings': [ readErrors[ 0 ] ] } }
                const status = state === null || typeof state[ 'status' ] !== 'string' ? 'pending' : state[ 'status' ]
                const runId = state === null || typeof state[ 'runId' ] !== 'string' ? null : state[ 'runId' ]
                return { 'row': { runId, 'schema': name, status, 'taskComplete': state !== null && state[ 'taskComplete' ] === true }, 'warnings': [] }
            } )
        const schemas = rows
            .map( ( item ) => item.row )
        const scored = schemas
            .filter( ( row ) => row.status === 'scored' )
            .length
        const warnings = rows
            .flatMap( ( item ) => item.warnings )
        return { 'schemaProgress': { schemas, scored, 'total': schemas.length }, warnings }
    }


    async #tips( { context, detected } ) {
        const { grading } = context
            .grading()
        const { folder } = context
            .islandFolder( { 'path': detected.targetDir } )
        const { folders, warnings: folderWarnings } = this
            .#gradingsFolders( { context, folder } )
        if( folders.length === 0 ) {
            const { text: note } = this.#codeManager
                .message( { 'key': 'grading.noTips', 'values': {} } )
            return { 'tips': [], note, 'warnings': folderWarnings }
        }
        const { dataRoot } = context
            .roots()
        const warnings = folderWarnings
            .slice()
        const tips = await folders
            .reduce( ( promise, gradingsFolder ) => promise.then( async ( done ) => {
                const { status: listed, errors: listErrors, files } = context
                    .islandFiles( { 'folder': gradingsFolder } )
                if( listed === false ) {
                    warnings.push( listErrors[ 0 ] )
                    return done
                }
                const { name: logicalName } = GradingStatus
                    .#nameFromFiles( { files } )
                const latest = await grading.RebuildIndex
                    .resolveLatest( { 'dir': join( dataRoot, gradingsFolder ), logicalName } )
                if( latest.status !== true ) { return done }
                const { status, errors: readErrors, content: raw } = this.#environmentManager
                    .readPath( { 'path': latest.path, 'format': 'text' } )
                if( status === false ) {
                    warnings.push( readErrors[ 0 ] )
                    return done
                }
                const read = grading.Grading
                    .readEntry( { 'json': raw } )
                if( read.entry === null ) { return done }
                const hints = Array.isArray( read.entry.improvementHints ) ? read.entry.improvementHints : []
                if( hints.length === 0 ) { return done }
                const segments = gradingsFolder
                    .slice( folder.length + 1 )
                    .split( '/' )
                const schema = segments[ 0 ] === '_gradings' ? null : segments[ 0 ]
                const area = typeof read.entry.area === 'string' ? read.entry.area : logicalName
                const iteration = typeof read.entry.iteration === 'number' ? read.entry.iteration : 0
                return done.concat( [ { area, hints, iteration, schema } ] )
            } ), Promise.resolve( [] ) )
        return { tips, 'note': null, warnings }
    }


    static #failed( { errors } ) {
        return { 'result': { 'codes': errors, 'status': false } }
    }


    static #namespaceLevel( { RequiredLevel, schemaLevels, schemaCount } ) {
        if( schemaLevels.length === 0 || schemaLevels.length !== schemaCount ) { return { 'namespaceLevel': 'imported' } }
        const { level } = RequiredLevel
            .deriveNamespaceLevel( { schemaLevels } )
        return { 'namespaceLevel': level }
    }


    static #nameFromFiles( { files } ) {
        const last = files
            .map( ( file ) => file.name )
            .filter( ( name ) => name.includes( '/' ) === false && name.endsWith( '.json' ) )
            .sort()
            .at( -1 )
        if( last === undefined ) { return { 'name': '' } }
        const cut = last.indexOf( '--' )
        return { 'name': cut === -1 ? last.replace( /\.json$/, '' ) : last.slice( 0, cut ) }
    }


    static #split( { raw } ) {
        const match = raw
            .match( GradingStatus.#codePattern )
        if( match === null ) { return { 'code': null, 'message': raw.trim() } }
        return { 'code': match[ 1 ], 'message': match[ 2 ].trim() }
    }
}


export { GradingStatus }
