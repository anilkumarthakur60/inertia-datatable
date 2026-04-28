<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Support\Like;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Database\MySqlConnection;
use Illuminate\Database\PostgresConnection;
use Illuminate\Database\SQLiteConnection;

function likeSql(string $connection): string
{
    $driver = match ($connection) {
        'pgsql' => new PostgresConnection(static fn () => null, 'app'),
        'mysql' => new MySqlConnection(static fn () => null, 'app'),
        default => new SQLiteConnection(static fn () => null, ':memory:'),
    };

    $query = UserRecord::query();
    $query->setQuery($driver->query()->from('users'));

    Like::where($query, 'name', '%ada%');

    return $query->toSql();
}

it('uses a case-insensitive, text-cast match on PostgreSQL', function (): void {
    expect(likeSql('pgsql'))->toBe('select * from "users" where CAST("name" AS text) ILIKE ? ESCAPE \'!\'');
});

it('keeps plain LIKE on SQLite and MySQL, which already ignore case', function (): void {
    expect(likeSql('sqlite'))->toBe('select * from "users" where "name" LIKE ? ESCAPE \'!\'')
        ->and(likeSql('mysql'))->toBe('select * from `users` where `name` LIKE ? ESCAPE \'!\'');
});
