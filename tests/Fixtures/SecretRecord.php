<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Tests\Fixtures;

use Illuminate\Database\Eloquent\Model;

final class SecretRecord extends Model
{
    protected $table = 'users';

    protected $guarded = [];

    protected $hidden = ['email'];

    public $timestamps = false;
}
