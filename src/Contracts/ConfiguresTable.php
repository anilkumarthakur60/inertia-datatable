<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Contracts;

use Anil\InertiaDataTable\DataTable;

/**
 * Optional companion to TableDefinition for settings: name, defaults, limits, hooks.
 */
interface ConfiguresTable
{
    public function configure(DataTable $table): void;
}
