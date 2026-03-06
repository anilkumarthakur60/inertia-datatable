<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Query;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

/**
 * Moves one row next to another by renumbering an integer position column.
 *
 * Both rows are looked up through the table's base query, so a row the user may not see can neither be
 * moved nor be used as a target (the same boundary as every other table request). Only rows whose
 * position lies between the old and the new slot are shifted by one; nothing else is touched.
 *
 * Writes go through the query builder: model events and `updated_at` are not fired for the shifted
 * rows. Positions are expected to be unique integers; a unique index on the column is fine.
 */
final class RowReorderer
{
    /**
     * @param  Builder<Model>  $base
     */
    public function __construct(private readonly Builder $base, private readonly string $column) {}

    /**
     * @param  'before'|'after'  $position
     * @return int The moved row's new position.
     */
    public function move(string $id, string $target, string $position): int
    {
        $model = $this->base->getModel();

        return $model->getConnection()->transaction(function () use ($model, $id, $target, $position): int {
            $positions = $this->positionsOf($model, [$id, $target]);

            if (count($positions) !== 2) {
                abort(404);
            }

            $from = $positions[$id];
            $anchor = $positions[$target];

            $to = $from < $anchor
                ? ($position === 'before' ? $anchor - 1 : $anchor)
                : ($position === 'before' ? $anchor : $anchor + 1);

            if ($to === $from) {
                return $to;
            }

            // Rows between the old and the new slot move one step the other way.
            [$low, $high, $step] = $from < $to ? [$from + 1, $to, -1] : [$to, $from - 1, 1];

            $between = $this->scoped($model)
                ->select($model->getQualifiedKeyName().' as idt_key')
                ->whereBetween($model->qualifyColumn($this->column), [$low, $high])
                ->where($model->getQualifiedKeyName(), '!=', $id)
                ->toBase()
                ->pluck('idt_key')
                ->all();

            // A unique index on the position column must never see a duplicate, not even for an instant.
            // So every affected row first leaves for a free range above the current maximum, then lands
            // in its final slot; all the slots it needs are empty by then.
            $away = ((int) $model->newQueryWithoutScopes()->toBase()->max($this->column)) + 1;
            $keyName = $model->getKeyName();
            $chunks = array_chunk($between, 500);

            $moved = fn () => $model->newQueryWithoutScopes()->toBase()->where($keyName, $id);
            $others = fn (array $chunk) => $model->newQueryWithoutScopes()->toBase()->whereIn($keyName, $chunk);

            $moved()->increment($this->column, $away);
            foreach ($chunks as $chunk) {
                $others($chunk)->increment($this->column, $away);
            }

            foreach ($chunks as $chunk) {
                $others($chunk)->decrement($this->column, $away - $step);
            }
            $moved()->update([$this->column => $to]);

            return $to;
        });
    }

    /**
     * @param  list<string>  $keys
     * @return array<string, int> key => position, for the rows the base query can see
     */
    private function positionsOf(Model $model, array $keys): array
    {
        $rows = $this->scoped($model)
            ->select([$model->getQualifiedKeyName().' as idt_key', $model->qualifyColumn($this->column).' as idt_pos'])
            ->whereIn($model->getQualifiedKeyName(), $keys)
            ->lockForUpdate()
            ->toBase()
            ->get();

        $positions = [];

        foreach ($rows as $row) {
            if (! is_numeric($row->idt_pos) || (string) (int) $row->idt_pos !== (string) $row->idt_pos) {
                throw ValidationException::withMessages([
                    'id' => 'Rows without an integer position cannot be reordered.',
                ]);
            }

            $positions[(string) $row->idt_key] = (int) $row->idt_pos;
        }

        return $positions;
    }

    /**
     * @return Builder<Model>
     */
    private function scoped(Model $model): Builder
    {
        return (clone $this->base)->setEagerLoads([])->reorder();
    }
}
