# Praxis Kit Dev Container setup

This setup supports macOS with Rancher Desktop and the Moby engine. It uses a Linux Node 24
environment and preserves `/Users/Shared` paths used by local package tarballs.

## Fixed host layout

Use the following layout for the current local `universal-slots` integration:

```text
/Users/Shared/Projects2/praxis-kit/repo
/Users/Shared/Projects2/praxis-kit/.devcontainer
/Users/Shared/Projects2/praxis-kit/.vscode
/Users/Shared/Projects2/praxis-kit/CLAUDE.md
/Users/Shared/Projects2/bin/repo-tools.sh
/Users/Shared/tmp/universal-slots-0.2.0.tgz
```

Open **`/Users/Shared/Projects2/praxis-kit`** (the project root, not `repo/`) in VS Code and choose
**Reopen in Container**. `devcontainer.json` lives only in the root's `.devcontainer/`, so this is
the one folder that finds it, and `localWorkspaceFolder` then always resolves to the root. Inside
the container only `repo/` is mounted (as the workspace), plus a read-only copy of `.devcontainer/`
at `repo/.devcontainer` for `post-create.sh`. The empty `repo/.devcontainer` directory on the host
is just that mount point: don't put files in it.

The Dev Container mount paths are derived from `localWorkspaceFolder`. The external tarball path is
intentionally fixed in package manifests and the pnpm lockfile until the dependency moves to a
workspace or registry package.

## One-time host setup

1. Install Rancher Desktop and enable the Moby engine.
2. Select the Rancher Desktop Docker context:

```sh
docker context use rancher-desktop
docker context show
```

3. In Rancher's Lima configuration, ensure `/Users/Shared` is writable. Rancher Desktop may expose
   Lima settings through:

```text
~/Library/Application Support/rancher-desktop/lima/_config/override.yaml
```

4. Restart Rancher Desktop after changing the mount override.
5. Verify the mount and paths:

```sh
docker info
test -d /Users/Shared/tmp
test -f /Users/Shared/Projects2/praxis-kit/.devcontainer/devcontainer.json
test -f /Users/Shared/Projects2/praxis-kit/.devcontainer/initialize.sh
test -f /Users/Shared/Projects2/praxis-kit/.devcontainer/post-create.sh
test -f /Users/Shared/Projects2/praxis-kit/CLAUDE.md
test -f /Users/Shared/Projects2/bin/repo-tools.sh
test -f "$HOME/.gitignore_global"
test -f /Users/Shared/tmp/universal-slots-0.2.0.tgz
```

6. Create local editor state and scratch storage if absent:

```sh
mkdir -p /Users/Shared/Projects2/praxis-kit/.vscode /Users/Shared/tmp
chmod +x /Users/Shared/Projects2/praxis-kit/.devcontainer/initialize.sh
```

The `initializeCommand` performs these checks automatically before Docker creates the container.

## External tarball

The current local package is:

```text
/Users/Shared/tmp/universal-slots-0.2.0.tgz
```

It must contain a valid `universal-slots@0.2.0` package. The React and Preact manifests and pnpm
lockfile must use the same package name and path. Before opening or rebuilding the Dev Container:

```sh
tar -xOf /Users/Shared/tmp/universal-slots-0.2.0.tgz package/package.json
```

After re-packing, refresh the lockfile from inside the container:

```sh
pnpm install
```

Then review and commit lockfile changes when appropriate.

For normal development, the repository supports the opt-in `.pnpmfile.cjs` local override. Set
`UNIVERSAL_SLOTS_PATH` only outside CI and install without frozen mode. Do not commit the resulting
local lockfile or manifest changes.

## Container setup stages

`onCreateCommand` changes ownership for named volumes, enables Corepack, and marks the checkout as
safe for Git.

`postCreateCommand` runs explicit stages:

1. Verify the external tarball is readable (`initialize.sh` already checked on the host that it is
   `universal-slots@0.2.0`).
2. Install the pnpm version pinned by `package.json#packageManager` (`corepack install`).
3. Install dependencies with the frozen lockfile.
4. Provision the Playwright Chromium headless shell as a separate optional stage.

Fatal setup errors stop setup with a failing stage summary. Playwright provisioning failures are
reported separately so they do not masquerade as dependency-install failures.

## Playwright

React and Vue are the only adapters with Playwright component suites. Both test against Chromium.
The container installs the Playwright headless shell once; its named cache survives rebuilds:

```text
praxis-kit-playwright-cache
```

Run both suites with:

```sh
pnpm test:pw
```

## Resources

No container memory limit is enforced. Reserve resources on the Rancher Desktop VM according to the
workload:

| Workload                             | Recommended allocation             |
| ------------------------------------ | ---------------------------------- |
| Editing and small tests              | 4 GB or more                       |
| Full typecheck, lint, and test suite | 8 GB or more                       |
| Playwright component tests           | 8 GB or more, plus sufficient disk |

Run the broad lint, typecheck, and test tasks sequentially on constrained machines.

## Clean rebuild verification

After rebuilding:

```sh
node --version
pnpm --version
pnpm install --frozen-lockfile
pnpm check:testing-boundary
# builds packages/kit first (qa/tree-shaking-tests resolves praxis-kit from its dist/), then typechecks
pnpm build
pnpm test
pnpm test:pw
```

Run broad verification sequentially. Rebuild again after changing Rancher mounts or resource
allocations.
