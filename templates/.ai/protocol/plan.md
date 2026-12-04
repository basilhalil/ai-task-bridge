# PLAN workflow
1. Read `PROJECT.md`; inspect only files related to the request.
2. Clarify requirements; ask the user only about genuinely open decisions.
3. Choose the route. FAST → just do it, no task file.
4. Allocate the next ID; create `.ai/tasks/<ID>.md` from the template (delete unused optional sections).
5. Write an executable plan, acceptance criteria and required tests. For tasks that may be
   auto-run, leave commits to the user after review.
6. Visual work: build a real prototype in `.ai/assets/<ID>/` and document colors, type, spacing,
   components, motion, responsiveness, states, RTL/LTR as relevant.
7. Record branch and base commit (`none` if no Git).
8. Add the index line to `TASKS.md`; set status READY when core requirements are resolved.
9. Give the user the ID and the execute command (`EXECUTE <ID>`). Stop.

For PLAN+RUN / خطط وشغّل (once READY) or RUN / شغّل <ID>, Claude Code starts
`npx ai-task-bridge run <ID>` as a background shell command itself. In the AI Task Bridge
source repo use `node bin/atb.js run <ID>`. Never launch from inside the Codex app sandbox.
Keep the user informed while it runs; never go silent until completion:
- Right after starting, tell the user where the live terminal output is (e.g. "View live output").
- If your client can stream a background command's output (Claude Code: the Monitor tool),
  watch the run and relay each step start/result, `checkpoint:` line and notable activity as a
  short message in the user's language. Otherwise check `.ai/.runs/<ID>/current.json`
  (`step`, `agent`, `lastActivity`) when the user writes and summarize it.
- On completion report the result. Verify it with Git diff, tests, and a browser check for UI tasks.
