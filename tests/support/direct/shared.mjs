import { appConfig } from '../../../src/config/app.mjs'
import { codes } from '../../../src/config/codes.mjs'
import { commandConfig } from '../../../src/config/commands.mjs'
import { crashOwners, moduleClasses } from '../../../src/config/modules.mjs'
import { texts } from '../../../src/config/texts.mjs'
import { CodeManager } from '../../../src/managers/CodeManager.mjs'
import { CommandManager } from '../../../src/managers/CommandManager.mjs'
import { EnvironmentManager } from '../../../src/managers/EnvironmentManager.mjs'
import { ExecutionManager } from '../../../src/managers/ExecutionManager.mjs'
import { HandlerManager } from '../../../src/managers/HandlerManager.mjs'
import { buildHome } from '../homes.mjs'


const cliName = 'flowmcp'
const cli = { 'name': cliName, 'version': '0.0.0-test' }
const silent = () => ( { 'status': true, 'error': null } )


const createCodeManager = () => {
    const { codeManager } = CodeManager
        .create( { codes, texts, 'constants': { cliName } } )
    return { codeManager }
}


const passed = () => {
    return { 'result': { 'status': true, 'codes': [], 'result': null } }
}


const fromCreate = ( { status, error } ) => {
    if( status === true ) { return passed() }
    return { 'result': error }
}


const fromErrors = ( { status, errors } ) => {
    if( status === true ) { return passed() }
    return { 'result': { 'status': false, 'codes': errors, 'result': null } }
}


const fromEntry = ( { entry } ) => {
    return { 'result': { 'status': false, 'codes': [ entry ], 'result': null } }
}


const fromText = ( { text } ) => {
    const match = text.match( /^FMC:R-CLI:[A-Z][A-Z0-9]{1,11}-[EWIS][0-9]{3}/ )
    const code = match === null ? 'none' : match[ 0 ]
    return { 'result': { 'status': false, 'codes': [ { code, 'kind': 'E', text, 'fix': null, 'cause': null } ], 'result': null } }
}


const caught = ( { run } ) => {
    try {
        run()
        return passed()
    } catch( thrown ) {
        return { 'result': thrown.answer }
    }
}


const chain = ( { handlers, classes, codeManager } ) => {
    const { home, cwd } = buildHome( { 'name': 'basic', 'overlays': [] } )
    const system = { cli, cwd, home, 'variables': {} }
    const { status: s1, error: e1, environmentManager } = EnvironmentManager
        .create( { appConfig, codeManager, system } )
    if( s1 === false ) { return { 'status': false, 'error': e1, 'executionManager': null } }
    const { status: s2, error: e2, commandManager } = CommandManager
        .create( { 'config': commandConfig, codeManager, cliName } )
    if( s2 === false ) { return { 'status': false, 'error': e2, 'executionManager': null } }
    const { status: s3, error: e3, handlerManager } = HandlerManager
        .create( { 'handlerConfig': handlers, 'moduleClasses': classes, crashOwners, commandManager, codeManager, environmentManager, 'progress': silent, 'lines': silent } )
    if( s3 === false ) { return { 'status': false, 'error': e3, 'executionManager': null } }
    const { executionManager } = ExecutionManager
        .create( { commandManager, handlerManager, codeManager } )
    return { 'status': true, 'error': null, executionManager, home }
}


const answerWith = async ( { handlers, argv, codeManager } ) => {
    const { status, error, executionManager } = chain( { handlers, 'classes': moduleClasses, codeManager } )
    if( status === false ) { return { 'result': error } }
    const { result } = await executionManager
        .answer( { argv } )
    return { result }
}


export { answerWith, caught, chain, cli, cliName, createCodeManager, fromCreate, fromEntry, fromErrors, fromText }
