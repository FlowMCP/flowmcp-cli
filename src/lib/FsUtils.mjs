/**
 * FlowMCP — MIT License
 *
 * FsUtils (Memo 152 PRD-017 / D-03) — the filesystem read/write leaf cluster
 * extracted from FlowMcpCli. Depends only on Node's fs plus CliOutput for the
 * one coded emit in readJson. The CLI facade calls FsUtils.* directly at every
 * former #readJson / #readText / #readJsonFile / #writeAtomic / #writeGuarded
 * call-site; __testWriteGuarded remains a facade hook (removed in PRD-020/D-11).
 */

import { readFile, writeFile, mkdir, rename, readdir, link, lstat } from 'node:fs/promises'
import { resolve, dirname, join, extname, basename } from 'node:path'
import { existsSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

import { CliOutput } from './CliOutput.mjs'


class FsUtils {
    static async readJson( { filePath } ) {
        try {
            const content = await readFile( filePath, 'utf-8' )
            const data = JSON.parse( content )

            return { data }
        } catch( err ) {
            CliOutput.emitCoded( { 'code': 'CFG-003', 'location': 'readJson: json read/parse failed', err } )
            return { 'data': null }
        }
    }


    static async readText( { filePath } ) {
        try {
            const data = await readFile( filePath, 'utf-8' )

            return { data, 'error': null }
        } catch {
            return { 'data': null, 'error': `CLI-015 readText: Cannot read file: ${filePath}` }
        }
    }


    static async readJsonFile( { filePath } ) {
        const { data } = await FsUtils.readJson( { filePath } )

        return data
    }


    static async writeAtomic( { path, content, onConflict } ) {
        const absolutePath = resolve( path )
        // NO SILENT DEFAULT: the conflict policy must be one of the three known
        // values. An unknown value is a hard error, never a silent fall-through.
        const validConflicts = [ 'abort', 'skip', 'overwrite' ]
        if( validConflicts.includes( onConflict ) === false ) {
            throw new Error( `#writeAtomic: invalid onConflict '${onConflict}' (expected one of ${validConflicts.join( ', ' )})` )
        }
        if( existsSync( absolutePath ) ) {
            if( onConflict === 'abort' ) {
                throw new Error( `NO-OVERWRITE conflict: ${absolutePath} already exists` )
            }
            // 'skip' keeps the existing file; 'overwrite' falls through to the atomic
            // write below (the tmp+rename replaces the existing file). The previous
            // code returned skipped for BOTH, so --on-conflict=overwrite never
            // overwrote — a stale prompts.json was kept indefinitely.
            if( onConflict === 'skip' ) {
                return { 'skipped': true, absolutePath }
            }
        }
        const { backup } = await FsUtils.#replace( { absolutePath, content } )
        return { 'skipped': false, absolutePath, backup }
    }


    // The only way a file is replaced. An existing file must be a regular file; it is kept
    // under a free name <file>.backup-<NNN>-<UTC> (hard link, exclusive, never overwritten).
    // The new content goes to a fresh temporary name written exclusively ('wx'), then takes
    // the target name. Old data stays reachable through the backup; nothing is lost.
    static async #replace( { absolutePath, content } ) {
        const { backup } = await FsUtils.#keepBackup( { absolutePath } )
        const tmp = `${absolutePath}.tmp-${process.pid}-${randomBytes( 6 ).toString( 'hex' )}`
        await writeFile( tmp, content, { 'encoding': 'utf-8', 'flag': 'wx' } )
        await rename( tmp, absolutePath )

        return { backup }
    }


    static async #keepBackup( { absolutePath } ) {
        if( existsSync( absolutePath ) === false ) {
            return { 'backup': null }
        }

        const stats = await lstat( absolutePath )

        if( stats.isFile() === false ) {
            throw new Error( `CLI-030 NO-OVERWRITE: ${absolutePath} is not a regular file and is never replaced` )
        }

        const prefix = `${basename( absolutePath )}.backup-`
        const names = await readdir( dirname( absolutePath ) )
        const highest = names
            .filter( ( name ) => name.startsWith( prefix ) )
            .map( ( name ) => name.slice( prefix.length ).match( /^(\d+)-/ ) )
            .filter( ( match ) => match !== null )
            .map( ( match ) => Number( match[ 1 ] ) )
            .reduce( ( max, number ) => Math.max( max, number ), 0 )
        const stamp = new Date().toISOString().replace( /\.\d{3}Z$/, 'Z' ).replaceAll( ':', '-' )
        const backup = `${absolutePath}.backup-${String( highest + 1 ).padStart( 3, '0' )}-${stamp}`

        try {
            await link( absolutePath, backup )
        } catch( err ) {
            throw new Error( `CLI-031 NO-OVERWRITE: backup ${basename( backup )} could not be created (${err.code}); ${basename( absolutePath )} was not replaced` )
        }

        return { backup }
    }


    // Memo 068 R2 — the single guarded writer for persistent artifacts.
    // There is NO silent overwrite path: every overwrite must be a deliberate,
    // named choice by the caller via onExists. The safe default (onExists
    // omitted or undefined) refuses to overwrite and reports an error object.
    //   onExists: 'error'     -> existing file => { written:false, error }
    //   onExists: 'skip'      -> existing file => { written:false, skipped:true }
    //   onExists: 'overwrite' -> deliberate, named overwrite (atomic)
    // Object-return, no throw, no silent default.
    static async writeGuarded( { path, content, onExists } ) {
        const absolutePath = resolve( path )
        const effective = onExists === undefined ? 'error' : onExists
        const exists = existsSync( absolutePath )

        if( exists === true && effective === 'error' ) {
            return { 'written': false, 'skipped': false, 'error': `NO-OVERWRITE: refusing to overwrite existing file: ${absolutePath}` }
        }

        if( exists === true && effective === 'skip' ) {
            return { 'written': false, 'skipped': true, 'error': null }
        }

        await mkdir( dirname( absolutePath ), { recursive: true } )
        const { backup } = await FsUtils.#replace( { absolutePath, content } )

        return { 'written': true, 'skipped': false, 'error': null, backup }
    }


    // Memo 152 / PRD-019 (D-08) — recursively collect schema module files (.mjs/.js)
    // under dirPath, sorted. Shared by the validate/schema-check and resource-migrate
    // paths (formerly FlowMcpCli.#findSchemaFiles).
    static async findSchemaFiles( { dirPath } ) {
        const entries = await readdir( dirPath, { recursive: true } )
        const files = entries
            .filter( ( entry ) => {
                const ext = extname( entry )
                const isSchema = ext === '.mjs' || ext === '.js'

                return isSchema
            } )
            .map( ( entry ) => {
                const fullPath = join( dirPath, entry )

                return fullPath
            } )
            .sort()

        return { files }
    }
}


export { FsUtils }
