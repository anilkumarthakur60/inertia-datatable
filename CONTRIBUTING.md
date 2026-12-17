# Contributing

## Layout

| Path                                            | Purpose                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `src/`                                          | Laravel package (`DataTable`, `Column` are the public API; `State/`, `Query/`, `Support/` are internal) |
| `tests/Unit`, `tests/Feature`, `tests/Fixtures` | Pest tests and Eloquent fixtures                                                                        |
| `packages/inertia-datatable`                    | JS package: `src/core` (framework-neutral), `src/vue`, `src/react`, `src/styles`                        |
| `docs/`                                         | Requirements, plans, and user documentation                                                             |

## Workflow

```bash
composer install && pnpm install   # needs Node 22 or newer (Vitest and jsdom require it)
composer test        # Laravel tests
pnpm typecheck       # TypeScript
pnpm test:js         # Vitest
pnpm build           # build the JS package
pnpm lint            # ESLint for packages/ and docs/ (warnings fail)
pnpm lint:fix        # ...and fix what it can
pnpm format          # Prettier for packages/ and docs/ (the PHP side uses Pint)
pnpm format:check    # Check Prettier formatting
pnpm docs:reference  # regenerate docs/reference/ (messages and class names) from the source
pnpm docs:build      # check the reference pages are current, then build the documentation site
composer format:check # Pint for PHP (run `composer format` to fix)
composer analyse     # PHPStan/Larastan, level 6
pnpm verify:package:install  # packs the JS package and checks it in a clean project
pnpm verify:archive    # the Composer archive contains only the PHP package (checks the last commit)
composer check         # style, analysis and tests together
pnpm check             # everything: JS lint, format, types, tests, then `composer check`
```

`pnpm install` also enables a pre-commit hook (`.githooks/pre-commit`) that runs Prettier and ESLint on the staged files in `packages/` and `docs/` and Pint on staged PHP files. Skip it once with `git commit --no-verify`; CI runs the full checks anyway.

- Add or update tests with every behavior change, including hostile-input cases for anything touching query state.
- Public payload fields are additive within a major version.
- Vue code must not import React and vice versa; shared code goes in `src/core`.
- Update `CHANGELOG.md` under "Unreleased".
