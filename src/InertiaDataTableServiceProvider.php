<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable;

use Illuminate\Support\ServiceProvider;

/**
 * Optional: registers and publishes the config file. The package also works without
 * this provider, using its built-in defaults.
 */
final class InertiaDataTableServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__.'/../config/inertia-datatable.php', 'inertia-datatable');
    }

    public function boot(): void
    {
        if ($this->app->runningInConsole()) {
            $this->publishes(
                [__DIR__.'/../config/inertia-datatable.php' => config_path('inertia-datatable.php')],
                'inertia-datatable-config',
            );
        }
    }
}
