<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Query\Grammars\PostgresGrammar;

/**
 * Builds escaped, parameterized LIKE constraints. The attribute is wrapped by the
 * query grammar and the pattern is always a bound value.
 *
 * @internal
 */
final class Like
{
    public static function escape(string $value): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $value);
    }

    public static function contains(string $value): string
    {
        return '%'.self::escape($value).'%';
    }

    public static function startsWith(string $value): string
    {
        return self::escape($value).'%';
    }

    /**
     * @param  Builder<Model>  $query
     * @param  'and'|'or'  $boolean
     */
    public static function where(Builder $query, string $attribute, string $pattern, string $boolean = 'and'): void
    {
        $grammar = $query->getQuery()->getGrammar();
        $column = $grammar->wrap($attribute);

        // PostgreSQL's LIKE is case-sensitive and rejects non-text columns, unlike SQLite and MySQL.
        $sql = $grammar instanceof PostgresGrammar
            ? "CAST({$column} AS text) ILIKE ? ESCAPE '!'"
            : "{$column} LIKE ? ESCAPE '!'";

        $query->whereRaw($sql, [$pattern], $boolean);
    }
}
