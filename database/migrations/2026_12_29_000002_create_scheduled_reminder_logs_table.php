<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('scheduled_reminder_logs', function (Blueprint $table): void {
            $table->id();
            $table->string('reminder_key', 191)->unique();
            $table->string('reminder_type', 64);
            $table->string('context_key', 120);
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('sent_at');
            $table->timestamps();

            $table->index(['reminder_type', 'context_key', 'user_id', 'sent_at'], 'scheduled_reminders_lookup_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('scheduled_reminder_logs');
    }
};
