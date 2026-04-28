<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

it('clamps an out-of-range page to the last page', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'a@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'b@x.test', 'status' => 'active'],
        ['name' => 'Cy', 'email' => 'c@x.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')])
        ->perPageOptions([2], default: 2)
        ->resolve(Request::create('/users', 'GET', ['page' => 99]));

    expect($result['state']['page'])->toBe(2)
        ->and($result['meta']['current_page'])->toBe(2)
        ->and($result['data'])->toHaveCount(1);
});

it('returns a valid empty payload for an empty dataset and a high page', function (): void {
    $result = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')])
        ->resolve(Request::create('/users', 'GET', ['page' => 5]));

    expect($result['data'])->toBe([])
        ->and($result['state']['page'])->toBe(1)
        ->and($result['meta']['total'])->toBe(0);
});

it('uses simple pagination without totals and resets an empty out-of-range page', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'a@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'b@x.test', 'status' => 'active'],
        ['name' => 'Cy', 'email' => 'c@x.test', 'status' => 'active'],
    ]);

    $table = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')])
        ->perPageOptions([2], default: 2)
        ->paginationMode('simple');

    $page = $table->resolve(Request::create('/users', 'GET', ['page' => 2]));
    $outOfRange = $table->resolve(Request::create('/users', 'GET', ['page' => 99]));

    expect($page['meta'])->toMatchArray([
        'mode' => 'simple',
        'current_page' => 2,
        'last_page' => null,
        'total' => null,
        'has_more' => false,
    ])
        ->and($page['data'])->toHaveCount(1)
        ->and($outOfRange['state']['page'])->toBe(1)
        ->and($outOfRange['data'])->toHaveCount(2);
});

it('paginates by opaque cursors without running a count query', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'a@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'b@x.test', 'status' => 'active'],
        ['name' => 'Cy', 'email' => 'c@x.test', 'status' => 'active'],
    ]);

    $table = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->sortable()])
        ->perPageOptions([2], default: 2)
        ->paginationMode('cursor');

    DB::connection()->flushQueryLog();
    DB::connection()->enableQueryLog();
    $first = $table->resolve(Request::create('/users'));
    $queries = DB::connection()->getQueryLog();
    DB::connection()->disableQueryLog();

    $next = $table->resolve(Request::create('/users', 'GET', ['cursor' => $first['meta']['next_cursor']]));

    expect(array_column($first['data'], 'name'))->toBe(['Ada', 'Bob'])
        ->and($first['meta'])->toMatchArray([
            'mode' => 'cursor',
            'current_page' => null,
            'last_page' => null,
            'total' => null,
            'has_more' => true,
        ])
        ->and($first['meta']['next_cursor'])->toBeString()
        ->and($first['meta']['prev_cursor'])->toBeNull()
        ->and(array_column($next['data'], 'name'))->toBe(['Cy'])
        ->and(collect($queries)->pluck('query')->filter(fn (string $sql): bool => str_contains(strtolower($sql), 'count(')))->toBeEmpty();
});
