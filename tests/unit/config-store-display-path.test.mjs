import { describe, it, expect } from '@jest/globals'
import { homedir } from 'node:os'
import { join } from 'node:path'

import { ConfigStore } from '../../src/lib/ConfigStore.mjs'


// Tool answers are read by an LLM; a path under the home directory must never carry the user name.

describe( 'ConfigStore.displayPath()', () => {
    it( 'shows a path under the home directory as ~/...', () => {
        const { displayPath } = ConfigStore.displayPath( { path: join( homedir(), '.flowmcp', '.env' ) } )

        expect( displayPath ).toBe( '~/.flowmcp/.env' )
        expect( displayPath.includes( homedir() ) ).toBe( false )
    } )


    it( 'shows the home directory itself as ~', () => {
        const { displayPath } = ConfigStore.displayPath( { path: homedir() } )

        expect( displayPath ).toBe( '~' )
    } )


    it( 'leaves a path outside the home directory unchanged', () => {
        const { displayPath } = ConfigStore.displayPath( { path: '/srv/flowmcp/.env' } )

        expect( displayPath ).toBe( '/srv/flowmcp/.env' )
    } )


    it( 'does not cut a sibling directory that only shares the prefix', () => {
        const sibling = `${ homedir() }-other/.env`
        const { displayPath } = ConfigStore.displayPath( { path: sibling } )

        expect( displayPath ).toBe( sibling )
    } )


    it( 'leaves an already short path and an empty value unchanged', () => {
        expect( ConfigStore.displayPath( { path: '~/.flowmcp/.env' } ).displayPath ).toBe( '~/.flowmcp/.env' )
        expect( ConfigStore.displayPath( { path: '' } ).displayPath ).toBe( '' )
    } )
} )
