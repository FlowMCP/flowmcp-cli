import { appConfig } from '../../../src/config/app.mjs'
import { commandConfig } from '../../../src/config/commands.mjs'
import { errorCodes } from '../../../src/config/errorCodes.mjs'
import { moduleClasses } from '../../../src/config/modules.mjs'
import { texts } from '../../../src/config/texts.mjs'
import { CommandManager } from '../../../src/managers/CommandManager.mjs'
import { EnvironmentManager } from '../../../src/managers/EnvironmentManager.mjs'
import { ErrorManager } from '../../../src/managers/ErrorManager.mjs'
import { ExecutionManager } from '../../../src/managers/ExecutionManager.mjs'
import { HandlerManager } from '../../../src/managers/HandlerManager.mjs'
import { buildHome } from '../homes.mjs'


const cliName = 'flowmcp'
const cli = { 'name': cliName, 'version': '0.0.0-test' }
const silent = () => ( { 'status': true, 'error': null } )


const createErrorManager = () => {
    const { errorManager } = ErrorManager
        .create( { errorCodes, texts, 'constants': { cliName } } )
    return { errorManager }
}


const fromCreate = ( { status, error } ) => {
    if( status === true ) { return { 'result': { 'status': true, 'messages': [] } } }
    return { 'result': error }
}


const fromErrors = ( { status, errors } ) => {
    if( status === true ) { return { 'result': { 'status': true, 'messages': [] } } }
    const messages = errors
        .map( ( entry ) => entry.text )
    return { 'result': { 'status': false, errors, messages } }
}


const fromEntry = ( { entry } ) => {
    return { 'result': { 'status': false, 'errors': [ entry ], 'messages': [ entry.text ] } }
}


const fromText = ( { text } ) => {
    const match = text.match( /^[A-Z]{3}-\d{3}/ )
    const code = match === null ? 'none' : match[ 0 ]
    return { 'result': { 'status': false, 'errors': [ { code, 'fix': null, 'severity': 'ERROR', text } ], 'messages': [ text ] } }
}


const caught = ( { run } ) => {
    try {
        run()
        return { 'result': { 'status': true, 'messages': [] } }
    } catch( thrown ) {
        return { 'result': thrown.answer }
    }
}


const chain = ( { handlers, classes, errorManager } ) => {
    const { home, cwd } = buildHome( { 'name': 'basic', 'overlays': [] } )
    const system = { cli, cwd, home, 'variables': {} }
    const { status: s1, error: e1, environmentManager } = EnvironmentManager
        .create( { appConfig, errorManager, system } )
    if( s1 === false ) { return { 'status': false, 'error': e1, 'executionManager': null } }
    const { status: s2, error: e2, commandManager } = CommandManager
        .create( { 'config': commandConfig, errorManager, cliName } )
    if( s2 === false ) { return { 'status': false, 'error': e2, 'executionManager': null } }
    const { status: s3, error: e3, handlerManager } = HandlerManager
        .create( { 'handlerConfig': handlers, 'moduleClasses': classes, commandManager, errorManager, environmentManager, 'progress': silent, 'lines': silent } )
    if( s3 === false ) { return { 'status': false, 'error': e3, 'executionManager': null } }
    const { executionManager } = ExecutionManager
        .create( { commandManager, handlerManager, errorManager } )
    return { 'status': true, 'error': null, executionManager, home }
}


const answerWith = async ( { handlers, argv, errorManager } ) => {
    const { status, error, executionManager } = chain( { handlers, 'classes': moduleClasses, errorManager } )
    if( status === false ) { return { 'result': error } }
    const { result } = await executionManager
        .answer( { argv } )
    return { result }
}


export { answerWith, caught, chain, cli, cliName, createErrorManager, fromCreate, fromEntry, fromErrors, fromText }
