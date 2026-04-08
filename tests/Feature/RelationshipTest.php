<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\TeamRecord;
use Anil\InertiaDataTable\Tests\Fixtures\UserRecord;
use Illuminate\Http\Request;

it('searches and filters declared relationship columns and includes their values', function (): void {
    $team = TeamRecord::query()->create(['name' => 'Clinic']);
    UserRecord::query()->create([
        'name' => 'Ada',
        'email' => 'ada@x.test',
        'status' => 'active',
        'team_id' => $team->getKey(),
    ]);

    $result = DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name'),
            Column::make('team.name')->searchable()->filterable(['Clinic' => 'Clinic']),
        ])
        ->resolve(Request::create('/users', 'GET', [
            'q' => 'Clin',
            'filters' => ['team.name' => 'Clinic'],
        ]));

    expect($result['data'])->toHaveCount(1)
        ->and($result['data'][0]['team']['name'])->toBe('Clinic');
});

function relationshipUsers(): void
{
    $clinic = TeamRecord::query()->create(['name' => 'Clinic']);
    $lab = TeamRecord::query()->create(['name' => 'Lab_100%']);

    UserRecord::query()->insert([
        ['name' => 'Ada', 'email' => 'ada@x.test', 'status' => 'active', 'team_id' => $clinic->getKey()],
        ['name' => 'Bob', 'email' => 'bob@x.test', 'status' => 'active', 'team_id' => $lab->getKey()],
        ['name' => 'Cy', 'email' => 'cy@x.test', 'status' => 'active', 'team_id' => null],
    ]);
}

function relationshipTable(): DataTable
{
    return DataTable::make(UserRecord::query())
        ->columns([
            Column::make('name'),
            Column::make('team.name')->searchable()->filterable(['Clinic' => 'Clinic', 'Lab_100%' => 'Lab']),
        ]);
}

it('returns only rows whose related record matches, excluding rows without one', function (): void {
    relationshipUsers();

    $result = relationshipTable()->resolve(Request::create('/users', 'GET', ['filters' => ['team.name' => 'Clinic']]));

    expect(array_column($result['data'], 'name'))->toBe(['Ada']);
});

it('only filters relationship columns by the declared options', function (): void {
    relationshipUsers();

    $result = relationshipTable()->resolve(Request::create('/users', 'GET', ['filters' => ['team.name' => 'Clin%']]));

    expect($result['state']['filters'])->toBe([])
        ->and(array_column($result['data'], 'name'))->toBe(['Ada', 'Bob', 'Cy']);
});

it('searches relationship columns with escaped wildcards', function (): void {
    relationshipUsers();

    $wildcard = relationshipTable()->resolve(Request::create('/users', 'GET', ['q' => '%']));
    $literal = relationshipTable()->resolve(Request::create('/users', 'GET', ['q' => '100%']));

    expect(array_column($literal['data'], 'name'))->toBe(['Bob'])
        ->and(array_column($wildcard['data'], 'name'))->toBe(['Bob']);
});

it('ignores filters and per-column search for relations that are not declared', function (): void {
    relationshipUsers();

    $result = relationshipTable()->resolve(Request::create('/users', 'GET', [
        'filters' => ['secrets.name' => 'x', 'team.password' => 'x', 'team' => 'Clinic'],
        'column_search' => ['secrets.name' => 'x', 'team.password' => 'x'],
    ]));

    expect($result['state']['filters'])->toBe([])
        ->and($result['state']['column_search'])->toBe([])
        ->and($result['data'])->toHaveCount(3);
});

it('does not allow sorting by a relationship column from the query string', function (): void {
    relationshipUsers();

    $result = relationshipTable()->resolve(Request::create('/users', 'GET', ['sort' => 'team.name']));

    expect($result['state']['sorts'])->toBe([]);
});
