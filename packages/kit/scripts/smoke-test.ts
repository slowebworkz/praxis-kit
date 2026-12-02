// Packed-tarball smoke test for packages/kit.
//
// Builds and packs the real tarball, installs it into an isolated consumer fixture outside this
// repo's own pnpm workspace (no workspace hoisting to mask a gap), then exercises runtime
// imports, declaration resolution, Svelte packaging, and the codemod CLI the way a real consumer
// would. `publint` + a workspace typecheck check dist/ shape and source types but don't actually
// install anything — see DECISIONS.md's "Review pass — packaging fixes" entry for the real bugs
// this script's approach found that those two missed.
//
// Run: pnpm --filter ./packages/kit test:pack (from anywhere — a *path* filter; the root
// workspace package.json is also named "praxis-kit", so a name filter matches both and runs both
// their scripts), or `tsx scripts/smoke-test.ts` from this directory. Exits non-zero on any
// failure — safe to wire into CI once CI itself is ported (see .vscode/MIGRATION.md).

import type { StringMap } from '@praxis-kit/primitive'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..')

// Every plain-JS-importable public subpath. `ts-plugin` is excluded (CJS `require`-loaded by
// tsserver, not a normal ESM import); `codemod` is exercised through its real `.bin` entry below
// instead of a plain `import` (that's the realistic consumer path for a CLI).
const ENTRIES = [
  'react',
  'react/legacy',
  'preact',
  'vue',
  'solid',
  'lit',
  'web',
  'svelte',
  'tailwind',
  'eslint',
  'vite-plugin',
  'contract',
  'guards',
  'html',
  'utils',
  'dom',
]

const PEERS = [
  'react',
  'react-dom',
  'vue',
  'preact',
  'solid-js',
  'lit',
  'svelte',
  'eslint',
  '@typescript-eslint/utils',
  'typescript',
  'vite',
]

// One real exported name per typed public entry — enough to force `tsc` to actually resolve and
// read that entry's `.d.ts` from the installed tarball, not just confirm the file exists. Catches
// what a runtime `import()` check can't: a wrong `types` path, a broken declaration import, a
// `typesVersions` mistake, or a stray unresolved `@praxis-kit/*` reference leaking into public
// types. `codemod` is excluded — its `.d.ts` is `export {}` (a CLI with no importable API
// surface), so there's nothing to resolve. `ts-plugin` is excluded — its CJS `export = init` shape
// needs different import syntax than every other (ESM, named-export) entry, and it's excluded
// from the runtime import check above for the same underlying reason.
//
// Confirmed with a negative control: renaming one of these to a nonexistent export makes this step
// fail with a real `tsc` TS2305 "has no exported member" error, not a silent pass.
const TYPE_CHECK_ENTRIES: StringMap<string> = {
  react: 'FactoryOptions',
  'react/legacy': 'FactoryOptions',
  preact: 'FactoryOptions',
  vue: 'FactoryOptions',
  solid: 'FactoryOptions',
  lit: 'FactoryOptions',
  web: 'FactoryOptions',
  svelte: 'FactoryOptions',
  tailwind: 'createTailwindPipeline',
  eslint: 'plugin',
  'vite-plugin': 'PluginOptions',
  contract: 'FactoryOptions',
  guards: 'COMPONENT_DEFAULT_TAG',
  html: 'ANCHOR_RULES',
  utils: 'memoize',
  dom: 'isBackdropClick',
}

function run(cmd: string, args: string[], cwd: string): string {
  const result = spawnSync(cmd, args, { cwd, encoding: 'utf8' })
  if (result.status !== 0) {
    throw new Error(
      `${cmd} ${args.join(' ')} failed (exit ${result.status}) in ${cwd}\n${result.stdout}\n${result.stderr}`,
    )
  }
  // `praxis-codemod`'s own usage/status output goes to stderr by design (see
  // tooling/codemod/src/cli/usage.ts) — echo it here for debugging, but keep the *returned* value
  // stdout-only so a caller relying on it for structured output (`pnpm pack --json`) isn't at risk
  // of stray stderr noise corrupting it.
  if (result.stderr) console.error(result.stderr)
  return result.stdout
}

function main(): void {
  console.log('smoke-test: building fresh dist/ …')
  run('pnpm', ['build'], KIT_DIR)

  // One temp directory, outside the repo, holds the tarball and the consumer fixture. The tarball is
  // packed straight into it (`--pack-destination`), never into packages/kit: a run that is killed
  // or interrupted before the `finally` below cannot leave a ~2.7 MB generated .tgz in the package
  // workspace for someone to commit. A leaked temp directory is harmless; a leaked tarball in the
  // package is not.
  //
  // Declared before the try so `finally` can clean it up even if something after it throws, and
  // created before packing so the tarball has somewhere to go.
  let workDir: string | undefined

  try {
    workDir = mkdtempSync(join(tmpdir(), 'praxis-kit-smoke-'))
    console.log(`smoke-test: working directory at ${workDir}`)

    console.log('smoke-test: packing …')
    const packOutput = run('pnpm', ['pack', '--pack-destination', workDir, '--json'], KIT_DIR)
    // With --pack-destination, pnpm reports the tarball's absolute path.
    const tarballPath = (JSON.parse(packOutput) as { filename: string }).filename
    if (!existsSync(tarballPath)) throw new Error(`pnpm pack did not produce ${tarballPath}`)

    // Outside this repo's pnpm workspace entirely — inside it, `npm`/`pnpm` would resolve
    // `@praxis-kit/*`-adjacent things via workspace hoisting and mask exactly the class of bug
    // this script exists to catch.
    const fixture = join(workDir, 'fixture')
    mkdirSync(fixture)
    console.log(`smoke-test: fixture at ${fixture}`)

    run('npm', ['init', '-y'], fixture)
    console.log(
      'smoke-test: installing tarball + peers (isolated fixture, no workspace hoisting) …',
    )
    // Install each peer within the range the kit declares, not at npm `latest`: a consumer's
    // package manager honours the range, so a bare name would test a combination no consumer gets
    // (solid-js 2.0 hit exactly this — `latest` jumped past the `<2` cap). Peers the kit doesn't
    // declare (`react-dom`) stay bare.
    const { peerDependencies = {} } = JSON.parse(
      readFileSync(join(KIT_DIR, 'package.json'), 'utf8'),
    ) as { peerDependencies?: StringMap<string> }
    const peerSpecs = PEERS.map((name) =>
      peerDependencies[name] === undefined ? name : `${name}@${peerDependencies[name]}`,
    )
    run('npm', ['install', tarballPath, ...peerSpecs, '--no-audit', '--no-fund'], fixture)

    const checkFile = join(fixture, 'check.mjs')
    const importLines = ENTRIES.map(
      (entry) => `
try {
  const mod = await import('praxis-kit/${entry}')
  results.push({ entry: '${entry}', ok: true, exportCount: Object.keys(mod).length })
} catch (err) {
  results.push({ entry: '${entry}', ok: false, error: String(err?.message ?? err) })
}`,
    ).join('\n')
    writeFileSync(
      checkFile,
      `const results = []\n${importLines}\nfor (const r of results) {
  console.log(r.ok ? \`OK   \${r.entry} (\${r.exportCount} exports)\` : \`FAIL \${r.entry}: \${r.error}\`)
}
const failed = results.filter((r) => !r.ok)
if (failed.length > 0) {
  console.error(\`\${failed.length} of \${results.length} entries failed to import\`)
  process.exit(1)
}
console.log(\`All \${results.length} entries imported cleanly\`)
`,
    )

    console.log('smoke-test: importing every public JS entry …')
    console.log(run('node', ['check.mjs'], fixture))

    // `publint` and a workspace typecheck both stop short of this: neither installs the tarball
    // and resolves `praxis-kit/<entry>`'s `types` field the way a real consumer's `tsc` would. A
    // plain re-export (rather than a bare `import type`) guarantees each name is actually used, so
    // nothing here can pass by accident via an unused-import elision.
    const typeCheckFile = join(fixture, 'check-types.ts')
    writeFileSync(
      typeCheckFile,
      Object.entries(TYPE_CHECK_ENTRIES)
        .map(
          ([entry, name], i) => `export type { ${name} as _check${i} } from 'praxis-kit/${entry}'`,
        )
        .join('\n') + '\n',
    )
    console.log('smoke-test: resolving types for every typed public entry (tsc --noEmit) …')
    const tscBin = join(fixture, 'node_modules', '.bin', 'tsc')
    console.log(
      run(
        'node',
        [
          tscBin,
          '--noEmit',
          '--strict',
          '--skipLibCheck',
          '--module',
          'esnext',
          '--moduleResolution',
          'bundler',
          '--target',
          'es2022',
          '--lib',
          'es2022,dom',
          typeCheckFile,
        ],
        fixture,
      ),
    )

    // The Svelte adapter's only render path is `praxis-kit/svelte/Polymorphic.svelte`, shipped as
    // raw source — every `import` in its `<script>` must resolve from the installed package. A
    // plain `import()` can't reach it (Node won't load `.svelte`) and the type-resolution step
    // above skips it (no `types` condition on that export), so check it in a fixture-side script:
    // compile it with the consumer's own `svelte`, then `require.resolve` each import specifier
    // from the file's own directory. Catches the class of bug where it ships with unpublished
    // `@praxis-kit/*` / `./types` imports (RC validation finding F1).
    const svelteCheckFile = join(fixture, 'check-svelte.mjs')
    writeFileSync(
      svelteCheckFile,
      `import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname } from 'node:path'
const require = createRequire(import.meta.url)
const { compile } = require('svelte/compiler')
// The './svelte/Polymorphic.svelte' export only has a 'svelte' condition, which Node's own
// resolver won't select — locate it via the package root instead, the way a bundler's
// svelte-resolve plugin ultimately does.
const file = join(dirname(require.resolve('praxis-kit/package.json')), 'dist/svelte/Polymorphic.svelte')
const src = readFileSync(file, 'utf8')
compile(src, { filename: 'Polymorphic.svelte', generate: 'client' })
compile(src, { filename: 'Polymorphic.svelte', generate: 'server' })
const dir = dirname(file)
const fromDir = createRequire(join(dir, 'x.js'))
for (const m of src.matchAll(/\\bfrom\\s+['"]([^'"]+)['"]/g)) {
  try { fromDir.resolve(m[1]) }
  catch (e) { console.error('FAIL Polymorphic.svelte imports ' + m[1] + ': ' + e.message); process.exit(1) }
}
console.log('Polymorphic.svelte compiles (client + server) and every import resolves')
`,
    )
    console.log('smoke-test: checking praxis-kit/svelte/Polymorphic.svelte …')
    console.log(run('node', ['check-svelte.mjs'], fixture))

    console.log('smoke-test: running praxis-codemod through its real .bin symlink …')
    const binPath = join(fixture, 'node_modules', '.bin', 'praxis-codemod')
    console.log(run('node', [binPath, '--help'], fixture))

    mkdirSync(join(fixture, 'src'), { recursive: true })
    writeFileSync(
      join(fixture, 'src', 'sample.ts'),
      `import { createPolymorphicComponent } from '@praxis-kit/react'\nconst Button = createPolymorphicComponent({})\n`,
    )
    const migrateOutput = run(
      'node',
      [binPath, 'migrate', '--dry-run', '--files', 'src/**/*.ts'],
      fixture,
    )
    console.log(migrateOutput)
    if (!/rename/.test(migrateOutput)) {
      throw new Error(
        `expected praxis-codemod migrate --dry-run to report a rename, got: ${migrateOutput}`,
      )
    }

    console.log('smoke-test: PASS')
  } finally {
    if (workDir) rmSync(workDir, { recursive: true, force: true })
  }
}

main()
