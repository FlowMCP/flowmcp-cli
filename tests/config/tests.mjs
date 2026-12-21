import { existsSync } from 'node:fs'
import { resolve } from 'node:path'


const testConfig = {
    'kinds': {
        'command': 'One command line through the real chain (boot, then answer) in a fresh test home. Checks status, the codes of the answer, payload fields and the files written or removed.',
        'fault': 'Same as command, but one method of the environment manager breaks on purpose. Mode throw (default): it throws, and the module answers with its own <CLASS>-E099. Mode fail: its nth call answers status false with an ENV code, and the module passes that code on instead of swallowing it.',
        'direct': 'One manager or helper called directly through a named call in tests/support/direct.mjs, for codes that no command line can reach (broken code tables, broken configs). A direct call that runs command lines may list in proves exactly the codes that appeared in those answers (causes included); the runner compares the list.',
        'live': 'Command case against the real schema folder or the network. Never in the fast tier.',
        'package': 'Process case in which the module hook tests/support/packageFault.mjs replaces flowmcp-grading by the real package with one member changed: fault.member (Export or Export.method) gives a fixed value, throws, is missing, or the whole package cannot be loaded (fault.mode value, throw, missing, unavailable). Reaches the codes that only a failure inside the grading package raises.',
        'process': 'Command case run as its own process (node src/index.mjs) with HOME set to the test home. Checks in addition the exit code (0 when status is true, else 1) and that no output stream shows the test home path, in either spelling of the temp folder.'
    },
    'tiers': {
        'fast': { 'maxSeconds': 1, 'maxCpuSeconds': 1, 'network': false, 'run': 'npm test', 'who': 'every worker, on every change' },
        'full': { 'maxSeconds': null, 'maxCpuSeconds': null, 'network': true, 'run': 'npm run test:all', 'who': 'phase or card lead, before closing' }
    },
    'expect': {
        'status': 'true or false; null = not checked',
        'codes': 'exactly the codes of the answer (codes[], every kind E, W, I and S) in short form, a cause appended after < (LIS-W001<SCH-E009), order does not matter; null = not checked',
        'fields': 'keys that must exist in the payload of the answer (result)',
        'files': "'unchanged', or { added, removed, changed } with paths relative to the test home; <stamp> stands for one path part"
    },
    'homes': {
        'empty': 'an empty folder, no .flowmcp',
        'keys-only': 'empty plus keys.env (test keys) in the home folder',
        'basic': 'config.json, test .env, one env backup and the fixture schema folder (demo, keyed, res, v3, lists, selections, catalogs)',
        'local-groups': 'basic plus work/.flowmcp/config.json with a group in the old path::route form',
        'cache-filled': 'basic plus one cache entry for namespace sample',
        'catalogs': 'basic (the catalogs flowmcp-community and broken lie in the fixture folder)',
        'grading-island': 'basic plus a grading island for namespace demo, made by grading deterministic',
        'development': 'basic, but schemaFolders points to the real schema folder (read only)'
    },
    'modules': {
        'Allowlist': { 'prefix': 'ALW', 'handlers': [ 'allowlist add', 'allowlist list', 'allowlist remove' ] },
        'Cache': { 'prefix': 'CCH', 'handlers': [ 'cache clear', 'cache status' ] },
        'Call': { 'prefix': 'CAL', 'handlers': [ 'call', 'call list-tools' ] },
        'Catalog': { 'prefix': 'CAT', 'handlers': [ 'catalog generate', 'catalog sources', 'validate-catalog' ] },
        'Doctor': { 'prefix': 'DOC', 'handlers': [ 'doctor' ] },
        'Env': { 'prefix': 'KEY', 'handlers': [ 'env backup', 'env diff', 'env doctor', 'env restore' ] },
        'GradingConsume': { 'prefix': 'GCO', 'handlers': [ 'grading export', 'grading non-deterministic' ] },
        'GradingDeterministic': { 'prefix': 'GDE', 'handlers': [ 'grading deterministic', 'grading reload' ] },
        'GradingEmit': { 'prefix': 'GEM', 'handlers': [ 'grading non-deterministic' ] },
        'GradingStatus': { 'prefix': 'GST', 'handlers': [ 'grading doctor', 'grading finalize', 'grading plan', 'grading skill', 'grading state', 'grading worklist' ] },
        'GradingTarget': { 'prefix': 'GTA', 'handlers': [ 'grading config' ] },
        'Help': { 'prefix': 'HLP', 'handlers': [ 'help', 'how-to', 'version' ] },
        'Init': { 'prefix': 'INI', 'handlers': [ 'init' ] },
        'List': { 'prefix': 'LIS', 'handlers': [ 'list' ] },
        'Lists': { 'prefix': 'SLS', 'handlers': [ 'lists', 'lists add-entry', 'lists list', 'lists refs', 'lists show' ] },
        'Migrate': { 'prefix': 'MIG', 'handlers': [ 'migrate', 'migrate-config' ] },
        'PrivateSchema': { 'prefix': 'PRV', 'handlers': [ 'private call' ] },
        'Prompt': { 'prefix': 'PRO', 'handlers': [ 'prompt list', 'prompt search', 'prompt show' ] },
        'Resource': { 'prefix': 'RSC', 'handlers': [ 'resource create' ] },
        'Search': { 'prefix': 'SRH', 'handlers': [ 'search' ] },
        'Selection': { 'prefix': 'SLC', 'handlers': [ 'selection list', 'selection show', 'selection validate' ] },
        'Skill': { 'prefix': 'SKC', 'handlers': [ 'skill show' ] },
        'Status': { 'prefix': 'STA', 'handlers': [ 'status' ] },
        'Validate': { 'prefix': 'VLD', 'handlers': [ 'schema-check', 'schemas' ] },
        'Workflow': { 'prefix': 'WFL', 'handlers': [ 'workflow cache', 'workflow cancel', 'workflow list', 'workflow rebuild', 'workflow result', 'workflow resume', 'workflow run', 'workflow start', 'workflow status', 'workflow store create', 'workflow store status', 'workflow submit', 'workflow task', 'workflow watch' ] }
    },
    'shared': {
        'Benchmarks': { 'prefix': 'BEN', 'reachedBy': 'workflow direct cases on sample benchmarks that are copied and changed in the test home' },
        'CommandManager': { 'prefix': 'CMD', 'reachedBy': 'command cases with wrong arguments or flags; direct cases with a broken command config' },
        'EnvironmentManager': { 'prefix': 'ENV', 'reachedBy': 'command cases with broken homes; direct cases with a broken app config' },
        'ExecutionManager': { 'prefix': 'CMD', 'reachedBy': 'process cases: the CLI as its own process, with exit code, output streams and home path redaction' },
        'CodeManager': { 'prefix': 'COD', 'reachedBy': 'direct cases with broken code tables, origins and texts' },
        'GradingContext': { 'prefix': 'GRA', 'reachedBy': 'grading command cases' },
        'OAuth': { 'prefix': 'OAU', 'reachedBy': 'workflow direct cases with a local sample provider' },
        'Redactor': { 'prefix': 'RED', 'reachedBy': 'workflow direct cases with stored tokens and short secrets' },
        'Schemas': { 'prefix': 'SCH', 'reachedBy': 'command cases on fixture schemas that break one rule each' },
        'Tokens': { 'prefix': 'TOK', 'reachedBy': 'workflow direct cases with the token store' }
    },
    'handlers': {}
}


const caseFolder = resolve( import.meta.dirname, 'cases' )
const groups = Object
    .keys( testConfig.modules )
    .concat( Object.keys( testConfig.shared ) )
const imports = groups
    .filter( ( group ) => existsSync( resolve( caseFolder, `${ group }.mjs` ) ) )
    .map( async ( group ) => {
        const { cases } = await import( `./cases/${ group }.mjs` )
        return { group, cases }
    } )
const loaded = await Promise
    .all( imports )
loaded
    .forEach( ( { group, cases } ) => {
        Object
            .entries( cases )
            .forEach( ( [ handler, list ] ) => {
                const known = Object.hasOwn( testConfig.handlers, handler ) ? testConfig.handlers[ handler ] : []
                const tagged = list
                    .map( ( testCase ) => Object.assign( { group }, testCase ) )
                testConfig.handlers[ handler ] = known.concat( tagged )
            } )
    } )


export { testConfig }
