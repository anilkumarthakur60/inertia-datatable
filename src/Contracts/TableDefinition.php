<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Contracts;

use Anil\InertiaDataTable\Column;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasOneOrMany;

/**
 * A reusable table definition: the authorized base query and the declared columns.
 * Resolved through the container, so constructor dependencies (the current user, a tenant) are injected.
 * Build it with `DataTable::from(UsersTable::class)`.
 */
interface TableDefinition
{
    /**
     * The already-authorized, tenant-scoped query.
     *
     * @return Builder<Model>|HasOneOrMany<Model, Model, mixed>
     */
    public function query(): Builder|HasOneOrMany;

    /**
     * @return list<Column>
     */
    public function columns(): array;
}
