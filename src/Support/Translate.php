<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Support;

use Illuminate\Container\Container;

/**
 * Resolves user-facing text through Laravel's translator at resolve time, so the request's
 * locale applies. Literal strings pass through unchanged when no translation exists.
 *
 * @internal
 */
final class Translate
{
    public static function text(string $text): string
    {
        $container = Container::getInstance();

        if ($text === '' || ! $container->bound('translator')) {
            return $text;
        }

        $translated = $container->make('translator')->get($text);

        return is_string($translated) ? $translated : $text;
    }
}
