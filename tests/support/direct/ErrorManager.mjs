import { errorCodes } from '../../../src/config/errorCodes.mjs'
import { texts } from '../../../src/config/texts.mjs'
import { ErrorManager } from '../../../src/managers/ErrorManager.mjs'
import { caught, cliName, createErrorManager, fromCreate, fromEntry, fromText } from './shared.mjs'


const constants = { cliName }
const validEntry = { 'action': null, 'detail': null, 'message': 'test entry', 'severity': 'ERROR' }
const { errorManager } = createErrorManager()


const createWith = ( { codes, textTable } ) => {
    const { status, error } = ErrorManager
        .create( { 'errorCodes': codes, 'texts': textTable, constants } )
    return fromCreate( { status, error } )
}


const withCode = ( { code, entry } ) => {
    const codes = Object
        .assign( {}, errorCodes, { [ code ]: entry } )
    return createWith( { codes, 'textTable': texts } )
}


const entryFor = ( { code, values } ) => {
    const { entry } = errorManager
        .entry( { code, values } )
    return { entry }
}


const messageFor = ( { key, values } ) => {
    const { text } = errorManager
        .message( { key, values } )
    return { text }
}


const filledFor = ( { template, values, label } ) => {
    const { text } = errorManager
        .fill( { template, values, label } )
    return { text }
}


const messageRun = ( { key, values } ) => {
    const run = () => {
        return errorManager
            .message( { key, values } )
    }
    return { run }
}


const calls = {
    'errorManagerValid': () => {
        return createWith( { 'codes': errorCodes, 'textTable': texts } )
    },
    'errorManagerWithoutOwnCodes': () => {
        return createWith( { 'codes': {}, 'textTable': texts } )
    },
    'errorManagerUnknownCode': () => {
        const { entry } = entryFor( { 'code': 'NOPE-001', 'values': {} } )
        return fromEntry( { entry } )
    },
    'errorManagerPlaceholderMissing': () => {
        const { entry } = entryFor( { 'code': 'ENV-002', 'values': {} } )
        return fromEntry( { entry } )
    },
    'errorManagerValueSurplus': () => {
        const { entry } = entryFor( { 'code': 'ENV-002', 'values': { 'key': 'x', 'typo': 1 } } )
        return fromEntry( { entry } )
    },
    'errorManagerEntryValid': () => {
        const { entry } = entryFor( { 'code': 'ENV-002', 'values': { 'key': 'x' } } )
        return fromEntry( { entry } )
    },
    'errorManagerTemplateMissing': () => {
        const { text } = filledFor( { 'template': null, 'values': {}, 'label': 'cache.missing' } )
        return fromText( { text } )
    },
    'errorManagerMessagePlaceholderMissing': () => {
        const { text } = messageFor( { 'key': 'cache.cleared', 'values': {} } )
        return fromText( { text } )
    },
    'errorManagerMessageValueSurplus': () => {
        const { text } = messageFor( { 'key': 'cache.clearedAll', 'values': { 'typo': 1 } } )
        return fromText( { text } )
    },
    'errorManagerMessageValid': () => {
        const { run } = messageRun( { 'key': 'cache.cleared', 'values': { 'namespace': 'demo' } } )
        return caught( { run } )
    },
    'errorManagerMessageUnknownKey': () => {
        const { run } = messageRun( { 'key': 'cache.nothing', 'values': {} } )
        return caught( { run } )
    },
    'errorManagerCodeBadFormat': () => {
        return withCode( { 'code': 'CMD-4', 'entry': validEntry } )
    },
    'errorManagerCodeWrongKeys': () => {
        const entry = { 'severity': 'ERROR', 'message': 'wrong order', 'action': null, 'detail': null }
        return withCode( { 'code': 'CMD-098', entry } )
    },
    'errorManagerCodeBadSeverity': () => {
        const entry = { 'action': null, 'detail': null, 'message': 'bad severity', 'severity': 'FATAL' }
        return withCode( { 'code': 'CMD-098', entry } )
    },
    'errorManagerCodeBadMessage': () => {
        const entry = { 'action': null, 'detail': null, 'message': 'bad {thing}', 'severity': 'ERROR' }
        return withCode( { 'code': 'CMD-098', entry } )
    },
    'errorManagerCodeEmptyDetail': () => {
        const entry = { 'action': 7, 'detail': '', 'message': 'empty detail', 'severity': 'ERROR' }
        return withCode( { 'code': 'CMD-098', entry } )
    },
    'errorManagerTextsNotObject': () => {
        return createWith( { 'codes': errorCodes, 'textTable': [] } )
    },
    'errorManagerTextsBroken': () => {
        const cache = { 'Bad': { 'text': 'x' }, 'empty': { 'text': '' }, 'extra': { 'text': 'x', 'more': 1 } }
        const textTable = { cache, 'Wrong': [] }
        return createWith( { 'codes': errorCodes, textTable } )
    }
}


export { calls }
