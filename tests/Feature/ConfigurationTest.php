<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Http\Request;

it('applies validated default sorting and filters only when request keys are absent', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'inactive'],
    ]);

    $table = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->sortable(),
            Column::make('status')->filterable(['active' => 'Active', 'inactive' => 'Inactive']),
        ])
        ->defaultSort('-name')
        ->defaultFilters(['status' => 'active']);

    $defaults = $table->resolve(Request::create('/users'));
    $cleared = $table->resolve(Request::create('/users', 'GET', ['sort' => '', 'filters' => '']));

    expect(array_column($defaults['data'], 'name'))->toBe(['Ada'])
        ->and($defaults['state']['sorts'])->toBe([['column' => 'name', 'direction' => 'desc']])
        ->and($defaults['defaults'])->toMatchArray([
            'sorts' => [['column' => 'name', 'direction' => 'desc']],
            'filters' => ['status' => 'active'],
        ])
        ->and($cleared['state']['sorts'])->toBe([])
        ->and($cleared['state']['filters'])->toBe([])
        ->and($cleared['data'])->toHaveCount(2);
});

it('namespaces overridden query keys and ignores unprefixed inputs', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->name('users')
        ->keys(['search' => 'term', 'per_page' => 'limit'])
        ->columns([Column::make('name')->searchable()])
        ->perPageOptions([1, 2], default: 2)
        ->resolve(Request::create('/users', 'GET', [
            'users_term' => 'Ada',
            'users_limit' => '1',
            'q' => 'Bob',
            'per_page' => '2',
        ]));

    expect($result['keys'])->toMatchArray([
        'search' => 'users_term',
        'per_page' => 'users_limit',
        'sort' => 'users_sort',
        'filters' => 'users_filters',
    ])
        ->and($result['state']['search'])->toBe('Ada')
        ->and($result['state']['per_page'])->toBe(1)
        ->and(array_column($result['data'], 'name'))->toBe(['Ada']);
});

it('uses global config defaults while allowing per-table overrides', function (): void {
    config()->set('inertia-datatable.per_page_options', [5, 25]);
    config()->set('inertia-datatable.default_per_page', 25);
    config()->set('inertia-datatable.max_search_length', 3);

    $result = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->searchable()])
        ->resolve(Request::create('/users', 'GET', ['q' => 'long search']));

    $overridden = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->searchable()])
        ->perPageOptions([1], default: 1)
        ->maxSearchLength(20)
        ->resolve(Request::create('/users', 'GET', ['q' => 'long search']));

    expect($result['state']['per_page'])->toBe(25)
        ->and($result['state']['search'])->toBe('lon')
        ->and($overridden['state']['per_page'])->toBe(1)
        ->and($overridden['state']['search'])->toBe('long search');
});
