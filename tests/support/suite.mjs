import { after, describe, test } from 'node:test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

import { testConfig } from '../config/tests.mjs'
import { runCase } from './runCase.mjs'


const lastRunFolder = join( tmpdir(), 'flowmcp-cli-tests' )
const lastRunFile = join( lastRunFolder, 'last-run.json' )


const tierOf = ( { testCase } ) => {
    const { maxSeconds, maxCpuSeconds } = testConfig.tiers.fast
    const { seconds, cpuSeconds, network } = testCase.cost
    const fast = network === false && seconds <= maxSeconds && cpuSeconds <= maxCpuSeconds
    return { 'tier': fast ? 'fast' : 'full' }
}


const runSuite = ( { tier } ) => {
    const outcomes = {}
    const inTier = ( testCase ) => tier === 'full' || tierOf( { testCase } ).tier === 'fast'
    const expected = Object
        .values( testConfig.handlers )
        .flat()
        .filter( ( testCase ) => inTier( testCase ) && testCase.blocked === undefined )
        .length
    Object
        .entries( testConfig.handlers )
        .forEach( ( [ handler, cases ] ) => {
            describe( handler, () => {
                cases
                    .filter( inTier )
                    .forEach( ( testCase ) => {
                        const blocked = testCase.blocked !== undefined
                        test( testCase.id, { 'skip': blocked ? testCase.blocked : false }, async ( context ) => {
                            const { ok, problems, answerCodes, messageCodes, proven, measured, changes } = await runCase( { testCase } )
                            outcomes[ testCase.id ] = { handler, ok, problems, answerCodes, messageCodes, proven, measured, changes }
                            if( ok === false ) { throw new Error( problems.join( '\n' ) ) }
                            context.diagnostic( `${ measured.seconds }s, ${ measured.cpuSeconds } cpu-s` )
                        } )
                    } )
            } )
        } )
    after( () => {
        const complete = Object.keys( outcomes ).length === expected
        if( complete === false ) { return { 'written': false } }
        const report = { 'ranAt': new Date().toISOString(), tier, 'cases': outcomes }
        mkdirSync( lastRunFolder, { 'recursive': true } )
        writeFileSync( lastRunFile, `${ JSON.stringify( report, null, 4 ) }\n` )
        return { 'written': true }
    } )
    return { 'status': true }
}


export { lastRunFile, runSuite, tierOf }
