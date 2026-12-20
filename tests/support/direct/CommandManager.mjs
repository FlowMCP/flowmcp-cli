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
    'commandManagerConfigValid': () => {
        const change = () => {
            return { 'status': true }
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigExtraKey': () => {
        const change = ( { config } ) => {
            Object
                .assign( config, { 'extra': {} } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigNoDescription': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.status, { 'description': '' } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownFlag': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.status, { 'flags': [ 'nope-flag' ] } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigDoubleAlias': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.grading.children.deterministic.help, { 'aliases': [ 'doctor' ] } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownNote': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.doctor.help, { 'notes': [ 'nope' ] } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownOutput': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.status, { 'output': 'xml' } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownType': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.args.alias, { 'type': 'nopeType' } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigBadBase': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.types.grade, { 'base': 'float' } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigSourceWithoutListAllowed': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.types.namespace, { 'listAllowed': null } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigBadRange': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.types.agentTurns, { 'min': 200 } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownRequirement': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.status, { 'requires': [ 'nope' ] } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownArg': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.status, { 'args': [ 'nopeArg' ] } )
        }
        return brokenCommands( { change } )
    },
    'commandManagerConfigEmptyGroup': () => {
        const change = ( { config } ) => {
            Object
                .assign( config.tree.cache, { 'children': {} } )
        }
        return brokenCommands( { change } )
    },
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
        const Broken = class {
            constructor() {
                throw new Error( 'test module broken' )
            }
        }
        const value = { 'moduleClass': Broken, 'crashCode': 'HLP-099' }
        const { value: classes } = withEntry( { 'object': moduleClasses, 'key': 'Broken', value } )
        return createOnly( { 'handlers': handlerConfig, classes } )
    },
    'commandManagerHandlerThrows': () => {
        const value = async () => {
            throw new Error( 'test handler broken' )
        }
        return answerBroken( { 'section': 'handlers', 'key': 'status', value, 'argv': [ 'status' ] } )
    },
    'commandManagerHintThrows': () => {
        const value = async () => {
            throw new Error( 'test hint broken' )
        }
        return answerBroken( { 'section': 'hints', 'key': 'toolExample', value, 'argv': [ 'call', 'demo/tool/echo', '{bad' ] } )
    },
    'commandManagerRequirementCheckThrows': () => {
        const value = async () => {
            throw new Error( 'test requirement broken' )
        }
        return answerBroken( { 'section': 'requirementChecks', 'key': 'initialized', value, 'argv': [ 'list' ] } )
    },
    'commandManagerValueSourceThrows': () => {
        const value = async () => {
            throw new Error( 'test value source broken' )
        }
        return answerBroken( { 'section': 'valueSources', 'key': 'namespaces', value, 'argv': [ 'env', 'doctor', '--schema', 'demo' ] } )
    },
    'commandManagerHandlerAnswersWrongShape': () => {
        const value = async () => {
            return { 'result': {}, 'summary': null, 'text': null }
        }
        return answerBroken( { 'section': 'handlers', 'key': 'status', value, 'argv': [ 'status' ] } )
    },
    'commandManagerHandlerReadsUndeclaredArg': () => {
        const value = async ( { args } ) => {
            const result = { 'messages': [], 'status': true, 'value': args.nope }
            return { result, 'summary': null, 'text': null }
        }
        return answerBroken( { 'section': 'handlers', 'key': 'cache status', value, 'argv': [ 'cache', 'status' ] } )
    },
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
        const parse = () => {
            throw new Error( 'test parse broken' )
        }
        const commandManager = { parse }
        const { executionManager } = ExecutionManager
            .create( { commandManager, 'handlerManager': null, errorManager } )
        const { result } = await executionManager
            .answer( { 'argv': [ 'status' ] } )
        return { result }
    }
}


export { calls }
