import { commandConfig } from '../../../src/config/commands.mjs'
import { handlerConfig } from '../../../src/config/handlers.mjs'
import { moduleClasses } from '../../../src/config/modules.mjs'
import { CommandManager } from '../../../src/managers/CommandManager.mjs'
import { ExecutionManager } from '../../../src/managers/ExecutionManager.mjs'
import { answerWith, chain, cliName, createCodeManager, fromCreate } from './shared.mjs'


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


const assignAt = ( { path, value } ) => {
    const change = ( { config } ) => {
        const target = path
            .reduce( ( node, key ) => node[ key ], config )
        Object
            .assign( target, value )
    }
    return { change }
}


const throwing = ( { message } ) => {
    const value = async () => {
        throw new Error( message )
    }
    return { value }
}


const answering = ( { answer } ) => {
    const value = async () => {
        return answer
    }
    return { value }
}


const readingArg = ( { name } ) => {
    const value = async ( { args } ) => {
        const success = { 'code': 'FMC:R-CLI:STA-S001', 'kind': 'S', 'text': 'FMC:R-CLI:STA-S001: stub answered', 'fix': null, 'cause': null }
        const result = { 'codes': [ success ], 'status': true, 'value': args[ name ] }
        return { result, 'summary': null, 'text': null }
    }
    return { value }
}


const brokenModule = ( { message, crashCode } ) => {
    const moduleClass = class {
        constructor() {
            throw new Error( message )
        }
    }
    return { 'value': { moduleClass, crashCode } }
}


const brokenCommands = ( { change } ) => {
    const config = structuredClone( commandConfig )
    change( { config } )
    const { codeManager } = createCodeManager()
    const { status, error } = CommandManager
        .create( { config, codeManager, cliName } )
    return fromCreate( { status, error } )
}


const parsedWith = ( { change, argv } ) => {
    const config = structuredClone( commandConfig )
    change( { config } )
    const { codeManager } = createCodeManager()
    const { status, error, commandManager } = CommandManager
        .create( { config, codeManager, cliName } )
    if( status === false ) { return fromCreate( { status, error } ) }
    const { status: parsed, error: parseError } = commandManager
        .parse( { argv } )
    return fromCreate( { 'status': parsed, 'error': parseError } )
}


const parseBroken = async ( { message, argv } ) => {
    const { codeManager } = createCodeManager()
    const parse = () => {
        throw new Error( message )
    }
    const commandManager = { parse }
    const { executionManager } = ExecutionManager
        .create( { commandManager, 'handlerManager': null, codeManager } )
    const { result } = await executionManager
        .answer( { argv } )
    return { result }
}


const createOnly = ( { handlers, classes } ) => {
    const { codeManager } = createCodeManager()
    const { status, error } = chain( { handlers, classes, codeManager } )
    return fromCreate( { status, error } )
}


const answerBroken = ( { section, key, value, argv } ) => {
    const { handlers } = replaced( { section, key, value } )
    const { codeManager } = createCodeManager()
    return answerWith( { handlers, argv, codeManager } )
}


const calls = {
    'commandManagerConfigValid': () => {
        const { change } = assignAt( { 'path': [], 'value': {} } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigExtraKey': () => {
        const { change } = assignAt( { 'path': [], 'value': { 'extra': {} } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigNoDescription': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'status' ], 'value': { 'description': '' } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownFlag': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'status' ], 'value': { 'flags': [ 'nope-flag' ] } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigDoubleAlias': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'grading', 'children', 'deterministic', 'help' ], 'value': { 'aliases': [ 'doctor' ] } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownNote': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'doctor', 'help' ], 'value': { 'notes': [ 'nope' ] } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownOutput': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'status' ], 'value': { 'output': 'xml' } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownType': () => {
        const { change } = assignAt( { 'path': [ 'args', 'alias' ], 'value': { 'type': 'nopeType' } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigBadBase': () => {
        const { change } = assignAt( { 'path': [ 'types', 'grade' ], 'value': { 'base': 'float' } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigSourceWithoutListAllowed': () => {
        const { change } = assignAt( { 'path': [ 'types', 'namespace' ], 'value': { 'listAllowed': null } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigBadRange': () => {
        const { change } = assignAt( { 'path': [ 'types', 'agentTurns' ], 'value': { 'min': 200 } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownRequirement': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'status' ], 'value': { 'requires': [ 'nope' ] } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigUnknownArg': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'status' ], 'value': { 'args': [ 'nopeArg' ] } } )
        return brokenCommands( { change } )
    },
    'commandManagerConfigEmptyGroup': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'cache' ], 'value': { 'children': {} } } )
        return brokenCommands( { change } )
    },
    'commandManagerHandlerConfigMissingHandler': () => {
        const { value } = without( { 'object': handlerConfig.handlers, 'key': 'status' } )
        const { handlers } = handlerSection( { 'section': 'handlers', value } )
        return createOnly( { handlers, 'classes': moduleClasses } )
    },
    'commandManagerHandlerConfigExtraHandler': () => {
        const { value } = answering( { 'answer': {} } )
        const { handlers } = replaced( { 'section': 'handlers', 'key': 'nope', value } )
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
        const { value } = brokenModule( { 'message': 'test module broken', 'crashCode': 'HLP-E099' } )
        const { value: classes } = withEntry( { 'object': moduleClasses, 'key': 'Broken', value } )
        return createOnly( { 'handlers': handlerConfig, classes } )
    },
    'commandManagerHandlerThrows': () => {
        const { value } = throwing( { 'message': 'test handler broken' } )
        return answerBroken( { 'section': 'handlers', 'key': 'status', value, 'argv': [ 'status' ] } )
    },
    'commandManagerHintThrows': () => {
        const { value } = throwing( { 'message': 'test hint broken' } )
        return answerBroken( { 'section': 'hints', 'key': 'toolExample', value, 'argv': [ 'call', 'demo/tool/echo', '{bad' ] } )
    },
    'commandManagerRequirementCheckThrows': () => {
        const { value } = throwing( { 'message': 'test requirement broken' } )
        return answerBroken( { 'section': 'requirementChecks', 'key': 'initialized', value, 'argv': [ 'list' ] } )
    },
    'commandManagerValueSourceThrows': () => {
        const { value } = throwing( { 'message': 'test value source broken' } )
        return answerBroken( { 'section': 'valueSources', 'key': 'namespaces', value, 'argv': [ 'env', 'doctor', '--schema', 'demo' ] } )
    },
    'commandManagerHandlerAnswersWrongShape': () => {
        const { value } = answering( { 'answer': { 'result': {}, 'summary': null, 'text': null } } )
        return answerBroken( { 'section': 'handlers', 'key': 'status', value, 'argv': [ 'status' ] } )
    },
    'commandManagerHandlerReadsUndeclaredArg': () => {
        const { value } = readingArg( { 'name': 'nope' } )
        return answerBroken( { 'section': 'handlers', 'key': 'cache status', value, 'argv': [ 'cache', 'status' ] } )
    },
    'commandManagerRequiredFlagMissing': () => {
        const { change } = assignAt( { 'path': [ 'tree', 'status' ], 'value': { 'flags': [ 'force' ], 'constraints': { 'exactlyOne': [], 'required': [ 'force' ] } } } )
        return parsedWith( { change, 'argv': [ 'status' ] } )
    },
    'commandManagerParseThrows': async () => {
        const { result } = await parseBroken( { 'message': 'test parse broken', 'argv': [ 'status' ] } )
        return { result }
    }
}


export { calls }
