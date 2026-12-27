<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('challenge_amendments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('challenge_id')->constrained()->cascadeOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('number');
            $table->text('reason');
            $table->json('changes');
            $table->timestamps();

            $table->unique(['challenge_id', 'number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('challenge_amendments');
    }
};
