<?php

declare(strict_types=1);

namespace App\Support;

final class NotificationPreferences
{
    public const CATEGORY_AMENDMENTS = 'amendments';

    public const CATEGORY_HOMOLOGATION = 'homologation';

    public const CATEGORY_EVALUATIONS = 'evaluations';

    public const CATEGORY_CHALLENGE_RESULTS = 'challenge_results';

    public const CATEGORY_REMINDERS = 'reminders';

    /**
     * @return array<string, array{
     *     label: string,
     *     description: string,
     *     types: list<string>,
     *     default_email: bool,
     * }>
     */
    public static function definitions(): array
    {
        return [
            self::CATEGORY_AMENDMENTS => [
                'label' => 'Retificações de edital',
                'description' => 'Alterações publicadas em desafios em que você participa ou compõe a banca',
                'types' => ['challenge_amendment'],
                'default_email' => true,
            ],
            self::CATEGORY_HOMOLOGATION => [
                'label' => 'Homologação e recursos',
                'description' => 'Aprovação, indeferimento e decisões sobre recursos das suas submissões',
                'types' => [
                    'homologation_approved',
                    'homologation_rejected',
                    'appeal_granted',
                    'appeal_denied',
                ],
                'default_email' => true,
            ],
            self::CATEGORY_EVALUATIONS => [
                'label' => 'Alocação de avaliações',
                'description' => 'Novas submissões atribuídas à sua fila como avaliador da banca',
                'types' => ['evaluation_allocated'],
                'default_email' => true,
            ],
            self::CATEGORY_CHALLENGE_RESULTS => [
                'label' => 'Encerramento e resultados',
                'description' => 'Publicação do ranking oficial e liberação de certificados ao encerrar um desafio',
                'types' => ['challenge_closed'],
                'default_email' => true,
            ],
            self::CATEGORY_REMINDERS => [
                'label' => 'Lembretes de prazos e pendências',
                'description' => 'Avisos automáticos antes do fim do prazo de submissão ou recurso e lembretes de avaliações pendentes',
                'types' => [
                    'submission_deadline_reminder',
                    'appeal_deadline_reminder',
                    'pending_evaluations_reminder',
                ],
                'default_email' => true,
            ],
        ];
    }

    /**
     * @return list<string>
     */
    public static function categories(): array
    {
        return array_keys(self::definitions());
    }

    /**
     * @return list<string>
     */
    public static function typesForCategory(string $category): array
    {
        return self::definitions()[$category]['types'] ?? [];
    }

    /**
     * @param  array<string, mixed>|null  $stored
     * @return array<string, bool>
     */
    public static function resolveEmailPreferences(?array $stored): array
    {
        $resolved = [];

        foreach (self::definitions() as $category => $meta) {
            $value = $stored[$category] ?? $meta['default_email'];
            $resolved[$category] = (bool) $value;
        }

        return $resolved;
    }

    /**
     * @param  array<string, mixed>|null  $stored
     */
    public static function wantsEmailFor(?array $stored, string $category): bool
    {
        $resolved = self::resolveEmailPreferences($stored);

        return $resolved[$category] ?? true;
    }
}
