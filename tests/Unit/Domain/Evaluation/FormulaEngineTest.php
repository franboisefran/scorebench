<?php

declare(strict_types=1);

use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Domain\Evaluation\Services\FormulaEngine;

it('calculates weighted averages with parentheses and precedence', function (): void {
    $engine = new FormulaEngine;

    $result = $engine->evaluate(
        '(inovacao * 0.4) + (codigo * 0.4) + (impacto * 0.2)',
        [
            'inovacao' => 8.5,
            'codigo' => 9.0,
            'impacto' => 7.5,
        ],
    );

    expect($result)->toBe(8.5);
});

it('respects operator precedence without parentheses', function (): void {
    $engine = new FormulaEngine;

    $result = $engine->evaluate(
        'n1 + n2 * 2 - n3 / 2',
        ['n1' => 4, 'n2' => 3, 'n3' => 2],
    );

    expect($result)->toBe(9.0);
});

it('supports unary minus and nested parentheses', function (): void {
    $engine = new FormulaEngine;

    $result = $engine->evaluate(
        '((a + b) * 2) + (-c)',
        ['a' => 3, 'b' => 2, 'c' => 1.5],
    );

    expect($result)->toBe(8.5);
});

it('extracts unique variables from a formula', function (): void {
    $engine = new FormulaEngine;

    $vars = $engine->extractVariables('(criterio_a + criterio_b) / 2 + criterio_a * 0.1');

    expect($vars)->toBe(['criterio_a', 'criterio_b']);
});

it('validates a valid formula against allowed variables', function (): void {
    $engine = new FormulaEngine;

    expect(fn () => $engine->validate('(c1 * 0.6) + (c2 * 0.4)', ['c1', 'c2', 'c3']))
        ->not->toThrow(InvalidFormulaException::class);
});

it('rejects unknown variables during validation', function (): void {
    $engine = new FormulaEngine;

    expect(fn () => $engine->validate('(c1 + c_invalido) / 2', ['c1', 'c2']))
        ->toThrow(InvalidFormulaException::class, "A variável 'c_invalido' não pertence aos critérios deste desafio");
});

it('rejects empty formulas', function (): void {
    $engine = new FormulaEngine;

    expect(fn () => $engine->validate('   ', ['c1']))
        ->toThrow(InvalidFormulaException::class, 'A fórmula não pode estar vazia');
});

it('rejects mismatched parentheses', function (string $formula): void {
    $engine = new FormulaEngine;

    expect(fn () => $engine->validate($formula, ['a', 'b']))
        ->toThrow(InvalidFormulaException::class, 'Parênteses desbalanceados na fórmula');
})->with([
    '(a + b',
    'a + b)',
    '((a + b)',
]);

it('rejects invalid syntax and unexpected characters', function (string $formula): void {
    $engine = new FormulaEngine;

    expect(fn () => $engine->validate($formula, ['a', 'b']))
        ->toThrow(InvalidFormulaException::class);
})->with([
    'a + * b',
    'a b',
    '()',
    'a + $b',
    'system("ls")',
]);

it('throws on division by zero', function (): void {
    $engine = new FormulaEngine;

    expect(fn () => $engine->evaluate('a / b', ['a' => 10, 'b' => 0]))
        ->toThrow(InvalidFormulaException::class, 'Divisão por zero');
});

it('throws when a variable value is missing during evaluation', function (): void {
    $engine = new FormulaEngine;

    expect(fn () => $engine->evaluate('a + b', ['a' => 5]))
        ->toThrow(InvalidFormulaException::class, "Valor ausente para a variável 'b'");
});

it('rejects formulas whose evaluation overflows to infinity or nan', function (): void {
    $engine = new FormulaEngine;
    $overflowFormula = implode(' * ', array_fill(0, 20, '100000000000000000000'));

    expect(fn () => $engine->evaluate($overflowFormula, []))
        ->toThrow(InvalidFormulaException::class);
});
