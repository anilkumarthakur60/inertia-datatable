<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Filters;

use Anil\InertiaDataTable\Contracts\Filter;
use Anil\InertiaDataTable\Support\ColumnScope;
use Anil\InertiaDataTable\Support\Like;
use Illuminate\Database\Eloquent\Builder;
use InvalidArgumentException;

/**
 * Free-text filter on one column. The match mode is fixed by the server, never by the request.
 */
final class TextFilter implements Filter
{
    public const CONTAINS = 'contains';

    public const STARTS_WITH = 'starts_with';

    public const EQUALS = 'equals';

    /**
     * @param  'contains'|'starts_with'|'equals'  $mode
     */
    public function __construct(
        private readonly string $mode = self::CONTAINS,
        private readonly int $maxLength = 100,
    ) {
        if (! in_array($mode, [self::CONTAINS, self::STARTS_WITH, self::EQUALS], true)) {
            throw new InvalidArgumentException("Unsupported text filter mode [{$mode}].");
        }

        if ($maxLength < 1) {
            throw new InvalidArgumentException('The text filter maximum length must be positive.');
        }
    }

    public function type(): string
    {
        return 'text';
    }

    public function normalize(mixed $value): ?string
    {
        if (! is_string($value) && ! is_int($value) && ! is_float($value)) {
            return null;
        }

        $text = mb_substr(trim((string) $value), 0, $this->maxLength);

        return $text === '' ? null : $text;
    }

    public function apply(Builder $query, string $column, string|array $value): void
    {
        $text = (string) $value;
        $mode = $this->mode;

        ColumnScope::apply($query, $column, static function (Builder $q, string $attribute) use ($text, $mode): void {
            match ($mode) {
                self::EQUALS => $q->where($attribute, $text),
                self::STARTS_WITH => Like::where($q, $attribute, Like::startsWith($text)),
                default => Like::where($q, $attribute, Like::contains($text)),
            };
        });
    }

    public function toArray(): array
    {
        return ['type' => $this->type(), 'mode' => $this->mode, 'max_length' => $this->maxLength];
    }
}
