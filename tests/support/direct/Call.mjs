import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { handlerConfig } from '../../../src/config/handlers.mjs'
import { moduleClasses } from '../../../src/config/modules.mjs'
import { chain, createCodeManager } from './shared.mjs'


const codesOf = ( { result } ) => {
    const entries = Array.isArray( result.codes ) ? result.codes : []
    const codes = entries
        .map( ( entry ) => entry.code )
    return { codes }
}


const providersOf = ( { home } ) => ( { 'providers': join( home, 'fixtures', 'v4.0.0', 'providers' ) } )


const answerWithin = ( { executionManager, argv, ms } ) => Promise.race( [
    executionManager.answer( { argv } ),
    new Promise( ( resolve ) => setTimeout( () => resolve( { 'result': { 'status': false, 'codes': [ { 'code': 'TIMEOUT', 'kind': 'E', 'text': `no answer within ${ ms } ms`, 'fix': null, 'cause': null } ], 'result': null } } ), ms ) )
] )


const calls = {
    'callLoadsOnlyItsFolder': async () => {
        const { codeManager } = createCodeManager()
        const { status, error, executionManager, home } = chain( { 'handlers': handlerConfig, 'classes': moduleClasses, codeManager } )
        if( status === false ) { return { 'result': error } }
        const { providers } = providersOf( { home } )
        mkdirSync( join( providers, 'stuck' ) )
        writeFileSync( join( providers, 'stuck', 'stuck.mjs' ), 'await new Promise( () => {} )\nexport const main = {}\n' )
        const { result } = await answerWithin( { executionManager, 'argv': [ 'call', 'demo/tool/echo', '{"text":"x"}' ], 'ms': 5000 } )
        const { codes } = codesOf( { result } )
        const ok = result.status === true
        const messages = ok ? [] : [ `expected an answer without loading other folders, found ${ result.status } [${ codes.join( ',' ) }]` ]
        return { 'result': { 'status': ok, 'codes': [], 'result': { 'failed': messages } } }
    },
    'callFindsToolOutsideItsFolder': async () => {
        const { codeManager } = createCodeManager()
        const { status, error, executionManager, home } = chain( { 'handlers': handlerConfig, 'classes': moduleClasses, codeManager } )
        if( status === false ) { return { 'result': error } }
        const { providers } = providersOf( { home } )
        const source = readFileSync( join( providers, 'demo', 'demo.mjs' ), 'utf8' )
        mkdirSync( join( providers, 'sample' ) )
        writeFileSync( join( providers, 'sample', 'alias.mjs' ), source.replace( "namespace: 'demo'", "namespace: 'samplealias'" ) )
        const { result } = await executionManager
            .answer( { 'argv': [ 'call', 'samplealias/tool/echo', '{"text":"x"}' ] } )
        const { codes } = codesOf( { result } )
        const ok = result.status === true
        const messages = ok ? [] : [ `expected the tool from a folder with another name, found ${ result.status } [${ codes.join( ',' ) }]` ]
        return { 'result': { 'status': ok, 'codes': [], 'result': { 'failed': messages } } }
    },
    'callSchemasLoadedOnce': async () => {
        const { codeManager } = createCodeManager()
        const { status, error, executionManager, home } = chain( { 'handlers': handlerConfig, 'classes': moduleClasses, codeManager } )
        if( status === false ) { return { 'result': error } }
        const argv = [ 'call', 'demo/tool/echo', '{"text":"x"}' ]
        const { result: first } = await executionManager
            .answer( { argv } )
        renameSync( join( home, 'fixtures', 'v4.0.0' ), join( home, 'fixtures', 'moved' ) )
        const { result: second } = await executionManager
            .answer( { argv } )
        const { codes: firstCodes } = codesOf( { 'result': first } )
        const { codes: secondCodes } = codesOf( { 'result': second } )
        const ok = first.status === true && second.status === true
        const messages = ok ? [] : [ `expected two successful calls, found ${ first.status } [${ firstCodes.join( ',' ) }] then ${ second.status } [${ secondCodes.join( ',' ) }]` ]
        return { 'result': { 'status': ok, 'codes': [], 'result': { 'failed': messages } } }
    }
}


export { calls }
