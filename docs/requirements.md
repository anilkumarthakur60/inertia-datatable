# Inertia DataTable Package Requirements

**Status:** Approved for implementation; revision 2 adds customization and extensibility requirements (section 3.4) and a traceability matrix (section 13)  
**Product:** Laravel/Inertia server-side data table with Vue 3 and React adapters  
**Purpose:** Define the behavior, architecture, quality bar, and release criteria before implementation.

## 1. Product goals

The package must provide a secure, accessible, typed, server-driven data table for Laravel applications using Inertia.js. A consumer must be able to define its authorized Eloquent query and table capabilities once, then use equivalent Vue and React components without duplicating table behavior.

The package must also be a general-purpose building block, not an application-specific component: every default is overridable, behavior is composed from small extension points, and the same table definition works in any Laravel/Inertia application regardless of its CSS framework, locale, tenancy model, or front-end structure.

The package is intended for public open-source use. Its public API, published artifacts, documentation, compatibility policy, and tests must therefore be suitable for independent installation and maintenance, not just for the in-repository demos.

## 2. Current baseline

The package currently provides a Laravel `DataTable` and `Column` API, allow-listed global search/sorting/filtering, per-page options, relationship search/filtering, pagination, a serializable payload, and Vue/React adapters.

The implementation must preserve the current `DataTable::make($query)->columns(...)->resolve()` workflow and current payload fields unless a future major version explicitly changes them. Advanced behavior must be additive or have documented migration guidance.

## 3. Functional requirements

### 3.1 Laravel query and state handling

1. The consumer supplies an already-authorized Eloquent query. All table operations must be applied to a clone so resolving a table does not mutate the caller's reusable query.
2. The server is authoritative for state. It must validate and normalize search, sort, filter, pagination, and optional table-state inputs against the declared table configuration.
3. Unknown, malformed, oversized, or disallowed inputs must never become SQL identifiers or executable query fragments. Values must be bound; identifiers and operations must come from the server-side column/filter definitions.
4. Search must support declared global-search columns and optional per-column search. Search length, page size, number of filters, and other resource-sensitive inputs must have configurable safe limits.
5. Sorting must support declared sortable columns and deterministic ordering for stable pagination. Advanced sorting must support multiple declared sort keys and relationship/custom sorts only through explicit, safe server-side definitions.
6. Filtering must support declared filter definitions, including select and multi-select, boolean, text, and date/range filters. Relationship and custom filters must be opt-in and implemented through validated server-side definitions. Invalid values and unsupported operators must be ignored or normalized according to documented behavior.
7. Pagination must expose reliable metadata and allow only configured page sizes. The public API must leave room for simple or cursor pagination without changing the existing default behavior.
8. The resolved state must be serializable and sufficient for adapters to render controls and construct subsequent Inertia visits. Query-string state must remain shareable and work with browser navigation.
9. Table columns may provide explicit labels, formatting/value resolution, and a safe way to include required relationship data without introducing N+1 queries. Query-specific behavior must remain configurable by the consumer.
10. Payload serialization must respect Eloquent visibility/hidden attributes. The package must not bypass model serialization protections. Any explicit row projection or custom serialization must be opt-in and documented.

11. A table may declare default state (default sort, default filters, default page size). A request without state resolves to the defaults, and the payload exposes the defaults so adapters can offer an accurate "reset".
12. Expensive total counts must be avoidable: simple and cursor pagination skip the `COUNT` query, and the payload reports which mode produced it.

### 3.2 Vue and React adapters

1. Both adapters must provide the same user-visible behavior and consume the same payload and column capability model.
2. The built-in table must support sortable headers, search, configured filters, page-size selection, pagination, clearing/resetting state, and empty/loading states.
3. Advanced presentation features must include optional column visibility, row selection, and consumer-defined cell rendering. Selection must not imply authorization or perform domain mutations.
4. Adapters must expose appropriate framework-native extension points (Vue slots and React render props/components) for custom cells and table regions, without forcing consumers to fork the table.
5. Adapter state must stay synchronized with server-returned Inertia props and navigation. Search debounce must be configurable, and navigation must preserve expected scroll/state behavior through documented options.
6. Components and shared payload types must be generic and usable with consumer-defined row types. Public exports must be explicit, tree-shakeable, and isolated so Vue consumers do not need React dependencies and React consumers do not need Vue dependencies.
7. Styling must remain optional, documented, and overridable. Components must not require a particular CSS framework or design system.

8. The adapters are layered: (a) a framework-neutral core (state, query-string construction, debounce), (b) a headless composable/hook (`useDataTable`) exposing state and actions without markup, (c) individually exported building blocks (toolbar, search, filters, header, pagination, selection), and (d) the default composed table. Consumers may stop at any layer.
9. Row identity is configurable (`rowKey`, default `id`) and typed against the consumer's row type.

### 3.3 Export and extension boundaries

1. CSV export, if included in the core package, must use the same authorized base query, validated table state, and explicit exportable-column allowlist as the table. Large exports must be streamed or bounded; export must not silently return unbounded in-memory result sets.
2. Domain actions, editing, imports, and bulk mutations belong to the consuming application. The package may expose rendering/selection extension points but must not assume application authorization or business rules.
3. Database-specific full-text search and database-specific query behavior must be opt-in extensions, not silently imposed on every supported database.

### 3.4 Customization and extensibility

The package must be usable "as is" in minutes and configurable without forking.

#### Server

1. **Configuration.** A publishable `config/inertia-datatable.php` supplies defaults (page-size options and default, search/filter/sort limits, pagination mode, query-string keys, export row cap). A service provider registers it via package auto-discovery. The package must work with no published config and no provider call from the consumer. Defaults are read when a table is constructed, never from static mutable state, and each default is overridable per table through the fluent API.
2. **Multiple tables per page.** A table may be given a `name`; all of its query-string keys are then namespaced so two tables on one page (or one route) keep independent search, sort, filter, and pagination state. Unnamed tables keep the current unprefixed keys (`q`, `sort`, `dir`, `filters`, `page`, `per_page`, `column_search`). The payload reports the name and the key map the adapters must use.
3. **Configurable key names.** Query-string key names are configurable globally and per table so the package can coexist with an application's existing URL conventions.
4. **Reusable table definitions.** In addition to the fluent API, a table may be defined once as a class (a small contract providing the base query and the columns) and reused by controllers, exports, and tests. The class form is optional and compiles down to the same `DataTable`.
5. **Column customization.** A column may declare: a display type hint (text, number, date, datetime, boolean, badge, link), alignment, width hints, default visibility, a header description, arbitrary serializable `meta` passed through to adapters, a server-side value resolver/formatter, and computed (non-attribute) values. Computed columns are not sortable, searchable, or filterable unless a safe server-side definition is supplied.
6. **Extension hooks.** Server-side hooks run on the cloned query after state validation and before pagination (`tapQuery`), and on rows after retrieval (`mapRows`). `DataTable` and `Column` are macroable. Hooks never receive raw request input except where explicitly documented.
7. **Data sources.** Eloquent builders are supported. Eloquent relations (e.g. `$user->posts()`) and `Illuminate\Database\Query\Builder` are supported through a small data-source boundary so the state, filter, and sort contracts do not depend on Eloquent-specific behavior. Non-SQL sources are out of scope but must not be blocked by the contracts.
8. **Localization.** Labels and option labels may be literal strings, translation keys, or closures resolved at `resolve()` time (so the locale is the request's locale, not the boot-time locale).
9. **Long-lived runtimes.** No static mutable state; safe under Laravel Octane and queued/exported contexts.
10. **Payload extras.** A consumer may attach additional serializable `meta` to the payload (e.g. permissions flags for row actions computed by the application).

#### Client

1. **Theming.** The default stylesheet is built on CSS custom properties (color, spacing, radius, typography, density) with stable, documented class names. An `unstyled` option removes default classes, and a `classNames` option overrides individual regions, so the table works with Tailwind, CSS modules, or a design system without overriding specificity.
2. **Extension points.** Vue slots and React render props/components are provided for: cell (generic and per column), header cell, row (class, click, wrapper), toolbar (before/after/replace), filters region, empty state, loading state, footer/pagination, selection/bulk-action bar (receives the selection), row actions, and expandable row detail.
3. **Internationalization.** All built-in strings come from a typed `messages` object with documented defaults and simple interpolation. A `locale` option drives `Intl` number/date formatting. Layout uses logical CSS properties so RTL works.
4. **Inertia integration options.** Documented pass-through of `preserveScroll`, `preserveState`, `replace`, and partial-reload `only`; a replaceable navigation handler (`onNavigate`/custom visit) so the table can run in tests, Storybook, or non-Inertia routing; key names that follow the server's key map; and tolerance of deferred/lazy props (loading state while the payload is absent).
5. **SSR safety.** Importing or rendering an adapter on the server must not touch browser globals; UI preference storage is SSR-safe.
6. **Persisted UI preferences.** Column visibility and density can optionally persist through a pluggable storage adapter (default: `localStorage`, disabled unless enabled).
7. **Selection model.** Selection is controlled or uncontrolled, emits change events with row keys, supports select-all-on-page, and never persists across pages unless the consumer stores keys. It never implies authorization.

## 4. Security and privacy

- The consumer's scoped query is the authorization and tenant boundary; documentation and examples must make this explicit.
- Request state is untrusted. Allow-list column names, relation paths, sort keys, filter types, and operators before applying them.
- Do not interpolate user-provided values or identifiers into raw SQL. Any unavoidable raw SQL must be generated from validated server configuration and use bound values.
- Do not serialize hidden model attributes or expose filter-option data that is not part of the declared table configuration.
- Document that consumers must apply authentication, authorization, and tenant scoping to the route and base query.
- Customization hooks (`tapQuery`, `mapRows`, `sortUsing`, `filterUsing`, value resolvers) run on server-validated input only; documentation must state exactly what each receives.
- Eager-loaded relations are serialized with their visible attributes. Documentation must warn about this and provide row projection (3.1.10) as the supported way to narrow it.
- Add regression tests for malicious identifiers/values, malformed nested filters, unauthorized/unlisted capabilities, and serialization visibility.

## 5. Public API and compatibility

- Keep the Laravel and JavaScript packages independently installable and versioned according to their respective ecosystems.
- Maintain the current basic PHP construction flow and payload shape for the current major version. New payload fields must be additive and typed.
- Use semantic versioning. Breaking changes require a major version and an upgrade guide; deprecations must be documented before removal.
- Export only supported public classes, types, adapters, and styles. Internal query/state helpers must not become accidental public API.
- Support the documented PHP, Laravel, Inertia, Vue, React, and Node.js versions consistently across Composer constraints, package metadata, CI, and documentation.
- Public extension contracts (`Filter`, data source, table definition) are part of the public API and follow semantic versioning. Configuration keys and query-string key names are public API.
- Ensure optional framework peer dependencies remain optional and are not bundled into the wrong adapter's output.

## 6. Architecture and SOLID requirements

SOLID is a maintainability constraint, not a requirement to create an abstraction for every method.

- **Single Responsibility:** Keep column configuration, request-state validation, query application, payload construction, serialization, and framework rendering as distinct responsibilities.
- **Open/Closed:** Add filter, sorting, serialization, and rendering capabilities through focused extension points rather than growing one conditional-heavy class.
- **Liskov Substitution:** Any supported filter/sort strategy or adapter extension must honor the same validation, state, and payload contracts.
- **Interface Segregation:** Expose small, capability-specific contracts; consumers should not implement unrelated features to customize one behavior.
- **Dependency Inversion:** Core query/state behavior should depend on explicit contracts or configuration rather than Vue/React details or global request state where a request can be passed explicitly.
- Keep shared behavior framework-neutral where practical; isolate Laravel query operations and Vue/React rendering at their boundaries.
- Prefer immutable or defensively copied configuration where it prevents state leakage between table instances. Avoid static mutable state and hidden cross-request state.
- Keep the API discoverable and typed. Avoid unnecessary inheritance, generic plugin registries, and speculative abstractions.

## 7. Accessibility, usability, and localization

- Use semantic table markup and accessible names for search, filters, sorting, selection, and pagination controls.
- Support keyboard operation, visible focus, and appropriate ARIA state for sortable headers and selection controls.
- Announce navigation/loading and empty-result states accessibly without disrupting assistive technology.
- Allow consumer-provided labels and messages for controls, empty states, loading states, and pagination. Do not hard-code English as the only usable language.
- Ensure the layout remains usable at narrow viewport widths and with long values.

## 8. Performance and reliability

- Preserve the caller's query and avoid fetching all rows to paginate, filter, sort, or export.
- Eager-load only explicitly required relationships and avoid duplicate relationship loads.
- Use deterministic ordering where required for stable pagination.
- Avoid unnecessary Inertia visits and re-renders; debounce only the controls where it is appropriate.
- Handle empty results, out-of-range pages, deleted records, and changing result counts without runtime errors.
- Do not silently hide database/configuration failures behind successful-looking empty results.

## 9. Testing and quality gates

### Laravel

- Unit/feature tests cover state normalization, limits, allow-lists, query composition, pagination, stable ordering, relationships, custom strategies, payload shape, and serialization.
- Tests cover malformed and hostile inputs, empty datasets, invalid pages/page sizes, duplicate/invalid column definitions, and multiple consecutive resolves of the same table definition.
- Use database-independent assertions where possible and run supported-database integration coverage where database behavior differs.

### JavaScript adapters

- Type-check and test both Vue and React independently.
- Verify feature parity for search, filters, sorting, pagination, state updates, custom rendering, selection, and empty/loading states.
- Test accessibility semantics and ensure one adapter's production bundle does not emit the other framework's virtual nodes or require its runtime.
- Verify package exports, declaration files, CSS export, and packed package contents from a clean install.

### Repository and release

- CI must run PHP tests/static checks and JavaScript typecheck/build/tests for every supported runtime matrix.
- A release candidate must pass Composer validation, package dry-run/contents checks, clean installation checks, and the published-consumer examples.
- Keep root and package READMEs, API reference, examples, changelog, license, contribution guide, and security-reporting instructions aligned with actual behavior.

## 10. Documentation requirements

Documentation must include:

- Installation for Laravel and the Vue/React adapter separately.
- A minimal quick start and a complete advanced example for each adapter.
- Column, sorting, filtering, search, pagination, selection, custom rendering, state, and export APIs that are actually supported.
- Security guidance for query scoping, authorization, tenant isolation, serialization, and custom query behavior.
- Compatibility matrix, API reference, troubleshooting, upgrade/migration guidance, and contribution/release instructions.
- Customization guides: server configuration, multiple tables per page, custom filters/sorts/hooks, theming and unstyled mode, localization, and the headless/building-block client layers.
- A complete list of extension points with exactly what input each one receives.
- Clear distinction between built-in functionality and application-owned behavior.

## 11. Acceptance criteria

The package is ready for an open-source stable release when:

1. Every functional requirement marked in-scope above has a public API, implementation, tests, and documentation.
2. Vue and React expose equivalent capabilities with correct framework-specific rendering and no cross-framework runtime leakage.
3. All server-controlled query features are allow-listed, validated, parameterized, and covered by security regression tests.
4. Existing basic consumer code and payload behavior remain compatible, or a documented major-version migration is provided.
5. Accessibility, type checking, package contents, clean installation, and supported-version CI gates pass.
6. Every default is overridable per table and globally, two tables can coexist on one page, and the client works styled, unstyled, and headless (section 3.4).
7. The documentation and examples can be followed from a fresh Laravel/Inertia application without relying on this repository's local workspace links.

## 12. Delivery sequence

Implementation is approved. Work proceeds in the phases listed in `docs/plans/2026-12-17-datatable-phases.md`; each phase ends with a report and a commit. Release is blocked until the test-hardening phase and every acceptance criterion pass.

## 13. Traceability and status

Legend: **Done** = implemented and documented; **Untested** = implemented but regression tests are still owed (tests were deferred by decision); **Planned** = scheduled phase.

| Requirement                                                                                 | Phase       | Status                                                                                                                                |
| ------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1.1 clone, no mutation                                                                    | 1           | Done (tested)                                                                                                                         |
| 3.1.2-3 server-authoritative state, no SQL injection                                        | 1-3         | Done (partly tested)                                                                                                                  |
| 3.1.4 global + per-column search, limits                                                    | 1, 3        | Done (tested, including combined and undeclared keys)                                                                                 |
| 3.1.5 multi-sort, relationship/custom sorts                                                 | 3           | Done (tested, limits and hostile keys/directions)                                                                                     |
| 3.1.6 select / multi / boolean / text / date-range / custom filters                         | 2           | Done (tested, allowlists and malformed values)                                                                                        |
| 3.1.7 simple/cursor pagination modes                                                        | 4           | Done (tested; cursor avoids count query)                                                                                              |
| 3.1.8 serializable state, shareable URLs                                                    | 1-3         | Done                                                                                                                                  |
| 3.1.9 labels, value resolution, safe relationship loading                                   | 5           | Value resolution and relationship loading tested; label localization not specifically tested                                          |
| 3.1.10 serialization visibility, opt-in projection                                          | 1, 5        | Done (visibility and projection tested)                                                                                               |
| 3.1.11-12 defaults, count avoidance                                                         | 4           | Done (defaults and pagination count avoidance tested)                                                                                 |
| 3.2 adapter parity, a11y, selection, slots/render props                                     | 7-8         | Core parity, accessible controls, selection, and custom cells tested                                                                  |
| 3.2.8-9 layered client, row key, building blocks                                            | 7-8         | Implemented; controller and package export checks run                                                                                 |
| 3.4 client: slots/render props, messages/locale/RTL, theming, `unstyled`/`classNames`, ARIA | 8           | Accessibility and custom cells tested; remaining presentation options not individually covered                                        |
| 3.4 client: Inertia options, navigation handler, SSR-safe storage, selection model          | 7           | Navigation, namespaced state, and selection tested; storage SSR check remains in package verification                                 |
| 3.3.1 CSV export                                                                            | 6           | Done (allowlist, formula neutralization, limits, and streaming tested)                                                                |
| 3.4 server: config, table names, key names, defaults                                        | 4           | Done (global/per-table defaults and key names tested)                                                                                 |
| 3.4 server: class tables, hooks, relation sources, label i18n, column customization         | 5           | Table definitions, hooks, projection, value resolution, and relationship filtering tested; label localization not specifically tested |
| 3.4.7 `Query\Builder` source                                                                | later minor | Deferred (decision below)                                                                                                             |
| 3.4 client customization (theming, i18n, hooks, options)                                    | 7-8         | Implemented; regression coverage in progress                                                                                          |
| 4 security regression tests                                                                 | 11          | Done for request state, filters, sorts, export, and serialization                                                                     |
| 5 packaging, exports, peers                                                                 | 0, 9        | Implemented; clean-install verification available                                                                                     |
| 6 SOLID structure                                                                           | 1-2         | Done so far (contracts, strategies)                                                                                                   |
| 9 CI                                                                                        | 0, 9, 11    | SQLite/PHP test jobs and MySQL/PostgreSQL jobs run green on GitHub                                                                    |
| 10 documentation                                                                            | 3, 10       | Complete guides and API/reference documentation Done                                                                                  |

**Decision (phase 5).** `Illuminate\Database\Query\Builder` (`DB::table()`) sources are deferred to a later minor release: they require the appliers, relation loading and row serialization to stop assuming Eloquent models. Hasmany/morphMany/hasOne relations and Eloquent builders are supported; other relation types are rejected with guidance. This does not affect the acceptance criteria.

**Approval note.** Scope in sections 3.4.7 (Query Builder / relation sources) and 3.4.4 (class-based tables) is the least certain; they are scheduled last within their phase and may move to a minor release without affecting the acceptance criteria.
