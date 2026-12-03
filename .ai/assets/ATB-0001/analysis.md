# ATB-0001 — Analysis: weaknesses, prior art, success metrics

Author: Claude (Architect) · 2026-12-03

## 1. Weaknesses of the current protocol (v2.0, as installed in this repo)

| # | Weakness | Impact | v2.1 fix |
|---|---|---|---|
| W1 | Project-specific values (prefix `ATB`, Arabic user language) are hard-coded in `AGENTS.md` / `PROJECT.md`. | Not reusable; every install needs manual edits. | `.ai/config.json` holds `prefix`, `userLanguage`, `version`. Templates refer to it. |
| W2 | `PROTOCOL.md` (~120 lines) is meant to be read every session, even for FAST tasks. | Wasted context/tokens on every start. | Split: a **core** protocol (≤ 60 lines, always read) + per-command workflow files read only when that command runs (`.ai/protocol/plan.md`, `execute.md`, `review.md`). |
| W3 | Task metadata (status, route, agents) lives in a markdown table **and** is duplicated in `TASKS.md`. | The index drifts from task files; tools cannot parse it reliably. | Task metadata goes in simple YAML front matter (flat `key: value`). `TASKS.md` becomes a generated index (`atb status --write`); task files stay the source of truth. |
| W4 | The task template has 27 sections even for small work. | Empty sections cost tokens and give agents nothing. | Two tiers: **required core** sections + **optional** sections that are deleted when unused. FAST tasks don't need a task file. |
| W5 | The `Active Agent` lock has no timestamp; a session that hits its limit leaves a lock that never clears. | Deadlock, or agents ignoring the lock. | `active_agent: Codex@2026-12-03T21:10Z`. A lock older than 24 h, or one the user says is dead, may be taken over on RESUME. The takeover is noted in the checkpoint. |
| W6 | No machine check. Broken links, duplicate IDs, invalid statuses or a secret pasted into a task file go unnoticed. | Silent decay of the shared memory. | `atb doctor`: validates structure, front matter, IDs, index drift, stale locks, `.gitignore` exclusions, secret patterns and the context budget. |
| W7 | No installer. Merging into an existing `AGENTS.md`/`CLAUDE.md` is manual and risky. | High adoption friction; users can lose instructions. | Cross-platform CLI with marker blocks, backups, dry-run and hash-based safe updates (see `architecture.md`). |
| W8 | No upgrade path or version tracking. | Users can't take protocol improvements without overwriting their edits. | Version and file hashes are tracked in `.ai/.atb-manifest.json`. `update` replaces only untouched managed files. Locally edited files get a `*.atb-new` next to them. |
| W9 | Task ID collisions are possible when two branches each plan a task. | Two different tasks share one ID. | IDs are allocated only by the planner from max(index, files)+1. `doctor` flags duplicates, and the rule is to renumber the later one. |
| W10 | The "no Git" case is undefined (this repo has no Git yet). | Branch/Base Commit fields have no defined value. | Write `branch: none`, `base_commit: none`. `doctor` warns, and the execute workflow says to suggest `git init`. |
| W11 | Success can't be measured: METRICS.md has columns but no method. | No evidence the protocol actually saves effort. | Define metrics and an evaluation scenario (§3). |

What stays the same, because it works: one file per task, routes, Arabic/English commands, checkpoints, the "verify code, not docs" rule, and roles as defaults.

## 2. Prior art (studied for ideas only, no code copied)

| Project | License (verify before quoting) | Idea we adopt | What we avoid |
|---|---|---|---|
| AGENTS.md open format (agents.md) | open format | Single shared instruction file read natively by Codex; Claude imports it. | — |
| GitHub Spec Kit (`github/spec-kit`) | MIT | Spec → plan → tasks phases and an explicit spec file per feature. | Heavy multi-file spec ceremony for every change. |
| BMAD-METHOD | MIT + trademark notice on "BMad" names | Role personas (architect / dev / reviewer) passing artifacts. | Many agent personas and long prompts that cost a lot of context. We don't use their names. |
| Claude Task Master (`eyaltoledano/claude-task-master`) | MIT + **Commons Clause** (not OSI open source) | Task IDs, dependency/status tracking, "next task" command. | Their API-key / MCP dependency. We copy no code or text: Commons Clause limits reuse. |
| agentsync / agentlink / rulesync / agentscribe | mostly MIT | One source of truth for instructions; drift linting in CI. | Symlinks (break on Windows without admin rights). We use `@AGENTS.md` imports instead. |
| TStansel/handoff, passoff | check each LICENSE | Structured handoff document; optional pointer block injected into AGENTS.md/CLAUDE.md. | A separate handoff file per event. Our checkpoint lives inside the task file. |
| agent-work-mem, ContextRelay, Brigade | check each LICENSE | File-based ledger as shared memory; the planner/implementer split; per-harness folders. | Always-on logs that grow without bound. |

Licensing rule for this repo: ideas and general patterns only. No copied code, templates or prose. Every project that inspired a design choice is credited in `docs/credits.md`.

## 3. Measuring success

**Primary (measured per task in `METRICS.md`, real values only):**
1. **Handoff success rate:** share of tasks the second agent completed without asking the user to re-explain anything already in the task file. Target: ≥ 80 %.
2. **Resume success rate:** share of RESUME events that continued without redoing finished work, checked against the checkpoint and the diff. Target: ≥ 90 %.
3. **Rework rounds:** CHANGES_REQUESTED cycles per STANDARD/DESIGN task. Target: ≤ 1 on average.
4. **First-pass test pass rate:** required tests green on the implementer's first TESTED claim.

**Secondary:**
- **Always-loaded context size:** bytes of AGENTS block + CLAUDE block + core protocol, enforced in CI by `doctor --budget` (target ≤ 8 KB).
- **Usage:** recorded only when the tool shows it (Claude Code `/cost` or usage display, Codex `/status`). Never estimated.
- **Install friction:** time from a clean folder to the first planned task. Target: < 2 min using the quickstart.
- **Adoption** (after release): installs, issues, stars. These are context, not proof of value.

**Evaluation scenario (`docs/evaluation.md`):** run one small sample feature three ways: (a) Claude alone, (b) Codex alone, (c) the protocol with Claude planning and Codex executing, including a forced RESUME mid-task. Compare rework rounds, test pass rate and handoff questions.
