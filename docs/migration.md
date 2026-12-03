# Migrate from v2.0 to v2.1

1. Save a local snapshot. Pause edits by other assistants. Compare the old root instructions and protocol with the v2.1 templates. Move project-specific rules to `.ai/PROJECT.md` or to text outside the managed blocks.
2. Move old copies of `.ai/PROTOCOL.md` and `.ai/TASK_TEMPLATE.md` outside the active layout after saving them. Replace duplicated v2.0 instructions in `AGENTS.md` and `CLAUDE.md` with their v2.1 managed blocks by running `atb init --dry-run`, then reviewing and applying `atb init` with your existing `--prefix` and `--lang`. Keep a single Claude `@AGENTS.md` import.
3. Convert each task's metadata table to flat YAML front matter using `.ai/TASK_TEMPLATE.md`. Keep the task body and checkpoint. Run `atb status --write`, `atb doctor --budget` and `atb update --dry-run`. The final command should report no changes.

The CLI treats pre-existing managed files without a known hash as conflicts when they differ from the template. Compare the candidate before adopting it.
