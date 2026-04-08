<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Http\Request;

it('applies only allow-listed filter values', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Ava', 'email' => 'ava@x.test', 'status' => 'inactive'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->searchable(),
            Column::make('status')->filterable(['active' => 'Active', 'inactive' => 'Inactive']),
        ])
        ->resolve(Request::create('/users', 'GET', ['filters' => ['status' => 'inactive']]));

    expect($result['data'])->toHaveCount(1)
        ->and($result['data'][0]['name'])->toBe('Ava')
        ->and($result['state']['filters'])->toBe(['status' => 'inactive']);
});

it('caps the number of applied filters', function (): void {
    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->filterable(['a' => 'A']),
            Column::make('email')->filterable(['b' => 'B']),
            Column::make('status')->filterable(['c' => 'C']),
        ])
        ->maxFilters(2)
        ->resolve(Request::create('/users', 'GET', ['filters' => ['name' => 'a', 'email' => 'b', 'status' => 'c']]));

    expect($result['state']['filters'])->toHaveCount(2);
});

it('normalizes multi-select and boolean filters before applying them', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active', 'enabled' => true],
        ['name' => 'Ava', 'email' => 'ava@x.test', 'status' => 'inactive', 'enabled' => true],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active', 'enabled' => false],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('status')->multiFilter(['active' => 'Active', 'inactive' => 'Inactive']),
            Column::make('enabled')->booleanFilter(),
        ])
        ->resolve(Request::create('/users', 'GET', [
            'filters' => [
                'status' => ['active', 'invalid', 'active', ['nested']],
                'enabled' => 'on',
            ],
        ]));

    expect(array_column($result['data'], 'name'))->toBe(['Ada'])
        ->and($result['state']['filters'])->toBe(['status' => ['active'], 'enabled' => '1']);

    $invalidBoolean = DataTable::make(UserRecord::query())
        ->columns([Column::make('enabled')->booleanFilter()])
        ->resolve(Request::create('/users', 'GET', ['filters' => ['enabled' => 'perhaps']]));

    expect($invalidBoolean['state']['filters'])->toBe([])
        ->and($invalidBoolean['data'])->toHaveCount(3);
});

it('normalizes bounded text filters and treats wildcard characters literally', function (): void {
    UserRecord::query()->insert([
        ['name' => 'A_1 record', 'email' => 'a@x.test', 'status' => 'active'],
        ['name' => 'Axx1 record', 'email' => 'b@x.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->textFilter('contains', maxLength: 3)])
        ->resolve(Request::create('/users', 'GET', ['filters' => ['name' => ' A_1 trailing text ']]));

    expect(array_column($result['data'], 'name'))->toBe(['A_1 record'])
        ->and($result['state']['filters'])->toBe(['name' => 'A_1']);

    $malformed = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->textFilter()])
        ->resolve(Request::create('/users', 'GET', ['filters' => ['name' => ['nested' => 'value']]]));

    expect($malformed['state']['filters'])->toBe([])
        ->and($malformed['data'])->toHaveCount(2);
});

it('accepts strict date bounds and swaps reversed ranges', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Jan', 'email' => 'jan@x.test', 'status' => 'active', 'created_at' => '2026-01-15 12:00:00'],
        ['name' => 'Feb', 'email' => 'feb@x.test', 'status' => 'active', 'created_at' => '2026-02-15 12:00:00'],
        ['name' => 'Mar', 'email' => 'mar@x.test', 'status' => 'active', 'created_at' => '2026-03-15 12:00:00'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([Column::make('created_at')->dateRangeFilter()])
        ->resolve(Request::create('/users', 'GET', [
            'filters' => ['created_at' => ['from' => '2026-03-01', 'to' => '2026-01-31']],
        ]));

    expect(array_column($result['data'], 'name'))->toBe(['Feb'])
        ->and($result['state']['filters'])->toBe([
            'created_at' => ['from' => '2026-01-31', 'to' => '2026-03-01'],
        ]);

    $invalid = DataTable::make(UserRecord::query())
        ->columns([Column::make('created_at')->dateRangeFilter()])
        ->resolve(Request::create('/users', 'GET', [
            'filters' => ['created_at' => ['from' => '2026-02-30', 'to' => 'not-a-date']],
        ]));

    expect($invalid['state']['filters'])->toBe([])
        ->and($invalid['data'])->toHaveCount(3);
});

it('runs custom filter callbacks only for allow-listed values', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@example.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@other.test', 'status' => 'active'],
    ]);

    $applied = [];
    $table = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('email')->filterUsing(['company' => 'Company'], function ($query, $value, $column) use (&$applied): void {
                $applied[] = [$value, $column];
                $query->where($column, 'like', '%@example.test');
            }),
        ]);

    $invalid = $table->resolve(Request::create('/users', 'GET', ['filters' => ['email' => 'company OR 1=1']]));
    expect($invalid['state']['filters'])->toBe([])
        ->and($invalid['data'])->toHaveCount(2)
        ->and($applied)->toBe([]);

    $valid = $table->resolve(Request::create('/users', 'GET', ['filters' => ['email' => 'company']]));
    expect(array_column($valid['data'], 'name'))->toBe(['Ada'])
        ->and($applied)->toBe([['company', 'email']]);
});
