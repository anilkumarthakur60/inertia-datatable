<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Tests;

use Anil\InertiaDataTable\InertiaDataTableServiceProvider;
use Illuminate\Support\Facades\Schema;
use Orchestra\Testbench\TestCase as Orchestra;
use RuntimeException;

abstract class TestCase extends Orchestra
{
    protected function getPackageProviders($app): array
    {
        return [InertiaDataTableServiceProvider::class];
    }

    protected function defineEnvironment($app): void
    {
        $driver = getenv('DB_CONNECTION') ?: 'sqlite';
        $app['config']->set('database.default', 'testing');
        $connection = $app['config']->get("database.connections.{$driver}");

        if (! is_array($connection)) {
            throw new RuntimeException("The [{$driver}] database connection is not configured.");
        }

        if ($driver === 'sqlite') {
            $connection['database'] = ':memory:';
            $connection['foreign_key_constraints'] = true;
        } else {
            $connection['host'] = getenv('DB_HOST') ?: '127.0.0.1';
            $connection['port'] = getenv('DB_PORT') ?: ($driver === 'pgsql' ? '5432' : '3306');
            $connection['database'] = getenv('DB_DATABASE') ?: 'inertia_datatable';
            $connection['username'] = getenv('DB_USERNAME') ?: 'root';
            $connection['password'] = getenv('DB_PASSWORD') ?: '';
        }

        $app['config']->set('database.connections.testing', $connection);
    }

    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropIfExists('users');
        Schema::dropIfExists('teams');

        Schema::create('users', function ($table): void {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('status');
            $table->foreignId('team_id')->nullable();
            $table->boolean('enabled')->default(false);
            $table->dateTime('created_at')->nullable();
        });

        Schema::create('teams', function ($table): void {
            $table->id();
            $table->string('name');
        });
    }
}
