<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Tests\Fixtures;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

final class UserRecord extends Model
{
    protected $table = 'users';

    protected $guarded = [];

    public $timestamps = false;

    public function team(): BelongsTo
    {
        return $this->belongsTo(TeamRecord::class, 'team_id');
    }
}
