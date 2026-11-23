# Upgrading and versioning

## Status

No version has been released yet; the first release will be `0.1.0`. There is nothing to upgrade from. This page defines how upgrades will work and what is covered, so you know what to rely on.

## Versioning policy

The Composer package (`anil/inertia-datatable`) and the npm package (`@anil-labs/inertia-datatable`) are released together with the **same version number**, and follow [Semantic Versioning](https://semver.org/):

- **Patch** (`0.1.1`): bug fixes only.
- **Minor** (`0.2.0`): new features, backwards compatible. While the version is below `1.0`, a minor release may also include breaking changes; each is listed under "Changed" or "Removed" in the [changelog](https://github.com/anilkumarthakur60/inertia-datatable/blob/main/CHANGELOG.md) with what to do about it.
- **Major** (`2.0.0`, after `1.0`): breaking changes, with a migration section added to this page.

Pin to a minor range (`^0.1`) until `1.0`.

## What counts as public API

Covered by the versioning promise:

| Area                      | Public                                                                                                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PHP                       | `DataTable` and `Column` public methods; everything in `Contracts\` and `Filters\`; `Export\ExportTooLargeException`; the keys of `config/inertia-datatable.php`                     |
| Request/response contract | The query-string parameters and their meaning; the JSON payload shape. The payload is **additive** within a major version: new fields may appear, existing fields keep their meaning |
| JS                        | Everything exported from `@anil-labs/inertia-datatable/core`, `/vue` and `/react`; the `@anil-labs/inertia-datatable/style.css` entry                                                |
| Styling                   | The `--idt-*` CSS variables and the region names accepted by `classNames` (default classes are `idt`, `idt__*`)                                                                      |
| Text                      | The keys of `messages`. New keys may be added; removing or renaming one is a breaking change                                                                                         |

**Not covered** (may change in any release): everything under `State\`, `Query\`, `Config\`, `Support\` and `Export\CsvExporter` (marked `@internal`), and any file path inside `dist/`. Deep imports such as `@anil-labs/inertia-datatable/dist/vue.js` are blocked by the package's `exports` map; use the documented entry points.

## Upgrading

For any release:

1. Read the changelog entries between your version and the target.
2. Update both packages to the same version: `composer update anil/inertia-datatable` and `npm install @anil-labs/inertia-datatable@<version>` (or your package manager's equivalent).
3. Run your tests. If you wrote custom `Filter` classes, `TableDefinition`s or macros, re-run them: those are your integration points with the package.
4. Rebuild your front end so the new `dist/` (and `style.css`) is used.

The payload is designed to be additive, so a client and server on different versions within the same major should keep working, but you only get a feature when both sides have it, and mixed versions are not tested. Keep them in lockstep.

## Upgrading your own dependencies

When you upgrade Laravel, Inertia, Vue, React or PHP, check [Compatibility](../compatibility.md) first: it lists what the package declares and what has actually been verified.

## If you used a development build

If you tried the package from the repository before the first release, two behaviors changed:

- Clicking a sortable header now cycles ascending, then descending, then off (Shift+click adds a secondary sort). Before, it toggled between ascending and descending.
- Column preferences are now saved as `{ v: 2, visibility, order }`. The previous visibility-only format is still read, so nothing is lost on upgrade; rolling back to an older release makes it ignore the new format (users see the server's column defaults once).
- Dark mode now follows the app (`.dark` / `data-theme="dark"`) instead of `prefers-color-scheme`. Add `theme="system"` to keep following the operating system.
- The UI was redesigned (shadcn style): filters moved into a side sheet, the footer was restructured, and `Pagination` no longer renders the result range (use `Summary`). If you override the stylesheet or use `classNames` on the old regions, re-check your styling.
- Type declarations moved to `dist/types/`. Nothing changes if you import only the documented entry points.
