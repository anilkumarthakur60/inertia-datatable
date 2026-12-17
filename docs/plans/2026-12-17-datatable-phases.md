# Inertia DataTable Phased Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Implemented inline in one session; no subagents.

**Goal:** Deliver every in-scope item of `docs/requirements.md` (including the customization requirements in 3.4) in small phases without breaking `DataTable::make($q)->columns(...)->resolve()` or existing payload fields.

**Architecture:** `DataTable` stays the facade. Single-responsibility collaborators live in `State/`, `Query/`, `Support/`, strategy contracts in `Contracts/` and implementations in `Filters/`. Client code is layered: `core` (framework-neutral) -> headless composable/hook -> building blocks -> composed table, with isolated `vue/` and `react/` adapters.

**Tech Stack:** PHP 8.3, Laravel 12/13, Pest 4 + Testbench, TypeScript, Vue 3, React 18/19, Vite, vue-tsc, Vitest.

## Global Constraints

- Preserve the basic construction flow and existing payload keys; new payload fields are additive and typed.
- Identifiers and operators come only from server definitions; values are bound.
- The caller's query is never mutated (always clone).
- Vue and React bundles must not import each other's runtime.
- No static mutable state (Octane-safe); defaults read per instance.

## Status

| Phase | Scope                                                                | Status                                                                       |
| ----- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 0     | Tooling baseline (Composer, pnpm, Vitest, build)                     | Done                                                                         |
| 1     | State, limits, page clamp, safety tests                              | Done                                                                         |
| 2     | Filter strategies (select, multi, boolean, text, date range, custom) | Done, tested                                                                 |
| 3     | Multi-sort, custom sorts, per-column search                          | Done, tested                                                                 |
| 4     | Server configuration and state model                                 | Done, tested                                                                 |
| 5     | Columns, hooks, projection, sources                                  | Done (Query Builder source deferred), tested                                 |
| 6     | CSV export                                                           | Done, tested                                                                 |
| 7     | JS core and headless layer                                           | Done, tested                                                                 |
| 8     | Adapter parity, building blocks, theming, i18n                       | Done, tested                                                                 |
| 9     | Packaging, CI, clean-install checks                                  | Done; CI green on GitHub (PHP 8.3 to 8.6, MySQL, PostgreSQL, Node 22 and 24) |
| 10    | Documentation and examples                                           | Done (examples verified when written; not yet automated)                     |
| 11    | Test hardening                                                       | Done; SQLite, MySQL and PostgreSQL pass in CI                                |

## Phase 4: Server configuration and state model (3.1.7, 3.1.11-12, 3.4 server 1-3, 9)

- [ ] `InertiaDataTableServiceProvider` (auto-discovered) + publishable `config/inertia-datatable.php`; package works without it.
- [ ] `Config\TableDefaults` value object read at `DataTable::make()` time; fluent overrides still win.
- [ ] `DataTable::name(string)`: namespaces every query-string key; payload gains `name` and `keys` (the key map).
- [ ] `DataTable::keys([...])` per-table key names; config for global names.
- [ ] `defaultSort()`, `defaultFilters()`; payload `defaults` block.
- [ ] `paginationMode('length'|'simple'|'cursor')` (default length); payload `meta.mode`.

## Phase 5: Columns, hooks, projection, sources (3.1.9-10, 3.4 server 4-8, 10)

- [ ] Column: `type()`, `align()`, `width()`, `hidden()`, `description()`, `meta()`, `value(Closure)`, `with(relation)`, translation-aware labels (resolved at `resolve()`).
- [ ] `DataTable::tapQuery(Closure)`, `mapRows(Closure)`, `meta(array)`, `Macroable` on `DataTable` and `Column`.
- [ ] Opt-in row projection `rows(Closure)`; default remains `toArray()`.
- [x] Sources: Eloquent builder and hasMany/morphMany/hasOne relations. `Query\Builder` deferred to a later minor release.
- [ ] Optional class-based definition contract (`Contracts\TableDefinition`) compiled to `DataTable`.

## Phase 6: CSV export (3.3.1)

- [ ] `Column::exportable()`; `DataTable::export(?Request): StreamedResponse` using chunked/lazy iteration, row cap from config, spreadsheet-formula-injection guard.

## Phase 7: JS core and headless layer (3.2.6, 3.2.8-9, 3.4 client 4-7)

- [x] `core`: typed payload, key-map-aware URL/state builder, debounced search inside `DataTableController`, selection model, column-visibility storage adapter (SSR-safe), new `./core` entry.
- [x] `useDataTable` composable (Vue) / hook (React) with controlled/uncontrolled selection, `rowKey`, navigation handler; built-in tables rebuilt on them.

## Phase 8: Adapter parity, building blocks, theming, i18n (3.2, 3.4 client 1-3, 7)

- [x] Building blocks exported individually; composed `DataTable` built from them.
- [x] All filter controls, multi-sort UI, column search, visibility, selection, expandable rows, row actions.
- [x] Slots (Vue) / render props (React) for every extension point in 3.4.
- [x] CSS variables theme, stable class names, `unstyled` + `classNames`, typed `messages`, `locale`, RTL-safe CSS.
- [x] ARIA (`aria-sort`, live region, selection semantics), keyboard operation.

## Phase 9: Packaging and CI (5, 9)

- [x] Verify exports/declarations/CSS from `npm pack` in a clean app; no cross-framework imports (automated check: `scripts/verify-package.mjs`).
- [x] Add phpstan and pint; Composer archive check (`export-ignore`); CI jobs for all of it.
- [ ] Run the CI workflow on GitHub (no remote exists yet). Reproduced locally: Laravel 12.77 and 13.48 on PHP 8.5, JS on Node 22. Not reproduced: PHP 8.3/8.4, Node 20.

## Phase 10: Documentation (10)

- [x] Keep `docs/` in step with every phase.
- [x] Final: complete examples per adapter (`guide/examples.md`), theming and i18n (`guide/components.md`), upgrade guide, troubleshooting, compatibility matrix, release instructions.

## Phase 11: Test hardening (9, 4) - release blocking

- [x] Regression tests for filters (hostile and malformed values, relationship filters), multi-sort limits and injection attempts, per-column search, custom callbacks, pagination modes, config/name/key namespacing, row customization, and export allowlists.
- [x] Vitest parity suite for Vue and React with accessibility assertions; package verification checks bundle isolation and exports.
- [x] Database-aware Testbench setup and MySQL/PostgreSQL CI matrix added alongside the existing SQLite suite. The full suite passes locally on SQLite and MySQL 9.6 (which exposed and fixed table-leak failures in the edit and reorder tests); the PostgreSQL search SQL is unit-tested (`tests/Unit/LikeTest.php`), and the hosted MySQL 8.4 and PostgreSQL 17 jobs pass on Laravel 12 and 13.

Each phase ends with passing existing checks, a commit, and a short report before the next begins.
