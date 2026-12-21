import { appConfig } from './config/app.mjs'
import { commandConfig } from './config/commands.mjs'
import { codes } from './config/codes.mjs'
import { handlerConfig } from './config/handlers.mjs'
import { crashOwners, moduleClasses } from './config/modules.mjs'
import { texts } from './config/texts.mjs'
import { Guard } from './helpers/Guard.mjs'
import { CommandManager } from './managers/CommandManager.mjs'
import { EnvironmentManager } from './managers/EnvironmentManager.mjs'
import { CodeManager } from './managers/CodeManager.mjs'
import { ExecutionManager } from './managers/ExecutionManager.mjs'
import { HandlerManager } from './managers/HandlerManager.mjs'


const boot = ( { system, cliName, wrapEnvironment, progress, lines } ) => {
    const { status: s1, error: e1, codeManager } = CodeManager
        .create( { codes, texts, 'constants': { cliName } } )
    if( s1 === false ) { return { 'status': false, 'error': e1, 'executionManager': null } }
    const { status: s2, error: e2, environmentManager: created } = EnvironmentManager
        .create( { appConfig, codeManager, system } )
    if( s2 === false ) { return { 'status': false, 'error': e2, 'executionManager': null } }
    const { instance: guarded } = Guard
        .wrap( { 'target': created, 'crashCode': 'ENV-E099', codeManager, 'owners': crashOwners } )
    const { environmentManager } = wrapEnvironment( { 'environmentManager': guarded } )
    const { status: s3, error: e3, commandManager } = CommandManager
        .create( { 'config': commandConfig, codeManager, cliName } )
    if( s3 === false ) { return { 'status': false, 'error': e3, 'executionManager': null } }
    const { status: s4, error: e4, handlerManager } = HandlerManager
        .create( { handlerConfig, moduleClasses, crashOwners, commandManager, codeManager, environmentManager, progress, lines } )
    if( s4 === false ) { return { 'status': false, 'error': e4, 'executionManager': null } }
    const { status: s5, error: e5, executionManager } = ExecutionManager
        .create( { commandManager, handlerManager, codeManager } )
    if( s5 === false ) { return { 'status': false, 'error': e5, 'executionManager': null } }
    return { 'status': true, 'error': null, executionManager }
}


export { boot }
