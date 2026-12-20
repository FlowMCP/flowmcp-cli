import { existsSync, readFileSync } from 'node:fs'

import { errorCodes } from '../../src/config/errorCodes.mjs'
import { handlerConfig } from '../../src/config/handlers.mjs'
import { lastRunFile, tierOf } from '../support/suite.mjs'
import { testConfig } from './tests.mjs'


const lastRun = existsSync( lastRunFile ) ? JSON.parse( readFileSync( lastRunFile, 'utf8' ) ) : { 'ranAt': null, 'tier': null, 'cases': {} }
const handlerKeys = Object
    .keys( handlerConfig.handlers )
const cases = Object
    .entries( testConfig.handlers )
    .flatMap( ( [ handler, list ] ) => list.map( ( testCase ) => Object.assign( { handler }, testCase ) ) )
const stateOf = ( { testCase } ) => {
    if( testCase.blocked !== undefined ) { return { 'state': 'blocked' } }
    if( Object.hasOwn( lastRun.cases, testCase.id ) === false ) { return { 'state': 'notRun' } }
    return { 'state': lastRun.cases[ testCase.id ].ok ? 'passing' : 'failing' }
}
const rows = cases
    .map( ( testCase ) => {
        const { state } = stateOf( { testCase } )
        const { tier } = tierOf( { testCase } )
        const wanted = [].concat( testCase.expect.codes === null ? [] : testCase.expect.codes, testCase.expect.messages === undefined ? [] : testCase.expect.messages )
        return { 'id': testCase.id, 'handler': testCase.handler, 'group': testCase.group, 'kind': testCase.kind, state, tier, wanted }
    } )
const count = ( { list, key } ) => list
    .reduce( ( acc, row ) => {
        acc[ row[ key ] ] = ( Object.hasOwn( acc, row[ key ] ) ? acc[ row[ key ] ] : 0 ) + 1
        return acc
    }, {} )
const isOwn = ( code ) => Object.hasOwn( errorCodes, code )
const described = new Set( rows.flatMap( ( row ) => row.wanted ).filter( isOwn ) )
const proven = new Set( rows.filter( ( row ) => row.state === 'passing' ).flatMap( ( row ) => row.wanted ).filter( isOwn ) )
const coreCodes = Array
    .from( new Set( rows.flatMap( ( row ) => row.wanted ) ) )
    .filter( ( code ) => isOwn( code ) === false )
    .sort()
const allCodes = Object
    .keys( errorCodes )
const percent = ( { part, whole } ) => Math.round( part / whole * 100 )
const prefixes = Object
    .values( testConfig.modules )
    .concat( Object.values( testConfig.shared ) )
    .map( ( entry ) => entry.prefix )
const byPrefix = prefixes
    .map( ( prefix ) => {
        const codes = allCodes
            .filter( ( code ) => code.startsWith( `${ prefix }-` ) )
        const open = codes
            .filter( ( code ) => proven.has( code ) === false )
        return [ prefix, { 'total': codes.length, 'described': codes.filter( ( code ) => described.has( code ) ).length, 'proven': codes.length - open.length, open } ]
    } )
const withoutGroup = allCodes
    .filter( ( code ) => prefixes.includes( code.slice( 0, 3 ) ) === false )
const handlersWithCase = handlerKeys
    .filter( ( key ) => rows.some( ( row ) => row.handler === key ) )
const report = {
    'lastRun': { 'ranAt': lastRun.ranAt, 'tier': lastRun.tier },
    'handlers': { 'total': handlerKeys.length, 'withCase': handlersWithCase.length, 'missing': handlerKeys.filter( ( key ) => handlersWithCase.includes( key ) === false ) },
    'cases': { 'total': rows.length, 'byState': count( { 'list': rows, 'key': 'state' } ), 'byTier': count( { 'list': rows, 'key': 'tier' } ), 'byKind': count( { 'list': rows, 'key': 'kind' } ) },
    'codes': {
        'total': allCodes.length,
        'described': described.size, 'describedPercent': percent( { 'part': described.size, 'whole': allCodes.length } ),
        'proven': proven.size, 'provenPercent': percent( { 'part': proven.size, 'whole': allCodes.length } ),
        'withoutGroup': withoutGroup, 'coreCodesPassedThrough': coreCodes
    },
    'byPrefix': Object.fromEntries( byPrefix ),
    'failing': rows.filter( ( row ) => row.state === 'failing' ).map( ( row ) => ( { 'id': row.id, 'problems': lastRun.cases[ row.id ].problems } ) ),
    'blocked': cases.filter( ( testCase ) => testCase.blocked !== undefined ).map( ( testCase ) => ( { 'id': testCase.id, 'reason': testCase.blocked } ) )
}
process.stdout.write( `${ JSON.stringify( report, null, 4 ) }\n` )
