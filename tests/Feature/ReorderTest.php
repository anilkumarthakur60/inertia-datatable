<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

final class ReorderItem extends Model
{
    protected $table = 'reorder_items';

    protected $guarded = [];

    public $timestamps = false;
}

beforeEach(function (): void {
    Schema::dropIfExists('reorder_items'); // other drivers keep tables between tests
    Schema::create('reorder_items', function ($table): void {
        $table->id();
        $table->string('name');
        $table->unsignedInteger('position');
        $table->integer('owner');
        $table->unique(['owner', 'position']); // the strictest realistic constraint
    });

    foreach ([1 => 6, 2 => 4] as $owner => $count) {
        for ($i = 1; $i <= $count; $i++) {
            ReorderItem::create(['name' => "o{$owner}-{$i}", 'position' => $i, 'owner' => $owner]);
        }
    }
});

function reorderTable(): DataTable
{
    return DataTable::make(ReorderItem::query()->where('owner', 1))
        ->columns([Column::make('name'), Column::make('position')->sortable()])
        ->reorderable('position', '/items/reorder');
}

function move(array $body): int
{
    return reorderTable()->reorder(Request::create('/items/reorder', 'POST', $body))->getStatusCode();
}

it('matches a plain list move for every from, target and position, under a unique index', function (): void {
    foreach (range(1, 6) as $from) {
        foreach (range(1, 6) as $to) {
            foreach (['before', 'after'] as $position) {
                if ($from === $to) {
                    continue;
                }

                DB::table('reorder_items')->where('owner', 1)->update(['position' => DB::raw('position + 100')]);
                DB::table('reorder_items')->where('owner', 1)->update(['position' => DB::raw('id')]);
                $expected = range(1, 6);
                array_splice($expected, array_search($from, $expected), 1);
                array_splice($expected, array_search($to, $expected) + ($position === 'after' ? 1 : 0), 0, [$from]);

                expect(move(['id' => $from, 'target' => $to, 'position' => $position]))->toBe(200)
                    ->and(ReorderItem::where('owner', 1)->orderBy('position')->pluck('id')->all())->toBe($expected,
                        "move {$from} {$position} {$to}")
                    ->and(ReorderItem::where('owner', 1)->orderBy('position')->pluck('position')->all())->toBe(range(1,
                        6))
                    ->and(ReorderItem::where('owner', 2)->orderBy('position')->pluck('position')->all())->toBe(range(1,
                        4));
            }
        }
    }
});

it('refuses rows outside the base query', function (): void {
    expect(fn () => move(['id' => 1, 'target' => 8, 'position' => 'after']))->toThrow(HttpException::class)
        ->and(fn () => move(['id' => 8, 'target' => 1, 'position' => 'after']))->toThrow(HttpException::class)
        ->and(ReorderItem::where('owner', 2)->pluck('position')->all())->toBe(range(1, 4));
});

it('exposes the payload and accepts the exact JSON the browser sends', function (): void {
    expect(reorderTable()->resolve(Request::create('/items'))['reorder'])->toBe(['column' => 'position', 'url' => '/items/reorder']);

    $request = Request::create('/items/reorder', 'POST', [], [], [], ['CONTENT_TYPE' => 'application/json'], '{"id":"2","target":"5","position":"after"}');
    expect(reorderTable()->reorder($request)->getData(true))->toBe(['id' => '2', 'position' => 5]);
});

it('validates the configuration and the input', function (): void {
    expect(fn () => DataTable::make(ReorderItem::query())->reorderable('position',
        'javascript:alert(1)'))->toThrow(InvalidArgumentException::class)
        ->and(fn (
        ) => DataTable::make(ReorderItem::query())->columns([Column::make('position')])->reorderable('position',
            '/r')->resolve(Request::create('/i')))->toThrow(InvalidArgumentException::class)
        ->and(fn () => move(['id' => 1, 'target' => 1, 'position' => 'after']))->toThrow(ValidationException::class)
        ->and(fn () => move(['id' => 1, 'target' => 2, 'position' => 'middle']))->toThrow(ValidationException::class);
});
