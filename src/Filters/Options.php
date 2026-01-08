<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Filters;

use Anil\InertiaDataTable\Support\Translate;
use InvalidArgumentException;

/**
 * Immutable allow-list of filter values and their labels.
 */
final readonly class Options
{
    /** @var array<string, string> */
    private array $labels;

    /**
     * @param  array<int|string, string>  $options  value => label
     */
    public function __construct(array $options)
    {
        if ($options === []) {
            throw new InvalidArgumentException('A data table filter needs at least one option.');
        }

        $labels = [];

        foreach ($options as $value => $label) {
            if (! is_string($label)) {
                throw new InvalidArgumentException('Data table filter labels must be strings.');
            }

            $labels[(string) $value] = $label;
        }

        $this->labels = $labels;
    }

    public function has(string $value): bool
    {
        return array_key_exists($value, $this->labels);
    }

    public function count(): int
    {
        return count($this->labels);
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public function toArray(): array
    {
        $list = [];

        foreach ($this->labels as $value => $label) {
            $list[] = ['value' => (string) $value, 'label' => Translate::text($label)];
        }

        return $list;
    }
}
