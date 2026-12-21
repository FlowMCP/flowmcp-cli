import { existsSync, readFileSync } from 'node:fs'

import { codes as codeConfig } from '../../src/config/codes.mjs'
import { handlerConfig } from '../../src/config/handlers.mjs'
import { lastRunFile, tierOf } from '../support/suite.mjs'
import { testConfig } from './tests.mjs'


const readLastRun = () => {
    if( existsSync( lastRunFile ) === false ) { return { 'ranAt': null, 'tier': null, 'cases': {} } }
    const raw = readFileSync( lastRunFile, 'utf8' )
    return JSON.parse( raw )
}


const stateOf = ( { testCase, lastRun } ) => {
    if( testCase.blocked !== undefined ) { return { 'state': 'blocked' } }
    if( Object.hasOwn( lastRun.cases, testCase.id ) === false ) { return { 'state': 'notRun' } }
    return { 'state': lastRun.cases[ testCase.id ].ok ? 'passing' : 'failing' }
}


const wantedOf = ( { testCase } ) => {
    const listed = testCase.expect.codes === null ? [] : testCase.expect.codes
    const proves = Object.hasOwn( testCase, 'proves' ) ? testCase.proves : []
    const wanted = listed
        .concat( proves )
        .flatMap( ( code ) => code.split( '<' ) )
    return { wanted }
}


const count = ( { list, key } ) => {
    const counted = list
        .reduce( ( acc, row ) => {
            const before = Object.hasOwn( acc, row[ key ] ) ? acc[ row[ key ] ] : 0
            acc[ row[ key ] ] = before + 1
            return acc
        }, {} )
    return counted
}


const isOwn = ( code ) => {
    return Object
        .hasOwn( codeConfig.entries, code )
}


const percent = ( { part, whole } ) => {
    return Math
        .round( part / whole * 100 )
}


const lastRun = readLastRun()
const handlerKeys = Object
    .keys( handlerConfig.handlers )
const cases = Object
    .entries( testConfig.handlers )
    .flatMap( ( [ handler, list ] ) => {
        return list
            .map( ( testCase ) => Object.assign( { handler }, testCase ) )
    } )
const rows = cases
    .map( ( testCase ) => {
        const { state } = stateOf( { testCase, lastRun } )
        const { tier } = tierOf( { testCase } )
        const { wanted } = wantedOf( { testCase } )
        return { 'id': testCase.id, 'handler': testCase.handler, 'group': testCase.group, 'kind': testCase.kind, state, tier, wanted }
    } )
const describedCodes = rows
    .flatMap( ( row ) => row.wanted )
    .filter( isOwn )
const described = new Set( describedCodes )
const provenCodes = rows
    .filter( ( row ) => row.state === 'passing' )
    .flatMap( ( row ) => row.wanted )
    .filter( isOwn )
const proven = new Set( provenCodes )
const wantedCodes = rows
    .flatMap( ( row ) => row.wanted )
const coreCodes = Array
    .from( new Set( wantedCodes ) )
    .filter( ( code ) => isOwn( code ) === false )
    .sort()
const allCodes = Object
    .keys( codeConfig.entries )
const sharedEntries = Object
    .values( testConfig.shared )
const prefixes = Object
    .values( testConfig.modules )
    .concat( sharedEntries )
    .map( ( entry ) => entry.prefix )
const byPrefix = prefixes
    .map( ( prefix ) => {
        const codes = allCodes
            .filter( ( code ) => code.startsWith( `${ prefix }-` ) )
        const open = codes
            .filter( ( code ) => proven.has( code ) === false )
        const describedCount = codes
            .filter( ( code ) => described.has( code ) )
            .length
        return [ prefix, { 'total': codes.length, 'described': describedCount, 'proven': codes.length - open.length, open } ]
    } )
const withoutGroup = allCodes
    .filter( ( code ) => prefixes.includes( code.slice( 0, 3 ) ) === false )
const handlersWithCase = handlerKeys
    .filter( ( key ) => rows.some( ( row ) => row.handler === key ) )
const handlersMissing = handlerKeys
    .filter( ( key ) => handlersWithCase.includes( key ) === false )
const failing = rows
    .filter( ( row ) => row.state === 'failing' )
    .map( ( row ) => {
        return { 'id': row.id, 'problems': lastRun.cases[ row.id ].problems }
    } )
const blocked = cases
    .filter( ( testCase ) => testCase.blocked !== undefined )
    .map( ( testCase ) => {
        return { 'id': testCase.id, 'reason': testCase.blocked }
    } )
const report = {
    'lastRun': {
        'ranAt': lastRun.ranAt,
        'tier': lastRun.tier
    },
    'handlers': {
        'total': handlerKeys.length,
        'withCase': handlersWithCase.length,
        'missing': handlersMissing
    },
    'cases': {
        'total': rows.length,
        'byState': count( { 'list': rows, 'key': 'state' } ),
        'byTier': count( { 'list': rows, 'key': 'tier' } ),
        'byKind': count( { 'list': rows, 'key': 'kind' } )
    },
    'codes': {
        'total': allCodes.length,
        'described': described.size,
        'describedPercent': percent( { 'part': described.size, 'whole': allCodes.length } ),
        'proven': proven.size,
        'provenPercent': percent( { 'part': proven.size, 'whole': allCodes.length } ),
        'withoutGroup': withoutGroup,
        'coreCodesPassedThrough': coreCodes
    },
    'byPrefix': Object.fromEntries( byPrefix ),
    failing,
    blocked
}
process.stdout.write( `${ JSON.stringify( report, null, 4 ) }\n` )
