[![Test](https://img.shields.io/github/actions/workflow/status/FlowMCP/flowmcp-cli/test-on-push.yml)]() ![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)

# FlowMCP CLI

Command-line tool for finding, calling, checking and grading FlowMCP schemas.

## Description

FlowMCP schemas are structured API definitions that let AI agents use external services. The CLI reads the schemas directly from the folders listed in `schemaFolders[]` of one global config. Every tool in those folders is callable at once; there is no activation step. A tool whose API key is missing stays visible and is marked as disabled.

The CLI is built for agents: every command answers with one JSON object, never asks a question, and ends with exit code 1 when it fails.

> **MCP server:** to serve schemas over MCP, use [`mcp-agent-server`](https://github.com/FlowMCP/mcp-agent-server) or the core facade in-process (`FlowMCP.loadSchema()` + `FlowMCP.prepareServerTool()`).

## Quickstart

```bash
git clone https://github.com/FlowMCP/flowmcp-cli.git
cd flowmcp-cli
npm i
npx flowmcp init
```

Then add a schema folder to `~/.flowmcp/config.json`:

```json
{
    "envPath": "~/.flowmcp/.env",
    "schemaFolders": [
        { "name": "development", "path": "~/path/to/flowmcp-schemas/schemas/v4.0.0" }
    ]
}
```

```bash
flowmcp search "dns lookup"
flowmcp call lookup_records_dns '{"name":"flowmcp.github.io","type":"A"}'
```

## Answer format

Every command prints one JSON object on stdout with three keys. Some commands (`doctor`, `grading …`) add a short readable summary on stderr; `--quiet` turns it off where offered. The rest of stderr shows the texts of every code that is not a success code.

```json
{
    "status": true,
    "codes": [
        {
            "code": "FMC:R-CLI:HLP-S003",
            "kind": "S",
            "text": "FMC:R-CLI:HLP-S003: version shown flowmcp 5.0.0",
            "fix": null,
            "cause": null
        }
    ],
    "result": { "name": "flowmcp", "version": "5.0.0" }
}
```

| Field | Meaning |
|-------|---------|
| `status` | `false` exactly when `codes` holds a code of kind `E`; then the exit code is 1. |
| `codes` | Every answer has at least one code; a success has at least one code of kind `S`. Each entry is `{ code, kind, text, fix, cause }`. |
| `result` | The payload of the command. A failed command keeps the part it still has, or `null`. |

A code has the full form `FMC:R-CLI:<CLASS>-<K><NNN>`: project `FMC`, origin `R-CLI` (the runtime of this CLI), a class of up to twelve letters such as `CAL` for `call`, the kind and a number. The kind is `E` error, `W` warning, `I` info or `S` success. A number is used once per class, whatever the kind; `E099` of a class is the unexpected failure of that module. Every class has one: a crash is caught at the module boundary (`src/helpers/Guard.mjs`), and when the top frame of the crash lies in one of the helper classes listed in `crashOwners` of `src/config/modules.mjs` (schema folders, grading context, code manager, benchmarks, logins, redactor, token store), that class's `E099` is reported instead of the module's.

`fix` is the next step for a reader, or `null`. `cause` is the entry that led to this one: an inner error that does not stop the command becomes a warning with the inner entry as its cause, for example a schema that could not be loaded while `list` lists the others (`LIS-W001` with cause `SCH-E009`). Codes of the core library that are not migrated yet stand as text inside the text of a CLI code.

Notes of the call itself stand first in `codes`: a deprecated command (`CMD-W020`), defaults applied to flags the call did not set (`CMD-I040`), values set to `null` (`CMD-I041`). A call with wrong arguments carries matching examples of the command in `result.hint`.

Home paths are shown as `~` in every output.

## Commands

| Command | Purpose |
|---------|---------|
| `search <words>` | Search tools and skills by free text. |
| `list` | List every tool of the configured `schemaFolders[]`. |
| `call <tool> '<json>'` | Call a tool by id. `call list-tools` lists every callable tool. |
| `skill show <ns>[/<skill>]` | Show a skill as written, or list the skills of a namespace. |
| `schemas` | List the schema namespaces. |
| `status` | Show config, `schemaFolders[]` and health. |
| `doctor` | Structural health check over `schemaFolders[]`, reported by error code. |
| `init` | First-run setup: checks the `.env` and writes the global config. Asks nothing; `--env-path <file>` names an existing `.env`. |
| `version` | Print the CLI name and version. |
| `help [command]` / `how-to` | Help for the CLI or one command; getting-started guide. |
| `schema-check <path>` | Offline structure check of a schema file or folder. |
| `migrate <path>` / `migrate-config` | Migrate schemas or the config to the current format. |
| `lists`, `lists show`, `lists refs`, `lists add-entry` | Read the shared lists; append an entry. |
| `selection list`, `selection show`, `selection validate` | Inspect the named selections. |
| `prompt list`, `prompt search`, `prompt show` | Read the prompts that selections name. |
| `private call <file> <tool> '<json>'` | Call a tool of a schema file that is not in `schemaFolders[]`. |
| `resource create <file>` | Create the databases of the file-based resources of a schema. Without `--yes` only the plan. |
| `catalog generate`, `catalog sources` | Build a local tool catalog, grouped by the `main.tags` of the schemas. |
| `validate-catalog <dir>` | Validate a catalog folder. |
| `cache status`, `cache clear [ns]` | Inspect or clear the response cache. |
| `env doctor`, `env backup`, `env diff`, `env restore` | Check and manage the keys of the `.env`. Values never appear in the output. |
| `allowlist [list]` | Show the libraries installed in `allowed-libraries`. `add`/`remove` print the install command. |
| `grading …` | Deterministic and non-deterministic grading, see below. |

`flowmcp help <command>` lists the arguments and flags of every command. A leading `dev` is accepted and ignored (`flowmcp dev env doctor` = `flowmcp env doctor`). Unknown flags are refused.

### Grading

| Command | Purpose |
|---------|---------|
| `grading deterministic <id>` | Structure check plus live data pretest (HTTP 200 and non-empty data). `--no-save` writes nothing. |
| `grading non-deterministic <id>` | LLM scoring: `--emit-prompts` writes one handoff, `--consume-scores <file>` reads the scores back. |
| `grading reload <id>` | Fetch the test data again, without grading. |
| `grading state`, `doctor`, `plan`, `worklist` | Read-only views of the island. |
| `grading finalize <ns>` | Rebuild `index.json` and `grade.json`. |
| `grading export <id>` | Export the graded state; an existing export is never replaced. |
| `grading config` | Show or store the island and export folders. |

Ids: `namespace`, `namespace/schema`, `namespace/tool/name`, `namespace/selection/name`, each with an optional `<source>:` prefix.

### Workflow (experimental)

A workflow is a file of steps that runs as its own process, next to the agent and without an MCP server. There are two kinds: a benchmark, which lies in a schema folder, and a login, which is built from a template in the config. The agent starts a run, follows it with `workflow watch` and answers what the run asks for. Everything here is off until the config switches it on (see Configuration).

| Command | Purpose |
|---------|---------|
| `workflow list` | The benchmarks of all schema folders (with their skills) and the configured logins. |
| `workflow start <ref> [--input '<json>'] [--input-stdin <key>] [--session <id>] [--foreground]` | Start a run. `<ref>` is `benchmark:[<source>:]<namespace>/<name>` or `login:<name>`. `--input-stdin <key>` reads the text piped to the command as the input `<key>`, for inputs too long for the command line (`git diff <from> <to> \| flowmcp workflow start … --input-stdin patch`). Without `--foreground` the run detaches and the answer names the run id. |
| `workflow rebuild <benchmarkRef>` | Score every stored measurement of a benchmark again with its current version; the old measurements stay. |
| `workflow watch <runId> [--next]` | Print the progress lines and end at the first line that needs the agent: `ACTION a-NN <kind> <target>`, `DONE <runId>` or `FAILED <runId> <text>`. `--next` stops at the first open action. Meant to run under the Monitor tool of Claude Code. |
| `workflow status [runId]` | All runs, or one run with its open actions and verification. |
| `workflow task <runId> <callId> --session <id>` | The prompt for one subagent of a benchmark. |
| `workflow submit <runId> <id> '<json>' [--session <id>]` | Answer an open question (`a-NN`) or hand in the answer of a subagent (`callId`). Each id takes one answer. |
| `workflow result <runId>` / `workflow cache <runId> <stepId>` | The result of a finished run; the stored output of one step. |
| `workflow resume <runId> --from <n\|next> [--session <id>] [--force]` | Continue a stopped run from a step; steps before it come from their stored output. |
| `workflow cancel <runId>` | Ask a run to stop; the engine stops before its next step. |
| `workflow store create`, `workflow store status` | Create the encrypted token store; list the stored tokens without their values. |

Step kinds: `toolCall`, `compute`, `user`, `gate`, `subagents`, `evaluate`. A login (`login:<name>`) is built from a template (`oauth2`, with PKCE) and runs the kinds `receive`, `exchange`, `verify` and `commit`.

**Benchmark folder.** A benchmark lies in `benchmarks/<namespace>/<name>/` of a schema folder:

```
benchmarks/<namespace>/<name>/
├── index.mjs          benchmark: name, version, description, the parts below
├── workflow.mjs       the steps (verification: true is required)
├── benchmark.mjs      rules (goals, chapters, metrics, the expectation of the raw output) and handlers.score
├── converter.mjs      handlers.convert: the scored output to chart data per chart id
├── report/report.mjs  handlers.render: the page index.html; other files in report/ are copied (.css)
└── skills/            start.mjs and report.mjs, each a skill with type 'benchmark'
```

The CLI loads every file through the scanner and refuses a folder that breaks a rule (`BEN` codes); `flowmcp skill show benchmark:<namespace>/<name>/<skill>` prints a skill of the benchmark. The run lives in `<grading folder>/benchmarks/<namespace>/<name>/runs/<runId>/`, a login run in `<grading folder>/logins/<name>/runs/<runId>/`.

**Measurement.** When a benchmark run ends, the CLI checks the raw output of the last step against the expectation of the rules, scores it, converts it and renders the page. It writes `output.json`, `chartdata/<id>.json`, `index.html` and the report files into `<grading folder>/benchmarks/<namespace>/<name>/<version>/<YYYYMMDD>-<hash>-<type>/` (the day the run ended, the first seven characters of `subject.hash` and `measurement.type` of the raw output; the type is `calibration` or `final`). An existing measurement folder is never replaced (`BEN-E011`). A valid final measurement is added to `series.json` next to the version folders; a `series.json` of another shape is refused (`BEN-E017`). Before the measurement, values of stored tokens in the raw output are replaced like in every run file. A broken raw output or a failing handler ends the run as failed and writes nothing; `output.json` is written last, so a folder without it is not a measurement. A run that failed only in its measurement keeps its steps: `workflow resume <runId> --from next` measures again without running a step. Handlers may be `async`.

**Score header.** The converter receives `{ output, series, history }`. `series` holds the valid final measurements of the current version. `history` holds one score header per `output.json` in every version folder of the benchmark, so a report can draw all runs on one axis: `version`, `measurement`, `readable`, `runId`, `type`, `occasion`, `finishedAt`, `hash`, `valid`, `score`, `releasable` and `below` (the number of metrics below their threshold). The header has the same shape for every benchmark version; an output that cannot be read keeps its `version` and `measurement`, `readable` is `false` and every other field is `null`. When the folder cannot be listed, `history` is `null`. The current run is not yet part of `history`.

When two runs of the same benchmark finish at the same moment, one entry of `series.json` can be lost; `workflow rebuild` writes the series of the current version again from the measurement folders.

**Verification.** A benchmark (`verification: true`) is bound to the Claude Code session that started it (`--session "$CLAUDE_CODE_SESSION_ID"`). The CLI reads the session files under `harnessSessionDirs` and checks that the start command, the prompt of each subagent and its submit appear there. Another session is refused (`WFL-E019`); `resume --force` continues in the new session, and the run then stays without a valid verification.

**Tokens.** A login stores its token in the token store, never in the `.env`. A stored token counts like a key from the `.env` for `requiredServerParams`, in `call`, in a workflow and in `grading … --with-keys`; `search`, `list` and `doctor` count it as present. The same name in both places fails (`TOK-E001`). An expired token is renewed with its refresh token when the template allows it. Values of stored tokens are replaced by `[redacted:<NAME>]` in every answer and every run file. Not yet in the test files that `grading … --with-keys` keeps in the grading folder: the grading package writes the tool answer there as it came. A workflow names the tokens it uses in `tokenAccess`; any other key is refused (`WFL-E021`).

## Configuration

| Place | Content |
|-------|---------|
| `~/.flowmcp/config.json` | `envPath`, `schemaFolders[]`, `allowedLibrariesPath`, grading folders |
| `~/.flowmcp/.env` | API keys. The CLI never creates or overwrites it. A local `<cwd>/.flowmcp/.env` comes first. |
| `~/.flowmcp/allowed-libraries` | The libraries schemas may use. Installed there means allowed; the CLI never installs. |
| `~/.flowmcp/resources` | Resource databases, the default of `FLOWMCP_RESOURCES`. |
| `~/.flowmcp/grading` | The grading island, the default of `FLOWMCP_GRADING_DATA`. |

Every tool call has a time limit. `requestTimeoutMs` in `~/.flowmcp/config.json` sets it in milliseconds; without it the limit is 60000 (the default lives in `src/config/app.mjs`). A value that is not a positive whole number is `ENV-E034`. A tool that does not answer in time fails with `CAL-E010` and the message `Timeout: no answer within <n> ms`; grading counts it as a failed test.

A relative path in `schemaFolders[]` is read from `~/.flowmcp`. An entry that cannot be read is an error, never skipped. A key value that is empty or still a placeholder counts as missing.

The workflow is switched on by an `experimental` block in `~/.flowmcp/config.json`:

```json
"experimental": {
    "version": "4.4",
    "workflows": { "enabled": true },
    "tokenStore": { "file": "experimental/tokens.db", "keySource": "env:FLOWMCP_DB_KEY" },
    "harnessSessionDirs": { "claude-code": "~/.claude/projects" },
    "oauth": { "enabled": true, "logins": { "<name>": { "template": "oauth2", "params": { } } } }
}
```

`FLOWMCP_DB_KEY` and any client secret (`"clientSecret": "{{env:NAME}}"`) are entered into the `.env` by the user; the CLI only reads them. `flowmcp help workflow` and the `WFL`, `TOK`, `OAU` and `RED` codes in `src/config/codes.mjs` describe every rule.

Environment variables: `FLOWMCP_RESOURCES`, `FLOWMCP_GRADING_DATA`, `FLOWMCP_GRADING_EXPORT`, `FLOWMCP_GRADING_USE_KEYS`. For a folder the order is flag, then variable, then config, then default.

## File safety

Only one module touches the disk (`src/managers/EnvironmentManager.mjs`); every file it may write belongs to a profile in `src/config/app.mjs`.

| Action | Rule |
|--------|------|
| Create | Only where nothing exists, exclusively (`wx`). An existing file is an error. |
| Change | Only for profiles that allow it, only a regular file. The old file is kept first as `<file>.backup-<NNN>-<UTC>`; if that fails, nothing changes. |
| Delete | Only the response cache. |
| Workflow runs | `<grading folder>/benchmarks/<namespace>/<name>/runs/<runId>/` and `<grading folder>/logins/<name>/runs/<runId>/`: the engine rewrites `state.json`, `progress.log` and the step files of its own run; answers land in `inbox/` once each. |
| Measurements | Created once and never changed; only `series.json` is changed, with a backup first. |
| Never changed | `.env` files, `.env` backups, exports. |

## Architecture

```
src/
├── index.mjs        reads the system (cwd, home, variables), boots, answers
├── boot.mjs         builds the managers from the inside out
├── config/          everything that is data
│   ├── app.mjs          places, file profiles, settings, variables
│   ├── catalog.mjs      rules of validate-catalog and the meta catalog
│   ├── commands.mjs     commands, arguments, flags
│   ├── codes.mjs        the origin of the codes and the one list of codes
│   ├── handlers.mjs     one handler per command
│   ├── modules.mjs      the module classes created at start
│   └── texts.mjs        every text that is not the text of a code
├── helpers/         helpers without file access
├── managers/        CodeManager, EnvironmentManager, CommandManager, HandlerManager, ExecutionManager
├── modules/         one module per command area
└── workflow/        the workflow engine: definitions, step kinds, runs, benchmarks, measurements, tokens, login
```

```
index.mjs   system = { cli, cwd, home, stdin, variables }
 1 CodeManager        codes (checked at start), texts
 2 EnvironmentManager  places, config files, .env
 3 CommandManager      commands, arguments, flags
 4 HandlerManager      handlers, modules (each created once)
 5 ExecutionManager    answer( { argv } )
```

`src/config/codes.mjs` holds `origin` (`{ project: 'FMC', kind: 'R', id: 'CLI' }`) and `entries`, one per code in short form, each with exactly `action`, `detail` and `message`. The CodeManager checks the tables at start: its own `COD` codes are present (`COD-E000`), the form of every code (`COD-E010`), the three keys (`COD-E011`), the origin (`COD-E012`), a `message` without placeholders (`COD-E013`), `detail` and `action` as text or `null` (`COD-E014`) and every entry of `texts.mjs` (`COD-E015`). A broken table stops the CLI before any command runs.

The CLI name is the key under `bin` in `package.json`. The CLI contains no provider names and no category lists; everything about schemas comes from the schema folders.

### Adding a command

A new command touches the configs first and the code last; every step has a check that fails at start or in the tests when it is missing.

1. `src/config/commands.mjs`: a node in `tree` with its args, flags, constraints, description, help and output; new flags and argument types in `flags`, `args` and `types`.
2. `src/config/codes.mjs`: the codes of the command, at least one `S` code for success and the `E` codes of every way it can fail, in the class of its module (a number once per class).
3. `src/config/handlers.mjs`: one handler under the full command name that calls one method of a module and returns `{ result, 'summary': …, 'text': … }`.
4. `src/modules/<Module>.mjs`: the method, with one object as parameter; it answers `{ status, codes, … }` and reads files only through the EnvironmentManager. A new module is also listed in `src/config/modules.mjs` with its crash code `<CLASS>-E099`.
5. `tests/config/tests.mjs`: the handler in the list of its module; `tests/config/cases/<Module>.mjs`: at least one case per code of the command. `node tests/config/progress.mjs` shows handlers and codes without a case.
6. README (this file) and `CHANGELOG.md`.

## Tests

```bash
npm test                # all fast cases
npm run test:all        # plus the cases that need the network or the real schema folder
npm run test:coverage   # thresholds: lines 95, branches 90, functions 95
npm run test:progress   # state of every case after the last run
```

Every case is data in `tests/config/cases/<area>.mjs` and runs the real CLI in its own temporary home. After each case a guard compares the home and the repository with the state before; nothing may change outside the expected files. `expect.codes` lists exactly the codes of the answer in short form, a cause after `<` (`LIS-W001<SCH-E009`). A direct case that runs command lines lists in `proves` exactly the codes that appeared in those answers; the runner compares both lists. `npm run test:progress` counts a code as proven when a passing case names it. Test data uses only `demo`, `sample` and `example` names.

The cases of `npm run test:all` with the home `development` read the schema folder named `development` of the real global config, read-only.

## Documentation

Full documentation at [flowmcp.github.io](https://flowmcp.github.io). See the [CHANGELOG](./CHANGELOG.md) for the changes of 5.0.0.

## License & Terms of Services

FlowMCP CLI is **MIT-licensed**. The MIT license covers the CLI tooling in this repository.

**Schemas accessed via the CLI** call third-party APIs, each with their own Terms of Services. Schemas may include an optional `meta.termsOfService` field with the provider's ToS URL and the date last verified. **We do not classify or interpret these Terms of Services.** Users are solely responsible for reviewing each API provider's terms before use.

FlowMCP makes no representation about ToS compliance, data licensing, or fitness for any purpose. See [DISCLAIMER.md](./DISCLAIMER.md) for details.
