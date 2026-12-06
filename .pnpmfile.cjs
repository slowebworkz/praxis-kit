// .pnpmfile.cjs — opt-in local overrides for packages developed alongside Praxis Kit.
//
// The committed manifests and lockfile always resolve these packages from npm, so a fresh clone and
// CI install with `pnpm install --frozen-lockfile` and never touch the local filesystem. To test an
// unpublished build instead, point the package's env var at a packed tarball or a package
// directory and install without the frozen lockfile:
//
//   UNIVERSAL_SLOTS_PATH=/Users/Shared/tmp/universal-slots-<version>.tgz pnpm install --no-frozen-lockfile
//
// That rewrites pnpm-lock.yaml to the local path. Don't commit it: unset the variable and run
// `pnpm install --no-frozen-lockfile` again to go back to the registry lockfile.
//
// A directory is installed as `file:` (copied, with its peers resolved from this workspace — so
// React/Preact stay single instances), not `link:`. Re-run the install after rebuilding it.

const { readFileSync, statSync } = require('node:fs') // eslint-disable-line @typescript-eslint/no-require-imports
const { resolve } = require('node:path') // eslint-disable-line @typescript-eslint/no-require-imports

const isCI = /^(1|true|yes)$/i.test(process.env.CI ?? '')

/** Package name → env var holding its local tarball or directory. */
const LOCAL_OVERRIDES = {
  'universal-slots': 'UNIVERSAL_SLOTS_PATH',
}

const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies']

function localSpecifier(name, envVar) {
  const raw = process.env[envVar]
  if (!raw) return
  if (isCI) {
    throw new Error(
      `${envVar} is set in CI; local overrides of ${name} are for local testing only.`,
    )
  }
  const path = resolve(__dirname, raw)
  let stats
  try {
    stats = statSync(path)
  } catch {
    throw new Error(`${envVar}=${raw} does not exist (resolved to ${path}).`)
  }
  if (!stats.isDirectory() && !stats.isFile()) {
    throw new Error(`${envVar} must point to a directory or tarball.`)
  }
  if (stats.isDirectory()) {
    const manifestPath = resolve(path, 'package.json')
    let manifest
    try {
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch {
      throw new Error(`${envVar} does not contain a valid package.json (${manifestPath}).`)
    }
    if (manifest.name !== name) {
      throw new Error(`${envVar} expected package "${name}", found "${manifest.name}".`)
    }
  } else if (!/\.t(?:ar\.)?gz$/i.test(path)) {
    throw new Error(`${envVar} must point to a .tgz or .tar.gz tarball.`)
  }
  return `file:${path}`
}

const announced = new Set()

function readPackage(pkg, context) {
  for (const [name, envVar] of Object.entries(LOCAL_OVERRIDES)) {
    const specifier = localSpecifier(name, envVar)
    if (!specifier) continue
    for (const field of DEP_FIELDS) {
      if (pkg[field]?.[name] === undefined) continue
      pkg[field][name] = specifier
      if (!announced.has(name)) {
        announced.add(name)
        context.log(`${name}: using local ${specifier} (from ${envVar})`)
      }
    }
  }
  return pkg
}

module.exports = { hooks: { readPackage } }
