<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('submissions', function (Blueprint $table): void {
            $table->string('homologation_appeal_status', 20)->default('none')->after('homologated_by');
            $table->boolean('homologation_appeal_allowed')->default(false)->after('homologation_appeal_status');
            $table->boolean('homologation_allow_resubmission')->default(false)->after('homologation_appeal_allowed');
            $table->timestamp('homologation_appeal_deadline')->nullable()->after('homologation_allow_resubmission');
            $table->text('homologation_appeal_reason')->nullable()->after('homologation_appeal_deadline');
            $table->timestamp('homologation_appealed_at')->nullable()->after('homologation_appeal_reason');
            $table->text('homologation_appeal_decision_notes')->nullable()->after('homologation_appealed_at');
            $table->timestamp('homologation_appeal_resolved_at')->nullable()->after('homologation_appeal_decision_notes');
            $table->foreignId('homologation_appeal_resolved_by')
                ->nullable()
                ->after('homologation_appeal_resolved_at')
                ->constrained('users')
                ->nullOnDelete();

            $table->index(['challenge_id', 'homologation_appeal_status'], 'submissions_challenge_appeal_status_idx');
        });

        Schema::create('submission_homologation_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('submission_id')->constrained()->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 40);
            $table->text('notes')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['submission_id', 'created_at'], 'submission_homologation_events_sub_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('submission_homologation_events');

        Schema::table('submissions', function (Blueprint $table): void {
            $table->dropIndex('submissions_challenge_appeal_status_idx');
            $table->dropConstrainedForeignId('homologation_appeal_resolved_by');
            $table->dropColumn([
                'homologation_appeal_status',
                'homologation_appeal_allowed',
                'homologation_allow_resubmission',
                'homologation_appeal_deadline',
                'homologation_appeal_reason',
                'homologation_appealed_at',
                'homologation_appeal_decision_notes',
                'homologation_appeal_resolved_at',
            ]);
        });
    }
};
