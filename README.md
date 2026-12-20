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

Every command prints one JSON object on stdout. Some commands (`doctor`, `grading …`) add a short readable summary on stderr; `--quiet` turns it off where offered. The frame is the same for all commands; the fields of the command follow it.

```json
{
    "defaults": { "--no-cache": false },
    "errors": [],
    "hint": null,
    "messages": [ "CMD-040: defaults applied --no-cache=false" ],
    "status": true
}
```

| Field | Meaning |
|-------|---------|
| `status` | `true` on success. `false` always comes with exit code 1 and at least one entry in `errors`. |
| `errors` | `{ code, severity, text, fix }` per error. Every caught error carries a code `PREFIX-NNN`. |
| `messages` | Notes on success, each starting with its code (for example a default that was applied). |
| `defaults` | The value of every flag the call did not set. |
| `hint` | The next useful command, or `null`. |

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

## Configuration

| Place | Content |
|-------|---------|
| `~/.flowmcp/config.json` | `envPath`, `schemaFolders[]`, `allowedLibrariesPath`, grading folders |
| `~/.flowmcp/.env` | API keys. The CLI never creates or overwrites it. A local `<cwd>/.flowmcp/.env` comes first. |
| `~/.flowmcp/allowed-libraries` | The libraries schemas may use. Installed there means allowed; the CLI never installs. |
| `~/.flowmcp/resources` | Resource databases, the default of `FLOWMCP_RESOURCES`. |
| `~/.flowmcp/grading` | The grading island, the default of `FLOWMCP_GRADING_DATA`. |

Every tool call has a time limit. `requestTimeoutMs` in `~/.flowmcp/config.json` sets it in milliseconds; without it the limit is 60000 (the default lives in `src/config/app.mjs`). A value that is not a positive whole number is `ENV-034`. A tool that does not answer in time fails with `CAL-010` and the message `Timeout: no answer within <n> ms`; grading counts it as a failed test.

A relative path in `schemaFolders[]` is read from `~/.flowmcp`. An entry that cannot be read is an error, never skipped. A key value that is empty or still a placeholder counts as missing.

Environment variables: `FLOWMCP_RESOURCES`, `FLOWMCP_GRADING_DATA`, `FLOWMCP_GRADING_EXPORT`, `FLOWMCP_GRADING_USE_KEYS`. For a folder the order is flag, then variable, then config, then default.

## File safety

Only one module touches the disk (`src/managers/EnvironmentManager.mjs`); every file it may write belongs to a profile in `src/config/app.mjs`.

| Action | Rule |
|--------|------|
| Create | Only where nothing exists, exclusively (`wx`). An existing file is an error. |
| Change | Only for profiles that allow it, only a regular file. The old file is kept first as `<file>.backup-<NNN>-<UTC>`; if that fails, nothing changes. |
| Delete | Only the response cache. |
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
│   ├── errorCodes.mjs   the one list of error codes
│   ├── handlers.mjs     one handler per command
│   ├── modules.mjs      the module classes created at start
│   └── texts.mjs        every text except error texts
├── helpers/         helpers without file access
├── managers/        ErrorManager, EnvironmentManager, CommandManager, HandlerManager, ExecutionManager
└── modules/         one module per command area
```

```
index.mjs   system = { cli, cwd, home, variables }
 1 ErrorManager        error codes, texts
 2 EnvironmentManager  places, config files, .env
 3 CommandManager      commands, arguments, flags
 4 HandlerManager      handlers, modules (each created once)
 5 ExecutionManager    answer( { argv } )
```

The CLI name is the key under `bin` in `package.json`. The CLI contains no provider names and no category lists; everything about schemas comes from the schema folders.

## Tests

```bash
npm test                # all fast cases
npm run test:all        # plus the cases that need the network or the real schema folder
npm run test:coverage   # thresholds: lines 95, branches 90, functions 95
npm run test:progress   # state of every case after the last run
```

Every case is data in `tests/config/cases/<area>.mjs` and runs the real CLI in its own temporary home. After each case a guard compares the home and the repository with the state before; nothing may change outside the expected files. Every error code has at least one case. Test data uses only `demo`, `sample` and `example` names.

The cases of `npm run test:all` with the home `development` read the schema folder named `development` of the real global config, read-only.

## Documentation

Full documentation at [flowmcp.github.io](https://flowmcp.github.io). See the [CHANGELOG](./CHANGELOG.md) for the changes of 5.0.0.

## License & Terms of Services

FlowMCP CLI is **MIT-licensed**. The MIT license covers the CLI tooling in this repository.

**Schemas accessed via the CLI** call third-party APIs, each with their own Terms of Services. Schemas may include an optional `meta.termsOfService` field with the provider's ToS URL and the date last verified. **We do not classify or interpret these Terms of Services.** Users are solely responsible for reviewing each API provider's terms before use.

FlowMCP makes no representation about ToS compliance, data licensing, or fitness for any purpose. See [DISCLAIMER.md](./DISCLAIMER.md) for details.
