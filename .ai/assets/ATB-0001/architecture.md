# ATB-0001 — Architecture & UX spec

Author: Claude (Architect) · 2026-12-03 · Status: approved for implementation

## 1. Product shape
- **Distributed product** = templates + a tiny CLI.
- **The protocol works without the CLI.** Agents only read and write markdown. The CLI only installs, updates, checks and reports.
- **CLI:** Node.js, **zero runtime dependencies**, ESM, `engines: node >=22`.
  - Why Node: Codex CLI and most Claude Code users already have it. One codebase covers Windows, Linux and macOS, so there is one test matrix. Separate `install.sh` + `install.ps1` would duplicate logic and tests.
- **Package / bin:** npm package `ai-task-bridge`, bins `ai-task-bridge` and `atb`. Codex must check name availability with `npm view ai-task-bridge` (read-only) and record the result.
- **No network calls, no telemetry, no API keys, no MCP.**
- **Version:** single version for the package and the protocol. The first public release is `2.1.0`.

## 2. Installed layout (in a user's project)
```
AGENTS.md                 # user content + <!-- ai-task-bridge:begin --> block
CLAUDE.md                 # user content + block (contains @AGENTS.md + Claude role)
.ai/
  config.json             # user-owned: {"version","prefix","userLanguage"}
  PROTOCOL.md             # managed: core protocol (always read, ≤ 60 lines)
  protocol/plan.md        # managed: read only on PLAN
  protocol/execute.md     # managed: read only on EXECUTE/FIX/RESUME
  protocol/review.md      # managed: read only on REVIEW
  TASK_TEMPLATE.md        # managed
  PROJECT.md              # user-owned (created once)
  TASKS.md                # generated index (created once, refreshed by `atb status --write`)
  METRICS.md              # user-owned (created once)
  tasks/  assets/         # user-owned
  .atb-manifest.json      # managed: version + sha256 of each managed file as installed
  .gitignore              # contains ".backup/"
  .backup/<timestamp>/    # originals saved before any modification (git-ignored)
```
Rules: **managed** files may be replaced by `update` only if unchanged since install. **User-owned** files are created if missing and never overwritten.

## 3. Marker blocks
```
<!-- ai-task-bridge:begin v=2.1.0 — managed block, edit outside it -->
...
<!-- ai-task-bridge:end -->
```
- **File missing:** create it with the block only.
- **File exists, no markers:** append a blank line + the block at the end. Preserve existing bytes, BOM and line-ending style (CRLF/LF).
- **Exactly one valid pair:** replace only the content between the markers.
- **Unmatched, nested or more than one pair:** **abort, change nothing**, print the line numbers.
- **CLAUDE.md:** if `@AGENTS.md` already appears outside the block, the block omits its own import line. `doctor` warns about duplicate imports.
- **Migration from v2.0** (marker-less files such as this repo's): there is no automatic detection. `docs/migration.md` explains the manual steps.

## 4. Safety algorithm (init / update)
1. Resolve the target dir (`--dir`, default cwd). Refuse to run in the user's home directory or a filesystem root.
2. Build a **plan** (a list of create / append-block / replace-block / replace-managed / skip-conflict actions) without touching disk.
3. Print the plan. Ask for confirmation in a TTY. In a non-TTY, `--yes` is required; without it the CLI prints the plan and exits 2.
4. `--dry-run` prints the plan and exits 0.
5. Back up every file that will change to `.ai/.backup/<UTC timestamp>/`.
6. Write atomically (temp file in the same dir, then rename).
7. For a managed file whose current sha256 ≠ the manifest hash: do not overwrite. Write `<file>.atb-new` and report a conflict (exit 3).
8. Never delete user files. `uninstall` is out of scope.
9. If the target is a Git repo and the files are git-ignored: warn (`git check-ignore`, only if git is on PATH).

## 5. CLI commands
| Command | Purpose | Exit codes |
|---|---|---|
| `atb init [--prefix X] [--lang ar\|en\|…] [--dir D] [--dry-run] [--yes]` | First install | 0 ok · 1 error · 2 needs confirmation · 3 conflict |
| `atb update [--dry-run] [--yes]` | Upgrade managed files and blocks | same |
| `atb doctor [--budget]` | Validate the installation (§6) | 0 ok / warnings only · 1 errors |
| `atb status [--write]` | Print tasks from front matter; `--write` regenerates `TASKS.md` | 0 / 1 |
| `atb --version`, `atb help` | | 0 |

**Prefix default:** uppercase letters from the folder name, 2–5 chars (e.g. `ai-task-bridge` → `ATB`), validated as `^[A-Z][A-Z0-9]{1,5}$`. **Language default:** `en`.

### Terminal UX mockup
```
$ npx ai-task-bridge init
AI Task Bridge 2.1.0 — install into D:\My App

  create   .ai/config.json        (prefix MYA, language en)
  create   .ai/PROTOCOL.md  .ai/protocol/*  .ai/TASK_TEMPLATE.md
  create   .ai/PROJECT.md  .ai/TASKS.md  .ai/METRICS.md
  append   AGENTS.md              (existing file kept, block added at end)
  create   CLAUDE.md

Backup → .ai/.backup/20261203T211000Z/
Proceed? [y/N] y
✔ Installed. Next:
  1. Ask Claude:  "Fill .ai/PROJECT.md from this repo"   (one time)
  2. Plan:        "PLAN: <feature>"   →  Claude gives you MYA-0001
  3. Execute:     "EXECUTE MYA-0001"  in Codex
```
Output stays plain ASCII-safe (✔ falls back to `OK` when the terminal is not UTF-8). Colors only on a TTY and only when `NO_COLOR` is unset.

## 6. doctor checks
Errors: missing required files · broken/duplicate markers · invalid `config.json` · duplicate task IDs · invalid front matter `status`/`route` · secret patterns in `.ai/**` and the blocks (`sk-…`, `ghp_…`, `AKIA…`, `-----BEGIN … PRIVATE KEY-----`, `xox[bp]-…`). Matches are reported by file:line with the value masked.
Warnings: `TASKS.md` drift from front matter · stale `active_agent` (> 24 h) · git-ignored shared files · no Git repo · version mismatch between manifest and package · always-loaded budget > 8 KB (`--budget` turns this into an error) · duplicate `@AGENTS.md` imports.

## 7. Source layout (this repo)
```
bin/atb.js            # arg parsing, dispatch
src/plan.js           # builds action plan (pure)
src/apply.js          # backup + atomic write
src/blocks.js         # marker parse/merge (pure)
src/manifest.js       # hashing, manifest IO
src/frontmatter.js    # flat key:value parser (pure)
src/doctor.js  src/status.js  src/prefix.js  src/term.js
templates/            # exactly what gets installed (source of the product)
test/unit/*.test.js   test/integration/*.test.js   test/fixtures/
docs/  examples/  .github/
```
- **Dogfooding:** this repo's own `AGENTS.md`, `CLAUDE.md` and `.ai/` are an *instance* of the product and are kept separate from `templates/`. At the end, migrate them to v2.1 and run `node bin/atb.js update --dry-run` and `doctor` on the repo itself. CI repeats this.

## 8. Tests
- **Runner:** `node:test` + `node:assert` (no dependencies). Run with `npm test`.
- **Unit tests:** blocks (create/append/replace/abort cases, CRLF, BOM) · frontmatter · prefix derivation · manifest hashing · secret masking.
- **Integration tests** on temp dirs. Fixtures:
  1. empty project
  2. existing AGENTS.md only
  3. existing CLAUDE.md with its own `@AGENTS.md`
  4. both files with CRLF + BOM
  5. a previous-version install
  6. a locally modified managed file (expects `.atb-new` + exit 3)
  7. broken markers (expects abort, zero bytes changed)
  8. a path with spaces **and** Arabic characters
  9. a non-TTY run without `--yes` (exit 2, no changes)
- **Invariants:** `init` twice → the second run plans no changes (idempotent) · user text outside blocks is byte-identical after `init`/`update` · backups exist for every changed file.
- **CI** (`.github/workflows/ci.yml`): matrix {ubuntu, macos, windows} × node {22, 24}. Steps: `npm test` → `node bin/atb.js doctor --budget` on the repo → `npm pack --dry-run` to check the shipped file list.

## 9. Docs (short, task-focused)
- `README.md` (English) and `README.ar.md` (Arabic), covering: what it is, a 3-step quickstart, a commands table, FAQ links.
- `docs/quickstart.md`, `docs/protocol.md` (the human explanation of routes and commands), `docs/migration.md` (v2.0 → v2.1), `docs/evaluation.md` (metrics and scenario), `docs/credits.md` (prior art and licenses).
- Repo files: `LICENSE` (MIT), `CHANGELOG.md` (Keep a Changelog), `CONTRIBUTING.md` (contributors use the protocol), `SECURITY.md`, `CODE_OF_CONDUCT.md`.
- `.github/ISSUE_TEMPLATE/` (bug, feature) and `pull_request_template.md`.

## 10. Release (prepared only, executed later with user approval)
- `.github/workflows/release.yml`: on tag `v*`, run tests, then `npm publish --provenance` via npm trusted publishing (OIDC, no long-lived token stored in the repo).
- **Prepared but not executed:** repo creation, `git push`, tag push and npm publish. Each needs explicit user approval. This is a separate later task.

## 11. Optional, out of scope for 2.1.0
- Claude Code slash commands / Codex skills for `PLAN/EXECUTE/...`. Natural language already works; revisit after metrics.
- Claude delegating to Codex through `codex exec` from the shell. This conflicts with the one-writer rule, so it would need its own design.
- Thin `install.sh` / `install.ps1` wrappers, and a standalone binary for users without Node.
