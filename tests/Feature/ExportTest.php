<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Export\ExportTooLargeException;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Http\Request;

it('streams only exportable columns and neutralizes spreadsheet formulas', function (): void {
    UserRecord::query()->insert([
        ['name' => '=1+1', 'email' => 'formula@x.test', 'status' => 'active'],
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'inactive'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active'],
    ]);

    $response = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->label('=Name')->exportable(),
            Column::make('email'),
            Column::make('status')->label('Status')->filterable(['active' => 'Active', 'inactive' => 'Inactive'])
                ->exportable()->exportUsing(static fn (UserRecord $user): string => strtoupper($user->status)),
        ])
        ->perPageOptions([1], default: 1)
        ->export(Request::create('/users', 'GET', ['page' => 2, 'filters' => ['status' => 'active']]), 'users export');

    ob_start();
    $response->sendContent();
    $contents = (string) ob_get_clean();
    $lines = array_values(array_filter(explode("\n", trim($contents))));
    $header = str_getcsv(ltrim($lines[0], "\xEF\xBB\xBF"));

    expect($header)->toBe(["'=Name", 'Status'])
        ->and(str_getcsv($lines[1]))->toBe(["'=1+1", 'ACTIVE'])
        ->and(str_getcsv($lines[2]))->toBe(['Bob', 'ACTIVE'])
        ->and($response->headers->get('Content-Type'))->toBe('text/csv; charset=UTF-8')
        ->and($response->headers->get('Content-Disposition'))->toContain('users_export.csv')
        ->and($response->headers->get('Cache-Control'))->toBe('no-store, private');
});

it('rejects exports above the configured limit before streaming', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active'],
    ]);

    expect(fn () => DataTable::make(UserRecord::query())
        ->columns([Column::make('name')->exportable()])
        ->maxExportRows(1)
        ->export())
        ->toThrow(ExportTooLargeException::class, 'exceeds the limit of 1');
});

it('requires at least one explicitly exportable column', function (): void {
    expect(fn () => DataTable::make(UserRecord::query())
        ->columns([Column::make('name')])
        ->export())
        ->toThrow(InvalidArgumentException::class, 'Mark at least one column exportable()');
});
