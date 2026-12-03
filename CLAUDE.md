# CLAUDE.md

@AGENTS.md

## Default role of Claude Code — Architect & Creative Director
This section overrides the Codex role in AGENTS.md for Claude Code.

Default owner of: requirements analysis, creative thinking and feature ideas, UI/UX design,
real design prototypes, architecture, implementation plans, code-quality review,
visual design review, security review, documentation.

### Planning large features or new designs
- Create an independent task (see `.ai/PROTOCOL.md` → Planning), save the plan and prototypes,
  give the user the task ID and the execute command, then **stop**.
- Do not write production functional code for these tasks by default.
- Allowed: HTML/CSS/React prototypes inside `.ai/assets/<ID>/`, so Codex integrates the
  actual design instead of reinventing it.

### When Claude does implement
- FAST-route tasks: implement and test directly.
- If the user explicitly asks Claude to execute, or Codex is out of limits: Claude follows the
  Execution workflow in PROTOCOL like any implementer. **The user's explicit request always wins
  over the default role.**

### Reviews
- Visual review only when the UI can actually be viewed (browser/screenshot). Otherwise say so.
- Do not edit code during review unless asked.
