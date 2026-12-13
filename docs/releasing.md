# Releasing

`.github/workflows/release.yml` publishes the package to npm. It runs only when you start it, and only from `main`. It installs from the lockfile, runs `pnpm typecheck` and the Node tests, and packs the tarball with `pnpm pack`. Then it checks that tarball: every path in its `exports` is a file in `dist/`, and publint and attw (`--profile esm-only`) pass. `npm publish` uploads that same file, with provenance.

The tarball has to come from pnpm. `exports` in `package.json` points at `src/`, and only pnpm swaps in `publishConfig.exports` when it packs. `npm publish` from the checkout would ship `exports` that point at files the package doesn't have. publint reads `publishConfig` the way pnpm does, so it doesn't catch that, and the workflow checks `exports` itself.

The `dry_run` input is on by default. A dry run does every step, and `npm publish` gets `--dry-run`: it prints the file list and stops there. It doesn't log in to npm or make the provenance, so the first real publish is the first test of both.

Provenance needs the repository on GitHub to be public and to be the one `repository` in `package.json` names, `github.com/b4r7x/scrubline`.

## The first publish

npm adds a trusted publisher only to a package that already exists, so 0.1.0 goes out with a token. npm ends direct publishing with a token in January 2027, so this works until then.

1. On npmjs.com, open Access Tokens and generate a granular token:
   - Permissions: Read and write (publish and stage). A stage-only token can't run `npm publish`.
   - Packages: All Packages. The package doesn't exist yet, so you can't pick it.
   - Bypass two-factor authentication: only if your account asks for a code when you publish. The workflow can't type one.
   - Expiration: Custom, tomorrow.
2. Run `gh secret set NPM_TOKEN` and paste the token.
3. Run `gh workflow run release.yml --ref main`, then `gh run watch`. That's the dry run: read the file list in the publish step.
4. Run `gh workflow run release.yml --ref main -f dry_run=false`, then `gh run watch`.
5. `npm view scrubline` shows 0.1.0, and `npm view scrubline@0.1.0 dist.attestations` shows `predicateType: 'https://slsa.dev/provenance/v1'`. The package page on npmjs.com shows the provenance, with a link to the workflow run.
6. Run `gh secret delete NPM_TOKEN`, and revoke the token under Access Tokens on npmjs.com.
7. Tag the commit the run published (`gh run view <run-id> --json headSha`) and make the GitHub release:

   ```
   git tag scrubline@0.1.0 <commit>
   git push origin scrubline@0.1.0
   gh release create scrubline@0.1.0 --title "scrubline 0.1.0" --notes "<what's in it>"
   ```

A run that fails before the publish step publishes nothing. Fix the cause on `main` and start it again. npm takes each version only once, so a fix after a publish needs a new version.

## Trusted publishing, before the next release

From the second release on, npm checks the publish against the workflow's identity from GitHub (OIDC), and there's no token to store.

1. Raise `version` in `package.json` on `main`.
2. On npmjs.com, open the package's Settings, then Trusted publishing, and add GitHub Actions: user `b4r7x`, repository `scrubline`, workflow `release.yml`, no environment. Under allowed actions, tick `npm publish`. Without it, a new configuration allows only `npm stage publish`.
3. Do step 2 just before the release. A configuration that no publish uses within 2 days expires, and then it has to be deleted and added again.
4. In `release.yml`, delete the `NODE_AUTH_TOKEN` line from the publish step. npm finds the OIDC token on its own from 11.5.1 on, and the workflow's Node 24.24.0 comes with npm 11.21.3.
5. Dry run, publish, check and tag as in steps 3, 4, 5 and 7 of the first publish.
6. Once that publish works, set Publishing access in the package's settings to "Require two-factor authentication and disallow tokens".

The trusted publisher names the workflow file, so renaming `release.yml` breaks the publish until you change the setting too.
