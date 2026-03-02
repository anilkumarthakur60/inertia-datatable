<?php

declare(strict_types=1);

namespace Anil\InertiaDataTable\Export;

use Anil\InertiaDataTable\Column;
use Anil\InertiaDataTable\Support\RowValue;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Streams a filtered query as CSV in fixed-size chunks, never holding the full result in memory.
 *
 * - Only columns marked exportable are written.
 * - Cells that a spreadsheet could execute as formulas are neutralized.
 * - The row limit is checked up front (an oversized export fails before any output) and enforced
 *   again while streaming, in case rows were added in between.
 *
 * @internal
 */
final class CsvExporter
{
    /**
     * @param  list<Column>  $columns  exportable columns, in output order
     */
    public function __construct(
        private readonly array $columns,
        private readonly int $maxRows,
        private readonly int $chunkSize,
        private readonly bool $bom,
    ) {}

    /**
     * @param  Builder<Model>  $query  filtered and ordered, with eager loads applied
     * @param  Closure(Model): array<string, mixed>  $rowBuilder  the table's row pipeline
     */
    public function stream(Builder $query, Closure $rowBuilder, string $filename): StreamedResponse
    {
        $total = (clone $query)->toBase()->getCountForPagination();

        if ($total > $this->maxRows) {
            throw new ExportTooLargeException($total, $this->maxRows);
        }

        $headers = array_map(static fn (Column $column): string => $column->toArray()['label'], $this->columns);

        $response = new StreamedResponse(function () use ($query, $rowBuilder, $headers): void {
            $out = fopen('php://output', 'wb');

            if ($this->bom) {
                fwrite($out, "\xEF\xBB\xBF");
            }

            $this->write($out, array_map([self::class, 'neutralize'], $headers));

            $written = 0;

            foreach ((clone $query)->lazy($this->chunkSize) as $model) {
                if ($written >= $this->maxRows) {
                    break;
                }

                $row = $rowBuilder($model);
                $this->write($out, array_map(
                    fn (Column $column): string => self::cell($column->hasExportResolver() ? $column->resolveExport($model) : RowValue::get($row, $column->name())),
                    $this->columns,
                ));

                $written++;
            }

            fclose($out);
        });

        $response->headers->set('Content-Type', 'text/csv; charset=UTF-8');
        $response->headers->set('Content-Disposition', HeaderUtils::makeDisposition(HeaderUtils::DISPOSITION_ATTACHMENT, $filename, 'export.csv'));
        $response->headers->set('Cache-Control', 'no-store, private');
        $response->headers->set('X-Content-Type-Options', 'nosniff');

        return $response;
    }

    /**
     * @param  resource  $out
     * @param  list<string>  $cells
     */
    private function write($out, array $cells): void
    {
        fputcsv($out, $cells, ',', '"', '');
    }

    private static function cell(mixed $value): string
    {
        if ($value === null) {
            return '';
        }

        if (is_bool($value)) {
            return $value ? 'true' : 'false';
        }

        if (is_int($value) || is_float($value)) {
            return (string) $value;
        }

        if (is_string($value)) {
            return self::neutralize($value);
        }

        if ($value instanceof \Stringable) {
            return self::neutralize((string) $value);
        }

        return self::neutralize((string) json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR));
    }

    /**
     * Prefix a quote when spreadsheet software could treat the text as a formula (OWASP CSV injection).
     * Plain numbers such as "-5" or "+1.5" are left alone.
     */
    private static function neutralize(string $text): string
    {
        if ($text === '' || ! in_array($text[0], ['=', '+', '-', '@', "\t", "\r", "\n"], true) || is_numeric($text)) {
            return $text;
        }

        return "'".$text;
    }
}
