import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'


class Detach {
    static #entry = fileURLToPath( new URL( '../index.mjs', import.meta.url ) )


    static start( { args, cwd, home } ) {
        try {
            const env = Object
                .assign( {}, process.env, { 'HOME': home } )
            const child = spawn( process.execPath, [ Detach.#entry ].concat( args ), { cwd, env, 'detached': true, 'stdio': 'ignore' } )
            child.unref()
            return { 'status': true, 'pid': child.pid === undefined ? null : child.pid, 'reason': null }
        } catch( error ) {
            return { 'status': false, 'pid': null, 'reason': error.message }
        }
    }


    static alive( { pid } ) {
        if( Number.isInteger( pid ) === false || pid <= 0 ) { return { 'alive': false } }
        try {
            process.kill( pid, 0 )
            return { 'alive': true }
        } catch( error ) {
            return { 'alive': error.code === 'EPERM' }
        }
    }
}


export { Detach }
