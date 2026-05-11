<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\Contracts\ConfiguresTable;
use Anil\InertiaDataTable\Contracts\TableDefinition;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

it('applies query hooks, row projection, mapping, value resolvers, and extra payloads', function (): void {
    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active'],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'inactive'],
    ]);

    $observedState = null;
    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name')->searchable()->value(static fn (UserRecord $user): string => strtoupper($user->name)),
        ])
        ->maxSearchLength(3)
        ->tapQuery(function (Builder $query, array $state) use (&$observedState): void {
            $observedState = $state;
            $query->where('status', 'active');
        })
        ->rows(static fn (UserRecord $user): array => [
            'id' => $user->id,
            'name' => $user->name,
            'private_field' => 'not projected',
        ])
        ->onlyDeclaredColumns()
        ->mapRows(static fn (array $row): array => $row + ['mapped' => $row['name'].'!'])
        ->extra(static fn (array $rows, array $state): array => [
            'count' => count($rows),
            'search' => $state['search'],
        ])
        ->resolve(Request::create('/users', 'GET', ['q' => '  adax ']));

    expect($result['data'])->toBe([['id' => 1, 'name' => 'ADA', 'mapped' => 'ADA!']])
        ->and($result['extra'])->toBe(['count' => 1, 'search' => 'ada'])
        ->and($observedState['search'])->toBe('ada')
        ->and($result['data'][0])->not->toHaveKey('private_field');
});

it('builds and configures a reusable table definition', function (): void {
    $definition = new class implements ConfiguresTable, TableDefinition
    {
        public function query(): Builder
        {
            return UserRecord::query();
        }

        public function columns(): array
        {
            return [Column::make('name')];
        }

        public function configure(DataTable $table): void
        {
            $table->name('accounts')->perPageOptions([1], default: 1);
        }
    };

    $result = DataTable::from($definition)->resolve(Request::create('/users'));

    expect($result['name'])->toBe('accounts')
        ->and($result['keys']['search'])->toBe('accounts_q')
        ->and($result['state']['per_page'])->toBe(1);
});
