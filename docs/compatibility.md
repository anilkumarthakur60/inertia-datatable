# Compatibility

What the package **declares** it supports, and what has actually been **run**. Anything not marked verified has not been exercised, whatever the declared range says.

| Component                | Declared                                                    | Verified so far                                                                                                           | Not yet verified                                                                                                                |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| PHP                      | `^8.3`                                                      | 8.3, 8.4, 8.5 and 8.6 in CI (tests); 8.5 locally (PHPStan, Pint)                                                          | 8.3, 8.4 (in the CI matrix; the workflow has not run yet)                                                                       |
| Laravel                  | `^12.0 \|\| ^13.0`                                          | 12.77.0 and 13.48.0 (tests in CI and locally, PHPStan locally)                                                            | Other minors                                                                                                                    |
| Inertia (server)         | not a dependency                                            | n/a: `resolve()` returns a plain array that any Inertia version accepts as props                                          |                                                                                                                                 |
| Inertia (client)         | `@inertiajs/vue3`, `@inertiajs/react`: `^2.0.0 \|\| ^3.0.0` | Built against v2; type-checked inside v3 apps                                                                             | Runtime navigation in a browser with either version                                                                             |
| Vue                      | `^3.3.0`                                                    | 3.5 (component tests, type-checks)                                                                                        | 3.3, 3.4                                                                                                                        |
| React                    | `^18.0.0 \|\| ^19.0.0`                                      | 18.3 (component tests); 19 (type-checks, bundling)                                                                        | Runtime in a browser on 19                                                                                                      |
| Node (build and tooling) | `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`                      | 22 and 24 in CI; 24 locally                                                                                               | 20 (in the CI matrix; not run yet)                                                                                              |
| TypeScript consumers     | any with `moduleResolution` `bundler` or `NodeNext`         | 5.x, both modes, `skipLibCheck` off, in a clean install                                                                   | Older TypeScript                                                                                                                |
| Module format            | ESM only                                                    | Imported in Node from a clean install                                                                                     | CommonJS is not supported                                                                                                       |
| Server-side rendering    | n/a                                                         | The three entry points import in Node without `window`; the core controller runs without it; `browserStorage` is SSR-safe | Rendering the components themselves on the server                                                                               |
| Databases                | Eloquent-supported                                          | SQLite (in-memory); MySQL 8.4 and PostgreSQL 17 (full suite in CI); MySQL 9.6 (locally)                                   | PostgreSQL is configured in CI but not yet run (its generated search SQL is unit-tested); MariaDB and SQL Server are unverified |
| Browsers                 | Evergreen                                                   | none                                                                                                                      | not tested in a browser                                                                                                         |

## Laravel and PHP support

The package supports the Laravel releases that are still maintained. Laravel's own support windows, which the CI matrix follows:

| Laravel | PHP       | Release           | Bug fixes until   | Security fixes until | This package                                                      |
| ------- | --------- | ----------------- | ----------------- | -------------------- | ----------------------------------------------------------------- |
| 10      | 8.1 - 8.3 | February 14, 2023 | August 6, 2024    | February 4, 2025     | Not supported (end of life)                                       |
| 11      | 8.2 - 8.4 | March 12, 2024    | September 3, 2025 | March 12, 2026       | Not supported (end of life)                                       |
| 12      | 8.2 - 8.5 | February 24, 2025 | August 13, 2026   | February 24, 2027    | Supported on PHP 8.3 - 8.5                                        |
| 13      | 8.3 - 8.6 | March 17, 2026    | Q3 2027           | March 17, 2028       | Supported on PHP 8.3 - 8.5; 8.6 passes but is marked experimental |

The package requires PHP 8.3 or newer, so Laravel 12 on PHP 8.2 is outside its range even though Laravel allows it. The CI matrix runs every supported pair (PHP 8.3, 8.4 and 8.5 on Laravel 12 and 13), plus PHP 8.6 on Laravel 13 as an allowed-to-fail experimental job. When Laravel ends security fixes for a release, the package drops it in the next major version. Check [laravel.com/docs/releases](https://laravel.com/docs/releases) for the current dates.

## Optional peers

Install only the framework you use. The Vue entry imports only `vue` and `@inertiajs/vue3`; the React entry imports only `react`, `react/jsx-runtime` and `@inertiajs/react`; the core imports nothing. This is checked automatically on the packed tarball (`pnpm verify:package`).

## Reading this page

"Verified" means a command was run and passed in this repository's development environment. It is not a support guarantee. The CI jobs ran green on GitHub on 17 December 2026 (PHP 8.3 to 8.6, MySQL, PostgreSQL, Node 22 and 24). browser behavior is also untested.
