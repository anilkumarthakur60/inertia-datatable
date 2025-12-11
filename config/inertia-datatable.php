<?php

declare(strict_types=1);

/*
 * Global defaults for every table. Each value can be overridden per table with the
 * fluent API (perPageOptions(), maxSearchLength(), maxFilters(), maxSorts(),
 * paginationMode(), keys(), name()). Publish with:
 *
 *   php artisan vendor:publish --tag=inertia-datatable-config
 */
return [
    // Allowed page sizes and the default. The default must be one of the options.
    'per_page_options' => [10, 25, 50, 100],
    'default_per_page' => 10,

    // Resource limits applied to untrusted request input.
    'max_search_length' => 200,
    'max_filters' => 20,
    'max_sorts' => 3,

    // 'length' (total count), 'simple' (no COUNT query) or 'cursor' (keyset, no COUNT).
    'pagination' => 'length',

    // CSV export (DataTable::export()). An export larger than max_rows is refused with an HTTP 422
    // before any output is sent. Rows are streamed in chunks of chunk_size. The BOM helps Excel
    // detect UTF-8.
    'export' => [
        'max_rows' => 50000,
        'chunk_size' => 500,
        'bom' => true,
    ],

    // Query-string key names. Override only the ones you need; every key must be a
    // plain identifier and all keys must be unique. A table with a name() prefixes
    // each key with "{name}_".
    'keys' => [
        'search' => 'q',
        'sort' => 'sort',
        'direction' => 'dir',
        'filters' => 'filters',
        'page' => 'page',
        'per_page' => 'per_page',
        'column_search' => 'column_search',
        'cursor' => 'cursor',
    ],
];
