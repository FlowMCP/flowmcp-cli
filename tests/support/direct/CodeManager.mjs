import { codes } from '../../../src/config/codes.mjs'
import { texts } from '../../../src/config/texts.mjs'
import { CodeManager } from '../../../src/managers/CodeManager.mjs'
import { caught, cliName, createCodeManager, fromCreate, fromEntry, fromText } from './shared.mjs'


const constants = { cliName }
const validEntry = { 'action': null, 'detail': null, 'message': 'test entry' }
const { codeManager } = createCodeManager()


const createWith = ( { table, textTable } ) => {
    const { status, error } = CodeManager
        .create( { 'codes': table, 'texts': textTable, constants } )
    return fromCreate( { status, error } )
}


const withCode = ( { code, entry } ) => {
    const entries = Object
        .assign( {}, codes.entries, { [ code ]: entry } )
    return createWith( { 'table': { entries, 'origin': codes.origin }, 'textTable': texts } )
}


const withOrigin = ( { origin } ) => {
    return createWith( { 'table': { 'entries': codes.entries, origin }, 'textTable': texts } )
}


const entryFor = ( { code, values } ) => {
    const { entry } = codeManager
        .entry( { code, values } )
    return { entry }
}


const messageFor = ( { key, values } ) => {
    const { text } = codeManager
        .message( { key, values } )
    return { text }
}


const filledFor = ( { template, values, label } ) => {
    const { text } = codeManager
        .fill( { template, values, label } )
    return { text }
}


const messageRun = ( { key, values } ) => {
    const run = () => {
        return codeManager
            .message( { key, values } )
    }
    return { run }
}


const calls = {
    'codeManagerValid': () => {
        return createWith( { 'table': codes, 'textTable': texts } )
    },
    'codeManagerWithoutOwnCodes': () => {
        return createWith( { 'table': { 'entries': {}, 'origin': codes.origin }, 'textTable': texts } )
    },
    'codeManagerUnknownCode': () => {
        const { entry } = entryFor( { 'code': 'NOPE-E001', 'values': {} } )
        return fromEntry( { entry } )
    },
    'codeManagerPlaceholderMissing': () => {
        const { entry } = entryFor( { 'code': 'ENV-E002', 'values': {} } )
        return fromEntry( { entry } )
    },
    'codeManagerValueSurplus': () => {
        const { entry } = entryFor( { 'code': 'ENV-E002', 'values': { 'key': 'x', 'typo': 1 } } )
        return fromEntry( { entry } )
    },
    'codeManagerEntryValid': () => {
        const { entry } = entryFor( { 'code': 'ENV-E002', 'values': { 'key': 'x' } } )
        return fromEntry( { entry } )
    },
    'codeManagerTemplateMissing': () => {
        const { text } = filledFor( { 'template': null, 'values': {}, 'label': 'catalog.missing' } )
        return fromText( { text } )
    },
    'codeManagerMessagePlaceholderMissing': () => {
        const { text } = messageFor( { 'key': 'catalog.heading', 'values': {} } )
        return fromText( { text } )
    },
    'codeManagerMessageValueSurplus': () => {
        const { text } = messageFor( { 'key': 'catalog.tableHeader', 'values': { 'typo': 1 } } )
        return fromText( { text } )
    },
    'codeManagerMessageValid': () => {
        const { run } = messageRun( { 'key': 'catalog.heading', 'values': { 'tools': 3, 'groups': 1 } } )
        return caught( { run } )
    },
    'codeManagerMessageUnknownKey': () => {
        const { run } = messageRun( { 'key': 'catalog.nothing', 'values': {} } )
        return caught( { run } )
    },
    'codeManagerCodeBadFormat': () => {
        return withCode( { 'code': 'CMD-4', 'entry': validEntry } )
    },
    'codeManagerCodeWithoutKind': () => {
        return withCode( { 'code': 'CMD-098', 'entry': validEntry } )
    },
    'codeManagerCodeWrongKeys': () => {
        const entry = { 'message': 'wrong order', 'action': null, 'detail': null }
        return withCode( { 'code': 'CMD-E098', entry } )
    },
    'codeManagerCodeSeverityField': () => {
        const entry = { 'action': null, 'detail': null, 'message': 'old severity field', 'severity': 'ERROR' }
        return withCode( { 'code': 'CMD-E098', entry } )
    },
    'codeManagerOriginMissing': () => {
        return withOrigin( { 'origin': null } )
    },
    'codeManagerOriginInvalid': () => {
        return withOrigin( { 'origin': { 'id': 'cli', 'kind': 'Q', 'project': 'FLOWMCP' } } )
    },
    'codeManagerCodeBadMessage': () => {
        const entry = { 'action': null, 'detail': null, 'message': 'bad {thing}' }
        return withCode( { 'code': 'CMD-E098', entry } )
    },
    'codeManagerCodeEmptyDetail': () => {
        const entry = { 'action': 7, 'detail': '', 'message': 'empty detail' }
        return withCode( { 'code': 'CMD-E098', entry } )
    },
    'codeManagerTextsNotObject': () => {
        return createWith( { 'table': codes, 'textTable': [] } )
    },
    'codeManagerTextsBroken': () => {
        const catalog = { 'Bad': { 'text': 'x' }, 'empty': { 'text': '' }, 'extra': { 'text': 'x', 'more': 1 } }
        const textTable = { catalog, 'Wrong': [] }
        return createWith( { 'table': codes, textTable } )
    },
    'codeManagerFullForm': () => {
        const { entry } = entryFor( { 'code': 'ENV-E002', 'values': { 'key': 'x' } } )
        const ok = entry.code === 'FMC:R-CLI:ENV-E002' && entry.kind === 'E' && entry.text.startsWith( 'FMC:R-CLI:ENV-E002: ' ) && entry.cause === null
        if( ok === true ) { return { 'result': { 'status': true, 'codes': [], 'result': null } } }
        return fromEntry( { entry } )
    }
}


export { calls }
