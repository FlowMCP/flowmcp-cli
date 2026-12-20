import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'
import { readFile, readdir, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

import { FsUtils } from '../../src/lib/FsUtils.mjs'
import { createTestHome } from '../helpers/test-home.mjs'


// Memo 068 PRD-002 — the No-Overwrite-Write-Guard. Exercised directly against
// FsUtils.writeGuarded (Memo 152 PRD-020/D-11 — the __testWriteGuarded facade hook
// was removed; tests call the extracted lib module directly).
let testHome


beforeAll( async () => {
    testHome = createTestHome( { 'suite': 'write-guard' } )
    await testHome.setup()
} )


afterAll( async () => {
    await testHome.teardown()
} )


describe( 'PRD-002 — #writeGuarded', () => {
    it( 'writes a new file (onExists omitted)', async () => {
        const target = join( testHome.root, 'new-file.json' )
        const result = await FsUtils.writeGuarded( { 'path': target, 'content': '{"a":1}' } )

        expect( result[ 'written' ] ).toBe( true )
        expect( result[ 'error' ] ).toBe( null )
        expect( await readFile( target, 'utf-8' ) ).toBe( '{"a":1}' )
    } )

    it( 'refuses to overwrite an existing file by default (safe default = error)', async () => {
        const target = join( testHome.root, 'existing-default.json' )
        await FsUtils.writeGuarded( { 'path': target, 'content': 'original' } )

        const result = await FsUtils.writeGuarded( { 'path': target, 'content': 'overwritten' } )

        expect( result[ 'written' ] ).toBe( false )
        expect( result[ 'error' ] ).toMatch( /NO-OVERWRITE/ )
        expect( await readFile( target, 'utf-8' ) ).toBe( 'original' )
    } )

    it( 'refuses to overwrite with explicit onExists:error', async () => {
        const target = join( testHome.root, 'existing-error.json' )
        await FsUtils.writeGuarded( { 'path': target, 'content': 'original' } )

        const result = await FsUtils.writeGuarded( { 'path': target, 'content': 'nope', 'onExists': 'error' } )

        expect( result[ 'written' ] ).toBe( false )
        expect( result[ 'error' ] ).toMatch( /NO-OVERWRITE/ )
        expect( await readFile( target, 'utf-8' ) ).toBe( 'original' )
    } )

    it( 'overwrites only with explicit onExists:overwrite', async () => {
        const target = join( testHome.root, 'existing-overwrite.json' )
        await FsUtils.writeGuarded( { 'path': target, 'content': 'original' } )

        const result = await FsUtils.writeGuarded( { 'path': target, 'content': 'updated', 'onExists': 'overwrite' } )

        expect( result[ 'written' ] ).toBe( true )
        expect( result[ 'error' ] ).toBe( null )
        expect( await readFile( target, 'utf-8' ) ).toBe( 'updated' )
        expect( result[ 'backup' ] ).toMatch( /existing-overwrite\.json\.backup-001-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z$/ )
        expect( await readFile( result[ 'backup' ], 'utf-8' ) ).toBe( 'original' )
    } )

    it( 'keeps every replaced version under a numbered, stamped backup', async () => {
        const target = join( testHome.root, 'existing-twice.json' )
        await FsUtils.writeGuarded( { 'path': target, 'content': 'one' } )
        const first = await FsUtils.writeGuarded( { 'path': target, 'content': 'two', 'onExists': 'overwrite' } )
        const second = await FsUtils.writeAtomic( { 'path': target, 'content': 'three', 'onConflict': 'overwrite' } )

        expect( first[ 'backup' ] ).toContain( '.backup-001-' )
        expect( second[ 'backup' ] ).toContain( '.backup-002-' )
        expect( await readFile( first[ 'backup' ], 'utf-8' ) ).toBe( 'one' )
        expect( await readFile( second[ 'backup' ], 'utf-8' ) ).toBe( 'two' )
        expect( await readFile( target, 'utf-8' ) ).toBe( 'three' )
        const leftovers = ( await readdir( testHome.root ) )
            .filter( ( name ) => name.startsWith( 'existing-twice.json.tmp' ) )
        expect( leftovers ).toEqual( [] )
    } )

    it( 'never replaces something that is not a regular file (CLI-030)', async () => {
        const target = join( testHome.root, 'a-folder' )
        await mkdir( target )

        await expect( FsUtils.writeAtomic( { 'path': target, 'content': 'x', 'onConflict': 'overwrite' } ) )
            .rejects.toThrow( /CLI-030/ )
    } )

    it( 'skips silently with explicit onExists:skip (no error, no change)', async () => {
        const target = join( testHome.root, 'existing-skip.json' )
        await FsUtils.writeGuarded( { 'path': target, 'content': 'original' } )

        const result = await FsUtils.writeGuarded( { 'path': target, 'content': 'ignored', 'onExists': 'skip' } )

        expect( result[ 'written' ] ).toBe( false )
        expect( result[ 'skipped' ] ).toBe( true )
        expect( result[ 'error' ] ).toBe( null )
        expect( await readFile( target, 'utf-8' ) ).toBe( 'original' )
    } )

    it( 'creates parent directories for a new nested file', async () => {
        const target = join( testHome.root, 'nested', 'deep', 'file.json' )
        const result = await FsUtils.writeGuarded( { 'path': target, 'content': 'ok' } )

        expect( result[ 'written' ] ).toBe( true )
        expect( await readFile( target, 'utf-8' ) ).toBe( 'ok' )
    } )
} )
