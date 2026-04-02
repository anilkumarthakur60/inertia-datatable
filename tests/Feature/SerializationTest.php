<?php

declare(strict_types=1);

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\DataTable;
use Anil\InertiaDataTable\Tests\Fixtures\SecretRecord;
use Illuminate\Http\Request;

it('does not serialize hidden model attributes', function (): void {
    SecretRecord::query()->insert([['name' => 'Ada', 'email' => 'a@x.test', 'status' => 'active']]);

    $result = DataTable::make(SecretRecord::query())
        ->columns([Column::make('name'), Column::make('email')])
        ->resolve(Request::create('/users'));

    expect($result['data'][0])->not->toHaveKey('email')->and($result['data'][0])->toHaveKey('name');
});
