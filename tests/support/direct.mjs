import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import { testConfig } from '../config/tests.mjs'


const folder = resolve( import.meta.dirname, 'direct' )
const groups = Object
    .keys( testConfig.modules )
    .concat( Object.keys( testConfig.shared ) )
const imports = groups
    .filter( ( group ) => existsSync( resolve( folder, `${ group }.mjs` ) ) )
    .map( async ( group ) => {
        const { calls } = await import( `./direct/${ group }.mjs` )
        return { group, calls }
    } )
const loaded = await Promise
    .all( imports )
const directGroups = loaded
    .map( ( { group } ) => group )
const callsByGroup = Object
    .fromEntries( loaded.map( ( { group, calls } ) => [ group, Object.keys( calls ) ] ) )
const directCalls = loaded
    .reduce( ( acc, { group, calls } ) => {
        Object
            .entries( calls )
            .forEach( ( [ name, call ] ) => {
                if( Object.hasOwn( acc, name ) ) { throw new Error( `direct call '${ name }' defined twice (${ group })` ) }
                acc[ name ] = call
            } )
        return acc
    }, {} )


export { callsByGroup, directCalls, directGroups }
