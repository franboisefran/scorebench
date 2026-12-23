<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('challenges', function (Blueprint $table): void {
            $table->decimal('passing_score', 8, 2)->nullable()->after('formula');
            $table->boolean('blind_review')->default(false)->after('passing_score');
            $table->decimal('divergence_threshold', 8, 2)->nullable()->after('blind_review');
        });
    }

    public function down(): void
    {
        Schema::table('challenges', function (Blueprint $table): void {
            $table->dropColumn([
                'passing_score',
                'blind_review',
                'divergence_threshold',
            ]);
        });
    }
};
