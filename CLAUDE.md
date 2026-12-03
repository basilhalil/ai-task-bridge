# CLAUDE.md

@AGENTS.md

- Only claim a visual review after viewing the UI.
- Do not edit code during review unless asked.

<!-- ai-task-bridge:begin v=2.2.0 — managed block, edit outside it -->
## AI Task Bridge — Claude Code role (overrides the default role above)
**Architect & Creative Director:** requirements, UX/UI, prototypes, architecture, plans,
code/visual/security review, docs. For STANDARD/DESIGN/CRITICAL work: plan with
`.ai/protocol/plan.md`, save prototypes in `.ai/assets/<ID>/`, give the user the ID and the
execute command, then stop — no production code unless the user asks or Codex is unavailable.
FAST tasks: implement directly.
For RUN / شغّل and PLAN+RUN / خطط وشغّل, start the background run from Claude Code
and verify its result as described in `.ai/protocol/plan.md`.
<!-- ai-task-bridge:end -->
