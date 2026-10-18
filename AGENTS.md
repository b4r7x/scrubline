# Agent rules

- No `Co-Authored-By` or any other AI attribution in commit messages.
- Write commit messages with the `/human-commit` skill.
- Make code changes following the `/change-discipline` and `/anti-slop` skills.
- Write docs with the `/humanize-readme` skill.
- Comments follow `/anti-slop`. What `scrubline`, `scrubline/element` and `scrubline/react` export gets a `/** */` doc like other libraries write them: what it does, `@default` where the type doesn't show it, no `@param` or `@returns` that repeat the types. Elsewhere, only a one-line `//` for what the code can't tell; what a change does and why goes in its progress note.
- Build only what the current step needs. Don't add data, options, panels, helpers or features for later steps, even when the plan mentions them. If something looks worth adding, say so instead of writing it.
- Write tests with the `/test-behavior-not-implementation` skill and follow `docs/testing.md`.
- Before every commit, write its progress note as a new file in the `progress/` folder. That folder sits next to the work plan (`plan.md`), in the folder that git ignores. Name the file with the next number and the commit subject as a slug, e.g. `0012-add-peaks.md`. The note has the commit subject as its title, then the date, **What** (what changed) and **Why** (briefly, why it was done this way and not another). Progress notes are never committed.
