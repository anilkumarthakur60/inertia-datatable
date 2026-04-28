<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

it('uses a stable primary-key tie-breaker when the base query has its own order', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Ada', 'email' => 'ada2@x.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query()->orderBy('name'))
        ->columns([Column::make('name')])
        ->resolve(Request::create('/users'));

    expect(array_column($result['data'], 'id'))->toBe([1, 2]);
});

it('drops hostile multi-sort keys and caps the validated sort list', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'z@example.test', 'status' => 'active'],
        ['name' => 'Ada', 'email' => 'a@example.test', 'status' => 'inactive'],
        ['name' => 'Bob', 'email' => 'b@example.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->sortable(),
            Column::make('email')->sortable(),
            Column::make('status')->sortable(),
        ])
        ->maxSorts(2)
        ->resolve(Request::create('/users', 'GET', ['sort' => 'name;drop,-email,-status']));

    expect($result['state']['sorts'])->toBe([
        ['column' => 'email', 'direction' => 'desc'],
        ['column' => 'status', 'direction' => 'desc'],
    ])
        ->and(array_column($result['data'], 'email'))->toBe(['z@example.test', 'b@example.test', 'a@example.test']);
});

it('ignores valid sort keys beyond maxSorts', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'a@example.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->sortable(),
            Column::make('email')->sortable(),
            Column::make('status')->sortable(),
        ])
        ->maxSorts(2)
        ->resolve(Request::create('/users', 'GET', ['sort' => 'name,-email,-status']));

    expect($result['state']['sorts'])->toBe([
        ['column' => 'name', 'direction' => 'asc'],
        ['column' => 'email', 'direction' => 'desc'],
    ]);
});

it('passes only a validated direction to custom sort callbacks', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active'],
    ]);

    $directions = [];
    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->sortUsing(function (Builder $query, string $direction) use (&$directions): void {
                $directions[] = $direction;
                $query->orderBy('name', $direction);
            }),
        ])
        ->resolve(Request::create('/users', 'GET', ['sort' => 'name', 'dir' => 'desc;drop']));

    expect($result['state']['sorts'])->toBe([['column' => 'name', 'direction' => 'asc']])
        ->and(array_column($result['data'], 'name'))->toBe(['Ada', 'Bob'])
        ->and($directions)->toBe(['asc']);
});
