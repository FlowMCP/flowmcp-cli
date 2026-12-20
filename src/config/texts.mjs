const texts = {
    'allowlist': {
        'add': { 'text': 'The CLI never installs. Run this yourself: {command}' },
        'gate': { 'text': 'Installed in {folder} means allowed. Install with: npm install --prefix {folder} <library>' },
        'remove': { 'text': 'The CLI never uninstalls. Run this yourself: {command}' }
    },
    'cache': {
        'cleared': { 'text': "Cache cleared for namespace '{namespace}'." },
        'clearedAll': { 'text': 'All cache cleared.' },
        'empty': { 'text': 'The cache is empty.' },
        'skippedNoMeta': { 'text': "Cache entry '{key}' skipped: it has no complete meta block." },
        'skippedUnreadable': { 'text': "Cache entry '{key}' skipped: {reason}" }
    },
    'catalog': {
        'heading': { 'text': '# FlowMCP meta catalog ({tools} tools, {groups} tags)' },
        'searchHint': { 'text': '# Search: {cliName} search <query>' },
        'tableHeader': { 'text': '| Tag | Tools | Top namespaces |' },
        'untagged': { 'text': '(untagged)' }
    },
    'doctor': {
        'foldersEmpty': { 'text': 'No schemaFolders in the global config.' },
        'foldersInvalid': { 'text': '{count} problem(s) in schemaFolders; see items.' },
        'foldersMissing': { 'text': '{count} schema folder(s) not on disk; see items.' },
        'foldersOk': { 'text': '{count} schema folder(s), all present' },
        'foot': { 'text': '  {passed}/{checks} passed · {errors} error(s) · {info} info' },
        'head': { 'text': '{cliName} doctor — {cli} — {verdict}' },
        'installHint': { 'text': 'Install the missing libraries into allowed-libraries: npm install --prefix {folder} {libraries}' },
        'keysMissing': { 'text': '{missing}/{total} key(s) missing; tools needing them are disabled; see items.' },
        'keysOk': { 'text': '{total} required key(s), all present' },
        'keysUnreadable': { 'text': '.env could not be read; see items.' },
        'librariesFailed': { 'text': '{count} unloadable; see items.' },
        'librariesOk': { 'text': 'all requiredLibraries load from allowed-libraries' },
        'listsFailed': { 'text': '{count} issue(s); see items.' },
        'listsOk': { 'text': 'all declared shared lists resolve non-empty' },
        'loadFailed': { 'text': 'schemas could not be listed: {reason}' },
        'loaded': { 'text': '{count} schema(s) loaded from {folders} folder(s), {failed} failed; see items.' },
        'rebuildHint': { 'text': 'Rebuild the native libraries that do not load: npm rebuild {libraries}' },
        'version': { 'text': '{cli}' }
    },
    'env': {
        'summary': { 'text': 'Filled {filled}, Missing {missing}, Unused {unused}' }
    },
    'grading': {
        'emitSkipped': { 'text': 'Kept the existing handoff {file} (--on-conflict skip); nothing was written.' },
        'loopDone': { 'text': 'No deterministic defects and no open improvement tips; check the rollup state for remaining grading work.' },
        'loopOpen': { 'text': 'Schemas with deterministic defects need a fix and a new deterministic run; areas with open improvement tips need a new emit round.' },
        'noAbout': { 'text': 'No About resource found in namespace {namespace} (nothing to check).' },
        'noPromptsDoctor': { 'text': 'No prompts.json: deterministic-only island, no emit round yet. Defects were not collected; conformance and state are still reported.' },
        'noPromptsNext': { 'text': 'No prompts.json yet: emit prompts first to derive the next applicable areas.' },
        'noTips': { 'text': 'No grading entries in the island yet: no grading round has run for this namespace.' }
    },
    'health': {
        'envFound': { 'text': '.env found: {files}' },
        'envMissing': { 'text': '.env not found at {file}. Create it with your API keys.' },
        'envUnreadable': { 'text': '.env could not be read: {reason}' },
        'foldersEmpty': { 'text': 'No schema folders. Add one to schemaFolders in the global config.' },
        'foldersFound': { 'text': '{count} schema folder(s) found.' },
        'foldersInvalid': { 'text': 'schemaFolders is invalid: {reason}' },
        'foldersMissing': { 'text': 'Schema folder(s) not on disk: {names}' },
        'initialized': { 'text': 'Global config is initialized.' },
        'notInitialized': { 'text': 'Global config not initialized. Run {cliName} init.' }
    },
    'help': {
        'howTo': {
            'text': `{cliName}: how to use

Workflow
  1. {cliName} search <topic>             find tools and skills
  2. {cliName} call <id> [json]           get data
  3. {cliName} skill show <ns>/skill/<name>    read a skill (text only, runs nothing)

Tools come straight from the folders in schemaFolders of the global config.
There is no add or activate step. A tool without its key shows [disabled: missing KEY].

Id format
  namespace/tool/name      one tool (2 slashes)
  namespace/schema-name    all tools of a schema (1 slash)

Examples
  {cliName} search sample
  {cliName} call sample/tool/getItem '{"id":"example-id"}'
  {cliName} list

Run {cliName} --help for all commands.
`
        }
    },
    'init': {
        'already': { 'text': 'Already initialized; nothing changed.' },
        'done': { 'text': 'Global config written to {file}; .env: {envFile}.' },
        'next': { 'text': 'Next: add a schema folder to schemaFolders in {file}, e.g. [ { "name": "<source>", "path": "<folder>" } ], then run {cliName} list.' }
    },
    'list': {
        'skipped': { 'text': 'Schema {ref} skipped: {reason}' }
    },
    'migrate': {
        'done': { 'text': 'Migrated to {version}.' },
        'doneSkills': { 'text': 'Migrated to {version}. main.skills removed; keep skill files in providers/<ns>/skills/*.mjs.' },
        'dryRun': { 'text': '[dry-run] Would apply: {changes}' },
        'listSkipped': { 'text': 'Shared-list file (_lists/): versioned on its own, not migrated.' },
        'nothing': { 'text': 'Nothing to migrate (no routes, v2, v3 or skills).' }
    },
    'prompt': {
        'contentMissing': { 'text': 'the prompt has no contentFile' },
        'contentOutside': { 'text': "contentFile '{file}' lies outside the schema folders" }
    },
    'resource': {
        'confirmHint': { 'text': 'Nothing was changed. Run again with --yes to apply.' },
        'noFileBased': { 'text': 'No file-based SQLite resources in this schema.' }
    },
    'search': {
        'noMatch': { 'text': 'No matches. Try broader terms or single keywords.' },
        'tooMany': { 'text': '{count} matches, showing the top {max} by relevance. Refine with {cliName} search "more specific words".' }
    },
    'selection': {
        'skipped': { 'text': 'Selection file skipped: {reason}' }
    },
    'workflow': {
        'watchHint': { 'text': 'Run {runId} started. Follow it with the Monitor tool: {cliName} workflow watch {runId}' }
    }
}


export { texts }
