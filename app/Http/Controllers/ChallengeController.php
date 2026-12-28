<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Actions\Challenges\CreateChallengeAction;
use App\Actions\Challenges\DeleteChallengeAction;
use App\Actions\Challenges\UpdateChallengeAction;
use App\Domain\Evaluation\Data\CriterionInput;
use App\Domain\Evaluation\Exceptions\ChallengeException;
use App\Domain\Evaluation\Exceptions\InvalidAllocationException;
use App\Domain\Evaluation\Exceptions\InvalidFormulaException;
use App\Domain\Evaluation\Exceptions\InvitationException;
use App\Enums\ChallengeDifficulty;
use App\Enums\ChallengeStatus;
use App\Enums\SubmissionFormat;
use App\Enums\UserRole;
use App\Http\Requests\Challenges\DeleteChallengeRequest;
use App\Http\Requests\Challenges\StoreChallengeRequest;
use App\Http\Requests\Challenges\UpdateChallengeRequest;
use App\Models\Challenge;
use App\Models\User;
use App\Queries\Challenges\ChallengeIndexQuery;
use App\Queries\Challenges\ChallengeShowQuery;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChallengeController extends Controller
{
    public function index(Request $request, ChallengeIndexQuery $query): Response
    {
        Gate::authorize('viewAny', Challenge::class);

        return Inertia::render('challenges/index', $query->forUser(
            $request->user(),
            $request->only(['search', 'status', 'blind']),
        ));
    }

    public function create(): Response
    {
        Gate::authorize('create', Challenge::class);

        $evaluators = User::query()
            ->where('role', UserRole::EVALUATOR->value)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);

        return Inertia::render('challenges/create', [
            'evaluators' => $evaluators,
            ...$this->formSelectOptions(),
        ]);
    }

    public function store(StoreChallengeRequest $request, CreateChallengeAction $createChallenge): RedirectResponse
    {
        $validated = $request->validated();

        $evaluatorIds = array_values(array_map(
            static fn (mixed $id): int => (int) $id,
            $validated['evaluator_ids'] ?? [],
        ));

        /** @var list<array{name: ?string, email: string}> $externalInvitations */
        $externalInvitations = array_values(array_map(
            static fn (array $item): array => [
                'name' => isset($item['name']) && trim((string) $item['name']) !== '' ? trim((string) $item['name']) : null,
                'email' => (string) $item['email'],
            ],
            $validated['external_invitations'] ?? [],
        ));

        $briefing = $this->storeUploadedBriefing($request);

        try {
            $challenge = $createChallenge->execute(
                creator: $request->user(),
                title: (string) $validated['title'],
                formula: (string) $validated['formula'],
                criteria: $this->mapCriteria($validated['criteria']),
                description: $validated['description'] ?? null,
                evaluatorsPerSubmission: (int) $validated['evaluators_per_submission'],
                evaluatorIds: $evaluatorIds,
                externalInvitations: $externalInvitations,
                track: $validated['track'] ?? null,
                difficulty: $request->enum('difficulty', ChallengeDifficulty::class),
                allowedLanguages: $validated['allowed_languages'] ?? null,
                submissionFormat: $request->enum('submission_format', SubmissionFormat::class) ?? SubmissionFormat::BOTH,
                submissionDeadline: $this->parseOptionalDate($validated['submission_deadline'] ?? null),
                invitationDeadline: $this->parseOptionalDate($validated['invitation_deadline'] ?? null),
                starterUrl: $validated['starter_url'] ?? null,
                briefingPath: $briefing['path'],
                briefingOriginalName: $briefing['original_name'],
                briefingSize: $briefing['size'],
                passingScore: $this->parseOptionalFloat($validated['passing_score'] ?? null),
                blindReview: $request->boolean('blind_review'),
                divergenceThreshold: $this->parseOptionalFloat($validated['divergence_threshold'] ?? null),
            );
        } catch (InvalidFormulaException|InvalidAllocationException|InvitationException|ChallengeException $exception) {
            $this->deleteBriefing($briefing['path']);

            $errorKey = match (true) {
                $exception instanceof InvalidFormulaException => 'formula',
                $exception instanceof InvalidAllocationException => 'evaluators_per_submission',
                $exception instanceof InvitationException => 'external_invitations',
                default => 'criteria',
            };

            throw ValidationException::withMessages([$errorKey => $exception->getMessage()]);
        }

        return to_route('challenges.show', $challenge);
    }

    public function show(Request $request, Challenge $challenge, ChallengeShowQuery $query): Response
    {
        Gate::authorize('view', $challenge);

        return Inertia::render('challenges/show', $query->forUser($challenge, $request->user()));
    }

    public function edit(Challenge $challenge): Response|RedirectResponse
    {
        Gate::authorize('update', $challenge);

        if ($challenge->status === ChallengeStatus::CLOSED) {
            return to_route('challenges.show', $challenge)
                ->withErrors(['status' => 'Desafios encerrados não podem mais ser editados']);
        }

        $challenge->load('criteria');
        $challenge->loadCount('evaluators');

        $submissionFormat = $challenge->submission_format ?? SubmissionFormat::BOTH;

        return Inertia::render('challenges/edit', [
            'challenge' => [
                'id' => $challenge->id,
                'title' => $challenge->title,
                'slug' => $challenge->slug,
                'description' => $challenge->description,
                'track' => $challenge->track,
                'difficulty' => $challenge->difficulty?->value,
                'allowed_languages' => $challenge->allowed_languages ?? [],
                'submission_format' => $submissionFormat->value,
                'submission_deadline' => $challenge->submission_deadline?->toIso8601String(),
                'invitation_deadline' => $challenge->invitation_deadline?->toIso8601String(),
                'starter_url' => $challenge->starter_url,
                'briefing' => $challenge->hasBriefing() ? [
                    'name' => $challenge->briefing_original_name ?? basename((string) $challenge->briefing_path),
                    'size' => $challenge->briefing_size,
                    'download_url' => route('challenges.briefing', $challenge),
                ] : null,
                'formula' => $challenge->formula,
                'passing_score' => $challenge->passing_score,
                'blind_review' => $challenge->blind_review,
                'divergence_threshold' => $challenge->divergence_threshold,
                'evaluators_per_submission' => $challenge->evaluators_per_submission,
                'confirmed_evaluators_count' => $challenge->evaluators_count,
                'status' => $challenge->status->value,
                'status_label' => $challenge->status->label(),
                'can_edit_structure' => $challenge->status === ChallengeStatus::DRAFT,
                'criteria' => $challenge->criteria
                    ->map(static fn ($criterion): array => [
                        'name' => $criterion->name,
                        'key' => $criterion->key,
                        'min_score' => $criterion->min_score,
                        'max_score' => $criterion->max_score,
                        'sort_order' => $criterion->sort_order,
                    ])
                    ->values()
                    ->all(),
            ],
            ...$this->formSelectOptions(),
        ]);
    }

    public function update(
        UpdateChallengeRequest $request,
        Challenge $challenge,
        UpdateChallengeAction $updateChallenge,
    ): RedirectResponse {
        $validated = $request->validated();
        $isDraft = $challenge->status === ChallengeStatus::DRAFT;
        $removeBriefing = $request->boolean('remove_briefing');

        $updatePassingScore = $isDraft && $request->has('passing_score');
        $updateDivergenceThreshold = $request->has('divergence_threshold');

        $previousBriefingPath = $challenge->briefing_path;
        $newBriefing = $this->storeUploadedBriefing($request);

        try {
            $updated = $updateChallenge->execute(
                editor: $request->user(),
                challenge: $challenge,
                title: (string) $validated['title'],
                description: $validated['description'] ?? null,
                evaluatorsPerSubmission: (int) $validated['evaluators_per_submission'],
                track: $validated['track'] ?? null,
                difficulty: $request->enum('difficulty', ChallengeDifficulty::class),
                allowedLanguages: $validated['allowed_languages'] ?? null,
                submissionFormat: $request->enum('submission_format', SubmissionFormat::class) ?? SubmissionFormat::BOTH,
                submissionDeadline: $this->parseOptionalDate($validated['submission_deadline'] ?? null),
                invitationDeadline: $this->parseOptionalDate($validated['invitation_deadline'] ?? null),
                starterUrl: $validated['starter_url'] ?? null,
                formula: $isDraft ? (string) $validated['formula'] : null,
                criteria: $isDraft && isset($validated['criteria']) ? $this->mapCriteria($validated['criteria']) : null,
                briefingPath: $newBriefing['path'],
                briefingOriginalName: $newBriefing['original_name'],
                briefingSize: $newBriefing['size'],
                removeBriefing: $removeBriefing,
                passingScore: $updatePassingScore ? $this->parseOptionalFloat($validated['passing_score'] ?? null) : null,
                blindReview: $isDraft && $request->has('blind_review') ? $request->boolean('blind_review') : null,
                divergenceThreshold: $updateDivergenceThreshold ? $this->parseOptionalFloat($validated['divergence_threshold'] ?? null) : null,
                updatePassingScore: $updatePassingScore,
                updateDivergenceThreshold: $updateDivergenceThreshold,
                amendmentReason: isset($validated['amendment_reason']) ? (string) $validated['amendment_reason'] : null,
            );
        } catch (InvalidFormulaException|InvalidAllocationException|ChallengeException $exception) {
            $this->deleteBriefing($newBriefing['path']);

            $errorKey = match (true) {
                $exception instanceof InvalidFormulaException => 'formula',
                $exception instanceof InvalidAllocationException => 'evaluators_per_submission',
                default => $isDraft ? 'criteria' : 'amendment_reason',
            };

            throw ValidationException::withMessages([$errorKey => $exception->getMessage()]);
        }

        if ($newBriefing['path'] !== null || $removeBriefing) {
            $this->deleteBriefing($previousBriefingPath);
        }

        return to_route('challenges.show', $updated);
    }

    public function downloadBriefing(Challenge $challenge): StreamedResponse
    {
        return $this->streamStoredFile(
            challenge: $challenge,
            exists: $challenge->hasBriefing(),
            path: $challenge->briefing_path,
            originalName: $challenge->briefing_original_name,
            fallbackName: 'briefing',
            notFoundMessage: 'Documento de especificação não encontrado',
        );
    }

    public function destroy(
        DeleteChallengeRequest $request,
        Challenge $challenge,
        DeleteChallengeAction $deleteChallenge,
    ): RedirectResponse {
        $validated = $request->validated();

        try {
            $deleteChallenge->execute(
                challenge: $challenge,
                confirmationSlug: isset($validated['confirmation_slug']) ? (string) $validated['confirmation_slug'] : null,
            );
        } catch (ChallengeException $exception) {
            throw ValidationException::withMessages(['delete' => $exception->getMessage()]);
        }

        return to_route('challenges.index');
    }

    public function downloadClosureDocument(Challenge $challenge): StreamedResponse
    {
        return $this->streamStoredFile(
            challenge: $challenge,
            exists: $challenge->hasClosureDocument(),
            path: $challenge->closure_document_path,
            originalName: $challenge->closure_document_original_name,
            fallbackName: 'encerramento.pdf',
            notFoundMessage: 'Documento de encerramento não encontrado',
        );
    }

    /**
     * @return array{
     *     difficultyOptions: list<array{value: string, label: string}>,
     *     submissionFormatOptions: list<array{value: string, label: string}>,
     * }
     */
    private function formSelectOptions(): array
    {
        return [
            'difficultyOptions' => array_map(
                static fn (ChallengeDifficulty $difficulty): array => [
                    'value' => $difficulty->value,
                    'label' => $difficulty->label(),
                ],
                ChallengeDifficulty::cases(),
            ),
            'submissionFormatOptions' => array_map(
                static fn (SubmissionFormat $format): array => [
                    'value' => $format->value,
                    'label' => $format->label(),
                ],
                SubmissionFormat::cases(),
            ),
        ];
    }

    /**
     * @param  array<int|string, array<string, mixed>>  $rawCriteria
     * @return list<CriterionInput>
     */
    private function mapCriteria(array $rawCriteria): array
    {
        return array_values(array_map(
            static fn (array $criterion, int $index): CriterionInput => new CriterionInput(
                name: (string) $criterion['name'],
                key: (string) $criterion['key'],
                minScore: (float) $criterion['min_score'],
                maxScore: (float) $criterion['max_score'],
                sortOrder: isset($criterion['sort_order']) ? (int) $criterion['sort_order'] : $index + 1,
            ),
            $rawCriteria,
            array_keys($rawCriteria),
        ));
    }

    /**
     * @return array{path: ?string, original_name: ?string, size: ?int}
     */
    private function storeUploadedBriefing(Request $request): array
    {
        if (! $request->hasFile('briefing')) {
            return [
                'path' => null,
                'original_name' => null,
                'size' => null,
            ];
        }

        $file = $request->file('briefing');

        return [
            'path' => $file->store('challenges/briefings'),
            'original_name' => $file->getClientOriginalName(),
            'size' => $file->getSize() ?: null,
        ];
    }

    private function deleteBriefing(?string $path): void
    {
        if ($path !== null) {
            Storage::delete($path);
        }
    }

    private function parseOptionalDate(mixed $value): ?Carbon
    {
        return ! empty($value) ? Carbon::parse((string) $value) : null;
    }

    private function parseOptionalFloat(mixed $value): ?float
    {
        return $value !== null && $value !== '' ? (float) $value : null;
    }

    private function streamStoredFile(
        Challenge $challenge,
        bool $exists,
        ?string $path,
        ?string $originalName,
        string $fallbackName,
        string $notFoundMessage,
    ): StreamedResponse {
        Gate::authorize('view', $challenge);

        $resolvedPath = (string) $path;

        if (! $exists || ! Storage::exists($resolvedPath)) {
            abort(404, $notFoundMessage);
        }

        $safeName = preg_replace(
            '/[^\w.\- ]+/u',
            '_',
            $originalName ?? basename($resolvedPath),
        ) ?: $fallbackName;

        return Storage::download($resolvedPath, $safeName, [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
