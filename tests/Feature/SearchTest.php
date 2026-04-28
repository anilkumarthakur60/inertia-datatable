<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Http\Request;

it('searches declared fields, sorts only allow-listed columns and paginates', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Zed', 'email' => 'zed@x.test', 'status' => 'active'],
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Ava', 'email' => 'ava@x.test', 'status' => 'inactive'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->searchable()->sortable(),
            Column::make('email')->searchable(),
            Column::make('status'),
        ])
        ->perPageOptions([1, 2, 10], default: 2)
        ->resolve(Request::create('/users', 'GET', ['q' => 'a', 'sort' => 'name', 'dir' => 'asc', 'per_page' => 2]));

    expect($result['data'])->toHaveCount(2)
        ->and($result['data'][0]['name'])->toBe('Ada')
        ->and($result['meta']['total'])->toBe(2)
        ->and($result['meta']['per_page'])->toBe(2)
        ->and($result['per_page_options'])->toBe([1, 2, 10])
        ->and($result['state']['sort'])->toBe('name');
});

it('escapes LIKE wildcards in search terms', function (): void {
    UserRecord::query()->insert([
        ['name' => '100% sure', 'email' => 'a@x.test', 'status' => 'active'],
        ['name' => 'plain', 'email' => 'b@x.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->searchable()])
        ->resolve(Request::create('/users', 'GET', ['q' => '%']));

    expect($result['data'])->toHaveCount(1)->and($result['data'][0]['name'])->toBe('100% sure');
});

it('combines per-column search entries with global search and ignores undeclared columns', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada Lovelace', 'email' => 'ada@example.test', 'status' => 'active'],
        ['name' => 'Ada Byron', 'email' => 'byron@example.test', 'status' => 'active'],
        ['name' => 'Grace Hopper', 'email' => 'ada@example.test', 'status' => 'active'],
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->searchable()->columnSearchable(),
            Column::make('email')->columnSearchable(),
            Column::make('status'),
        ])
        ->resolve(Request::create('/users', 'GET', [
            'q' => 'Ada',
            'column_search' => ['email' => 'example.test', 'status' => 'active', 'name' => 'Lovelace'],
        ]));

    expect(array_column($result['data'], 'name'))->toBe(['Ada Lovelace'])
        ->and($result['state']['column_search'])->toBe(['email' => 'example.test', 'name' => 'Lovelace']);
});

it('matches regardless of case and searches non-text columns on every database', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada Lovelace', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active'],
    ]);

    $table = fn (string $term): array => array_column(
        DataTable::make(UserRecord::query())
            ->columns([Column::make('name')->searchable(), Column::make('id')->searchable()])
            ->resolve(Request::create('/users', 'GET', ['q' => $term]))['data'],
        'name',
    );

    expect($table('ADA'))->toBe(['Ada Lovelace'])
        ->and($table('lovelace'))->toBe(['Ada Lovelace'])
        ->and($table('1'))->toBe(['Ada Lovelace']);
});
