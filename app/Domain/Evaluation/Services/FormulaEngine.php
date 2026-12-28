<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Services;

use App\Domain\Evaluation\Exceptions\InvalidFormulaException;

final class FormulaEngine
{
    private const array PRECEDENCE = [
        '+' => 1,
        '-' => 1,
        '*' => 2,
        '/' => 2,
        'u-' => 3,
    ];

    private const int MAX_LENGTH = 500;

    private const int MAX_TOKENS = 150;

    private const int MAX_PAREN_DEPTH = 20;

    /**
     * Valida sintaxe, parênteses e variáveis permitidas sem precisar de valores reais
     *
     * @param  array<int, string>  $allowedVariables
     */
    public function validate(string $formula, array $allowedVariables): void
    {
        $tokens = $this->tokenize($formula);
        $rpn = $this->toRpn($tokens);

        foreach ($tokens as $token) {
            if ($token['type'] === 'variable' && ! in_array($token['value'], $allowedVariables, true)) {
                throw InvalidFormulaException::unknownVariable($token['value']);
            }
        }

        // Simula a avaliação com valores dummy (1.0) para garantir que a árvore de operadores fecha corretamente
        $dummyValues = array_fill_keys($allowedVariables, 1.0);
        $this->evaluateRpn($rpn, $dummyValues);
    }

    /**
     * Retorna a lista única de variáveis usadas na fórmula
     *
     * @return array<int, string>
     */
    public function extractVariables(string $formula): array
    {
        $tokens = $this->tokenize($formula);
        $variables = [];

        foreach ($tokens as $token) {
            if ($token['type'] === 'variable') {
                $variables[$token['value']] = true;
            }
        }

        return array_keys($variables);
    }

    /**
     * Calcula o resultado final da fórmula para um conjunto de notas
     *
     * @param  array<string, float|int>  $values
     */
    public function evaluate(string $formula, array $values, int $precision = 2): float
    {
        $tokens = $this->tokenize($formula);
        $rpn = $this->toRpn($tokens);

        $result = $this->evaluateRpn($rpn, $values);

        return round($result, $precision);
    }

    /**
     * @return array<int, array{type: string, value: string}>
     */
    private function tokenize(string $formula): array
    {
        $trimmed = trim($formula);

        if ($trimmed === '') {
            throw InvalidFormulaException::emptyFormula();
        }

        if (strlen($trimmed) > self::MAX_LENGTH) {
            throw InvalidFormulaException::formulaTooLong(self::MAX_LENGTH);
        }

        $tokens = [];
        $length = strlen($trimmed);
        $i = 0;

        while ($i < $length) {
            $char = $trimmed[$i];

            if (ctype_space($char)) {
                $i++;

                continue;
            }

            if (ctype_digit($char) || $char === '.') {
                if (! preg_match('/\G\d+(?:\.\d+)?/', $trimmed, $matches, 0, $i)) {
                    throw InvalidFormulaException::unexpectedCharacter($char, $i);
                }

                $number = $matches[0];
                $nextPos = $i + strlen($number);

                if ($nextPos < $length && $trimmed[$nextPos] === '.') {
                    throw InvalidFormulaException::unexpectedCharacter('.', $nextPos);
                }

                $tokens[] = ['type' => 'number', 'value' => $number];
                $i = $nextPos;

                continue;
            }

            if (preg_match('/\G[a-zA-Z_][a-zA-Z0-9_]*/', $trimmed, $matches, 0, $i)) {
                $tokens[] = ['type' => 'variable', 'value' => $matches[0]];
                $i += strlen($matches[0]);

                continue;
            }

            if (in_array($char, ['+', '-', '*', '/'], true)) {
                $prev = $tokens[count($tokens) - 1] ?? null;
                $isUnary = $char === '-' && (
                    $prev === null
                    || $prev['type'] === 'operator'
                    || $prev['type'] === 'lparen'
                );

                $tokens[] = [
                    'type' => 'operator',
                    'value' => $isUnary ? 'u-' : $char,
                ];
                $i++;

                continue;
            }

            if ($char === '(') {
                $tokens[] = ['type' => 'lparen', 'value' => '('];
                $i++;

                continue;
            }

            if ($char === ')') {
                $tokens[] = ['type' => 'rparen', 'value' => ')'];
                $i++;

                continue;
            }

            throw InvalidFormulaException::unexpectedCharacter($char, $i);
        }

        if (count($tokens) > self::MAX_TOKENS) {
            throw InvalidFormulaException::tooManyTokens(self::MAX_TOKENS);
        }

        return $tokens;
    }

    /**
     * Converte tokens em Notação Polonesa Reversa (Shunting-yard)
     *
     * @param  array<int, array{type: string, value: string}>  $tokens
     * @return array<int, array{type: string, value: string}>
     */
    private function toRpn(array $tokens): array
    {
        $output = [];
        $operators = [];
        $prevType = null;
        $depth = 0;

        foreach ($tokens as $token) {
            $type = $token['type'];

            // Impede operandos seguidos sem operador (ex: "a b", "2 (a)", "(a) 2")
            if (
                in_array($type, ['number', 'variable', 'lparen'], true)
                && in_array($prevType, ['number', 'variable', 'rparen'], true)
            ) {
                throw InvalidFormulaException::invalidSyntax();
            }

            if ($type === 'number' || $type === 'variable') {
                $output[] = $token;
            } elseif ($type === 'operator') {
                $op = $token['value'];
                $isRightAssociative = $op === 'u-';

                while ($operators !== []) {
                    $top = $operators[count($operators) - 1];

                    if ($top['type'] !== 'operator') {
                        break;
                    }

                    $topPrec = self::PRECEDENCE[$top['value']];
                    $currPrec = self::PRECEDENCE[$op];

                    if (($isRightAssociative && $currPrec < $topPrec) || (! $isRightAssociative && $currPrec <= $topPrec)) {
                        $output[] = array_pop($operators);
                    } else {
                        break;
                    }
                }

                $operators[] = $token;
            } elseif ($type === 'lparen') {
                $depth++;

                if ($depth > self::MAX_PAREN_DEPTH) {
                    throw InvalidFormulaException::nestingTooDeep(self::MAX_PAREN_DEPTH);
                }

                $operators[] = $token;
            } elseif ($type === 'rparen') {
                $depth--;

                if ($prevType === 'lparen') {
                    throw InvalidFormulaException::invalidSyntax();
                }

                $foundLeftParen = false;

                while ($operators !== []) {
                    $top = array_pop($operators);

                    if ($top['type'] === 'lparen') {
                        $foundLeftParen = true;

                        break;
                    }

                    $output[] = $top;
                }

                if (! $foundLeftParen) {
                    throw InvalidFormulaException::mismatchedParentheses();
                }
            }

            $prevType = $type;
        }

        while ($operators !== []) {
            $top = array_pop($operators);

            if ($top['type'] === 'lparen') {
                throw InvalidFormulaException::mismatchedParentheses();
            }

            $output[] = $top;
        }

        return $output;
    }

    /**
     * @param  array<int, array{type: string, value: string}>  $rpn
     * @param  array<string, float|int>  $values
     */
    private function evaluateRpn(array $rpn, array $values): float
    {
        $stack = [];

        foreach ($rpn as $token) {
            if ($token['type'] === 'number') {
                $number = (float) $token['value'];

                if (! is_finite($number)) {
                    throw InvalidFormulaException::nonFiniteResult();
                }

                $stack[] = $number;

                continue;
            }

            if ($token['type'] === 'variable') {
                if (! array_key_exists($token['value'], $values)) {
                    throw InvalidFormulaException::missingVariableValue($token['value']);
                }

                $value = (float) $values[$token['value']];

                if (! is_finite($value)) {
                    throw InvalidFormulaException::nonFiniteResult();
                }

                $stack[] = $value;

                continue;
            }

            if ($token['value'] === 'u-') {
                if (count($stack) < 1) {
                    throw InvalidFormulaException::invalidSyntax();
                }

                $stack[] = -array_pop($stack);

                continue;
            }

            if (count($stack) < 2) {
                throw InvalidFormulaException::invalidSyntax();
            }

            $right = array_pop($stack);
            $left = array_pop($stack);

            $result = match ($token['value']) {
                '+' => $left + $right,
                '-' => $left - $right,
                '*' => $left * $right,
                '/' => $right == 0.0
                    ? throw InvalidFormulaException::divisionByZero()
                    : $left / $right,
                default => throw InvalidFormulaException::invalidSyntax(),
            };

            if (! is_finite($result)) {
                throw InvalidFormulaException::nonFiniteResult();
            }

            $stack[] = $result;
        }

        if (count($stack) !== 1) {
            throw InvalidFormulaException::invalidSyntax();
        }

        if (! is_finite($stack[0])) {
            throw InvalidFormulaException::nonFiniteResult();
        }

        return $stack[0];
    }
}
