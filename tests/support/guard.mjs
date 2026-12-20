import { test } from 'node:test'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, relative, resolve } from 'node:path'


const projectRoot = resolve( import.meta.dirname, '../..' )
const ownResult = join( 'tests', 'config', 'last-run.json' )
const realFlowmcp = join( homedir(), '.flowmcp' )


const projectFiles = () => {
    const walk = ( folder ) => readdirSync( folder, { 'withFileTypes': true } )
        .flatMap( ( entry ) => {
            const full = join( folder, entry.name )
            if( entry.name === 'node_modules' ) { return [] }
            if( entry.isDirectory() ) { return [ `${ relative( projectRoot, full ) }/` ].concat( walk( full ) ) }
            const { size, mtimeMs } = statSync( full )
            return [ `${ relative( projectRoot, full ) } ${ size } ${ mtimeMs }` ]
        } )
    const files = walk( projectRoot )
        .filter( ( line ) => line.startsWith( `${ ownResult } ` ) === false )
    return { files }
}


const realHomeNames = () => {
    const folders = [ realFlowmcp, join( realFlowmcp, 'resources' ) ]
    const names = folders
        .filter( ( folder ) => existsSync( folder ) )
        .flatMap( ( folder ) => readdirSync( folder ).map( ( name ) => join( folder, name ) ) )
    return { names }
}


const difference = ( { before, after } ) => {
    const added = after
        .filter( ( item ) => before.includes( item ) === false )
    const removed = before
        .filter( ( item ) => after.includes( item ) === false )
    return { 'changes': added.map( ( item ) => `new or changed: ${ item }` ).concat( removed.map( ( item ) => `gone or changed: ${ item }` ) ) }
}


const startGuard = () => {
    const { files: projectBefore } = projectFiles()
    const { names: homeBefore } = realHomeNames()
    const check = () => {
        test( 'guard: nothing written outside the test homes', () => {
            const { files: projectAfter } = projectFiles()
            const { names: homeAfter } = realHomeNames()
            const { changes: inProject } = difference( { 'before': projectBefore, 'after': projectAfter } )
            const { changes: inHome } = difference( { 'before': homeBefore, 'after': homeAfter } )
            const shownHome = inHome
                .map( ( line ) => line.split( homedir() ).join( '~' ) )
            const problems = inProject
                .map( ( line ) => `project: ${ line }` )
                .concat( shownHome.map( ( line ) => `real home: ${ line }` ) )
            if( problems.length > 0 ) { throw new Error( problems.join( '\n' ) ) }
        } )
        return { 'status': true }
    }
    return { check }
}


export { startGuard }
