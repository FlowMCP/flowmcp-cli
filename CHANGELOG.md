# Changelog

All notable changes to `flowmcp-cli` are documented here.

## Deferred removals (next major)

Two bridges are **kept on purpose** through the Memo-152 CLI split and are scheduled
for removal with the next major release. They are intentional, not oversights:

- **`dev` prefix shim** (`src/index.mjs`, `isDevPrefix`) — a cosmetic no-op that strips
  a leading `dev` positional so `flowmcp env …` and `flowmcp dev env …` hit the same
  handler. Documented compatibility sugar. *Keep through the split, remove with the next major.*
- **`dev allowlist add`/`remove` deprecation no-op** (`src/commands/AllowlistCommand.mjs`) —
  since folder presence in `allowed-libraries` is the gate and the CLI never
  installs; these subcommands now print the exact `npm install --prefix <path> <lib>`
  command instead of acting. Fresh deprecation UX that users still rely on for the hint.
  *Keep through the split, remove with the next major.*

## Unreleased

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
