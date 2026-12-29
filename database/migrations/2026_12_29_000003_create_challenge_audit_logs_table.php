<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('challenge_audit_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('challenge_id')->constrained()->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_label', 160)->nullable();
            $table->string('category', 40)->index();
            $table->string('event', 64)->index();
            $table->string('summary', 255);
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['challenge_id', 'created_at']);
            $table->index(['challenge_id', 'category']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('challenge_audit_logs');
    }
};
