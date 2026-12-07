# Dev Container Configuration Evaluation

## Summary

The host layout, lifecycle scripts and host-side validation are in place and checked on this machine
(2026-12-03). The project uses one layout: the project root `/Users/Shared/Projects2/praxis-kit`
holds `.devcontainer/`, `.vscode/`, `CLAUDE.md` and the `repo/` checkout, and VS Code opens the
root. What remains is machine-level: a real rebuild under Rancher Desktop, then clean-volume
testing.

## Implementation Status

- Workspace layout: **resolved** — open the project root; `devcontainer.json` exists only in
  `<root>/.devcontainer`, so `localWorkspaceFolder` always resolves to the root
- Host lifecycle files: **resolved** — `initialize.sh`, `post-create.sh` and `devcontainer.json`
  exist in `<root>/.devcontainer` (one authoritative copy)
- `postCreateCommand` path: **fixed** — now runs the read-only in-container copy at
  `repo/.devcontainer/post-create.sh`; the old path was not mounted in the container
- Host-source validation: **verified** — `initialize.sh` passes against the current host
- Tarball validation: **retired** — `universal-slots` installs from npm (0.4.0) since 2026-12-06;
  the `initialize.sh` / `post-create.sh` tarball checks should be removed
- Corepack: **fixed** — `post-create.sh` no longer re-runs an unprivileged `corepack enable`; it
  runs `corepack install` from `packageManager`
- React and Vue Playwright coverage: **resolved** — both use the same catalog-pinned Playwright on
  Chromium, so one install covers both
- Rancher/Lima setup: **verified** — context `rancher-desktop`, engine 29.9.2; `/Users/Shared/tmp`
  is visible and writable in a container
- Clean rebuild and volume ownership: **pending** Docker/Rancher access
- Resource guidance: documented; no container limit imposed
- Absolute tarball dependency: **resolved** — replaced by the npm release on 2026-12-06

## Resolved Findings

1. **Workspace layout.** The parent layout is the only one: `.devcontainer/` is not present inside
   the checkout on the host (`repo/.devcontainer` is an empty mount point), so opening `repo/` alone
   finds no configuration. [devcontainer.md](./devcontainer.md) states which folder to open.
2. **Host lifecycle files.** All three are present at `<root>/.devcontainer`. `initializeCommand`
   runs on the host from that path. `postCreateCommand` used
   `${localWorkspaceFolder}/.devcontainer/post-create.sh`, which is not mounted in the container. It
   now uses `${localWorkspaceFolder}/repo/.devcontainer/post-create.sh`.
3. **Sibling host sources.** `<root>/.vscode`, `<root>/CLAUDE.md`, `Projects2/bin/repo-tools.sh` and
   `~/.gitignore_global` all exist. `initialize.sh` creates `.vscode` and `/Users/Shared/tmp` when
   absent and fails with a path-specific error for everything else.
4. **Tarball validation.** `initialize.sh` read `package/package.json` from the tarball and failed
   unless it was `universal-slots@0.2.0`. Retired on 2026-12-06: manifests now take
   `universal-slots` from the catalog (`^0.4.0`, from npm), so the check should be removed.
5. **Rancher and bind mounts.** Verified 2026-12-03: `docker context show` reports
   `rancher-desktop`, and `docker run --rm -v /Users/Shared/tmp:/Users/Shared/tmp alpine` can list
   and write to the directory.
6. **Playwright.** `@playwright/experimental-ct-react` and `-ct-vue` both come from the catalog
   (`^1.62.1`, locked to 1.62.1) and both configs use only the `chromium` project. One
   `--only-shell chromium` install via either package serves both.

## Open Findings

### 7. Volume ownership and Corepack need a clean rebuild

`onCreateCommand` chowns the pnpm, Playwright and `node_modules` volumes, runs
`sudo corepack enable` and marks the checkout as a safe directory. To confirm it works from empty
volumes:

- Remove the `praxis-kit-pnpm-store`, `praxis-kit-playwright-cache` and `praxis-kit-node-modules-*`
  volumes, then rebuild.
- Check that every `[post-create]` stage reports `OK`.
- Confirm `node --version`, `pnpm --version` (12.3.4) and a Git command that writes, such as
  `git status`, run without safe-directory errors.

### 8. Resource requirements remain host-dependent

No container memory limit is set. Broad linting can use 8 GB or more of Node heap. Use 4 GB as the
minimum for editing and 8 GB or more for full verification and Playwright. Run heavy tasks one at a
time on constrained machines. Add a container limit only after you have tested how Rancher Desktop
handles one.

### 9. Uncommitted documentation

`docs/devcontainer.md` and this file are untracked, and `docs/index.md` has a one-line link to the
guide. Commit these three together. The Dev Container configuration itself lives outside the
repository by design and is not committed.

## Configuration Strengths

- Node 24 matches the repository's stated CI/toolchain direction.
- Debian 12 is compatible with the repository image and native dependencies.
- Features avoid unnecessary custom Dockerfile dependencies.
- The repository checkout is mounted at the same absolute path inside and outside the container.
- Linux `node_modules` is isolated from host-native dependencies using a named volume.
- The pnpm store is shared through a stable named volume.
- `/Users/Shared/tmp` is mounted in place, not over container `/tmp`, and is writable for packing
  local builds to test through the `.pnpmfile.cjs` override.
- Editor state, utility scripts, setup scripts, Claude documentation, and global Git ignores are
  mounted read-only where appropriate.
- The remote user is `node`, matching ownership for Linux dependency files.
- Git safe-directory and Corepack setup are handled during container creation.
- VS Code settings establish pnpm/TypeScript/ESLint/Prettier integration.

## Remaining Order

1. ~~Choose a consistent workspace layout~~ — done (open the project root).
2. ~~Add and verify the lifecycle scripts and `.devcontainer` host layout~~ — done.
3. ~~Validate every bind-mount source and the tarball manifest before Docker starts~~ — done.
4. ~~Verify the Rancher Desktop context and Lima mount on the host~~ — done.
5. Rebuild from empty pnpm, Playwright and `node_modules` volumes; confirm every post-create stage
   (finding 7).
6. ~~Replace the absolute tarball dependency with a workspace or registry package~~ — done
   (`universal-slots@^0.4.0` from npm).

## Clean-Setup Checklist

Before rebuilding:

```sh
test -f /Users/Shared/Projects2/praxis-kit/.devcontainer/devcontainer.json
test -f /Users/Shared/Projects2/praxis-kit/.devcontainer/initialize.sh
test -f /Users/Shared/Projects2/praxis-kit/.devcontainer/post-create.sh
test -d /Users/Shared/Projects2/praxis-kit/.vscode
test -f /Users/Shared/Projects2/praxis-kit/CLAUDE.md
test -f /Users/Shared/Projects2/bin/repo-tools.sh
test -f "$HOME/.gitignore_global"
test -d /Users/Shared/tmp
docker context show
docker info
```

After rebuilding:

```sh
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm check:testing-boundary
# builds packages/kit first (qa/tree-shaking-tests resolves praxis-kit from its dist/), then typechecks
pnpm build
pnpm test
```

Run broad verification sequentially unless the configured Rancher Desktop VM has enough memory for
parallel work.

Remaining work: finding 7 (clean rebuild on Rancher Desktop). Full host setup is documented in
[devcontainer.md](./devcontainer.md).
