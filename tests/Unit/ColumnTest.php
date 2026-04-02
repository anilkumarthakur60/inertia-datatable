<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\Support\ColumnPath;

it('rejects unsafe column identifiers', function (string $name): void {
    expect(fn () => Column::make($name))->toThrow(InvalidArgumentException::class);
})->with(['name desc', '', 'a..b', 'a;drop', '1abc', 'name`', 'a.b c']);

it('does not allow sorting relationship columns', function (): void {
    expect(fn () => Column::make('team.name')->sortable())->toThrow(InvalidArgumentException::class);
});

it('derives a label from the leaf segment', function (): void {
    expect(Column::make('team.created_at')->toArray()['label'])->toBe('Created At');
});

it('splits column paths', function (): void {
    expect(ColumnPath::relation('a.b.c'))->toBe('a.b')
        ->and(ColumnPath::leaf('a.b.c'))->toBe('c')
        ->and(ColumnPath::relation('name'))->toBeNull()
        ->and(ColumnPath::leaf('name'))->toBe('name');
});
