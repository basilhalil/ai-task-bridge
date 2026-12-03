# PLAN workflow
1. Read `PROJECT.md`; inspect only files related to the request.
2. Clarify requirements; ask the user only about genuinely open decisions.
3. Choose the route. FAST → just do it, no task file.
4. Allocate the next ID; create `.ai/tasks/<ID>.md` from the template (delete unused optional sections).
5. Write an executable plan, acceptance criteria and required tests.
6. Visual work: build a real prototype in `.ai/assets/<ID>/` and document colors, type, spacing,
   components, motion, responsiveness, states, RTL/LTR as relevant.
7. Record branch and base commit (`none` if no Git).
8. Add the index line to `TASKS.md`; set status READY when core requirements are resolved.
9. Give the user the ID and the execute command (`EXECUTE <ID>`). Stop.

When asked for PLAN+RUN / خطط وشغّل, start `npx ai-task-bridge run <ID>` once the plan is READY and report the outcome when it exits. RUN / شغّل <ID> starts the same command for an existing task.
