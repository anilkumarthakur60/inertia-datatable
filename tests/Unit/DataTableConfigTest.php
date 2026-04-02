<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;

it('rejects duplicate columns', function (): void {
    expect(fn () => DataTable::make(UserRecord::query())->columns([Column::make('a'), Column::make('a')]))
        ->toThrow(InvalidArgumentException::class);
});

it('rejects page-size options that exclude the default', function (): void {
    expect(fn () => DataTable::make(UserRecord::query())->perPageOptions([10, 20], default: 5))
        ->toThrow(InvalidArgumentException::class);
});

it('rejects non-positive limits', function (): void {
    expect(fn () => DataTable::make(UserRecord::query())->maxSearchLength(0))->toThrow(InvalidArgumentException::class)
        ->and(fn () => DataTable::make(UserRecord::query())->maxFilters(0))->toThrow(InvalidArgumentException::class);
});
