# Agent rules

- No `Co-Authored-By` or any other AI attribution in commit messages.
- Write commit messages with the `/human-commit` skill.
- Make code changes following the `/change-discipline` and `/anti-slop` skills.
- Write docs with the `/humanize-readme` skill.
- Before every commit, write its progress note as a new file in the `progress/` folder. That folder sits next to the work plan (`plan.md`), in the folder that git ignores. Name the file with the next number and the commit subject as a slug, e.g. `0012-add-peaks.md`. The note has the commit subject as its title, then the date, **What** (what changed) and **Why** (briefly, why it was done this way and not another). Progress notes are never committed.
