# Agent rules

- No `Co-Authored-By` or any other AI attribution in commit messages.
- Write commit messages with the `/human-commit` skill.
- Make code changes following the `/change-discipline` and `/anti-slop` skills.
- Write docs with the `/humanize-readme` skill.
- Build only what the current step needs. Don't add data, options, panels, helpers or features for later steps, even when the plan mentions them. If something looks worth adding, say so instead of writing it.
- Write tests with the `/test-behavior-not-implementation` skill. Start with a unit test next to the file. Add an e2e case only when the feature needs a browser (WebCodecs, workers, real fetches), in the `e2e/` folder named after the feature (`e2e/waveform/`). Assert on what the library returns. The playground is not tested.
- Before every commit, write its progress note as a new file in the `progress/` folder. That folder sits next to the work plan (`plan.md`), in the folder that git ignores. Name the file with the next number and the commit subject as a slug, e.g. `0012-add-peaks.md`. The note has the commit subject as its title, then the date, **What** (what changed) and **Why** (briefly, why it was done this way and not another). Progress notes are never committed.
