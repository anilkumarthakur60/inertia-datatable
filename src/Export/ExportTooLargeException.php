<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Export;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Thrown before any output is sent when the filtered result exceeds the export row limit.
 * It is an HTTP 422 exception, so Laravel renders it as a normal error response.
 */
final class ExportTooLargeException extends HttpException
{
    public function __construct(public readonly int $total, public readonly int $limit)
    {
        parent::__construct(422, "The export contains {$total} rows, which exceeds the limit of {$limit}. Narrow the filters and try again.");
    }
}
