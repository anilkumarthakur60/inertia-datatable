#!/usr/bin/env node
/**
 * Verifies the published artifact, not the source tree.
 *
 *   node scripts/verify-package.mjs            offline checks on the packed tarball
 *   node scripts/verify-package.mjs --install  also install it into a clean temp project (needs network)
 *                                              and check Node imports and TypeScript resolution
 *
 * Run `pnpm build` first.
 */
import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const withInstall = process.argv.includes('--install')
const failures = []
const fail = (message) => failures.push(message)
const ok = (message) => console.log(`  ok  ${message}`)

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? walk(path) : [path]
  })
}

if (!existsSync(join(root, 'dist'))) {
  console.error('dist/ is missing: run `pnpm build` first.')
  process.exit(1)
}

const work = mkdtempSync(join(tmpdir(), 'idt-verify-'))
try {
  // --- pack -----------------------------------------------------------------
  const packed = JSON.parse(
    execFileSync('npm', ['pack', '--json', '--pack-destination', work], { cwd: root, encoding: 'utf8' }),
  )[0]
  const tarball = join(work, packed.filename)
  const unpacked = join(work, 'unpacked')
  mkdirSync(unpacked)
  execFileSync('tar', ['-xzf', tarball, '-C', unpacked])
  const pkgDir = join(unpacked, 'package')
  const pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))
  const files = walk(pkgDir).map((file) => relative(pkgDir, file))

  // --- 1. contents ------------------------------------------------------------
  const unexpected = files.filter(
    (file) => !file.startsWith('dist/') && !['package.json', 'README.md', 'LICENSE'].includes(file),
  )
  if (unexpected.length) fail(`unexpected files in tarball: ${unexpected.join(', ')}`)
  else ok(`tarball contains only dist/ and metadata (${files.length} files)`)
  const leaked = files.filter((file) => /\.(map|test\.[jt]sx?)$|(^|\/)(src|test|tests)\//.test(file))
  if (leaked.length) fail(`source or test files shipped: ${leaked.join(', ')}`)
  else ok('no source maps, tests or sources shipped')

  // --- 2. every export target exists -------------------------------------------
  const targets = []
  const collect = (value) =>
    typeof value === 'string' ? targets.push(value) : value && Object.values(value).forEach(collect)
  collect(pkg.exports)
  for (const target of targets) {
    if (target === './package.json') continue
    if (!existsSync(join(pkgDir, target))) fail(`export target missing: ${target}`)
  }
  ok(`all ${targets.length} export targets exist`)
  if (!files.includes('dist/style.css') || statSync(join(pkgDir, 'dist/style.css')).size < 500)
    fail('dist/style.css missing or empty')
  else if (/@import|url\(\s*(?!["']?data:)/.test(readFileSync(join(pkgDir, 'dist/style.css'), 'utf8')))
    fail('style.css pulls in external resources (only data: URIs are allowed)')
  else ok('style.css present, self-contained')

  // --- 3. framework isolation ---------------------------------------------------
  const importsOf = (file) => {
    const code = readFileSync(join(pkgDir, file), 'utf8')
    const specifiers = [
      ...code.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'";]*?\bfrom\s*["']([^"']+)["']/g),
      ...code.matchAll(/(?:^|\n)\s*import\s*["']([^"']+)["']/g),
      ...code.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
    ].map((match) => match[1])
    return specifiers.filter((name) => !name.startsWith('.'))
  }
  const rules = {
    'dist/core.js': { allowed: [] },
    'dist/vue.js': { allowed: ['vue', '@inertiajs/vue3'] },
    'dist/react.js': { allowed: ['react', 'react/jsx-runtime', '@inertiajs/react'] },
  }
  for (const [file, { allowed }] of Object.entries(rules)) {
    const bad = importsOf(file).filter((name) => !allowed.includes(name))
    if (bad.length) fail(`${file} imports ${bad.join(', ')} (allowed: ${allowed.join(', ') || 'nothing'})`)
    else ok(`${file} imports only ${allowed.join(', ') || 'itself'}`)
  }
  for (const declaration of files.filter((file) => file.endsWith('.d.ts'))) {
    const framework = declaration.startsWith('dist/types/vue/')
      ? /from ['"](react|@inertiajs\/react)/
      : declaration.startsWith('dist/types/react/')
        ? /from ['"](vue|@inertiajs\/vue3)/
        : declaration.startsWith('dist/types/core/')
          ? /from ['"](react|vue|@inertiajs)/
          : null
    if (framework?.test(readFileSync(join(pkgDir, declaration), 'utf8')))
      fail(`${declaration} references another framework`)
  }
  ok('declaration files keep frameworks separate')

  // --- 4. relative type imports resolve ----------------------------------------------
  let broken = 0
  for (const declaration of files.filter((file) => file.endsWith('.d.ts'))) {
    for (const match of readFileSync(join(pkgDir, declaration), 'utf8').matchAll(
      /(?:from |import\()['"](\.[^'"]*)['"]/g,
    )) {
      const base = resolve(pkgDir, dirname(declaration), match[1].replace(/\.js$/, ''))
      if (
        ![base + '.d.ts', join(base, 'index.d.ts'), base].some(
          (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
        )
      ) {
        broken++
        fail(`${declaration}: cannot resolve ${match[1]}`)
      }
    }
  }
  if (broken === 0) ok('relative type imports all resolve')

  // --- 5. clean consumer (network) ------------------------------------------------------
  if (withInstall) {
    const app = join(work, 'app')
    mkdirSync(app)
    writeFileSync(
      join(app, 'package.json'),
      JSON.stringify({ name: 'consumer', private: true, type: 'module' }),
    )
    const run = (command, args) =>
      execFileSync(command, args, { cwd: app, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    run('npm', [
      'install',
      '--no-audit',
      '--no-fund',
      tarball,
      'vue@^3.5',
      '@inertiajs/vue3@^2',
      'react@^19',
      'react-dom@^19',
      '@inertiajs/react@^2',
      '@types/react@^19',
      'typescript@^5.7',
    ])
    ok('installed tarball and peers into a clean project')

    for (const entry of ['core', 'vue', 'react']) {
      try {
        run('node', [
          '--input-type=module',
          '-e',
          `const m = await import('@anil-labs/inertia-datatable/${entry}'); if (Object.keys(m).length === 0) throw new Error('no exports')`,
        ])
        ok(`Node imports @anil-labs/inertia-datatable/${entry} (no DOM needed)`)
      } catch (error) {
        fail(
          `Node cannot import /${entry}: ${String(error.stderr ?? error.message)
            .split('\n')
            .slice(0, 4)
            .join(' | ')}`,
        )
      }
    }
    try {
      run('node', [
        '--input-type=module',
        '-e',
        "import { DataTableController, browserStorage } from '@anil-labs/inertia-datatable/core'; browserStorage('local').getItem('x'); new DataTableController({ data: [], columns: [], meta: { mode: 'length', current_page: 1, last_page: 1, per_page: 10, from: null, to: null, total: 0, path: '/', has_more: false }, per_page_options: [10], state: { search: '', sort: '', direction: 'asc', per_page: 10, page: 1, filters: {}, sorts: [], column_search: {}, cursor: '' } }, { navigate() {} }).getSnapshot()",
      ])
      ok('core runs in Node without window (SSR-safe)')
    } catch (error) {
      fail(
        `core is not SSR-safe: ${String(error.stderr ?? error.message)
          .split('\n')
          .slice(0, 4)
          .join(' | ')}`,
      )
    }

    writeFileSync(
      join(app, 'consumer.ts'),
      [
        "import { DataTableController, type DataTablePayload } from '@anil-labs/inertia-datatable/core'",
        "import { DataTable as VueTable, useDataTable as useVue } from '@anil-labs/inertia-datatable/vue'",
        "import { DataTable as ReactTable, useDataTable as useReact } from '@anil-labs/inertia-datatable/react'",
        'export const all = [DataTableController, VueTable, useVue, ReactTable, useReact]',
        'export type Payload = DataTablePayload',
      ].join('\n'),
    )
    for (const moduleResolution of ['bundler', 'nodenext']) {
      const module = moduleResolution === 'nodenext' ? 'nodenext' : 'esnext'
      try {
        run('npx', [
          'tsc',
          '--noEmit',
          '--strict',
          '--skipLibCheck',
          'false',
          '--target',
          'es2022',
          '--module',
          module,
          '--moduleResolution',
          moduleResolution,
          '--jsx',
          'preserve',
          '--types',
          'react',
          'consumer.ts',
        ])
        ok(`TypeScript resolves all entries (moduleResolution: ${moduleResolution}, skipLibCheck off)`)
      } catch (error) {
        fail(
          `TypeScript (${moduleResolution}): ${String(error.stdout ?? error.message)
            .split('\n')
            .slice(0, 6)
            .join(' | ')}`,
        )
      }
    }
  } else {
    console.log('  --  skipped clean-install checks (pass --install)')
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}

if (failures.length > 0) {
  console.error(`\n${failures.length} problem(s):`)
  failures.forEach((message) => console.error(`  FAIL  ${message}`))
  process.exit(1)
}
console.log('\npackage verified')
