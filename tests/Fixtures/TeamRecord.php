<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Tests\Fixtures;

use Illuminate\Database\Eloquent\Model;

final class TeamRecord extends Model
{
    protected $table = 'teams';

    protected $guarded = [];

    public $timestamps = false;
}
