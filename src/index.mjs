#!/usr/bin/env node

import { homedir } from 'node:os'
import { isatty } from 'node:tty'

import packageJson from '../package.json' with { 'type': 'json' }

import { boot } from './boot.mjs'
import { ExecutionManager } from './managers/ExecutionManager.mjs'


const [ cliName ] = Object
    .keys( packageJson.bin )


const main = async () => {
    const system = {
        'cli': { 'name': cliName, 'version': packageJson.version },
        'cwd': process.cwd(),
        'home': homedir(),
        'stdin': isatty( 0 ) ? 'terminal' : 'piped',
        'variables': process.env
    }
    ExecutionManager
        .redactStreams( { 'home': system.home } )
    const unchanged = ( { environmentManager } ) => ( { environmentManager } )
    const { status, error, executionManager } = boot( { system, cliName, 'wrapEnvironment': unchanged, 'progress': ExecutionManager.progress, 'lines': ExecutionManager.lines } )
    if( status === false ) { return ExecutionManager.writeError( { error } ) }
    const { output } = await executionManager
        .answer( { 'argv': process.argv.slice( 2 ) } )
    return ExecutionManager
        .writeOutput( { output } )
}


main()
