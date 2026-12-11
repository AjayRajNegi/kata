description: Implement an approved task.
---

Implement task `S5` to `S6`.

## Before coding

Read:

- `docs/architecture.md`

Read only the documents relevant to the task if some are not applicable.

Treat the approved design documents and task specification as the
source of truth.

Do not redesign the system while implementing the task.
DO NOT test the code, I will do it myself.

## Implementation rules

1. Implement `S5` to `S6`.
2. Do not implement functionality listed as out of scope.
3. Preserve existing behavior outside this task.
4. Do not introduce new dependencies unless the task explicitly
   requires one.
5. Do not silently make product or architectural decisions.
6. DO NOT use the latest prisma orm version, use version 7. 

## Scope

Prefer touching only files identified by the task.

## Verification

If the task cannot be implemented without resolving an ambiguity or
changing an approved design decision, stop and report the issue instead
of inventing a solution.

## Final report

Report:

- Files changed
- Any deviations from the task
- Any unresolved issues

Do not modify the task specification or design documents unless the
task explicitly requires documentation changes.