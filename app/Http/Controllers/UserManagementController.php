<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\EvaluatorInvitation;
use App\Models\User;
use App\Support\PaginationPayload;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class UserManagementController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $currentUserId = $request->user()->id;
        $search = mb_substr(trim((string) $request->query('search', '')), 0, 100);
        $roleFilter = UserRole::tryFrom((string) $request->query('role', ''))?->value ?? 'all';

        $rawRoleCounts = User::query()
            ->selectRaw('role, COUNT(*) as aggregate')
            ->groupBy('role')
            ->pluck('aggregate', 'role');

        $roleCounts = [
            'all' => (int) $rawRoleCounts->sum(),
            UserRole::EVALUATOR->value => (int) ($rawRoleCounts[UserRole::EVALUATOR->value] ?? 0),
            UserRole::CANDIDATE->value => (int) ($rawRoleCounts[UserRole::CANDIDATE->value] ?? 0),
            UserRole::ADMIN->value => (int) ($rawRoleCounts[UserRole::ADMIN->value] ?? 0),
        ];

        $query = User::query()
            ->with('profile:id,user_id,avatar_path,updated_at')
            ->withCount([
                'createdChallenges',
                'assignedChallenges',
                'submissions',
                'evaluationAssignments',
            ]);

        if ($roleFilter !== 'all') {
            $query->where('role', $roleFilter);
        }

        if ($search !== '') {
            $pattern = "%{$search}%";
            $query->where(static function ($q) use ($pattern): void {
                $q->whereLike('name', $pattern, caseSensitive: false)
                    ->orWhereLike('email', $pattern, caseSensitive: false);
            });
        }

        $paginator = $query
            ->orderBy('name')
            ->orderBy('id')
            ->paginate(10)
            ->withQueryString()
            ->through(function (User $user) use ($currentUserId): array {
                $deleteBlockedReason = $this->deleteBlockedReason($user, $currentUserId);
                $avatarUrl = $user->profile?->hasAvatar()
                    ? route('user-profile.avatar', [
                        'user' => $user->id,
                        'v' => $user->profile->updated_at?->timestamp,
                    ], false)
                    : null;

                return [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role->value,
                    'role_label' => $this->roleLabel($user->role),
                    'avatar_url' => $avatarUrl,
                    'email_verified_at' => $user->email_verified_at?->toISOString(),
                    'created_at' => $user->created_at?->toISOString(),
                    'updated_at' => $user->updated_at?->toISOString(),
                    'can_delete' => $deleteBlockedReason === null,
                    'delete_blocked_reason' => $deleteBlockedReason,
                    'stats' => [
                        'created_challenges_count' => (int) $user->created_challenges_count,
                        'assigned_challenges_count' => (int) $user->assigned_challenges_count,
                        'submissions_count' => (int) $user->submissions_count,
                        'evaluation_assignments_count' => (int) $user->evaluation_assignments_count,
                    ],
                ];
            });

        $roleOptions = array_map(
            fn (UserRole $role): array => [
                'value' => $role->value,
                'label' => $this->roleLabel($role),
            ],
            UserRole::cases(),
        );

        return Inertia::render('users/index', [
            'users' => PaginationPayload::from($paginator),
            'roleOptions' => $roleOptions,
            'roleCounts' => $roleCounts,
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'role' => ['required', Rule::enum(UserRole::class)],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ]);

        $user = new User([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
        ]);
        $user->role = UserRole::from($validated['role']);
        $user->email_verified_at = now();
        $user->save();

        return redirect()->route('users.index');
    }

    public function updateRole(Request $request, User $user): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        if ($user->id === $request->user()->id) {
            return back()->withErrors([
                'role' => 'Você não pode alterar o seu próprio perfil de acesso',
            ]);
        }

        $validated = $request->validate([
            'role' => ['required', Rule::enum(UserRole::class)],
        ]);

        $user->role = UserRole::from($validated['role']);
        $user->save();

        return back();
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $user->loadCount([
            'createdChallenges',
            'submissions',
            'evaluationAssignments',
        ]);

        $blockedReason = $this->deleteBlockedReason($user, $request->user()->id);

        if ($blockedReason !== null) {
            return back()->withErrors(['delete' => $blockedReason]);
        }

        $avatarPath = $user->profile()->value('avatar_path');

        DB::transaction(function () use ($user): void {
            $user->assignedChallenges()->detach();
            $user->enrolledChallenges()->detach();
            EvaluatorInvitation::query()
                ->whereRaw('LOWER(email) = ?', [Str::lower($user->email)])
                ->delete();
            $user->notifications()->delete();
            $user->delete();
        });

        if (is_string($avatarPath) && $avatarPath !== '') {
            Storage::delete($avatarPath);
        }

        return redirect()->route('users.index');
    }

    private function deleteBlockedReason(User $user, int $currentUserId): ?string
    {
        if ($user->id === $currentUserId) {
            return 'Você não pode excluir a sua própria conta';
        }

        if ($user->isAdmin()) {
            return 'Contas de administrador não podem ser excluídas';
        }

        if ((int) $user->submissions_count > 0) {
            return 'Usuário possui submissões registradas e não pode ser excluído';
        }

        if ((int) $user->evaluation_assignments_count > 0) {
            return 'Avaliador possui alocações de avaliação vinculadas e não pode ser excluído';
        }

        if ((int) $user->created_challenges_count > 0) {
            return 'Usuário possui desafios criados na plataforma e não pode ser excluído';
        }

        return null;
    }

    private function roleLabel(UserRole $role): string
    {
        return match ($role) {
            UserRole::ADMIN => 'Administrador',
            UserRole::EVALUATOR => 'Avaliador',
            UserRole::CANDIDATE => 'Candidato',
        };
    }
}
