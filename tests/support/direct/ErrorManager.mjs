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


const calls = {
    'errorManagerValid': () => createWith( { 'codes': errorCodes, 'textTable': texts } ),
    'errorManagerWithoutOwnCodes': () => createWith( { 'codes': {}, 'textTable': texts } ),
    'errorManagerUnknownCode': () => fromEntry( errorManager.entry( { 'code': 'NOPE-001', 'values': {} } ) ),
    'errorManagerPlaceholderMissing': () => fromEntry( errorManager.entry( { 'code': 'ENV-002', 'values': {} } ) ),
    'errorManagerValueSurplus': () => fromEntry( errorManager.entry( { 'code': 'ENV-002', 'values': { 'key': 'x', 'typo': 1 } } ) ),
    'errorManagerEntryValid': () => fromEntry( errorManager.entry( { 'code': 'ENV-002', 'values': { 'key': 'x' } } ) ),
    'errorManagerTemplateMissing': () => fromText( errorManager.fill( { 'template': null, 'values': {}, 'label': 'cache.missing' } ) ),
    'errorManagerMessagePlaceholderMissing': () => fromText( errorManager.message( { 'key': 'cache.cleared', 'values': {} } ) ),
    'errorManagerMessageValueSurplus': () => fromText( errorManager.message( { 'key': 'cache.clearedAll', 'values': { 'typo': 1 } } ) ),
    'errorManagerMessageValid': () => caught( { 'run': () => errorManager.message( { 'key': 'cache.cleared', 'values': { 'namespace': 'demo' } } ) } ),
    'errorManagerMessageUnknownKey': () => caught( { 'run': () => errorManager.message( { 'key': 'cache.nothing', 'values': {} } ) } ),
    'errorManagerCodeBadFormat': () => withCode( { 'code': 'CMD-4', 'entry': validEntry } ),
    'errorManagerCodeWrongKeys': () => withCode( { 'code': 'CMD-098', 'entry': { 'severity': 'ERROR', 'message': 'wrong order', 'action': null, 'detail': null } } ),
    'errorManagerCodeBadSeverity': () => withCode( { 'code': 'CMD-098', 'entry': { 'action': null, 'detail': null, 'message': 'bad severity', 'severity': 'FATAL' } } ),
    'errorManagerCodeBadMessage': () => withCode( { 'code': 'CMD-098', 'entry': { 'action': null, 'detail': null, 'message': 'bad {thing}', 'severity': 'ERROR' } } ),
    'errorManagerCodeEmptyDetail': () => withCode( { 'code': 'CMD-098', 'entry': { 'action': 7, 'detail': '', 'message': 'empty detail', 'severity': 'ERROR' } } ),
    'errorManagerTextsNotObject': () => createWith( { 'codes': errorCodes, 'textTable': [] } ),
    'errorManagerTextsBroken': () => createWith( { 'codes': errorCodes, 'textTable': { 'cache': { 'Bad': { 'text': 'x' }, 'empty': { 'text': '' }, 'extra': { 'text': 'x', 'more': 1 } }, 'Wrong': [] } } )
}


export { calls }
