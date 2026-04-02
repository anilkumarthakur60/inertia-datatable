<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Http\Request;

it('drops unlisted sorts, invalid filters, invalid page sizes and malformed pages', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Zed', 'email' => 'zed@x.test', 'status' => 'active'],
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->sortable(),
            Column::make('email'),
            Column::make('status')->filterable(['active' => 'Active']),
        ])
        ->perPageOptions([10, 25], default: 10)
        ->resolve(Request::create('/users', 'GET', [
            'sort' => 'email',
            'dir' => 'wrong',
            'per_page' => 50000,
            'page' => '-1',
            'filters' => ['status' => 'deleted', 'email' => 'secret'],
        ]));

    expect($result['state']['sort'])->toBe('')
        ->and($result['state']['direction'])->toBe('asc')
        ->and($result['state']['per_page'])->toBe(10)
        ->and($result['state']['page'])->toBe(1)
        ->and($result['state']['filters'])->toBe([])
        ->and($result['data'])->toHaveCount(2);
});

it('resolves the same table repeatedly without mutating the base query', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active'],
    ]);

    $base = UserRecord::query();
    $table = DataTable::make($base)->columns([Column::make('name')->searchable()]);

    $first = $table->resolve(Request::create('/users', 'GET', ['q' => 'Ada']));
    $second = $table->resolve(Request::create('/users'));
    $third = $table->resolve(Request::create('/users', 'GET', ['q' => 'Ada']));

    expect($first['meta']['total'])->toBe(1)
        ->and($second['meta']['total'])->toBe(2)
        ->and($third)->toEqual($first)
        ->and($base->toBase()->wheres)->toBe([]);
});

it('ignores array-valued and non-scalar request inputs', function (): void {
    UserRecord::query()->insert([['name' => 'Ada', 'email' => 'a@x.test', 'status' => 'active']]);

    $result = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->searchable()->sortable(), Column::make('status')->filterable(['active' => 'Active'])])
        ->resolve(Request::create('/users', 'GET', [
            'q' => ['x'], 'sort' => ['name'], 'dir' => ['desc'], 'page' => ['1'], 'per_page' => ['10'],
            'filters' => ['status' => ['active'], 'name' => ['a' => 'b']],
        ]));

    expect($result['state']['search'])->toBe('')
        ->and($result['state']['sort'])->toBe('')
        ->and($result['state']['filters'])->toBe([])
        ->and($result['data'])->toHaveCount(1);
});
