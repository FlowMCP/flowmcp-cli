import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'


const scheme = 'flowmcp-test-package:'
const state = { 'fault': null }


const initialize = ( { fault } ) => {
    state.fault = fault
}


const resolve = async ( specifier, context, nextResolve ) => {
    if( specifier !== 'flowmcp-grading' ) { return nextResolve( specifier, context ) }
    if( state.fault.mode === 'unavailable' ) {
        const error = new Error( `Cannot find package 'flowmcp-grading' (test fault)` )
        error.code = 'ERR_MODULE_NOT_FOUND'
        throw error
    }
    const real = await nextResolve( specifier, context )
    return { 'url': `${ scheme }grading?real=${ encodeURIComponent( real.url ) }`, 'shortCircuit': true }
}


const load = async ( url, context, nextLoad ) => {
    if( url.startsWith( scheme ) === false ) { return nextLoad( url, context ) }
    const realUrl = decodeURIComponent( url.split( '?real=' )[ 1 ] )
    const text = readFileSync( fileURLToPath( realUrl ), 'utf8' )
    const blocks = Array
        .from( text.matchAll( /export\s*\{([^}]*)\}/g ) )
    const names = blocks
        .flatMap( ( match ) => match[ 1 ].split( ',' ) )
        .map( ( part ) => part.trim().split( /\s+as\s+/ ).at( -1 ) )
        .filter( ( name ) => name.length > 0 && name !== 'default' )
    const exportLines = names
        .map( ( name ) => `export const ${ name } = patched[ ${ JSON.stringify( name ) } ]` )
    const source = [
        `import * as real from ${ JSON.stringify( realUrl ) }`,
        `const fault = ${ JSON.stringify( state.fault ) }`,
        `const [ exportName, member ] = fault.member.split( '.' )`,
        `const patched = Object.assign( {}, real )`,
        `const replacement = fault.mode === 'throw' ? () => { throw new Error( 'test fault in ' + fault.member ) } : () => fault.value`,
        `const wrapped = fault.mode === 'missing' ? undefined : new Proxy( real[ exportName ], { 'get': ( target, name ) => { if( name === member ) { return replacement } const value = Reflect.get( target, name ); return typeof value === 'function' ? value.bind( target ) : value } } )`,
        `patched[ exportName ] = wrapped`
    ]
        .concat( exportLines )
        .join( '\n' )
    return { 'format': 'module', source, 'shortCircuit': true }
}


export { initialize, resolve, load }
