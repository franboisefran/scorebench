<?php

declare(strict_types=1);

namespace App\Support;

use DateTimeInterface;
use Illuminate\Support\Carbon;
use Symfony\Component\HttpFoundation\StreamedResponse;

final readonly class CsvExporter
{
    /**
     * @param  list<string>  $header
     * @param  iterable<int, list<mixed>>  $rows
     */
    public static function download(
        string $filename,
        array $header,
        iterable $rows,
        string $delimiter = ';',
    ): StreamedResponse {
        return response()->streamDownload(function () use ($header, $rows, $delimiter): void {
            $output = fopen('php://output', 'w');

            if ($output === false) {
                return;
            }

            // BOM UTF-8 para abrir com acentuação correta no Excel e LibreOffice
            fwrite($output, "\xEF\xBB\xBF");

            fputcsv($output, array_map(self::sanitizeCell(...), $header), $delimiter, '"', '');

            foreach ($rows as $row) {
                fputcsv($output, array_map(self::sanitizeCell(...), $row), $delimiter, '"', '');
            }

            fclose($output);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public static function formatDateTime(DateTimeInterface|string|null $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }

        return Carbon::parse($value)
            ->timezone('America/Sao_Paulo')
            ->format('d/m/Y H:i:s');
    }

    public static function sanitizeCell(mixed $value): string
    {
        if ($value === null) {
            return '';
        }

        $string = is_bool($value) ? ($value ? 'Sim' : 'Não') : (string) $value;

        if ($string === '') {
            return '';
        }

        $trimmed = ltrim($string, " \t\r\n");
        $firstChar = $string[0];
        $firstSignificantChar = $trimmed !== '' ? $trimmed[0] : '';

        if (
            in_array($firstChar, ['=', '+', '-', '@', "\t", "\r"], true)
            || in_array($firstSignificantChar, ['=', '+', '-', '@'], true)
        ) {
            return "'".$string;
        }

        return $string;
    }
}
