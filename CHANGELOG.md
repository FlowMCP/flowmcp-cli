# Changelog

All notable changes to `flowmcp-cli` are documented here.

## Unreleased

### Added

- **Workflow (experimental).** `flowmcp workflow …` runs a file of steps as its own process
  (`list`, `start`, `watch`, `status`, `task`, `submit`, `result`, `cache`, `resume`, `cancel`,
  `store create|status`). Off until `experimental.workflows.enabled` is set in the global config.
  An agent follows a run with `workflow watch` under the Monitor tool of Claude Code.
- **Benchmark with session check.** A workflow with `verification: true` is bound to its Claude
  Code session; the CLI checks start command, subagent prompts and submits against the session
  files. Another session only with `resume --force`, then without a valid verification.
- **Login and token store.** `workflow start login:<name>` runs an OAuth 2 login (template
  `oauth2`, PKCE, loopback address) and stores the token encrypted
  (`better-sqlite3-multiple-ciphers`, key from the `.env`). Stored tokens count like keys from the
  `.env` for `requiredServerParams`, also in `call` and grading with keys, and as present in
  `search`, `list` and `doctor`; the same name in both places fails
  (`TOK-E001`). Their values are redacted in every answer and run file. The `.env` is only read.
- **Benchmark folders.** A benchmark lies in `benchmarks/<namespace>/<name>/` of a schema folder
  (`index.mjs`, `workflow.mjs`, `benchmark.mjs`, `converter.mjs`, `report/report.mjs`,
  `skills/start.mjs`, `skills/report.mjs`) and is started as
  `benchmark:[<source>:]<namespace>/<name>`. Every file goes through the scanner; a folder that
  breaks a rule is refused with a `BEN` code. Format `0.1.0-experimental`, workflow format
  `0.3.0-experimental` (the header field `type` is gone; a benchmark requires
  `verification: true`).
- **Measurement.** After a benchmark run the CLI checks the raw output against the expectation of
  the rules, scores, converts and renders it, and writes `output.json`, `chartdata/`,
  `index.html` and the report files into
  `<grading folder>/benchmarks/<namespace>/<name>/<version>/<YYYYMMDD>-<hash>-<type>/`, never over
  an existing folder. Valid final measurements are listed in `series.json`. Stored tokens in the
  raw output are redacted first; handlers may be `async`. A run that failed only in its
  measurement is measured again with `workflow resume <runId> --from next`.
- **Score header.** The converter of a benchmark also receives `history`: one header of the same
  shape for every stored measurement of every version (version, type, run, time, commit,
  validity, score, releasable, metrics below threshold), so a report can show all runs together.
- `workflow rebuild <benchmarkRef>` scores every stored measurement again with the current
  version; `skill show benchmark:<namespace>/<name>[/<skill>]` shows the skills of a benchmark.
- An expectation field may be `nullable: true`.
- `workflow start … --input-stdin <key>` reads the text piped to the command as one string input,
  for inputs longer than the command line allows (`ENV-E040` when nothing can be read).
- New code classes `WFL`, `TOK`, `OAU`, `RED`, `BEN`.
- **Success codes.** Every successful command answers with at least one code of kind `S`
  (for example `CAL-S019` for a call, `HLP-S003` for `version`).
- A measurement carries `run.checks` (every session check with its result) and the `agentId` of
  each agent in `run.agents.tasks`; at the end of a run the session files are read once.
- Grading with keys hands its redactor to the data pretest, so stored tokens that a tool echoes
  back are redacted in the test files of the grading folder (needs `flowmcp-grading` with the
  redaction hook).

### Changed

- **Workflow places (breaking, experimental).** Loose workflow files in
  `~/.flowmcp/experimental/workflows/` are no longer read, and runs moved from
  `~/.flowmcp/experimental/runs/` into the grading folder (`benchmarks/…/runs/`, `logins/…/runs/`).
  `WFL-E007` is gone.
- **Codes and answer (breaking).** Specification 4.4.0, chapter 30. Every answer is
  `{ status, codes, result }`: `codes` holds every code of the answer as
  `{ code, kind, text, fix, cause }`, `result` the payload (on failure the part that is still
  there, or `null`). The fields `errors`, `messages`, `defaults` and `hint` at the top are gone;
  notes of the call stand first in `codes`, examples for wrong arguments in `result.hint`.
  `status` is `false` exactly when a code of kind `E` is present.
- **Code form (breaking).** Codes carry their kind in the name and their origin in front:
  `FMC:R-CLI:CAL-E010` instead of `CAL-010` with a `severity` field; inside the CLI the short form
  `CAL-E010` is used. A number is used once per class, whatever the kind. The class `ERR` is now
  `COD`. `src/config/errorCodes.mjs` is replaced by `src/config/codes.mjs` with `origin` and
  `entries`, and the `ErrorManager` by the `CodeManager`.
- **Inner errors that do not stop a command** become a warning with the inner entry as `cause`
  (for example `LIS-W001` with cause `SCH-E009`), instead of text in `messages`.
- **schema-check** lists the codes of every file in `codes`, `doctor` the codes of every failed
  check, `grading doctor` a failed about check (`GST-W006`), `workflow watch` the reached time
  limit (`WFL-I030`).
- **call** on a resource answers with `content` like a tool call, instead of `data`.
- **Time limit per tool call.** `call`, `private call` and grading hand a limit to every tool call
  (flowmcp-core 5e3fa86, flowmcp-grading 8e92cc6). `requestTimeoutMs` in the global config sets it;
  the default is 60000 ms. An invalid value is `ENV-E034`; a tool that does not answer in time
  fails with `CAL-E010` (`Timeout: no answer within <n> ms`). The CLI ends its process after the
  answer, also when a handler that ran out of time still holds a connection open.
- Parameter checks build their schema with `ZodBuilder` directly instead of through
  `prepareServerTool`.

- **call** loads only the schemas in the provider folder named like the namespace of the tool
  (the namespace is the suffix of the tool name or the first part of the spec id). Only when the
  tool is not there, every schema is loaded. Loaded schemas are kept for the life of the process,
  so a program that boots the CLI once pays the loading only on the first call.

### Fixed

- `grading deterministic … --with-keys` showed the value of a stored token in its answer when a
  tool returned it; the answer is now redacted like the answer of `call`. The test files the
  grading package keeps in the grading folder still hold the tool answer as it came.
- `skill show benchmark:…` loaded benchmark files while workflows were switched off; it now
  answers `WFL-E001` first.
- A `subagents` step rendered its template once without the params of the calls; now each call
  gets its own prompt with `{{param:<key>}}` filled in.
- The benchmark loader refused metrics with `threshold` equal to `target` and observed metrics
  without bounds; both load now (`threshold <= target`, both `null` only when observed).
- A workflow run warned with `RED-W002` (secret too short to redact) for every short value of the
  environment, also for ones the workflow never uses; it now warns only for the server params the
  workflow uses. Every value is still redacted as before.
- `workflow watch` reported a run as stopped (`WFL-E029`) while a long compute step held the
  engine busy and its heartbeat could not be written; a run now counts as stopped only when its
  heartbeat is old and its engine process is gone.
- A verified run counts the tokens of its subagents from their session files (input, output,
  cache read, cache write, models; a repeated message id counts once) and stores them as
  `usage` in the run state, in total and per step; a measurement carries them as `run.agents`
  and every step with kind, status, start, end and seconds as `run.steps`; every subagent task
  with `openedAt` and `submittedAt` as `run.tasks`, and the time of the session check as
  `run.verifiedAt`. Per subagent the run keeps turns, the context of the first request (what was
  loaded at start) and of the last; `run.commands` holds the commands of the main session during
  the run (number since the session start, tool, context at that moment; no command text), how
  many came before and the context when the run was started.
- The flag codes `CMD-E006`, `CMD-E007`, `CMD-E013`, `CMD-E014` and `CMD-E023` carry an action
  that names the next step.
- `config/oauth.mjs` and `config/workflow.mjs` list their top keys in alphabetical order.
- The detached engine gets its environment from the environment manager
  (`childEnvironment( { home } )`); `workflow/Detach.mjs` no longer reads `process.env`.
- Every code class has its crash code: `BEN-E099`, `COD-E099`, `GRA-E099`, `OAU-E099`,
  `RED-E099`, `SCH-E099` and `TOK-E099` are new. The module boundary reports the crash code of
  the helper class whose file holds the top frame of the crash (`crashOwners` in
  `config/modules.mjs`); otherwise the module's own code as before.
- Optional parts of a schema (`tools`, `resources`, `sharedLists`, `requiredLibraries`, the
  `queries` of a resource, `position` and `z` of a parameter) are read through
  `helpers/SchemaParts.mjs`; other optional fields through declared `#defaults` of their class and
  `helpers/Defaults.mjs`, instead of a `=== undefined ?` fallback at every place.
- Config sections list their keys in alphabetical order; classes list public methods above
  private ones; every workflow command has its own test case.
- Every `E099` carries an action: report the detail as a bug of the CLI with the command run.
- Test cases now prove `WFL-E029` (watch of a stopped engine), `WFL-E031` (no session folder
  configured) and `ENV-E038` (no session file for the session id).

## 5.0.0 — 2026-12-20

A refactor of the whole CLI. The commands stay; how they are built and how they answer changes.
The previous code is in the git history before this release; nothing of it is kept in a second
folder. The schema specification is not affected.

### Changed

- **Structure:** one entry (`src/index.mjs` → `src/boot.mjs`) builds five managers
  (`ErrorManager`, `EnvironmentManager`, `CommandManager`, `HandlerManager`, `ExecutionManager`).
  Every command is a handler in `src/config/handlers.mjs`; everything that is data lives in
  `src/config/`. Only the `EnvironmentManager` touches the disk.
- **Answers:** every command prints one JSON object with `status`, `errors`, `messages`,
  `defaults` and `hint`. Every caught error carries a code from `src/config/errorCodes.mjs`.
- **Exit code:** every command with `status: false` ends with exit code 1 and a code in `errors`
  (before: mostly exit 0 with `error` and `fix` as text). Grading included: every error and every
  FAIL ends with exit 1.
- **Unknown flags** are refused (`CMD-006`); before, they were ignored.
- **Tests:** Jest is replaced by `node --test`. Every case is data, runs the real CLI in its own
  temporary home, and a guard proves nothing changed outside the expected files. Coverage
  thresholds: lines 95, branches 90, functions 95.
- **Dependencies:** only `flowmcp`, `flowmcp-grading` and `better-sqlite3`. `chalk`, `figlet`,
  `inquirer` and the five `geo-*-toolkit` packages are gone; libraries for schemas come from
  `allowed-libraries` only.

### Changed behaviour per command

- **init** asks nothing; `--env-path <file>` names an existing `.env`. No demo schema, no local config.
- **status** shows `schemaFolders` instead of `sources`; health checks only the global config,
  the `.env` and the schema folders (groups and local config no longer count as errors).
- **schemaFolders:** a relative path is read from `~/.flowmcp`; an invalid entry is an error
  (`ENV-021`) instead of being skipped.
- **search:** enum examples are no longer cut to 5; the alias search over `_registry.json` is gone;
  an unreadable `.env` gives the results with note `ENV-019` instead of a crash.
- **list** rebuilds the namespace index every time; **call** no longer writes it. The add-on path
  (`SqliteGtfsRuntime`) in `list` and `call` is gone.
- **Schemas with `routes` instead of `tools`** are reported as `SCH-009` in `messages` with a hint
  to `migrate`, instead of being listed as tools without description.
- **schemas** lists `file` and `ref` per schema only.
- **version:** `name` is the command name from `bin` (`flowmcp`).
- **help** exists as a command (`help`, `help <command>`).
- **catalog generate** groups the tools by the `main.tags` of the schemas (a tool appears under
  each of its tags, untagged tools under `(untagged)`), with the three most frequent namespaces per
  tag. The fixed category list with provider names is gone.
- **validate-catalog** checks spec 4.0.0 catalogs only, including required fields (`CAT-008`) and
  unlisted files under `_lists/` and `providers/` (`CAT-006`, warning).
- **lists** and **selection** read the schema folders (before, they looked under
  `~/.flowmcp/schemas` and found nothing).
- **prompt** reads the prompts that selections name; `prompt add` and `prompt remove` are gone.
- **resource create** without `--yes` only prints the plan; **resource migrate** is removed.
- **migrate** rewrites files only inside allowed folders (`ENV-006`); **migrate-config** resolves
  references without a source across all sources and fails with `MIG-004` when an entry fails.
- **env restore** never overwrites an existing `.env` (`ENV-012`); **env backup/diff/restore**
  never print values; **env doctor** answers in JSON only, without `--print-signups`.
- **cache clear** with an unknown namespace is an error (`CCH-002`); `cache status` reports the
  real file size; broken cache files are named in `messages`.
- **allowlist** answers with `folder`; the hint of `add`/`remove` is `CMD-020` in `messages`.
- **grading deterministic:** a FAIL of the schema is an error (`GDE-007`, namespace `GDE-009`);
  a failed rollup or grading write is an error too. Several schemas with the same tool give the
  warning `GDE-005`. A failed `--only` view fails with `GDE-011`.
- **grading worklist** answers `{ defects, count, target }` instead of a bare array.
- **grading skill:** `emittedAreaSet` is read from `state.json` (before it was always `null`).
- **grading state / doctor:** `nextAction` carries no inner `status`; a failed derivation fails the
  command (`GST-007` to `GST-010`). `nextLoop` separates `openSchemas` and `openAreas`, and its
  commands name only real areas in `--phase`.
- **grading, tool target** (`ns/tool/name`) is resolved through the schemas of the namespace.
- **grading export:** `--on-conflict` is removed; an existing export is never replaced.
- **grading consume, schema mode:** results of the same area and tool are merged into one entry
  (before, each result got the same file name and only the last one stayed).
- **Paths** in every output are shown with `~` for the home folder.

### Kept

- A leading `dev` is still accepted and ignored, and `allowlist add`/`remove` still print the
  install command instead of acting.

### Removed

- `src/task/FlowMcpCli.mjs` and every other internal module path. The CLI has no programmatic
  entry; use the command `flowmcp` or the core package.

## 4.8.x — unreleased changes on the previous structure

### Changed
- Core is pinned to b0a6ae0. The CLI names the resource places once at start
  (`ResourceDatabaseManager.setPlaces( { home, cwd } )`); core no longer reads them itself and
  never creates a missing resource database.
- No file is replaced without a copy. An overwrite through `FsUtils.writeAtomic` /
  `writeGuarded` keeps the old file as `<file>.backup-<NNN>-<UTC>` (hard link, exclusive) and
  writes the new content under a fresh temporary name with `wx`. Something that is not a regular
  file is never replaced (`CLI-030`); a failed backup stops the write (`CLI-031`).
- `resource migrate` moves exclusively: an existing target is kept (`SQL-022`), and an open
  `-wal`/`-shm`/`-journal` next to the source stops the move (`SQL-021`).
- `resource create` builds the database in memory and writes it once with `wx`; no WAL files.
- Handlers are built with the schema `main` and a resources folder. Core passes both to the
  environment manager that schema handler factories receive. The folder is
  `${FLOWMCP_RESOURCES}` when set, otherwise `~/.flowmcp/resources`.
- Route names come from `main.tools`; the handler factory is no longer called a second time
  to discover them, so a failing factory surfaces its coded error instead of empty handlers.
- `private call` passes the resources folder to the pipeline as well.
- Pins: flowmcp-core with the environment manager, flowmcp-grading on the same core,
  geo-osm-toolkit 0.3.0 with the shared geo helpers.

### Fixed
- `call` and `private call` return `messages` on success too. Before, a successful answer carried
  only `content`, so notes and warnings a handler raised (`INFO`, `WARNING`) never reached the
  caller. `call` stores an answer in the HTTP cache only when it has no messages; a cache hit
  therefore answers `messages: []`.
- `call` and `private call` apply a tool's parameter definitions before the handlers run, the same
  zod definitions the MCP path uses (`ParamSchema`): declared `default(...)` values fill omitted
  parameters, and `min`/`max`/`length`/enum are checked. A violation stops the call with `CAL-002`
  (`call`) or `PRV-011` (`private call`), naming every bad parameter. Before, both passed the raw
  JSON to `FlowMCP.fetch`, so handlers saw no defaults and unchecked values; schemas papered over it
  with fallbacks such as `payload.limit || 20`. Only `{{USER_PARAM}}` parameters are checked, a
  given value is passed on unchanged, and an enum whose shared-list token cannot be resolved stays
  unchecked.
- Pins: flowmcp-core 729cd4c (stored resource queries apply declared defaults; answers show the
  home directory as `~` already in core), flowmcp-grading 4ca4cd9 on the same core.
- No output of the CLI carries the home directory any more. `OutputRedaction` is installed at start
  and replaces the home directory with `~` in everything written to stdout and stderr: results,
  hints, progress lines, `init` output, and messages passed through from core, grading, schemas
  and add-ons. Before, hints such as `Check API key(s) in /Users/<name>/.flowmcp/.env` exposed the
  user name to the model that called the tool.
- `grading deterministic` and `grading emit` pass the resources folder to the grading pretest,
  and flowmcp-grading builds handlers without a trial call of the factory; schemas on the
  core environment manager can be graded.
- `call` hints for missing or rejected keys show the env file as `~/...` instead of a full path
  with the user name (`ConfigStore.displayPath`).

### Removed
- `geo-dzt-toolkit` dependency and its entry in the org-internal library list; the add-on is
  archived and no schema requires it any more.

## 4.8.0 — 2026-06-20 (Memos 119 + 128 + 141)

### Added

- Lazy schema-resolution for `call <namespace>/tool/<name>` (Spec-ID): the call now
  consults the prebuilt `.flowmcp/namespace-index.json` and imports ONLY the single
  schema file that owns the tool, instead of importing every configured schema
  (~549) before matching. For a keyless pure-calculation tool this collapses the
  call from ~1.3–1.8 s to ~0.6 s (measured on `geo/tool/geoExtent`). Every other
  FlowMCP consumer that shells to `flowmcp call` benefits — there is no API change.
- **Schema-Persona threading into grading emit** — the emit path now resolves the
  per-namespace Schema-Persona (base + lens) and threads it into the emit substitution
  context, so the persona-required Schema-Areas (`about-namespace`, `namespace-skills`)
  compose instead of deferring. Adds `#resolveSchemaPersona`, `#resolveSchemaPersonaPaths`,
  `#resolveFirstSkill`, and the extended `#buildEmitSubstitutions`.
- **Consume-side writer for namespace-area gradings** — `--consume-scores` now persists the
  persona-required namespace areas (`about-namespace`/`namespace-skills`) under
  `<ns>/<schema>/resources/about/_gradings/`. This was the missing writer behind the
  "0 About graded" symptom; the About-Persona path now works end-to-end (`about:graded`).
- Version-consistency gate in structural validation: a schema declaring a 4.x version
  is now checked to be SHAPED like v4 — no populated v2 `routes` (VERSION-001), no v3
  `skills` (VERSION-002), and at most 8 tools per file (VERSION-003). Because v4 reuses
  the v2 transport, a mis-declared schema otherwise only fails at runtime.
- Perf-guard test for the O(matched) namespace resolver: the deterministic grading run
  compiles only the schema files that declare the target namespace, never the rest.

### Changed (BREAKING)

- The `validate` command was renamed to `schema-check` to make its offline,
  structure-only nature explicit (vs. `grading deterministic`, which also runs the
  live data pretest). The old `validate` name is **removed** — there is no deprecated
  alias (`flowmcp validate` now reports "Unknown command"). The sibling commands
  `validate-catalog`, `validate-lists` and `validate-agent` are unaffected.

### Changed

- `callTool` schema resolution and wire-name matching were extracted into reusable
  helpers (`#resolveSchemasForCall`, `#matchToolInSchemas`, `#resolveSchemaByIndex`).
  A Spec-ID call that misses the index, hits a stale entry, or fails the wire-name
  re-verify falls back transparently to the full scan — behaviour is identical to
  the previous full-scan path, only the import count changes. A `<source>:` prefix
  still scopes resolution to exactly that source (no first-wins). Bare wire-names and
  `flowmcp run`/serve are unaffected (full scan as before).
- Re-pinned `flowmcp-grading` to `2.5.0` (`2974ae8`) for the persona-area emit composition,
  and `geo-dzt-toolkit` to its `getTrails` build.

### Fixed

- A required native library that is installed but fails to load (a missing or
  ABI-mismatched `.node` binding, e.g. better-sqlite3 after a broken build) now reports a
  clear `LIB-BINDING` error that says to rebuild the native module — instead of the
  misleading `LIB-RESOLVE` "library not resolvable / install it" message.
- Empty/whitespace `.env` values for a `requiredServerParam` are now treated as MISSING
  (key-gated, DPT-007) instead of being injected as an empty credential that fired a
  live 401 recorded as a false FAIL. Consistent with how `search`/`list` flag a tool as
  `[disabled: missing KEY]`.

## 4.4.0 — 2026-06-04

### Added

- `grading deterministic <namespace>` (bare namespace) — runs the deterministic grade
  over every schema of the namespace ("one command per namespace") and produces one
  namespace `index.json` rollup + the committable provider-proof `grade.json`.
- The deterministic path is no longer a summary-only sweep: after the data-pretest it
  now writes the full spec structure — the deterministic Area `_gradings/` (via the new
  `DeterministicAreaMapper` + `AreaScorer.writeEntry`, timestamped-additive / NO-OVERWRITE),
  rebuilds the namespace `index.json` (`RebuildIndex`), and projects the provider-proof
  `grade.json` (`ProviderProof`). `--no-save` skips all island writes.
- A tool-addressed grade (`<namespace>/tool/<name>`) writes only that tool's `_gradings/`
  entry; sibling tools are left untouched. Stale `test-N.json` from a higher-count run is
  moved to a reversible `.trash/` (never hard-deleted).

### Dependency

- Pins `flowmcp-grading#v2.3.0` (DeterministicAreaMapper / AreaScorer export, stale-test
  cleanup). Requires the grading tag `v2.3.0` to be published.

## 4.3.0 — 2026-06-04

### Changed

- Version aligned to the Schemas-Spec `4.3` line for traceability — the single-path grading consolidation merged after the `v4.2.0` tag without a version bump.
- `flowmcp-grading` dependency pin moved to `v2.2.0`.

### Added

- `flowmcp grading deterministic <id>` — structural validate + live data pretest (HTTP 200 **and** non-empty); schema read live from `schemaFolders[]`.
- `flowmcp grading non-deterministic <ns|selection>` — LLM scoring via `--emit-prompts` / `--consume-scores`.
- `--no-save` dry-run for grading.

### Removed

- `flowmcp dev test` single-path command (replaced by `grading deterministic`).

## 4.2.0 — 2026-05-31

### Changed

- Version aligned to the Schemas-Spec line (`4.2.0`) for traceability — resolves the prior package.json/tag drift (`0.1.0` vs tag `v4.0.0`).
- `flowmcp-grading` dependency pin moved from a bare commit hash to the `v2.0.0` tag.
- `grading` command area marked **experimental** in the CLI help (surface may change).

## Unreleased — 2026-05-18

### Breaking Changes

- `flowmcp dev grade` Anthropic API codepath removed
- `--mock` flag removed (was buggy: destructured `prompts` instead of `evalPrompts`)
- `ANTHROPIC_API_KEY` env variable no longer required

### Added

- `flowmcp dev grade <schema> --emit-prompts` (Phase 1: writes `prompts.json` + `state.json`)
- `flowmcp dev grade <schema> --consume-scores <path>` (Phase 2: computes the grade from externally produced scores)
- `--workdir <path>` option (default: `proofs/grade-work/`)
- `--reports-dir <path>` option (default: `proofs/grade-reports/`)
- `--on-conflict <skip|abort>` option (default: `skip` — NO-OVERWRITE guarantee)
- Atomic file writes (write-temp + rename) — crash-safe
- Schema hash (sha256) in every grade report
- Creator + harness metadata in the report (`scoringProtocol: "v1"`)
- Timestamps per phase (startedAt, scoredAt, gradedAt, reportedAt)
- Absolute paths in every CLI output

### Companion Skills

- `grade-score-single` (in the memo-toolkit) — standalone single-schema grading
- `grade-score-batch` (in the memo-toolkit) — standalone batch grading with crash recovery

### Migration

`flowmcp dev grade` is now file-mode only. The typical workflow is:

```bash
# Standalone via skill (recommended)
/grade-score-single --schema schemas/mudab/marine-data.mjs

# Or batch
/grade-score-batch --schemas grade-list.txt

# CLI directly (power user)
flowmcp dev grade <schema> --emit-prompts
# ... external grader writes scores.json ...
flowmcp dev grade <schema> --consume-scores <path>/scores.json
```

Details: see `flowmcp-spec/spec/v4.0.0/22-scoring-protocol.md`.

---

## Prior Releases

Earlier releases cover the initial CLI implementation.
