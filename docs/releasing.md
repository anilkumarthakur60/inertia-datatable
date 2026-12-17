# Releasing

For maintainers. One release publishes two packages from this repository with the same version: the Composer package (from the repository root) and the npm package (from `packages/inertia-datatable`). Nothing has been published yet; this describes the procedure and has not been executed.

## Before the first release (one time)

- [x] Create the GitHub repository, add it as `origin`, and push. It is private for now; make it public before release. Keep CI green: the matrix covers PHP 8.3 to 8.5 (and 8.6 as experimental) on Laravel 12 and 13, plus Node 22 and 24.
- [ ] Add `repository`, `homepage` and `bugs` to both `composer.json` (`support`) and `packages/inertia-datatable/package.json`, with the real URLs.
- [ ] Confirm the author, license (`MIT`) and the package names are what you want public: `anil/inertia-datatable` on Packagist, `@anil-labs/inertia-datatable` on npm (a scoped package needs the npm org or user scope to exist).
- [ ] Finish **test hardening**: the plan marks it release-blocking. The tests exist; what remains is a green PostgreSQL job on GitHub.
- [ ] Decide the version. The JS manifest says `0.1.0`; Composer takes its version from the git tag.
- [ ] Submit the repository on [packagist.org](https://packagist.org) and enable the GitHub webhook so new tags are picked up automatically.
- [ ] Log in to npm (`npm login`); consider enabling two-factor authentication for publishing.

## Every release

1. **Start from a clean, green `main`.**

    ```bash
    git switch main && git pull
    composer check                     # Pint, PHPStan, Pest
    pnpm typecheck && pnpm test:js
    pnpm verify:package:install        # builds, packs, installs into a clean project, checks Node and TypeScript
    pnpm verify:archive                # the Composer archive contains only the PHP package
    ```

2. **Changelog.** Rename `## [Unreleased]` to `## [x.y.z] - YYYY-MM-DD`, add a fresh empty `## [Unreleased]` above it, and make sure every breaking change is listed with its migration step (and mirrored in [Upgrading](guide/upgrading.md)).

3. **Version.** Set `"version"` in `packages/inertia-datatable/package.json` to `x.y.z`. Composer has no version field by design.

4. **Commit and tag.**

    ```bash
    git commit -am "Release x.y.z"
    git tag -a vx.y.z -m "x.y.z"
    git push origin main vx.y.z
    ```

    Packagist publishes the Composer release from the tag (the webhook, or "Update" on the package page).

5. **Publish to npm** from the package directory, after rebuilding from the tagged commit:

    ```bash
    cd packages/inertia-datatable
    pnpm build
    npm pack --dry-run                 # last look at exactly what ships
    npm publish --access public        # add --provenance when publishing from CI
    ```

6. **Verify the published artifacts** in a throwaway project, not just locally:

    ```bash
    composer require anil/inertia-datatable:^x.y
    npm install @anil-labs/inertia-datatable@x.y.z
    ```

    Import each entry point and render a table from a real payload.

7. **Announce** with a GitHub release whose notes are the changelog section.

## If something is wrong after publishing

- **npm**: you cannot republish a version. Publish a fixed patch release; `npm deprecate @anil-labs/inertia-datatable@x.y.z "message"` warns users of the bad one. Unpublishing is only possible within a short window and is discouraged.
- **Packagist**: tags are immutable in practice. Fix forward with a new tag. Do not move or delete a tag users may already have installed.
- **Security issues**: follow the project's [security policy](https://github.com/anilkumarthakur60/inertia-datatable/blob/main/SECURITY.md) and publish an advisory with the fixed version.
