<?php

declare(strict_types=1);

use App\Enums\InvitationStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('evaluator_invitations', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('challenge_id')->constrained('challenges')->cascadeOnDelete();
            $table->foreignId('invited_by')->constrained('users')->cascadeOnDelete();
            $table->foreignId('accepted_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name')->nullable();
            $table->string('email')->index();
            $table->string('token_hash', 64)->unique();
            $table->string('status', 32)
                ->default(InvitationStatus::PENDING->value)
                ->index();
            $table->text('decline_reason')->nullable();
            $table->timestamp('expires_at');
            $table->timestamp('responded_at')->nullable();
            $table->timestamps();

            $table->index(['challenge_id', 'email', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('evaluator_invitations');
    }
};
