<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class UserManagementController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $users = User::query()
            ->withCount([
                'createdChallenges',
                'assignedChallenges',
                'submissions',
                'evaluationAssignments',
            ])
            ->orderBy('name')
            ->get()
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'role_label' => $this->roleLabel($user->role),
                'email_verified_at' => $user->email_verified_at?->toISOString(),
                'created_at' => $user->created_at?->toISOString(),
                'updated_at' => $user->updated_at?->toISOString(),
                'stats' => [
                    'created_challenges_count' => (int) $user->created_challenges_count,
                    'assigned_challenges_count' => (int) $user->assigned_challenges_count,
                    'submissions_count' => (int) $user->submissions_count,
                    'evaluation_assignments_count' => (int) $user->evaluation_assignments_count,
                ],
            ]);

        $roleOptions = array_map(
            fn (UserRole $role): array => [
                'value' => $role->value,
                'label' => $this->roleLabel($role),
            ],
            UserRole::cases(),
        );

        return Inertia::render('users/index', [
            'users' => $users,
            'roleOptions' => $roleOptions,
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
            'role' => $validated['role'],
            'password' => $validated['password'],
        ]);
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

        $user->update([
            'role' => $validated['role'],
        ]);

        return back();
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