<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

final class EditItem extends Model
{
    protected $table = 'edit_items';

    protected $guarded = [];

    protected $casts = ['active' => 'boolean'];
}

beforeEach(function (): void {
    Schema::dropIfExists('edit_items'); // other drivers keep tables between tests
    Schema::create('edit_items', function ($table): void {
        $table->id();
        $table->string('name');
        $table->boolean('active')->default(false);
        $table->integer('qty')->default(0);
        $table->string('status')->default('draft');
        $table->date('due')->nullable();
        $table->integer('owner');
        $table->boolean('locked')->default(false);
        $table->timestamps();
    });

    EditItem::create(['name' => 'mine', 'owner' => 1]);
    EditItem::create(['name' => 'locked-row', 'owner' => 1, 'locked' => true]);
    EditItem::create(['name' => 'theirs', 'owner' => 2]);
});

function editTable(): DataTable
{
    return DataTable::make(EditItem::query()->where('owner', 1))
        ->columns([
            Column::make('name')->editable('text')->editableWhen(fn (EditItem $row): bool => ! $row->locked),
            Column::make('active')->toggleable(),
            Column::make('qty')->editable('number')->editRules(['required', 'integer', 'between:0,99']),
            Column::make('status')->editableSelect(['draft' => 'Draft', 'live' => 'Live']),
            Column::make('due')->editable('date'),
            Column::make('owner'),
        ])
        ->editable('/items/update');
}

function edit(array $body): JsonResponse
{
    return editTable()->update(Request::create('/items/update', 'POST', $body));
}

it('advertises editing in the payload, per column and per table', function (): void {
    $payload = editTable()->resolve(Request::create('/items'));

    expect($payload['edit'])->toBe(['url' => '/items/update']);
    expect(collect($payload['columns'])->pluck('edit.type', 'key')->all())
        ->toBe(['name' => 'text', 'active' => 'toggle', 'qty' => 'number', 'status' => 'select', 'due' => 'date', 'owner' => null]);
    expect(collect($payload['columns'])->firstWhere('key', 'status')['edit']['options'])
        ->toBe([['value' => 'draft', 'label' => 'Draft'], ['value' => 'live', 'label' => 'Live']]);
});

it('marks locked cells per row', function (): void {
    $rows = collect(editTable()->resolve(Request::create('/items'))['data'])->keyBy('name');

    expect($rows['mine'])->not->toHaveKey('_locked');
    expect($rows['locked-row']['_locked'])->toBe(['name']);
});

it('saves each editable type through the model', function (): void {
    $id = EditItem::where('name', 'mine')->value('id');

    expect(edit(['id' => $id, 'column' => 'active', 'value' => true])->getData(true)['value'])->toBeTrue();
    expect(EditItem::find($id)->active)->toBeTrue();

    edit(['id' => $id, 'column' => 'qty', 'value' => 7]);
    edit(['id' => $id, 'column' => 'status', 'value' => 'live']);
    edit(['id' => $id, 'column' => 'due', 'value' => '2026-05-01']);
    edit(['id' => $id, 'column' => 'name', 'value' => 'renamed']);

    $item = EditItem::find($id);
    expect([$item->qty, $item->status, $item->due, $item->name])->toBe([7, 'live', '2026-05-01', 'renamed']);
});

it('returns the saved row', function (): void {
    $id = EditItem::where('name', 'mine')->value('id');
    $body = edit(['id' => $id, 'column' => 'qty', 'value' => 5])->getData(true);

    expect($body['id'])->toBe((string) $id)->and($body['column'])->toBe('qty')->and($body['value'])->toBe(5)->and($body['row']['qty'])->toBe(5);
});

it('refuses rows the base query cannot see', function (): void {
    $theirs = EditItem::where('name', 'theirs')->value('id');

    expect(fn () => edit(['id' => $theirs, 'column' => 'qty', 'value' => 1]))->toThrow(HttpException::class);
    expect(EditItem::find($theirs)->qty)->toBe(0);
});

it('refuses locked rows with 403', function (): void {
    $id = EditItem::where('name', 'locked-row')->value('id');

    try {
        edit(['id' => $id, 'column' => 'name', 'value' => 'hacked']);
        $this->fail('expected 403');
    } catch (HttpException $e) {
        expect($e->getStatusCode())->toBe(403);
    }

    expect(EditItem::find($id)->name)->toBe('locked-row');
});

it('refuses columns that are not editable', function (): void {
    $id = EditItem::where('name', 'mine')->value('id');

    foreach (['owner', 'locked', 'id', 'nope'] as $column) {
        expect(fn () => edit(['id' => $id, 'column' => $column, 'value' => 9]))->toThrow(ValidationException::class);
    }
    expect(EditItem::find($id)->owner)->toBe(1);
});

it('validates values', function (): void {
    $id = EditItem::where('name', 'mine')->value('id');

    foreach ([
        ['qty', 100], ['qty', 'abc'], ['qty', 1.5], ['status', 'hacked'], ['due', 'not-a-date'], ['active', 'maybe'], ['name', str_repeat('x', 300)], ['qty', null],
    ] as [$column, $value]) {
        expect(fn () => edit(['id' => $id, 'column' => $column, 'value' => $value]))->toThrow(ValidationException::class);
    }
    expect(EditItem::find($id)->qty)->toBe(0);
});

it('refuses editing computed and relation columns at declaration time', function (): void {
    expect(fn () => Column::make('a.b')->editable())->toThrow(InvalidArgumentException::class);
    expect(fn () => Column::make('x')->computed(fn () => 1)->toggleable())->toThrow(InvalidArgumentException::class);
    expect(fn () => Column::make('x')->editable('select'))->toThrow(InvalidArgumentException::class);
});

it('requires editable() on the table', function (): void {
    $table = DataTable::make(EditItem::query())->columns([Column::make('name')->editable()]);

    expect(fn () => $table->update(Request::create('/x', 'POST', ['id' => 1, 'column' => 'name', 'value' => 'a'])))->toThrow(LogicException::class);
});
