<?php

declare(strict_types=1);

namespace App\Domain\Evaluation\Exceptions;

use RuntimeException;

final class InvalidFormulaException extends RuntimeException
{
    public static function emptyFormula(): self
    {
        return new self('A fórmula não pode estar vazia');
    }

    public static function unexpectedCharacter(string $char, int $position): self
    {
        return new self("Caractere inesperado '{$char}' na posição {$position} da fórmula");
    }

    public static function mismatchedParentheses(): self
    {
        return new self('Parênteses desbalanceados na fórmula');
    }

    public static function invalidSyntax(): self
    {
        return new self('Sintaxe matemática inválida na fórmula');
    }

    public static function unknownVariable(string $variable): self
    {
        return new self("A variável '{$variable}' não pertence aos critérios deste desafio");
    }

    public static function missingVariableValue(string $variable): self
    {
        return new self("Valor ausente para a variável '{$variable}'");
    }

    public static function divisionByZero(): self
    {
        return new self('Divisão por zero detectada ao calcular a fórmula');
    }

    public static function formulaTooLong(int $maxLength): self
    {
        return new self("A fórmula excede o limite máximo de {$maxLength} caracteres");
    }

    public static function tooManyTokens(int $maxTokens): self
    {
        return new self("A fórmula excede o limite máximo de {$maxTokens} elementos");
    }

    public static function nestingTooDeep(int $maxDepth): self
    {
        return new self("A fórmula excede o limite máximo de {$maxDepth} níveis de parênteses");
    }

    public static function nonFiniteResult(): self
    {
        return new self('O cálculo da fórmula resultou em um valor numérico inválido ou fora dos limites suportados');
    }
}
