/**
 * FlowMCP — MIT License
 *
 * DISCLAIMER: This code orchestrates calls to third-party APIs. Each API has
 * its own Terms of Services. FlowMCP makes no representation about TOS
 * compliance, data licensing, or fitness for any purpose. Users are solely
 * responsible for reviewing and adhering to each API provider's terms.
 *
 * For more information, see LICENSE.md and DISCLAIMER.md in the repo root.
 */

import { homedir } from 'node:os'


// Everything the CLI writes is read by a person or a model. The home directory carries the
// user name, so it never leaves the process: every chunk written to stdout or stderr shows it
// as ~. This covers messages the CLI passes through from core, grading, schemas and add-ons.
class OutputRedaction {
    static #home = homedir()


    static #pattern( { home } ) {
        const escaped = home.replace( /[.*+?^${}()|[\]\\]/g, '\\$&' )
        const pattern = new RegExp( `${ escaped }(?![A-Za-z0-9_-]|\\.[A-Za-z0-9_-])`, 'g' )

        return { pattern }
    }


    static redact( { text, home = OutputRedaction.#home } ) {
        if( typeof text !== 'string' || typeof home !== 'string' || home.length < 2 ) {
            return { text }
        }

        const { pattern } = OutputRedaction.#pattern( { home } )
        const redacted = text.replace( pattern, '~' )

        return { text: redacted }
    }


    static install( { streams, home = OutputRedaction.#home } ) {
        const installed = streams
            .filter( ( stream ) => stream !== null && typeof stream === 'object' && typeof stream.write === 'function' )
            .map( ( stream ) => {
                const originalWrite = stream.write.bind( stream )
                stream.write = ( chunk, ...rest ) => {
                    if( typeof chunk === 'string' ) {
                        const { text } = OutputRedaction.redact( { text: chunk, home } )

                        return originalWrite( text, ...rest )
                    }

                    const isBytes = chunk instanceof Uint8Array
                    if( isBytes === true && Buffer.from( chunk ).includes( home ) === true ) {
                        const { text } = OutputRedaction.redact( { text: Buffer.from( chunk ).toString( 'utf8' ), home } )

                        return originalWrite( Buffer.from( text, 'utf8' ), ...rest )
                    }

                    return originalWrite( chunk, ...rest )
                }

                return stream
            } )

        return { installed: installed.length }
    }
}


export { OutputRedaction }
