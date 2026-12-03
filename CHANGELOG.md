# Changelog

## [2.2.0] - Unreleased

### Added

- Cross-platform Node.js installer with managed blocks, dry runs, backups, and hash-guarded updates.
- Task index generation, diagnostics, and a context budget check.
- Optional `atb run` mode for sequential implementation, review and fixes using the Codex and Claude Code CLIs.
- Agent timeouts, fix round limits, CRITICAL approval stops, and local run logs and metrics.
- Bilingual quickstart, migration instructions, and release workflows.
- Live auto-run activity, checkpoints, heartbeats, and `atb status` output for active steps.
- Configurable Claude verification commands and background runs initiated from Claude Code.

### Changed

- Split the core protocol from workflow details and moved task metadata to flat YAML front matter.
- Auto-run hands off uncommitted changes for review and leaves commits to the user.
- Dry runs omit backup announcements, and installs explain the `ATB` prefix fallback for folder names without Latin letters.
