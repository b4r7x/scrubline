# Releasing

`.github/workflows/release.yml` publishes the package to npm. It runs only when you start it, and only from `main`. A check in the workflow can't enforce that, because a run uses the workflow file of the branch it starts from, and the copy there can drop the check. So the job uses the GitHub environment `npm`: GitHub checks its deployment-branch rule against the run's ref before the job runs, and the npm token is a secret of that environment. The workflow installs from the lockfile, runs `pnpm typecheck` and the Node tests, and packs the tarball with `pnpm pack`. Then it checks that tarball: every path in its `exports` is a file in `dist/`, and publint and attw (`--profile esm-only`) pass. `npm publish` uploads that same file, with provenance.

The tarball has to come from pnpm. `exports` in `package.json` points at `src/`, and only pnpm swaps in `publishConfig.exports` when it packs. `npm publish` from the checkout would ship `exports` that point at files the package doesn't have. publint reads `publishConfig` the way pnpm does, so it doesn't catch that, and the workflow checks `exports` itself.

The `dry_run` input is on by default. A dry run does every step, and `npm publish` gets `--dry-run`: it prints the file list and stops there. It doesn't log in to npm or make the provenance, so the first real publish is the first test of both.

Provenance needs the repository on GitHub to be public and to be the one `repository` in `package.json` names, `github.com/b4r7x/scrubline`.

## The `npm` environment

Create it once, before the first run. A run that names an environment that doesn't exist creates it, with no rules and no secrets.

```
gh api -X PUT repos/b4r7x/scrubline/environments/npm \
  -F 'deployment_branch_policy[protected_branches]=false' \
  -F 'deployment_branch_policy[custom_branch_policies]=true'
gh api -X POST repos/b4r7x/scrubline/environments/npm/deployment-branch-policies \
  -f name=main -f type=branch
```

The first command creates the environment and lets only branches that match a rule deploy to it. The second adds the one rule, `main`. On GitHub Free, environments work only in public repositories, which provenance needs anyway.

## The first publish

npm adds a trusted publisher only to a package that already exists, so 0.1.0 goes out with a token. npm ends direct publishing with a token in January 2027, so this works until then.

1. On npmjs.com, open Access Tokens and generate a granular token:
   - Permissions: Read and write (publish and stage). A stage-only token can't run `npm publish`.
   - Packages: All Packages. The package doesn't exist yet, so you can't pick it.
   - Bypass two-factor authentication: only if your account asks for a code when you publish. The workflow can't type one.
   - Expiration: Custom, tomorrow.
2. Run `gh secret set NPM_TOKEN --env npm` and paste the token.
3. Check that CI passed on the commit at the head of `main`: `gh run list --workflow ci.yml --branch main --limit 1` shows a ✓, and its title is that commit's subject.
4. Run `gh workflow run release.yml --ref main`, then `gh run watch`. That's the dry run: read the file list in the publish step.
5. Run `gh workflow run release.yml --ref main -f dry_run=false`, then `gh run watch`. npm ends the publish step with "Your package is being processed and may take a few minutes to become available." The version isn't in the registry yet: 0.1.0 ([the run](https://github.com/b4r7x/scrubline/actions/runs/49155101671), 2026-12-13) showed up about 100 seconds later, and `npm view` answered 404 until then.
6. `npm view scrubline` shows 0.1.0, and `npm view scrubline@0.1.0 dist.attestations` shows `predicateType: 'https://slsa.dev/provenance/v1'`. The package page on npmjs.com shows the provenance, with a link to the workflow run. Don't install the package or fetch its tarball before `npm view` shows the version: a request for the tarball's URL that comes too early gets a 404, and npm's CDN keeps that 404 for 5 minutes (`cache-control: public, max-age=300`). Install with `--prefer-online`, so npm asks the registry again instead of using what it cached on an earlier try.
7. Run `gh secret delete NPM_TOKEN --env npm`, and revoke the token under Access Tokens on npmjs.com.
8. Tag the commit the run published (`gh run view <run-id> --json headSha`) and make the GitHub release:

   ```
   git tag scrubline@0.1.0 <commit>
   git push origin scrubline@0.1.0
   gh release create scrubline@0.1.0 --title "scrubline 0.1.0" --notes "<what's in it>"
   ```

The first publish also made a public version `0.0.0-stage`, whose description reads "Temporary package placeholder for staged publishing". npm creates it on a package's first publish, even from a plain `npm publish`, and it doesn't affect later releases. It can be removed within 72 hours of the publish with `npm unpublish scrubline@0.0.0-stage --otp=<code>`, run from a folder outside the checkout, since npm refuses to run where `devEngines` names pnpm.

A run that fails before the publish step publishes nothing. Fix the cause on `main` and start it again. npm takes each version only once, so a fix after a publish needs a new version.

## Trusted publishing, before the next release

From the second release on, npm checks the publish against the workflow's identity from GitHub (OIDC), and there's no token to store.

1. Raise `version` in `package.json` on `main`.
2. On npmjs.com, open the package's Settings, then Trusted publishing, and add GitHub Actions: user `b4r7x`, repository `scrubline`, workflow `release.yml`, environment `npm`. The trusted publisher has no field for a branch, so the environment is what keeps the publish on `main`. Under allowed actions, tick `npm publish`. Without it, a new configuration allows only `npm stage publish`.
3. Do step 2 just before the release. A configuration that no publish uses within 2 days expires, and then it has to be deleted and added again.
4. In `release.yml`, delete the `NODE_AUTH_TOKEN` line from the publish step. npm finds the OIDC token on its own from 11.5.1 on, and the workflow's Node 24.24.0 comes with npm 11.21.3.
5. Check CI, dry run, publish, check and tag as in steps 3, 4, 5, 6 and 8 of the first publish.
6. Once that publish works, set Publishing access in the package's settings to "Require two-factor authentication and disallow tokens".

The trusted publisher names the workflow file and the environment, so renaming either breaks the publish until you change the setting too.
