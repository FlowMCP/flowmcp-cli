import { renameSync } from 'node:fs'
import { join } from 'node:path'

import { handlerConfig } from '../../../src/config/handlers.mjs'
import { moduleClasses } from '../../../src/config/modules.mjs'
import { chain, createErrorManager } from './shared.mjs'


const codesOf = ( { result } ) => {
    const errors = Array.isArray( result.errors ) ? result.errors : []
    const codes = errors
        .map( ( entry ) => entry.code )
    return { codes }
}


const calls = {
    'callSchemasLoadedOnce': async () => {
        const { errorManager } = createErrorManager()
        const { status, error, executionManager, home } = chain( { 'handlers': handlerConfig, 'classes': moduleClasses, errorManager } )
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
        return { 'result': { 'status': ok, messages } }
    }
}


export { calls }
