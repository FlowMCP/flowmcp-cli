import { describe, it, expect } from '@jest/globals'

import { OutputRedaction } from '../../src/lib/OutputRedaction.mjs'


// The CLI output is read by people and models; the home directory (with the user name) never leaves it.

const HOME = '/Users/someone'


describe( 'OutputRedaction.redact()', () => {
    it( 'shows a path under the home directory as ~/...', () => {
        const { text } = OutputRedaction.redact( { text: 'Check API key(s) in /Users/someone/.flowmcp/.env: KEY', home: HOME } )

        expect( text ).toBe( 'Check API key(s) in ~/.flowmcp/.env: KEY' )
    } )


    it( 'replaces every occurrence, also inside JSON', () => {
        const json = JSON.stringify( { a: '/Users/someone/x', b: [ 'at /Users/someone/y/z.db' ] } )
        const { text } = OutputRedaction.redact( { text: json, home: HOME } )

        expect( text ).toBe( '{"a":"~/x","b":["at ~/y/z.db"]}' )
    } )


    it( 'replaces the home directory itself', () => {
        expect( OutputRedaction.redact( { text: 'home is /Users/someone.', home: HOME } ).text ).toBe( 'home is ~.' )
        expect( OutputRedaction.redact( { text: '"/Users/someone"', home: HOME } ).text ).toBe( '"~"' )
    } )


    it( 'does not touch a sibling directory that only shares the prefix', () => {
        const { text } = OutputRedaction.redact( { text: '/Users/someone-else/a and /Users/someoneX/b and /Users/someone.bak/c', home: HOME } )

        expect( text ).toBe( '/Users/someone-else/a and /Users/someoneX/b and /Users/someone.bak/c' )
    } )


    it( 'leaves non-strings and an unusable home unchanged', () => {
        expect( OutputRedaction.redact( { text: 42, home: HOME } ).text ).toBe( 42 )
        expect( OutputRedaction.redact( { text: '/x/y', home: '/' } ).text ).toBe( '/x/y' )
    } )
} )


describe( 'OutputRedaction.install()', () => {
    const createStream = () => {
        const written = []
        const stream = {
            write: ( chunk, ...rest ) => {
                written.push( { chunk, rest } )

                return true
            }
        }

        return { stream, written }
    }


    it( 'redacts string chunks written to the stream', () => {
        const { stream, written } = createStream()
        const { installed } = OutputRedaction.install( { streams: [ stream ], home: HOME } )
        stream.write( 'file /Users/someone/a.db\n' )

        expect( installed ).toBe( 1 )
        expect( written[ 0 ].chunk ).toBe( 'file ~/a.db\n' )
    } )


    it( 'redacts byte chunks that contain the home directory and keeps the other arguments', () => {
        const { stream, written } = createStream()
        OutputRedaction.install( { streams: [ stream ], home: HOME } )
        const done = () => {}
        stream.write( Buffer.from( 'at /Users/someone/b' ), 'utf8', done )

        expect( Buffer.isBuffer( written[ 0 ].chunk ) ).toBe( true )
        expect( written[ 0 ].chunk.toString( 'utf8' ) ).toBe( 'at ~/b' )
        expect( written[ 0 ].rest ).toEqual( [ 'utf8', done ] )
    } )


    it( 'passes byte chunks without the home directory through unchanged', () => {
        const { stream, written } = createStream()
        OutputRedaction.install( { streams: [ stream ], home: HOME } )
        const bytes = Buffer.from( [ 0, 1, 2, 3 ] )
        stream.write( bytes )

        expect( written[ 0 ].chunk ).toBe( bytes )
    } )


    it( 'skips entries that are not streams', () => {
        const { installed } = OutputRedaction.install( { streams: [ null, {}, 'x' ], home: HOME } )

        expect( installed ).toBe( 0 )
    } )
} )
