---
name: todocli-development
description: Use when starting or resuming multi-step coding work tracked with TodoCLI, or handing off unfinished verification and blocked tasks.
license: MIT
---

# Development tracking with TodoCLI

Use the project's configured offline launcher, called `todo-cli` below. Otherwise use an installed TodoCLI 1.2.0 or later. Run `--version` once at session start; keep every writer on the same version. If unavailable, build from the approved local checkout or report the setup blocker. Continue independent authorized work; record that tracking was unavailable. Resolve setup once rather than repeating registry/cache attempts.

Run from the app's root; lists belong to the current directory. Use `--help` for command syntax.

1. Read `--json --show --open` once. On `NOT_FOUND`, create with `--json --create -ig` and confirm both `.todo` and `.todo.lock` are ignored in Git. Preserve invalid data for recovery on `INVALID_DATA`.
2. Reuse matching unfinished tasks. Add only missing agreed steps with `--json --add "text"`; capture `results[0].todo.id`. Split implementation/automated checks from manual acceptance when they can finish independently. Keep unrelated tasks and history.
3. Use full IDs for changes. Complete a task with `--json --done <ID>` after its acceptance criteria are verified. Successful mutation results identify the changed task; refresh the list only when reconciling changed work or recovering uncertain state. Parse stdout as JSON, not terminal tables; use the CLI for writes.
4. Record external blockers with `--json --block <ID> --reason "cause" --next "actor and concrete next action"`. Resume with `--json --reopen <ID>`. A build or mocked test does not complete manual/native acceptance.
5. Check exit codes and structured stderr errors. `BUSY` made no changes: retry after the other writer finishes. An abandoned lock needs its PID checked before manual removal. Other failures require resolving the cause; do not assume partial success or blindly repeat mutations.
6. Hand off changed IDs, verification evidence, and blockers with next actions. Keep TodoCLI as the task-state source; link authoritative project documents for details instead of copying the entire list into plans or reports.
