import { commandConfig } from '../../../src/config/commands.mjs'
import { handlerConfig } from '../../../src/config/handlers.mjs'
import { moduleClasses } from '../../../src/config/modules.mjs'
import { CommandManager } from '../../../src/managers/CommandManager.mjs'
import { ExecutionManager } from '../../../src/managers/ExecutionManager.mjs'
import { answerWith, chain, cliName, createErrorManager, fromCreate } from './shared.mjs'


const without = ( { object, key } ) => {
    const pairs = Object
        .entries( object )
        .filter( ( [ name ] ) => name !== key )
    return { 'value': Object.fromEntries( pairs ) }
}


const withEntry = ( { object, key, value } ) => {
    const pairs = Object
        .entries( object )
        .concat( [ [ key, value ] ] )
    return { 'value': Object.fromEntries( pairs ) }
}


const handlerSection = ( { section, value } ) => {
    const { value: changed } = withEntry( { 'object': handlerConfig, 'key': section, value } )
    return { 'handlers': changed }
}


const replaced = ( { section, key, value } ) => {
    const { value: entries } = withEntry( { 'object': handlerConfig[ section ], key, value } )
    const { handlers } = handlerSection( { section, 'value': entries } )
    return { handlers }
}


const brokenCommands = ( { change } ) => {
    const config = structuredClone( commandConfig )
    change( { config } )
    const { errorManager } = createErrorManager()
    const { status, error } = CommandManager
        .create( { config, errorManager, cliName } )
    return fromCreate( { status, error } )
}


const createOnly = ( { handlers, classes } ) => {
    const { errorManager } = createErrorManager()
    const { status, error } = chain( { handlers, classes, errorManager } )
    return fromCreate( { status, error } )
}


const answerBroken = ( { section, key, value, argv } ) => {
    const { handlers } = replaced( { section, key, value } )
    const { errorManager } = createErrorManager()
    return answerWith( { handlers, argv, errorManager } )
}


const calls = {
    'commandManagerConfigValid': () => brokenCommands( { 'change': () => ( { 'status': true } ) } ),
    'commandManagerConfigExtraKey': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config, { 'extra': {} } ) } ),
    'commandManagerConfigNoDescription': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.status, { 'description': '' } ) } ),
    'commandManagerConfigUnknownFlag': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.status, { 'flags': [ 'nope-flag' ] } ) } ),
    'commandManagerConfigDoubleAlias': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.grading.children.deterministic.help, { 'aliases': [ 'doctor' ] } ) } ),
    'commandManagerConfigUnknownNote': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.doctor.help, { 'notes': [ 'nope' ] } ) } ),
    'commandManagerConfigUnknownOutput': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.status, { 'output': 'xml' } ) } ),
    'commandManagerConfigUnknownType': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.args.alias, { 'type': 'nopeType' } ) } ),
    'commandManagerConfigBadBase': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.types.grade, { 'base': 'float' } ) } ),
    'commandManagerConfigSourceWithoutListAllowed': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.types.namespace, { 'listAllowed': null } ) } ),
    'commandManagerConfigBadRange': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.types.agentTurns, { 'min': 200 } ) } ),
    'commandManagerConfigUnknownRequirement': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.status, { 'requires': [ 'nope' ] } ) } ),
    'commandManagerConfigUnknownArg': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.status, { 'args': [ 'nopeArg' ] } ) } ),
    'commandManagerConfigEmptyGroup': () => brokenCommands( { 'change': ( { config } ) => Object.assign( config.tree.cache, { 'children': {} } ) } ),
    'commandManagerHandlerConfigMissingHandler': () => {
        const { value } = without( { 'object': handlerConfig.handlers, 'key': 'status' } )
        const { handlers } = handlerSection( { 'section': 'handlers', value } )
        return createOnly( { handlers, 'classes': moduleClasses } )
    },
    'commandManagerHandlerConfigExtraHandler': () => {
        const { handlers } = replaced( { 'section': 'handlers', 'key': 'nope', 'value': async () => ( {} ) } )
        return createOnly( { handlers, 'classes': moduleClasses } )
    },
    'commandManagerHandlerConfigMissingHint': () => {
        const { handlers } = handlerSection( { 'section': 'hints', 'value': {} } )
        return createOnly( { handlers, 'classes': moduleClasses } )
    },
    'commandManagerHandlerConfigMissingValueSource': () => {
        const { value } = without( { 'object': handlerConfig.valueSources, 'key': 'tools' } )
        const { handlers } = handlerSection( { 'section': 'valueSources', value } )
        return createOnly( { handlers, 'classes': moduleClasses } )
    },
    'commandManagerHandlerConfigMissingRequirementCheck': () => {
        const { value } = without( { 'object': handlerConfig.requirementChecks, 'key': 'initialized' } )
        const { handlers } = handlerSection( { 'section': 'requirementChecks', value } )
        return createOnly( { handlers, 'classes': moduleClasses } )
    },
    'commandManagerHandlerConfigExtraSection': () => {
        const { handlers } = handlerSection( { 'section': 'extra', 'value': {} } )
        return createOnly( { handlers, 'classes': moduleClasses } )
    },
    'commandManagerHandlerModuleThrowsAtStart': () => {
        const Broken = class { constructor() { throw new Error( 'test module broken' ) } }
        const { value: classes } = withEntry( { 'object': moduleClasses, 'key': 'Broken', 'value': { 'moduleClass': Broken, 'crashCode': 'HLP-099' } } )
        return createOnly( { 'handlers': handlerConfig, classes } )
    },
    'commandManagerHandlerThrows': () => answerBroken( { 'section': 'handlers', 'key': 'status', 'value': async () => { throw new Error( 'test handler broken' ) }, 'argv': [ 'status' ] } ),
    'commandManagerHintThrows': () => answerBroken( { 'section': 'hints', 'key': 'toolExample', 'value': async () => { throw new Error( 'test hint broken' ) }, 'argv': [ 'call', 'demo/tool/echo', '{bad' ] } ),
    'commandManagerRequirementCheckThrows': () => answerBroken( { 'section': 'requirementChecks', 'key': 'initialized', 'value': async () => { throw new Error( 'test requirement broken' ) }, 'argv': [ 'list' ] } ),
    'commandManagerValueSourceThrows': () => answerBroken( { 'section': 'valueSources', 'key': 'namespaces', 'value': async () => { throw new Error( 'test value source broken' ) }, 'argv': [ 'env', 'doctor', '--schema', 'demo' ] } ),
    'commandManagerHandlerAnswersWrongShape': () => answerBroken( { 'section': 'handlers', 'key': 'status', 'value': async () => ( { 'result': {}, 'summary': null, 'text': null } ), 'argv': [ 'status' ] } ),
    'commandManagerHandlerReadsUndeclaredArg': () => answerBroken( { 'section': 'handlers', 'key': 'cache status', 'value': async ( { args } ) => ( { 'result': { 'messages': [], 'status': true, 'value': args.nope }, 'summary': null, 'text': null } ), 'argv': [ 'cache', 'status' ] } ),
    'commandManagerRequiredFlagMissing': () => {
        const config = structuredClone( commandConfig )
        Object.assign( config.tree.status, { 'flags': [ 'force' ], 'constraints': { 'exactlyOne': [], 'required': [ 'force' ] } } )
        const { errorManager } = createErrorManager()
        const { status, error, commandManager } = CommandManager
            .create( { config, errorManager, cliName } )
        if( status === false ) { return fromCreate( { status, error } ) }
        const { status: parsed, error: parseError } = commandManager
            .parse( { 'argv': [ 'status' ] } )
        return fromCreate( { 'status': parsed, 'error': parseError } )
    },
    'commandManagerParseThrows': async () => {
        const { errorManager } = createErrorManager()
        const commandManager = { 'parse': () => { throw new Error( 'test parse broken' ) } }
        const { executionManager } = ExecutionManager
            .create( { commandManager, 'handlerManager': null, errorManager } )
        const { result } = await executionManager
            .answer( { 'argv': [ 'status' ] } )
        return { result }
    }
}


export { calls }
